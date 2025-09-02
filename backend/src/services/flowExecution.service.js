const { PrismaClient } = require('@prisma/client');
const axios = require('axios');

const prisma = new PrismaClient();

class FlowExecutionService {
  constructor() {
    this.userSessions = new Map(); // Para rastrear sessões de usuários em fluxos
    this.processingMessages = new Set(); // Para evitar duplicação de processamento
  }

  /**
   * Processar mensagem recebida e executar fluxo se necessário
   * @param {string} botToken - Token do bot que recebeu a mensagem
   * @param {Object} update - Update do Telegram
   */
  async processMessageForFlow(botToken, update) {
    try {
      // Extrair dados da mensagem
      const message = update.message || update.edited_message;
      if (!message || !message.from) return null;

      // Evitar processamento duplicado
      const messageKey = `${botToken}:${message.from.id}:${message.message_id}:${Date.now()}`;
      if (this.processingMessages.has(messageKey)) {
        console.log('⚠️ Mensagem já está sendo processada, ignorando duplicata');
        return null;
      }
      
      // Marcar como sendo processado
      this.processingMessages.add(messageKey);
      
      // Auto-limpeza (remover após 30 segundos)
      setTimeout(() => {
        this.processingMessages.delete(messageKey);
      }, 30000);

      // Buscar bot no banco
      const bot = await prisma.bot.findUnique({
        where: { token: botToken },
        include: { user: true }
      });

      if (!bot) {
        console.log('⚠️ Bot não encontrado para token:', botToken.substring(0, 10) + '...');
        this.processingMessages.delete(messageKey);
        return null;
      }

      // Buscar fluxos ativos para este bot
      const activeFlows = await prisma.flow.findMany({
        where: {
          userId: bot.userId,
          isActive: true,
          selectedBots: {
            has: bot.id
          }
        }
      });

      if (activeFlows.length === 0) {
        console.log(`ℹ️ Nenhum fluxo ativo encontrado para bot @${bot.username}`);
        return null;
      }

      console.log(`🤖 Bot @${bot.username} tem ${activeFlows.length} fluxo(s) ativo(s)`);

      // ✅ CORRIGIDO: Verificar gatilhos ANTES de executar qualquer fluxo
      const isSimulatedMessage = message.message_type === 'simulated_user_message';
      console.log(`🔍 Verificando gatilhos da mensagem: "${message.text || ''}" ${isSimulatedMessage ? '(SIMULADA)' : ''}`);
      
      let flowToExecute = null;
      
      // Procurar o PRIMEIRO fluxo que corresponde aos gatilhos
      for (const flow of activeFlows) {
        console.log(`🎯 Testando fluxo "${flow.name}" com gatilhos:`, flow.triggers);
        
        if (this.matchesFlowTriggers(message, flow)) {
          console.log(`✅ FLUXO SELECIONADO: "${flow.name}" - gatilhos correspondem!`);
          flowToExecute = flow;
          break; // Usar o primeiro fluxo que corresponde
        } else {
          console.log(`❌ Fluxo "${flow.name}" - gatilhos NÃO correspondem`);
        }
      }
      
      // Se nenhum fluxo corresponde aos gatilhos, não executar nada
      if (!flowToExecute) {
        console.log(`🚫 NENHUM FLUXO corresponde aos gatilhos da mensagem: "${message.text || ''}"`);
        this.processingMessages.delete(messageKey);
        return null;
      }

      // Executar APENAS o fluxo que corresponde aos gatilhos
      const result = await this.executeFlow(bot, flowToExecute, message);
      
      // Adicionar informações do fluxo ao resultado
      if (result) {
        result.flowName = flowToExecute.name;
        result.flowId = flowToExecute.id;
        result.isSimulatedMessage = message.message_type === 'simulated_user_message';
      }
      
      return result;

    } catch (error) {
      console.error('❌ Erro ao processar mensagem para fluxo:', error);
      return null;
    }
  }

  /**
   * Executar um fluxo específico
   * @param {Object} bot - Dados do bot
   * @param {Object} flow - Dados do fluxo
   * @param {Object} message - Mensagem do usuário
   */
  async executeFlow(bot, flow, message) {
    try {
      const userId = message.from.id;
      const chatId = message.chat.id;
      
      console.log(`🎯 Executando fluxo "${flow.name}" para usuário ${userId}`);

      // Obter nós e conexões do fluxo
      const nodes = Array.isArray(flow.nodes) ? flow.nodes : [];
      const connections = Array.isArray(flow.connections) ? flow.connections : [];

      if (nodes.length === 0) {
        console.log('⚠️ Fluxo não tem nós para executar');
        return null;
      }

      // Verificar se usuário já está em uma sessão de fluxo
      const sessionKey = `${bot.id}:${userId}`;
      let userSession = this.userSessions.get(sessionKey);

      // ✅ CORRIGIDO: Como já verificamos gatilhos, sempre iniciar nova sessão se não existe
      // ou se os gatilhos correspondem (reiniciar fluxo)
      if (!userSession || this.shouldRestartFlow(message, flow)) {
        // Encontrar nó inicial (primeiro nó sem conexões de entrada)
        const startNode = this.findStartNode(nodes, connections);
        
        if (!startNode) {
          console.log('⚠️ Não foi possível encontrar nó inicial do fluxo');
          return null;
        }

        userSession = {
          flowId: flow.id,
          currentNodeId: startNode.id,
          startedAt: new Date(),
          lastActivity: new Date()
        };
        
        this.userSessions.set(sessionKey, userSession);
        console.log(`🚀 === NOVA SESSÃO CRIADA ===`);
        console.log(`🚀 Usuário: ${userId}`);
        console.log(`🚀 Fluxo: ${flow.name} (${flow.id})`);
        console.log(`🚀 Nó inicial: ${startNode.id}`);
        console.log(`🚀 Chave da sessão: ${sessionKey}`);
        console.log(`🚀 Sessões ativas:`, Array.from(this.userSessions.keys()));
      } else {
        console.log(`✅ Sessão existente encontrada para usuário ${userId}`);
        console.log(`✅ Nó atual: ${userSession.currentNodeId}`);
      }

      // Executar nó atual
      const currentNode = nodes.find(n => n.id === userSession.currentNodeId);
      if (!currentNode) {
        console.log(`⚠️ Nó atual ${userSession.currentNodeId} não encontrado`);
        this.userSessions.delete(sessionKey);
        return null;
      }

      // ✅ LÓGICA SIMPLES: Processar nó atual
      const result = await this.processNode(bot, currentNode, message, chatId);

      // ✅ LÓGICA SIMPLES: Verificar se o nó tem botões
      const hasButtons = currentNode.data.buttons && currentNode.data.buttons.length > 0;
      
      if (hasButtons) {
        console.log(`⏸️ Nó tem botões - AGUARDANDO clique do usuário`);
        console.log(`🔘 Botões disponíveis:`, currentNode.data.buttons.map(b => b.text));
        // NÃO processar próximos nós automaticamente - aguardar clique do usuário
      } else {
        console.log(`🔄 Nó NÃO tem botões - continuando fluxo automaticamente`);
        // Encontrar e processar próximos nós automaticamente
        await this.processNextNodes(bot, flow, userSession, sessionKey, userId, chatId, currentNode.id, connections, nodes, message);
      }

      return result;

    } catch (error) {
      console.error('❌ Erro ao executar fluxo:', error);
      return null;
    }
  }

  /**
   * Processar próximos nós automaticamente
   */
  async processNextNodes(bot, flow, userSession, sessionKey, userId, chatId, currentNodeId, connections, nodes, originalMessage) {
    try {
      console.log(`\n🔄 === PROCESSANDO PRÓXIMOS NÓS ===`);
      console.log(`📍 Nó atual: ${currentNodeId}`);
      console.log(`👤 Usuário: ${userId}`);
      console.log(`🎯 Fluxo: ${flow.name}`);
      
      const nextNodeId = this.findNextNode(currentNodeId, connections, originalMessage);
      
      if (nextNodeId) {
        console.log(`➡️ Próximo nó: ${nextNodeId}`);
        
        const nextNode = nodes.find(n => n.id === nextNodeId);
        if (!nextNode) {
          console.log(`⚠️ Próximo nó ${nextNodeId} não encontrado`);
          return;
        }

        // Atualizar sessão para próximo nó
        userSession.currentNodeId = nextNodeId;
        userSession.lastActivity = new Date();
        this.userSessions.set(sessionKey, userSession);

        // Se o próximo nó é um delay, aguardar
        if (nextNode.type === 'delay') {
          const duration = nextNode.data.settings?.duration || nextNode.data.settings?.delay || 1;
          const unit = nextNode.data.settings?.unit || 'seconds';
          
          // Converter para milissegundos
          let delayMs = duration * 1000; // padrão: segundos
          switch (unit) {
            case 'minutes':
              delayMs = duration * 60 * 1000;
              break;
            case 'hours':
              delayMs = duration * 60 * 60 * 1000;
              break;
            case 'days':
              delayMs = duration * 24 * 60 * 60 * 1000;
              break;
            default: // 'seconds'
              delayMs = duration * 1000;
          }
          
          console.log(`⏱️ Aguardando ${duration} ${unit} antes do próximo nó`);
          
          setTimeout(async () => {
            try {
              // Processar próximos nós após delay
              await this.processNextNodes(bot, flow, userSession, sessionKey, userId, chatId, nextNodeId, connections, nodes, originalMessage);
            } catch (delayError) {
              console.error('❌ Erro ao processar nó após delay:', delayError);
            }
          }, delayMs);
        } 
        // Se é um nó de conteúdo (texto, imagem, vídeo), processar automaticamente
        else if (['text', 'image', 'video'].includes(nextNode.type)) {
          console.log(`🔄 Processando próximo nó automaticamente: ${nextNode.type}`);
          
          // ✅ LÓGICA SIMPLES: Processar imediatamente (sem delay para evitar problemas)
          try {
            const result = await this.processNode(bot, nextNode, originalMessage, chatId);
            
            if (result) {
              // ✅ LÓGICA SIMPLES: Verificar se o próximo nó tem botões
              const hasButtons = nextNode.data.buttons && nextNode.data.buttons.length > 0;
              
              if (hasButtons) {
                console.log(`⏸️ Próximo nó tem botões - PARANDO fluxo automático`);
                console.log(`🔘 Botões disponíveis:`, nextNode.data.buttons.map(b => b.text));
                // NÃO continuar processando - aguardar clique do usuário
              } else {
                console.log(`🔄 Próximo nó NÃO tem botões - continuando fluxo`);
                // Continuar processando próximos nós
                await this.processNextNodes(bot, flow, userSession, sessionKey, userId, chatId, nextNodeId, connections, nodes, originalMessage);
              }
            }
          } catch (error) {
            console.error('❌ Erro ao processar próximo nó automaticamente:', error);
          }
        }
        // Para outros tipos de nós, aguardar interação do usuário
        else {
          console.log(`⏸️ Aguardando interação do usuário no nó: ${nextNode.type}`);
        }
      } else {
        // Fim do fluxo
        this.userSessions.delete(sessionKey);
        console.log(`✅ Fluxo finalizado para usuário ${userId}`);
      }

      console.log(`🏁 === FIM DO PROCESSAMENTO DE PRÓXIMOS NÓS ===\n`);

    } catch (error) {
      console.error('❌ Erro ao processar próximos nós:', error);
    }
  }



  /**
   * Processar um nó específico
   * @param {Object} bot - Dados do bot
   * @param {Object} node - Nó a ser processado
   * @param {Object} message - Mensagem original do usuário
   * @param {string} chatId - ID do chat
   */
  async processNode(bot, node, message, chatId) {
    try {
      console.log(`🔧 Processando nó tipo "${node.type}": ${node.data.label || node.id}`);

      switch (node.type) {
        case 'text':
          return await this.processTextNode(bot, node, chatId);
        
        case 'image':
          return await this.processImageNode(bot, node, chatId);
        
        case 'video':
          return await this.processVideoNode(bot, node, chatId);
        
        case 'delay':
          // Delay é processado na lógica principal
          const duration = node.data.settings?.duration || node.data.settings?.delay || 1;
          const unit = node.data.settings?.unit || 'seconds';
          console.log(`⏱️ Nó de delay: ${duration} ${unit}`);
          return { success: true, type: 'delay' };
        
        default:
          console.log(`⚠️ Tipo de nó não suportado: ${node.type}`);
          return null;
      }

    } catch (error) {
      console.error('❌ Erro ao processar nó:', error);
      return null;
    }
  }

  /**
   * Processar nó de texto
   */
  async processTextNode(bot, node, chatId) {
    try {
      const content = node.data.content || 'Mensagem não configurada';
      const buttons = node.data.buttons || [];

      console.log(`📝 Processando nó de texto: "${content.substring(0, 50)}..."`);
      console.log(`🔘 Botões encontrados:`, buttons);

      // ✅ CONVERTER FORMATAÇÃO PARA TELEGRAM HTML
      let telegramText = content;
      
      // Converter formatação para formato HTML do Telegram
      telegramText = telegramText
        .replace(/\*\*(.*?)\*\*/g, '<b>$1</b>') // **negrito** -> <b>negrito</b>
        .replace(/\*(.*?)\*/g, '<i>$1</i>') // *itálico* -> <i>itálico</i>
        .replace(/__(.*?)__/g, '<u>$1</u>') // __sublinhado__ -> <u>sublinhado</u>
        .replace(/~~(.*?)~~/g, '<s>$1</s>') // ~~tachado~~ -> <s>tachado</s>
        .replace(/`(.*?)`/g, '<code>$1</code>') // `código` -> <code>código</code>
        .replace(/```(.*?)```/g, '<pre>$1</pre>') // ```bloco``` -> <pre>bloco</pre>
        .replace(/\[(.*?)\]\((.*?)\)/g, '<a href="$2">$1</a>') // [link](url) -> <a href="url">link</a>
      
      console.log(`🎨 Formatação convertida para Telegram HTML:`);
      console.log(`   📝 Original: "${content}"`);
      console.log(`   📝 Telegram: "${telegramText}"`);

      // Preparar dados da mensagem
      const messageData = {
        chat_id: chatId,
        text: telegramText,
        parse_mode: 'HTML' // ✅ Usar HTML para melhor compatibilidade
      };

      // Adicionar botões se existirem
      if (buttons.length > 0) {
        console.log(`🔘 Configurando ${buttons.length} botão(ões) para nó de texto:`, buttons);
        
        const keyboard = {
          inline_keyboard: buttons.map(button => {
            const buttonConfig = {
              text: button.text,
            };
            
            if (button.actionType === 'url') {
              buttonConfig.url = button.url;
              console.log(`🔗 Botão URL configurado: ${button.text} -> ${button.url}`);
            } else if (button.actionType === 'phone') {
              buttonConfig.callback_data = `phone:${button.phone}`;
              console.log(`📞 Botão telefone configurado: ${button.text} -> ${button.phone}`);
            } else if (button.actionType === 'goto') {
              // Se targetNodeId está vazio, enviar apenas 'goto:' para usar conexões visuais
              const targetId = button.targetNodeId || '';
              buttonConfig.callback_data = `goto:${targetId}`;
              console.log(`🎯 Botão goto configurado: ${button.text} -> ${targetId || 'conexão visual'}`);
            } else {
              // ✅ GARANTIR que sempre tenha callback_data para continuar o fluxo
              buttonConfig.callback_data = `continue:${button.id || 'default'}`;
              console.log(`🔄 Botão sem ação específica configurado: ${button.text} -> continue`);
            }
            
            return [buttonConfig];
          })
        };
        
        console.log(`🎹 Keyboard configurado:`, JSON.stringify(keyboard, null, 2));
        messageData.reply_markup = JSON.stringify(keyboard);
      }

      // Enviar mensagem via API do bot
      const result = await this.sendBotMessage(bot.token, messageData);
      
      if (result) {
        console.log(`✅ Mensagem de texto enviada: "${content.substring(0, 50)}..."`);
        return { success: true, type: 'text', messageId: result.message_id };
      }

      return null;

    } catch (error) {
      console.error('❌ Erro ao processar nó de texto:', error);
      return null;
    }
  }

  /**
   * Processar nó de imagem
   */
  async processImageNode(bot, node, chatId) {
    try {
      const imageUrl = node.data.settings?.imageUrl;
      const caption = node.data.content || '';
      const buttons = node.data.buttons || [];

      if (!imageUrl) {
        console.log('⚠️ Nó de imagem sem URL configurada');
        return null;
      }

      // ✅ CONVERTER FORMATAÇÃO PARA TELEGRAM HTML
      let telegramCaption = caption;
      
      // Converter formatação para formato HTML do Telegram
      telegramCaption = telegramCaption
        .replace(/\*\*(.*?)\*\*/g, '<b>$1</b>') // **negrito** -> <b>negrito</b>
        .replace(/\*(.*?)\*/g, '<i>$1</i>') // *itálico* -> <i>itálico</i>
        .replace(/__(.*?)__/g, '<u>$1</u>') // __sublinhado__ -> <u>sublinhado</u>
        .replace(/~~(.*?)~~/g, '<s>$1</s>') // ~~tachado~~ -> <s>tachado</s>
        .replace(/`(.*?)`/g, '<code>$1</code>') // `código` -> <code>código</code>
        .replace(/```(.*?)```/g, '<pre>$1</pre>') // ```bloco``` -> <pre>bloco</pre>
        .replace(/\[(.*?)\]\((.*?)\)/g, '<a href="$2">$1</a>') // [link](url) -> <a href="url">link</a>
      
      console.log(`🎨 Formatação de imagem convertida para Telegram HTML:`);
      console.log(`   📝 Original: "${caption}"`);
      console.log(`   📝 Telegram: "${telegramCaption}"`);

      // Preparar dados da mensagem
      const messageData = {
        chat_id: chatId,
        photo: imageUrl,
        caption: telegramCaption,
        parse_mode: 'HTML'
      };

      // Adicionar botões se existirem
      if (buttons.length > 0) {
        const keyboard = {
          inline_keyboard: buttons.map(button => {
            const buttonConfig = {
              text: button.text,
            };
            
            if (button.actionType === 'url') {
              buttonConfig.url = button.url;
            } else if (button.actionType === 'phone') {
              buttonConfig.callback_data = `phone:${button.phone}`;
            } else if (button.actionType === 'goto') {
              const targetId = button.targetNodeId || '';
              buttonConfig.callback_data = `goto:${targetId}`;
            } else {
              // ✅ GARANTIR que sempre tenha callback_data para continuar o fluxo
              buttonConfig.callback_data = `continue:${button.id || 'default'}`;
            }
            
            return [buttonConfig];
          })
        };
        messageData.reply_markup = JSON.stringify(keyboard);
      }

      // Enviar imagem via API do bot
      const result = await this.sendBotPhoto(bot.token, messageData);
      
      if (result) {
        console.log(`✅ Imagem enviada: ${imageUrl.substring(0, 50)}...`);
        return { success: true, type: 'image', messageId: result.message_id };
      }

      return null;

    } catch (error) {
      console.error('❌ Erro ao processar nó de imagem:', error);
      return null;
    }
  }

  /**
   * Processar nó de vídeo
   */
  async processVideoNode(bot, node, chatId) {
    try {
      const videoUrl = node.data.settings?.videoUrl;
      const caption = node.data.content || '';
      const buttons = node.data.buttons || [];

      if (!videoUrl) {
        console.log('⚠️ Nó de vídeo sem URL configurada');
        return null;
      }

      // ✅ CONVERTER FORMATAÇÃO PARA TELEGRAM HTML
      let telegramCaption = caption;
      
      // Converter formatação para formato HTML do Telegram
      telegramCaption = telegramCaption
        .replace(/\*\*(.*?)\*\*/g, '<b>$1</b>') // **negrito** -> <b>negrito</b>
        .replace(/\*(.*?)\*/g, '<i>$1</i>') // *itálico* -> <i>itálico</i>
        .replace(/__(.*?)__/g, '<u>$1</u>') // __sublinhado__ -> <u>sublinhado</u>
        .replace(/~~(.*?)~~/g, '<s>$1</s>') // ~~tachado~~ -> <s>tachado</s>
        .replace(/`(.*?)`/g, '<code>$1</code>') // `código` -> <code>código</code>
        .replace(/```(.*?)```/g, '<pre>$1</pre>') // ```bloco``` -> <pre>bloco</pre>
        .replace(/\[(.*?)\]\((.*?)\)/g, '<a href="$2">$1</a>') // [link](url) -> <a href="url">link</a>
      
      console.log(`🎨 Formatação de vídeo convertida para Telegram HTML:`);
      console.log(`   📝 Original: "${caption}"`);
      console.log(`   📝 Telegram: "${telegramCaption}"`);

      // Preparar dados da mensagem
      const messageData = {
        chat_id: chatId,
        video: videoUrl,
        caption: telegramCaption,
        parse_mode: 'HTML'
      };

      // Adicionar botões se existirem
      if (buttons.length > 0) {
        const keyboard = {
          inline_keyboard: buttons.map(button => {
            const buttonConfig = {
              text: button.text,
            };
            
            if (button.actionType === 'url') {
              buttonConfig.url = button.url;
            } else if (button.actionType === 'phone') {
              buttonConfig.callback_data = `phone:${button.phone}`;
            } else if (button.actionType === 'goto') {
              const targetId = button.targetNodeId || '';
              buttonConfig.callback_data = `goto:${targetId}`;
            } else {
              // ✅ GARANTIR que sempre tenha callback_data para continuar o fluxo
              buttonConfig.callback_data = `continue:${button.id || 'default'}`;
            }
            
            return [buttonConfig];
          })
        };
        messageData.reply_markup = JSON.stringify(keyboard);
      }

      // Enviar vídeo via API do bot
      const result = await this.sendBotVideo(bot.token, messageData);
      
      if (result) {
        console.log(`✅ Vídeo enviado: ${videoUrl.substring(0, 50)}...`);
        return { success: true, type: 'video', messageId: result.message_id };
      }

      return null;

    } catch (error) {
      console.error('❌ Erro ao processar nó de vídeo:', error);
      return null;
    }
  }

  /**
   * Enviar mensagem via API do Bot do Telegram
   */
  async sendBotMessage(botToken, messageData) {
    try {
      const response = await axios.post(
        `https://api.telegram.org/bot${botToken}/sendMessage`,
        messageData,
        { timeout: 10000 }
      );

      if (response.data.ok) {
        return response.data.result;
      } else {
        console.error('❌ Erro da API do Telegram:', response.data);
        return null;
      }

    } catch (error) {
      console.error('❌ Erro ao enviar mensagem via bot:', error);
      return null;
    }
  }

  /**
   * Enviar foto via API do Bot do Telegram
   */
  async sendBotPhoto(botToken, messageData) {
    try {
      const response = await axios.post(
        `https://api.telegram.org/bot${botToken}/sendPhoto`,
        messageData,
        { timeout: 15000 }
      );

      if (response.data.ok) {
        return response.data.result;
      } else {
        console.error('❌ Erro da API do Telegram (foto):', response.data);
        return null;
      }

    } catch (error) {
      console.error('❌ Erro ao enviar foto via bot:', error);
      return null;
    }
  }

  /**
   * Enviar vídeo via API do Bot do Telegram
   */
  async sendBotVideo(botToken, messageData) {
    try {
      const response = await axios.post(
        `https://api.telegram.org/bot${botToken}/sendVideo`,
        messageData,
        { timeout: 20000 }
      );

      if (response.data.ok) {
        return response.data.result;
      } else {
        console.error('❌ Erro da API do Telegram (vídeo):', response.data);
        return null;
      }

    } catch (error) {
      console.error('❌ Erro ao enviar vídeo via bot:', error);
      return null;
    }
  }

  /**
   * Encontrar nó inicial do fluxo
   */
  findStartNode(nodes, connections) {
    console.log(`🔍 Procurando nó inicial...`);
    console.log(`📋 Nós disponíveis:`, nodes.map(n => ({ id: n.id, type: n.type, label: n.data?.label })));
    console.log(`🔗 Conexões disponíveis:`, connections);
    
    // Nó inicial é aquele que não tem conexões de entrada
    // Compatibilidade com formato antigo (from/to) e novo (sourceId/targetId)
    const nodesWithInput = new Set();
    
    connections.forEach(conn => {
      const targetId = conn.targetId || conn.to;
      if (targetId) {
        nodesWithInput.add(targetId);
      }
    });
    
    console.log(`📥 Nós com entrada:`, Array.from(nodesWithInput));
    
    const startNode = nodes.find(node => !nodesWithInput.has(node.id));
    
    if (startNode) {
      console.log(`✅ Nó inicial encontrado: ${startNode.id} (${startNode.data?.label || startNode.type})`);
    } else {
      console.log(`⚠️ Nenhum nó inicial encontrado!`);
    }
    
    return startNode;
  }

  /**
   * Encontrar próximo nó
   */
  findNextNode(currentNodeId, connections, message) {
    console.log(`🔍 Procurando próximo nó para: ${currentNodeId}`);
    console.log(`🔗 Conexões disponíveis:`, connections);
    
    // ✅ CORREÇÃO: Procurar QUALQUER conexão que saia do nó atual
    // Pode ser tanto conexão principal quanto de botão
    const outgoingConnections = connections.filter(conn => 
      (conn.sourceId === currentNodeId || conn.from === currentNodeId)
    );
    
    console.log(`➡️ Conexões de saída encontradas:`, outgoingConnections);
    
    if (outgoingConnections.length === 0) {
      console.log(`⚠️ Nenhuma conexão de saída encontrada para nó ${currentNodeId}`);
      return null;
    }
    
    // ✅ Priorizar conexões principais, mas aceitar qualquer uma
    let nextConnection = outgoingConnections.find(conn => 
      !conn.sourceType || conn.sourceType === 'main'
    );
    
    // Se não encontrar conexão principal, pegar a primeira disponível
    if (!nextConnection) {
      nextConnection = outgoingConnections[0];
    }
    
    const nextNodeId = nextConnection.targetId || nextConnection.to;
    
    console.log(`✅ Próximo nó encontrado: ${nextNodeId} (via ${nextConnection.sourceType || 'main'})`);
    return nextNodeId;
  }

  /**
   * Encontrar próximo nó quando um botão é clicado
   */
  findNextNodeFromButton(currentNodeId, connections) {
    console.log(`🔍 Procurando próximo nó de botão para: ${currentNodeId}`);
    console.log(`🔗 Conexões disponíveis:`, connections);
    
    // Procurar conexões que saem do nó atual E são de botões
    // Compatibilidade com formato antigo (from/to) e novo (sourceId/targetId)
    const buttonConnections = connections.filter(conn => {
      const isFromCurrentNode = (conn.sourceId === currentNodeId || conn.from === currentNodeId);
      const isButtonConnection = conn.sourceType === 'button';
      
      console.log(`🔍 Verificando conexão:`, {
        sourceId: conn.sourceId,
        from: conn.from,
        currentNodeId,
        sourceType: conn.sourceType,
        isFromCurrentNode,
        isButtonConnection
      });
      
      return isFromCurrentNode && isButtonConnection;
    });
    
    console.log(`🔘 Conexões de botão encontradas:`, buttonConnections);
    
    if (buttonConnections.length === 0) {
      console.log(`⚠️ Nenhuma conexão de botão encontrada para nó ${currentNodeId}`);
      
      // DEBUG: Vamos ver todas as conexões que saem deste nó
      const allOutgoingConnections = connections.filter(conn => 
        (conn.sourceId === currentNodeId || conn.from === currentNodeId)
      );
      console.log(`🔍 Todas as conexões que saem do nó ${currentNodeId}:`, allOutgoingConnections);
      
      return null;
    }
    
    // Por enquanto, pegar a primeira conexão de botão
    const nextConnection = buttonConnections[0];
    const nextNodeId = nextConnection.targetId || nextConnection.to;
    
    console.log(`✅ Próximo nó de botão encontrado: ${nextNodeId}`);
    return nextNodeId;
  }

  /**
   * ✅ CORRIGIDO: Verificar se mensagem corresponde aos gatilhos do fluxo
   */
  matchesFlowTriggers(message, flow) {
    const text = (message.text || '').toLowerCase().trim();
    
    console.log(`\n🔍 === VERIFICAÇÃO DE GATILHOS ===`);
    console.log(`📝 Mensagem recebida: "${text}"`);
    console.log(`🎯 Fluxo: "${flow.name}"`);
    console.log(`📋 Gatilhos salvos no banco:`, JSON.stringify(flow.triggers, null, 2));
    
    // ✅ IMPORTANTE: Se não há gatilhos definidos, NÃO disparar
    if (!flow.triggers || flow.triggers.length === 0) {
      console.log(`⚠️ FLUXO "${flow.name}" NÃO TEM GATILHOS DEFINIDOS - não executar`);
      return false;
    }
    
    const triggers = flow.triggers;
    console.log(`🧪 Testando ${triggers.length} gatilho(s):`);
    
    for (let i = 0; i < triggers.length; i++) {
      const trigger = triggers[i];
      const keyword = (trigger.keyword || '').toLowerCase().trim();
      
      console.log(`\n   ${i + 1}. Gatilho: ${trigger.type} = "${keyword}"`);
      
      if (trigger.type === 'exact') {
        // ✅ CORREÇÃO: Para comandos como /start, verificar se COMEÇA com a palavra-chave
        // Isso permite que /start w31671606 seja reconhecido quando o gatilho é /start
        const matches = text === keyword || text.startsWith(keyword + ' ');
        console.log(`      Teste EXATO: "${text}" === "${keyword}" ? ${text === keyword}`);
        console.log(`      Teste COMEÇA COM: "${text}".startsWith("${keyword} ") ? ${text.startsWith(keyword + ' ')}`);
        
        if (matches) {
          console.log(`   ✅ SUCESSO! Gatilho EXATO correspondeu!`);
          console.log(`🚀 FLUXO "${flow.name}" SERÁ EXECUTADO!\n`);
          return true;
        }
      } else if (trigger.type === 'contains') {
        // Contém a palavra
        const matches = text.includes(keyword);
        console.log(`      Teste CONTÉM: "${text}".includes("${keyword}") ? ${matches}`);
        
        if (matches) {
          console.log(`   ✅ SUCESSO! Gatilho CONTÉM correspondeu!`);
          console.log(`🚀 FLUXO "${flow.name}" SERÁ EXECUTADO!\n`);
          return true;
        }
      } else if (trigger.type === 'starts_with') {
        // ✅ NOVO: Começa com a palavra-chave
        const matches = text.startsWith(keyword);
        console.log(`      Teste COMEÇA COM: "${text}".startsWith("${keyword}") ? ${matches}`);
        
        if (matches) {
          console.log(`   ✅ SUCESSO! Gatilho COMEÇA COM correspondeu!`);
          console.log(`🚀 FLUXO "${flow.name}" SERÁ EXECUTADO!\n`);
          return true;
        }
      } else {
        console.log(`   ⚠️ Tipo de gatilho desconhecido: "${trigger.type}"`);
      }
    }
    
    console.log(`\n❌ NENHUM gatilho correspondeu para "${text}"`);
    console.log(`🚫 FLUXO "${flow.name}" NÃO SERÁ EXECUTADO\n`);
    return false;
  }

  /**
   * ✅ NOVA FUNÇÃO: Verificar se deve reiniciar o fluxo
   * (Chamada apenas DEPOIS de já verificar que os gatilhos correspondem)
   */
  shouldRestartFlow(message, flow) {
    // Como chegamos aqui, sabemos que os gatilhos correspondem
    // Sempre reiniciar quando gatilhos correspondem = comportamento esperado
    console.log(`🔄 Reiniciando fluxo "${flow.name}" pois gatilhos correspondem`);
    return true;
  }

  /**
   * ✅ FUNÇÃO MANTIDA: Verificar se é uma nova conversa (para compatibilidade)
   */
  isNewConversation(message, flow = null) {
    // Se temos um fluxo, verificar gatilhos específicos
    if (flow) {
      return this.matchesFlowTriggers(message, flow);
    }
    
    // Gatilhos padrão se não há fluxo específico
    const text = message.text || '';
    const defaultTriggers = ['/start', '/begin', '/iniciar', 'oi', 'olá', 'hello', 'hi'];
    
    // Comandos específicos sempre reiniciam
    if (defaultTriggers.some(cmd => text.toLowerCase().includes(cmd.toLowerCase()))) {
      return true;
    }
    
    // Se é a primeira mensagem do chat (sem histórico)
    if (message.message_id && message.message_id <= 2) {
      return true;
    }
    
    return false;
  }

  /**
   * Processar resposta de callback (botões)
   */
  async processCallbackQuery(botToken, callbackQuery) {
    try {
      console.log(`🔘 === PROCESSANDO CALLBACK DE BOTÃO ===`);
      console.log(`🔘 Callback data:`, callbackQuery.data);
      console.log(`🔍 Debug - prisma disponível:`, !!prisma);
      console.log(`🔍 Debug - prisma.flow:`, !!prisma?.flow);
      
      // Buscar bot no banco
      const bot = await prisma.bot.findUnique({
        where: { token: botToken },
        include: { user: true }
      });

      if (!bot) {
        console.log('⚠️ Bot não encontrado para callback');
        return null;
      }

      const userId = callbackQuery.from.id;
      const chatId = callbackQuery.message.chat.id;
      
      console.log(`👤 Usuário: ${userId}, Chat: ${chatId}`);
      
      // ✅ LÓGICA SIMPLES: Buscar sessão do usuário
      const sessionKey = `${bot.id}:${userId}`;
      let userSession = this.userSessions.get(sessionKey);

      console.log(`🔍 Procurando sessão: ${sessionKey}`);
      console.log(`🔍 Sessões ativas:`, Array.from(this.userSessions.keys()));

      if (!userSession) {
        console.log('⚠️ Sessão não encontrada, iniciando nova conversa');
        return await this.processMessageForFlow(botToken, { 
          message: { 
            from: callbackQuery.from, 
            chat: callbackQuery.message.chat,
            text: '/start'
          } 
        });
      }

      console.log(`✅ Sessão encontrada - Nó atual: ${userSession.currentNodeId}`);
      
      // ✅ LÓGICA SIMPLES: Buscar fluxo
      console.log(`🔍 Tentando buscar fluxo: ${userSession.flowId}`);
      
      let flow;
      
      try {
        flow = await prisma.flow.findUnique({
          where: { id: userSession.flowId }
        });
        
        if (!flow) {
          console.log(`❌ Fluxo não encontrado`);
          return;
        }

        // ✅ CORREÇÃO: Usar dados JSON do fluxo
        const nodes = Array.isArray(flow.nodes) ? flow.nodes : [];
        const connections = Array.isArray(flow.connections) ? flow.connections : [];
        
        console.log(`✅ Dados carregados com sucesso - Nós: ${nodes.length}, Conexões: ${connections.length}`);
        console.log(`🔍 Debug - IDs dos nós disponíveis:`, nodes.map(n => n.id));
        console.log(`🔍 Debug - IDs das conexões:`, connections.map(c => ({ from: c.sourceId || c.from, to: c.targetId || c.to, type: c.sourceType })));
        
        console.log(`🎯 Fluxo: ${flow.name}, Nós: ${nodes.length}, Conexões: ${connections.length}`);
        
        // ✅ LÓGICA SIMPLES: Procurar QUALQUER conexão que saia do nó atual
        const nextConnection = connections.find(conn => 
          (conn.sourceId === userSession.currentNodeId || conn.from === userSession.currentNodeId)
        );
        
        if (!nextConnection) {
          console.log(`❌ Nenhuma conexão encontrada para o nó ${userSession.currentNodeId}`);
          console.log(`❌ Usuário clicou no botão mas não há conexão para continuar o fluxo`);
          return;
        }
        
        const nextNodeId = nextConnection.targetId || nextConnection.to;
        console.log(`✅ Próximo nó encontrado: ${nextNodeId} (via ${nextConnection.sourceType || 'main'})`);
        console.log(`🚀 CONTINUANDO FLUXO após clique no botão!`);
        
        // ✅ LÓGICA SIMPLES: Atualizar sessão e processar próximo nó
        userSession.currentNodeId = nextNodeId;
        userSession.lastActivity = new Date();
        this.userSessions.set(sessionKey, userSession);
        
        console.log(`🔍 Debug - Sessão atualizada para nó: ${userSession.currentNodeId}`);
        
        const nextNode = nodes.find(n => n.id === nextNodeId);
        if (!nextNode) {
          console.log(`❌ Próximo nó ${nextNodeId} não encontrado`);
          console.log(`🔍 Debug - Tentando encontrar nó ${nextNodeId} em:`, nodes.map(n => n.id));
          console.log(`🔍 Debug - Estrutura completa dos nós:`, JSON.stringify(nodes, null, 2));
          
          // ✅ CORREÇÃO: Procurar próxima conexão válida (excluindo o nó atual)
          console.log(`🔄 Tentando encontrar próxima conexão válida...`);
          console.log(`📍 Nó atual: ${userSession.currentNodeId}`);
          
          // ✅ CORREÇÃO: Usar o nó original (antes da atualização da sessão)
          const originalNodeId = nextConnection.sourceId || nextConnection.from;
          console.log(`📍 Nó original (antes da atualização): ${originalNodeId}`);
          
          const validConnections = connections.filter(conn => {
            const targetId = conn.targetId || conn.to;
            const sourceId = conn.sourceId || conn.from;
            
            // ✅ LÓGICA SIMPLES: Só aceitar conexões que saem do nó original E vão para um nó válido
            const isValid = sourceId === originalNodeId && 
                           nodes.some(n => n.id === targetId) &&
                           targetId !== originalNodeId; // Não voltar para o mesmo nó
            
            console.log(`🔍 Testando conexão: ${sourceId} -> ${targetId} (válida: ${isValid})`);
            return isValid;
          });
          
          console.log(`✅ Conexões válidas encontradas: ${validConnections.length}`);
          
          if (validConnections.length > 0) {
            // ✅ LÓGICA SIMPLES: Priorizar conexões que vão para nós diferentes
            const fallbackConnection = validConnections.find(conn => {
              const targetId = conn.targetId || conn.to;
              return targetId !== userSession.currentNodeId;
            }) || validConnections[0];
            
            const fallbackNodeId = fallbackConnection.targetId || fallbackConnection.to;
            const fallbackNode = nodes.find(n => n.id === fallbackNodeId);
            
            console.log(`✅ Usando conexão de fallback: ${fallbackNodeId} (de ${fallbackConnection.sourceId || fallbackConnection.from})`);
            
            // Atualizar sessão para o nó de fallback
            userSession.currentNodeId = fallbackNodeId;
            userSession.lastActivity = new Date();
            this.userSessions.set(sessionKey, userSession);
            
            console.log(`🚀 Processando nó de fallback: ${fallbackNode.type} - "${fallbackNode.data?.content?.substring(0, 20) || 'sem conteúdo'}..."`);
            
            // Processar o nó de fallback
            const result = await this.processNode(bot, fallbackNode, callbackQuery.message, chatId);
            console.log(`✅ Nó de fallback processado:`, result);
            
            // Verificar se o nó de fallback tem botões
            const hasButtons = fallbackNode.data.buttons && fallbackNode.data.buttons.length > 0;
            
            if (hasButtons) {
              console.log(`⏸️ Nó de fallback tem botões - PARANDO fluxo automático`);
              console.log(`🔘 Botões disponíveis:`, fallbackNode.data.buttons.map(b => b.text));
            } else {
              console.log(`🔄 Nó de fallback NÃO tem botões - continuando fluxo automaticamente`);
              await this.processNextNodes(bot, flow, userSession, sessionKey, userId, chatId, fallbackNodeId, connections, nodes, callbackQuery.message);
            }
            
            // Responder ao callback
            try {
              await axios.post(
                `https://api.telegram.org/bot${botToken}/answerCallbackQuery`,
                {
                  callback_query_id: callbackQuery.id,
                  text: '✅ Processado'
                }
              );
            } catch (error) {
              console.error('❌ Erro ao responder callback:', error);
            }
            
            console.log(`🔘 === CALLBACK PROCESSADO COM SUCESSO (FALLBACK) ===`);
            return { success: true, type: 'callback' };
          } else {
            console.log(`❌ Nenhuma conexão válida encontrada`);
            return;
          }
        }
        
        console.log(`🚀 Processando próximo nó: ${nextNode.type} - "${nextNode.data?.text?.substring(0, 20) || 'sem conteúdo'}..."`);
        console.log(`🔍 Detalhes do nó:`, {
          id: nextNode.id,
          type: nextNode.type,
          hasButtons: !!(nextNode.data?.buttons && nextNode.data.buttons.length > 0),
          buttonCount: nextNode.data?.buttons?.length || 0
        });
        
        // Processar o próximo nó
        const result = await this.processNode(bot, nextNode, callbackQuery.message, chatId);
        console.log(`✅ Próximo nó processado:`, result);

        // ✅ LÓGICA SIMPLES: Verificar se o próximo nó tem botões
        const hasButtons = nextNode.data.buttons && nextNode.data.buttons.length > 0;
        
        if (hasButtons) {
          console.log(`⏸️ Próximo nó tem botões - PARANDO fluxo automático`);
          console.log(`🔘 Botões disponíveis:`, nextNode.data.buttons.map(b => b.text));
          // NÃO continuar processando - aguardar clique do usuário
        } else {
          console.log(`🔄 Próximo nó NÃO tem botões - continuando fluxo automaticamente`);
          // Continuar processando próximos nós automaticamente
          await this.processNextNodes(bot, flow, userSession, sessionKey, userId, chatId, nextNodeId, connections, nodes, callbackQuery.message);
        }

        // Responder ao callback
        try {
          await axios.post(
            `https://api.telegram.org/bot${botToken}/answerCallbackQuery`,
            {
              callback_query_id: callbackQuery.id,
              text: '✅ Processado'
            }
          );
        } catch (error) {
          console.error('❌ Erro ao responder callback:', error);
        }

        console.log(`🔘 === CALLBACK PROCESSADO COM SUCESSO ===`);
        return { success: true, type: 'callback' };
        
      } catch (prismaError) {
        console.error(`❌ Erro ao buscar dados do Prisma:`, prismaError);
        return;
      }

    } catch (error) {
      console.error('❌ Erro ao processar callback:', error);
      return null;
    }
  }

  /**
   * Limpar sessões antigas (executar periodicamente)
   */
  cleanOldSessions() {
    const now = new Date();
    const maxAge = 30 * 60 * 1000; // 30 minutos

    for (const [key, session] of this.userSessions.entries()) {
      if (now - session.lastActivity > maxAge) {
        this.userSessions.delete(key);
        console.log(`🗑️ Sessão expirada removida: ${key}`);
      }
    }
  }
}

// Instância singleton
const flowExecutionService = new FlowExecutionService();

// Limpar sessões antigas a cada 10 minutos
setInterval(() => {
  flowExecutionService.cleanOldSessions();
}, 10 * 60 * 1000);

module.exports = flowExecutionService;