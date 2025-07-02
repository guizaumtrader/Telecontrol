const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

class LeadCaptureService {
  /**
   * Capturar lead de uma mensagem recebida por bot
   * @param {string} userId - ID do proprietário do bot
   * @param {string} botUsername - Username do bot que recebeu a mensagem
   * @param {Object} messageData - Dados da mensagem do Telegram
   * @param {string} sourceType - Tipo de origem (BOT, GROUP, PRIVATE)
   */
  async captureLeadFromMessage(userId, botUsername, messageData, sourceType = 'BOT') {
    try {
      // Extrair dados do usuário da mensagem
      const userData = messageData.from;
      
      if (!userData || !userData.id) {
        console.log('❌ Mensagem sem dados do usuário - não capturar lead');
        return null;
      }

      // 🚫 FILTRO CRÍTICO: NÃO capturar bots como leads
      if (userData.is_bot || userData.bot) {
        console.log(`🤖 Usuário é bot (${userData.username || userData.first_name || userData.id}) - não capturar lead`);
        return null;
      }

      // 🚫 FILTRO ESPECÍFICO: GroupAnonymousBot e outros bots oficiais
      const botIdsToIgnore = [
        '1087968824', // GroupAnonymousBot
        '136817688',  // Channel_Bot
        '777000',     // Telegram
        '429000',     // Telegram Bot
      ];
      
      if (botIdsToIgnore.includes(userData.id.toString())) {
        console.log(`🚫 Bot oficial do Telegram detectado (${userData.username || userData.id}) - não capturar lead`);
        return null;
      }

      // 🚫 FILTRO ADICIONAL: usernames de bots conhecidos
      const botUsernamesToIgnore = [
        'GroupAnonymousBot',
        'Channel_Bot', 
        'telegram',
        'TelegramBot'
      ];
      
      if (userData.username && botUsernamesToIgnore.includes(userData.username)) {
        console.log(`🚫 Username de bot oficial detectado (@${userData.username}) - não capturar lead`);
        return null;
      }

      const { from, chat, contact } = messageData;
      
      if (!from || !from.id) {
        console.log('⚠️ Mensagem sem informações do remetente, ignorando captura de lead');
        return null;
      }

      // Preparar dados do lead - extrair TODAS as informações possíveis
      const telegramId = from.id.toString();
      const username = from.username || null;
      const firstName = from.first_name || null;
      const lastName = from.last_name || null;
      
      // Tentar capturar telefone de várias fontes
      let phoneNumber = null;
      if (from.phone_number) {
        phoneNumber = from.phone_number;
      } else if (contact && contact.phone_number) {
        phoneNumber = contact.phone_number;
      } else if (messageData.contact && messageData.contact.phone_number) {
        phoneNumber = messageData.contact.phone_number;
      }
      
      // Determinar origem baseada no tipo de chat e bot
      let sourceGroup = `bot_${botUsername}`;
      if (chat) {
        if (chat.type === 'private') {
          sourceGroup = `bot_${botUsername}_private`;
        } else if (chat.type === 'group' || chat.type === 'supergroup') {
          // Usar título do grupo quando disponível, senão usar ID
          const groupIdentifier = chat.title ? chat.title.replace(/[^a-zA-Z0-9\s]/g, '').replace(/\s+/g, '_') : Math.abs(chat.id);
          sourceGroup = `bot_${botUsername}_group_${groupIdentifier}`;
        } else if (chat.type === 'channel') {
          // Usar título do canal quando disponível, senão usar ID
          const channelIdentifier = chat.title ? chat.title.replace(/[^a-zA-Z0-9\s]/g, '').replace(/\s+/g, '_') : Math.abs(chat.id);
          sourceGroup = `bot_${botUsername}_channel_${channelIdentifier}`;
        } else if (chat.type === 'callback') {
          sourceGroup = `bot_${botUsername}_callback`;
        } else if (chat.type === 'inline') {
          sourceGroup = `bot_${botUsername}_inline`;
        }
      }

      // Capturar informações extras específicas do tipo de interação
      let interactionDetails = {};
      if (messageData.reaction_added) {
        interactionDetails.reactions_added = messageData.reaction_added.map(r => r.emoji || 'custom').join('');
      }
      if (messageData.reaction_removed) {
        interactionDetails.reactions_removed = messageData.reaction_removed.map(r => r.emoji || 'custom').join('');
      }
      if (messageData.member_status) {
        interactionDetails.member_status = messageData.member_status;
        interactionDetails.old_status = messageData.old_status;
      }
      if (messageData.callback_data) {
        interactionDetails.callback_data = messageData.callback_data;
      }
      if (messageData.query) {
        interactionDetails.inline_query = messageData.query;
      }

      console.log(`🎯 Tentando capturar lead com TODAS as informações:`, {
        telegramId,
        username: username || 'N/A',
        firstName: firstName || 'N/A',
        lastName: lastName || 'N/A',
        phoneNumber: phoneNumber || 'N/A',
        sourceGroup,
        sourceType,
        botUsername,
        chatType: chat?.type || 'unknown',
        hasContact: !!contact,
        interactionDetails,
        additionalInfo: {
          isBot: from.is_bot || false,
          languageCode: from.language_code || 'N/A',
          isPremium: from.is_premium || false
        }
      });

      // Verificar se o lead já existe
      const existingLead = await prisma.lead.findFirst({
        where: {
          userId: userId,
          telegramId: telegramId,
          sourceGroup: sourceGroup
        }
      });

      if (existingLead) {
        // Atualizar última atividade E todas as informações que possam ter mudado
        const updatedLead = await prisma.lead.update({
          where: { id: existingLead.id },
          data: { 
            lastActivity: new Date(),
            // Atualizar dados se mudaram (priorizar novos dados se disponíveis)
            username: username || existingLead.username,
            firstName: firstName || existingLead.firstName,
            lastName: lastName || existingLead.lastName,
            phoneNumber: phoneNumber || existingLead.phoneNumber
          }
        });

        console.log(`🔄 Lead existente atualizado: ${telegramId} de ${sourceGroup} | Telefone: ${phoneNumber || 'N/A'}`);
        return { lead: updatedLead, isNew: false };
      }

      // Criar novo lead com TODAS as informações capturadas
      const newLead = await prisma.lead.create({
        data: {
          userId: userId,
          telegramId: telegramId,
          username: username,
          firstName: firstName,
          lastName: lastName,
          phoneNumber: phoneNumber,
          sourceGroup: sourceGroup,
          capturedAt: new Date(),
          lastActivity: new Date()
        }
      });

      console.log(`✅ NOVO LEAD CAPTURADO:`, {
        id: newLead.id.slice(-8),
        telegramId: newLead.telegramId,
        username: newLead.username || 'Sem username',
        nome: `${newLead.firstName || ''} ${newLead.lastName || ''}`.trim() || 'Nome não informado',
        telefone: newLead.phoneNumber || 'Não compartilhado',
        origem: newLead.sourceGroup
      });
      
      // Log da atividade
      let activityDescription = `Novo lead capturado: ${firstName || telegramId} via bot @${botUsername}`;
      
      // Adicionar detalhes específicos da interação
      if (sourceType === 'MESSAGE_REACTION' && interactionDetails.reactions_added) {
        activityDescription += ` (Reação: ${interactionDetails.reactions_added})`;
      } else if (sourceType === 'CHAT_MEMBER_UPDATE' && interactionDetails.member_status) {
        activityDescription += ` (Status: ${interactionDetails.member_status})`;
      } else if (sourceType === 'JOIN_REQUEST') {
        activityDescription += ` (Solicitação de entrada)`;
      } else if (sourceType === 'BOT_CALLBACK' && interactionDetails.callback_data) {
        activityDescription += ` (Botão: ${interactionDetails.callback_data})`;
      } else if (sourceType === 'BOT_INLINE' && interactionDetails.inline_query) {
        activityDescription += ` (Query: ${interactionDetails.inline_query})`;
      } else if (sourceType.includes('CHANNEL')) {
        activityDescription += ` (Interação em canal)`;
      }
      
      if (phoneNumber) {
        activityDescription += ` (Tel: ${phoneNumber})`;
      }

      await this.logLeadActivity(userId, {
        type: 'LEAD_CAPTURED',
        description: activityDescription,
        leadId: newLead.id,
        sourceBot: botUsername,
        sourceGroup: sourceGroup,
        interactionType: sourceType
      });

      return { lead: newLead, isNew: true };

    } catch (error) {
      console.error('❌ Erro ao capturar lead:', error);
      throw error;
    }
  }

  /**
   * Processar webhook de bot (quando bot recebe mensagem via API)
   * @param {string} botToken - Token do bot
   * @param {Object} update - Update do Telegram
   */
  async processWebhookUpdate(botToken, update) {
    try {
      // Buscar bot no banco de dados
      const bot = await prisma.bot.findUnique({
        where: { token: botToken }
      });

      if (!bot) {
        console.log('⚠️ Bot não encontrado para token:', botToken.substring(0, 10) + '...');
        return null;
      }

      console.log(`📨 Processando update para bot @${bot.username}:`, {
        updateId: update.update_id,
        hasMessage: !!update.message,
        hasEditedMessage: !!update.edited_message,
        hasChannelPost: !!update.channel_post,
        hasEditedChannelPost: !!update.edited_channel_post,
        hasCallbackQuery: !!update.callback_query,
        hasInlineQuery: !!update.inline_query,
        hasChatMember: !!update.chat_member,
        hasMyChatMember: !!update.my_chat_member,
        hasChatJoinRequest: !!update.chat_join_request,
        hasMessageReaction: !!update.message_reaction,
        hasMessageReactionCount: !!update.message_reaction_count
      });

      let result = null;

      // 1. MENSAGENS NORMAIS (de usuários)
      if (update.message) {
        console.log('📝 Processando mensagem normal');
        result = await this.captureLeadFromMessage(
          bot.userId, 
          bot.username, 
          update.message, 
          'BOT_MESSAGE'
        );
      }

      // 2. MENSAGENS EDITADAS
      else if (update.edited_message) {
        console.log('✏️ Processando mensagem editada');
        result = await this.captureLeadFromMessage(
          bot.userId, 
          bot.username, 
          update.edited_message, 
          'BOT_EDITED_MESSAGE'
        );
      }

      // 3. POSTS DE CANAL - APENAS se vier de um usuário (não do canal automático)
      else if (update.channel_post) {
        console.log('📢 Processando post de canal');
        
        // Verificar se é post de usuário ou post automático do canal
        if (update.channel_post.from && !update.channel_post.sender_chat) {
          console.log('👤 Post de usuário no canal - capturando lead');
          result = await this.captureLeadFromMessage(
            bot.userId, 
            bot.username, 
            update.channel_post, 
            'CHANNEL_POST'
          );
        } else {
          console.log('📢 Post automático de canal - não capturar lead');
        }
      }

      // 4. POSTS DE CANAL EDITADOS
      else if (update.edited_channel_post) {
        console.log('📝 Processando post de canal editado');
        
        if (update.edited_channel_post.from && !update.edited_channel_post.sender_chat) {
          console.log('👤 Post editado de usuário no canal - capturando lead');
          result = await this.captureLeadFromMessage(
            bot.userId, 
            bot.username, 
            update.edited_channel_post, 
            'CHANNEL_EDITED_POST'
          );
        } else {
          console.log('📢 Post editado automático de canal - não capturar lead');
        }
      }

      // 5. CALLBACK QUERIES (botões inline)
      else if (update.callback_query) {
        console.log('🔘 Processando callback query (botão pressionado)');
        result = await this.captureLeadFromCallback(
          bot.userId, 
          bot.username, 
          update.callback_query, 
          'BOT_CALLBACK'
        );
      }

      // 6. INLINE QUERIES
      else if (update.inline_query) {
        console.log('🔍 Processando inline query');
        result = await this.captureLeadFromInlineQuery(
          bot.userId, 
          bot.username, 
          update.inline_query, 
          'BOT_INLINE'
        );
      }

      // 7. MUDANÇAS DE MEMBROS (usuário entrou/saiu)
      else if (update.chat_member) {
        console.log('👥 Processando mudança de membro no chat');
        result = await this.captureLeadFromChatMemberUpdate(
          bot.userId, 
          bot.username, 
          update.chat_member, 
          'CHAT_MEMBER_UPDATE'
        );
      }

      // 8. MUDANÇAS DO BOT (bot foi adicionado/removido)
      else if (update.my_chat_member) {
        console.log('🤖 Processando mudança do bot no chat');
        result = await this.captureLeadFromChatMemberUpdate(
          bot.userId, 
          bot.username, 
          update.my_chat_member, 
          'BOT_CHAT_UPDATE'
        );
      }

      // 9. SOLICITAÇÕES DE ENTRADA EM GRUPO/CANAL
      else if (update.chat_join_request) {
        console.log('🚪 Processando solicitação de entrada');
        result = await this.captureLeadFromJoinRequest(
          bot.userId, 
          bot.username, 
          update.chat_join_request, 
          'JOIN_REQUEST'
        );
      }

      // 10. ⭐ REAÇÕES EM MENSAGENS (NOVIDADE!)
      else if (update.message_reaction) {
        console.log('👍 Processando reação em mensagem');
        
        // Verificar se a reação é de um usuário (não anônima)
        if (update.message_reaction.user && update.message_reaction.user.id) {
          console.log(`🎯 Reação de usuário: ${update.message_reaction.user.first_name || update.message_reaction.user.username || update.message_reaction.user.id}`);
          
          result = await this.captureLeadFromReaction(
            bot.userId, 
            bot.username, 
            update.message_reaction, 
            'MESSAGE_REACTION'
          );
        } else {
          console.log('👻 Reação anônima - não capturar lead');
        }
      }

      // 11. CONTAGEM DE REAÇÕES ATUALIZADAS (apenas para logs)
      else if (update.message_reaction_count) {
        console.log('📊 Processando atualização de contagem de reações');
        console.log('📊 Reações atualizadas:', update.message_reaction_count);
        // Não captura lead específico aqui, pois não identifica usuário individual
      }

      // Log do resultado
      if (result && result.lead) {
        console.log(`✅ Lead ${result.isNew ? 'CAPTURADO' : 'ATUALIZADO'}: ${result.lead.telegramId} | Origem: ${result.lead.sourceGroup}`);
      }

      return result;

    } catch (error) {
      console.error('❌ Erro ao processar webhook update:', error);
      throw error;
    }
  }

  /**
   * Capturar lead de interação em canal (posts, comments)
   */
  async captureLeadFromChannelInteraction(userId, botUsername, channelData, interactionType) {
    try {
      // Para posts de canal, o remetente pode estar no 'from' ou no 'sender_chat'
      const from = channelData.from || channelData.sender_chat;
      const chat = channelData.chat;
      
      if (!from || !from.id) {
        console.log('⚠️ Interação de canal sem informações do remetente');
        return null;
      }

      // Se é um canal que postou (não usuário individual), não capturar como lead
      if (channelData.sender_chat && !channelData.from) {
        console.log('📢 Post automático de canal, não capturando lead');
        return null;
      }

      return await this.captureLeadFromMessage(userId, botUsername, channelData, interactionType);
    } catch (error) {
      console.error('❌ Erro ao capturar lead de interação de canal:', error);
      return null;
    }
  }

  /**
   * Capturar lead de callback query (botão pressionado)
   */
  async captureLeadFromCallback(userId, botUsername, callbackData, sourceType = 'BOT_CALLBACK') {
    try {
      // Extrair dados do usuário do callback query
      const userData = callbackData.from;
      
      if (!userData || !userData.id) {
        console.log('❌ Callback sem dados do usuário - não capturar lead');
        return null;
      }

      // 🚫 FILTRO: NÃO capturar bots como leads
      if (userData.is_bot || userData.bot) {
        console.log(`🤖 Usuário é bot (${userData.username || userData.first_name || userData.id}) - não capturar lead`);
        return null;
      }

      // 🚫 FILTRO: bots oficiais do Telegram
      const botIdsToIgnore = ['1087968824', '136817688', '777000', '429000'];
      if (botIdsToIgnore.includes(userData.id.toString())) {
        console.log(`🚫 Bot oficial do Telegram detectado (${userData.username || userData.id}) - não capturar lead`);
        return null;
      }

      // 🚫 FILTRO ADICIONAL: usernames de bots conhecidos
      const botUsernamesToIgnore = [
        'GroupAnonymousBot',
        'Channel_Bot', 
        'telegram',
        'TelegramBot'
      ];
      
      if (userData.username && botUsernamesToIgnore.includes(userData.username)) {
        console.log(`🚫 Username de bot oficial detectado (@${userData.username}) - não capturar lead`);
        return null;
      }

      const { from, chat, contact } = callbackData;
      
      if (!from || !from.id) {
        console.log('⚠️ Callback sem informações do remetente, ignorando captura de lead');
        return null;
      }

      // Preparar dados do lead - extrair TODAS as informações possíveis
      const telegramId = from.id.toString();
      const username = from.username || null;
      const firstName = from.first_name || null;
      const lastName = from.last_name || null;
      
      // Tentar capturar telefone de várias fontes
      let phoneNumber = null;
      if (from.phone_number) {
        phoneNumber = from.phone_number;
      } else if (contact && contact.phone_number) {
        phoneNumber = contact.phone_number;
      } else if (callbackData.contact && callbackData.contact.phone_number) {
        phoneNumber = callbackData.contact.phone_number;
      }
      
      // Determinar origem baseada no tipo de chat e bot
      let sourceGroup = `bot_${botUsername}`;
      if (chat) {
        if (chat.type === 'private') {
          sourceGroup = `bot_${botUsername}_private`;
        } else if (chat.type === 'group' || chat.type === 'supergroup') {
          // Usar título do grupo quando disponível, senão usar ID
          const groupIdentifier = chat.title ? chat.title.replace(/[^a-zA-Z0-9\s]/g, '').replace(/\s+/g, '_') : Math.abs(chat.id);
          sourceGroup = `bot_${botUsername}_group_${groupIdentifier}`;
        } else if (chat.type === 'channel') {
          // Usar título do canal quando disponível, senão usar ID
          const channelIdentifier = chat.title ? chat.title.replace(/[^a-zA-Z0-9\s]/g, '').replace(/\s+/g, '_') : Math.abs(chat.id);
          sourceGroup = `bot_${botUsername}_channel_${channelIdentifier}`;
        } else if (chat.type === 'callback') {
          sourceGroup = `bot_${botUsername}_callback`;
        } else if (chat.type === 'inline') {
          sourceGroup = `bot_${botUsername}_inline`;
        }
      }

      // Capturar informações extras específicas do tipo de interação
      let interactionDetails = {};
      if (callbackData.reaction_added) {
        interactionDetails.reactions_added = callbackData.reaction_added.map(r => r.emoji || 'custom').join('');
      }
      if (callbackData.reaction_removed) {
        interactionDetails.reactions_removed = callbackData.reaction_removed.map(r => r.emoji || 'custom').join('');
      }
      if (callbackData.member_status) {
        interactionDetails.member_status = callbackData.member_status;
        interactionDetails.old_status = callbackData.old_status;
      }
      if (callbackData.callback_data) {
        interactionDetails.callback_data = callbackData.callback_data;
      }
      if (callbackData.query) {
        interactionDetails.inline_query = callbackData.query;
      }

      console.log(`🎯 Tentando capturar lead com TODAS as informações:`, {
        telegramId,
        username: username || 'N/A',
        firstName: firstName || 'N/A',
        lastName: lastName || 'N/A',
        phoneNumber: phoneNumber || 'N/A',
        sourceGroup,
        sourceType,
        botUsername,
        chatType: chat?.type || 'unknown',
        hasContact: !!contact,
        interactionDetails,
        additionalInfo: {
          isBot: from.is_bot || false,
          languageCode: from.language_code || 'N/A',
          isPremium: from.is_premium || false
        }
      });

      // Verificar se o lead já existe
      const existingLead = await prisma.lead.findFirst({
        where: {
          userId: userId,
          telegramId: telegramId,
          sourceGroup: sourceGroup
        }
      });

      if (existingLead) {
        // Atualizar última atividade E todas as informações que possam ter mudado
        const updatedLead = await prisma.lead.update({
          where: { id: existingLead.id },
          data: { 
            lastActivity: new Date(),
            // Atualizar dados se mudaram (priorizar novos dados se disponíveis)
            username: username || existingLead.username,
            firstName: firstName || existingLead.firstName,
            lastName: lastName || existingLead.lastName,
            phoneNumber: phoneNumber || existingLead.phoneNumber
          }
        });

        console.log(`🔄 Lead existente atualizado: ${telegramId} de ${sourceGroup} | Telefone: ${phoneNumber || 'N/A'}`);
        return { lead: updatedLead, isNew: false };
      }

      // Criar novo lead com TODAS as informações capturadas
      const newLead = await prisma.lead.create({
        data: {
          userId: userId,
          telegramId: telegramId,
          username: username,
          firstName: firstName,
          lastName: lastName,
          phoneNumber: phoneNumber,
          sourceGroup: sourceGroup,
          capturedAt: new Date(),
          lastActivity: new Date()
        }
      });

      console.log(`✅ NOVO LEAD CAPTURADO:`, {
        id: newLead.id.slice(-8),
        telegramId: newLead.telegramId,
        username: newLead.username || 'Sem username',
        nome: `${newLead.firstName || ''} ${newLead.lastName || ''}`.trim() || 'Nome não informado',
        telefone: newLead.phoneNumber || 'Não compartilhado',
        origem: newLead.sourceGroup
      });
      
      // Log da atividade
      let activityDescription = `Novo lead capturado: ${firstName || telegramId} via bot @${botUsername}`;
      
      // Adicionar detalhes específicos da interação
      if (sourceType === 'MESSAGE_REACTION' && interactionDetails.reactions_added) {
        activityDescription += ` (Reação: ${interactionDetails.reactions_added})`;
      } else if (sourceType === 'CHAT_MEMBER_UPDATE' && interactionDetails.member_status) {
        activityDescription += ` (Status: ${interactionDetails.member_status})`;
      } else if (sourceType === 'JOIN_REQUEST') {
        activityDescription += ` (Solicitação de entrada)`;
      } else if (sourceType === 'BOT_CALLBACK' && interactionDetails.callback_data) {
        activityDescription += ` (Botão: ${interactionDetails.callback_data})`;
      } else if (sourceType === 'BOT_INLINE' && interactionDetails.inline_query) {
        activityDescription += ` (Query: ${interactionDetails.inline_query})`;
      } else if (sourceType.includes('CHANNEL')) {
        activityDescription += ` (Interação em canal)`;
      }
      
      if (phoneNumber) {
        activityDescription += ` (Tel: ${phoneNumber})`;
      }

      await this.logLeadActivity(userId, {
        type: 'LEAD_CAPTURED',
        description: activityDescription,
        leadId: newLead.id,
        sourceBot: botUsername,
        sourceGroup: sourceGroup,
        interactionType: sourceType
      });

      return { lead: newLead, isNew: true };

    } catch (error) {
      console.error('❌ Erro ao capturar lead de callback:', error);
      return null;
    }
  }

  /**
   * Capturar lead de inline query
   */
  async captureLeadFromInlineQuery(userId, botUsername, inlineData, sourceType = 'BOT_INLINE') {
    try {
      // Extrair dados do usuário da inline query
      const userData = inlineData.from;
      
      if (!userData || !userData.id) {
        console.log('❌ Inline query sem dados do usuário - não capturar lead');
        return null;
      }

      // 🚫 FILTRO: NÃO capturar bots como leads
      if (userData.is_bot || userData.bot) {
        console.log(`🤖 Usuário é bot (${userData.username || userData.first_name || userData.id}) - não capturar lead`);
        return null;
      }

      // 🚫 FILTRO: bots oficiais do Telegram
      const botIdsToIgnore = ['1087968824', '136817688', '777000', '429000'];
      if (botIdsToIgnore.includes(userData.id.toString())) {
        console.log(`🚫 Bot oficial do Telegram detectado (${userData.username || userData.id}) - não capturar lead`);
        return null;
      }

      // 🚫 FILTRO ADICIONAL: usernames de bots conhecidos
      const botUsernamesToIgnore = [
        'GroupAnonymousBot',
        'Channel_Bot', 
        'telegram',
        'TelegramBot'
      ];
      
      if (userData.username && botUsernamesToIgnore.includes(userData.username)) {
        console.log(`🚫 Username de bot oficial detectado (@${userData.username}) - não capturar lead`);
        return null;
      }

      const { from, chat, contact } = inlineData;
      
      if (!from || !from.id) {
        console.log('⚠️ Inline query sem informações do remetente, ignorando captura de lead');
        return null;
      }

      // Preparar dados do lead - extrair TODAS as informações possíveis
      const telegramId = from.id.toString();
      const username = from.username || null;
      const firstName = from.first_name || null;
      const lastName = from.last_name || null;
      
      // Tentar capturar telefone de várias fontes
      let phoneNumber = null;
      if (from.phone_number) {
        phoneNumber = from.phone_number;
      } else if (contact && contact.phone_number) {
        phoneNumber = contact.phone_number;
      } else if (inlineData.contact && inlineData.contact.phone_number) {
        phoneNumber = inlineData.contact.phone_number;
      }
      
      // Determinar origem baseada no tipo de chat e bot
      let sourceGroup = `bot_${botUsername}`;
      if (chat) {
        if (chat.type === 'private') {
          sourceGroup = `bot_${botUsername}_private`;
        } else if (chat.type === 'group' || chat.type === 'supergroup') {
          // Usar título do grupo quando disponível, senão usar ID
          const groupIdentifier = chat.title ? chat.title.replace(/[^a-zA-Z0-9\s]/g, '').replace(/\s+/g, '_') : Math.abs(chat.id);
          sourceGroup = `bot_${botUsername}_group_${groupIdentifier}`;
        } else if (chat.type === 'channel') {
          // Usar título do canal quando disponível, senão usar ID
          const channelIdentifier = chat.title ? chat.title.replace(/[^a-zA-Z0-9\s]/g, '').replace(/\s+/g, '_') : Math.abs(chat.id);
          sourceGroup = `bot_${botUsername}_channel_${channelIdentifier}`;
        } else if (chat.type === 'callback') {
          sourceGroup = `bot_${botUsername}_callback`;
        } else if (chat.type === 'inline') {
          sourceGroup = `bot_${botUsername}_inline`;
        }
      }

      // Capturar informações extras específicas do tipo de interação
      let interactionDetails = {};
      if (inlineData.reaction_added) {
        interactionDetails.reactions_added = inlineData.reaction_added.map(r => r.emoji || 'custom').join('');
      }
      if (inlineData.reaction_removed) {
        interactionDetails.reactions_removed = inlineData.reaction_removed.map(r => r.emoji || 'custom').join('');
      }
      if (inlineData.member_status) {
        interactionDetails.member_status = inlineData.member_status;
        interactionDetails.old_status = inlineData.old_status;
      }
      if (inlineData.callback_data) {
        interactionDetails.callback_data = inlineData.callback_data;
      }
      if (inlineData.query) {
        interactionDetails.inline_query = inlineData.query;
      }

      console.log(`🎯 Tentando capturar lead com TODAS as informações:`, {
        telegramId,
        username: username || 'N/A',
        firstName: firstName || 'N/A',
        lastName: lastName || 'N/A',
        phoneNumber: phoneNumber || 'N/A',
        sourceGroup,
        sourceType,
        botUsername,
        chatType: chat?.type || 'unknown',
        hasContact: !!contact,
        interactionDetails,
        additionalInfo: {
          isBot: from.is_bot || false,
          languageCode: from.language_code || 'N/A',
          isPremium: from.is_premium || false
        }
      });

      // Verificar se o lead já existe
      const existingLead = await prisma.lead.findFirst({
        where: {
          userId: userId,
          telegramId: telegramId,
          sourceGroup: sourceGroup
        }
      });

      if (existingLead) {
        // Atualizar última atividade E todas as informações que possam ter mudado
        const updatedLead = await prisma.lead.update({
          where: { id: existingLead.id },
          data: { 
            lastActivity: new Date(),
            // Atualizar dados se mudaram (priorizar novos dados se disponíveis)
            username: username || existingLead.username,
            firstName: firstName || existingLead.firstName,
            lastName: lastName || existingLead.lastName,
            phoneNumber: phoneNumber || existingLead.phoneNumber
          }
        });

        console.log(`🔄 Lead existente atualizado: ${telegramId} de ${sourceGroup} | Telefone: ${phoneNumber || 'N/A'}`);
        return { lead: updatedLead, isNew: false };
      }

      // Criar novo lead com TODAS as informações capturadas
      const newLead = await prisma.lead.create({
        data: {
          userId: userId,
          telegramId: telegramId,
          username: username,
          firstName: firstName,
          lastName: lastName,
          phoneNumber: phoneNumber,
          sourceGroup: sourceGroup,
          capturedAt: new Date(),
          lastActivity: new Date()
        }
      });

      console.log(`✅ NOVO LEAD CAPTURADO:`, {
        id: newLead.id.slice(-8),
        telegramId: newLead.telegramId,
        username: newLead.username || 'Sem username',
        nome: `${newLead.firstName || ''} ${newLead.lastName || ''}`.trim() || 'Nome não informado',
        telefone: newLead.phoneNumber || 'Não compartilhado',
        origem: newLead.sourceGroup
      });
      
      // Log da atividade
      let activityDescription = `Novo lead capturado: ${firstName || telegramId} via bot @${botUsername}`;
      
      // Adicionar detalhes específicos da interação
      if (sourceType === 'MESSAGE_REACTION' && interactionDetails.reactions_added) {
        activityDescription += ` (Reação: ${interactionDetails.reactions_added})`;
      } else if (sourceType === 'CHAT_MEMBER_UPDATE' && interactionDetails.member_status) {
        activityDescription += ` (Status: ${interactionDetails.member_status})`;
      } else if (sourceType === 'JOIN_REQUEST') {
        activityDescription += ` (Solicitação de entrada)`;
      } else if (sourceType === 'BOT_CALLBACK' && interactionDetails.callback_data) {
        activityDescription += ` (Botão: ${interactionDetails.callback_data})`;
      } else if (sourceType === 'BOT_INLINE' && interactionDetails.inline_query) {
        activityDescription += ` (Query: ${interactionDetails.inline_query})`;
      } else if (sourceType.includes('CHANNEL')) {
        activityDescription += ` (Interação em canal)`;
      }
      
      if (phoneNumber) {
        activityDescription += ` (Tel: ${phoneNumber})`;
      }

      await this.logLeadActivity(userId, {
        type: 'LEAD_CAPTURED',
        description: activityDescription,
        leadId: newLead.id,
        sourceBot: botUsername,
        sourceGroup: sourceGroup,
        interactionType: sourceType
      });

      return { lead: newLead, isNew: true };

    } catch (error) {
      console.error('❌ Erro ao capturar lead de inline query:', error);
      return null;
    }
  }

  /**
   * Capturar lead de mudança de membro (join/leave)
   */
  async captureLeadFromChatMemberUpdate(userId, botUsername, memberData, interactionType) {
    try {
      // Extrair informações do usuário que teve status alterado
      const user = memberData.new_chat_member ? memberData.new_chat_member.user : memberData.from;
      const chat = memberData.chat;
      
      if (!user || !user.id) {
        console.log('⚠️ Atualização de membro sem informações do usuário');
        return null;
      }

      const fakeMessage = {
        from: user,
        chat: chat,
        member_status: memberData.new_chat_member ? memberData.new_chat_member.status : 'unknown',
        old_status: memberData.old_chat_member ? memberData.old_chat_member.status : null
      };

      console.log(`👥 Usuário ${user.first_name || user.username || user.id} - Status: ${fakeMessage.member_status}`);

      return await this.captureLeadFromMessage(userId, botUsername, fakeMessage, interactionType);
    } catch (error) {
      console.error('❌ Erro ao capturar lead de atualização de membro:', error);
      return null;
    }
  }

  /**
   * Capturar lead de solicitação de entrada
   */
  async captureLeadFromJoinRequest(userId, botUsername, joinData, interactionType) {
    try {
      const user = joinData.from;
      const chat = joinData.chat;
      
      if (!user || !user.id) {
        console.log('⚠️ Solicitação de entrada sem informações do usuário');
        return null;
      }

      const fakeMessage = {
        from: user,
        chat: chat,
        bio: joinData.bio || null,
        invite_link: joinData.invite_link || null
      };

      console.log(`🚪 Solicitação de entrada: ${user.first_name || user.username || user.id} no ${chat.title || chat.id}`);

      return await this.captureLeadFromMessage(userId, botUsername, fakeMessage, interactionType);
    } catch (error) {
      console.error('❌ Erro ao capturar lead de solicitação de entrada:', error);
      return null;
    }
  }

  /**
   * 🌟 NOVA FUNCIONALIDADE: Capturar lead de REAÇÕES
   */
  async captureLeadFromReaction(userId, botUsername, reactionData, sourceType = 'MESSAGE_REACTION') {
    try {
      // Extrair dados do usuário que reagiu
      const userData = reactionData.user;
      
      if (!userData || !userData.id) {
        console.log('❌ Reação sem dados do usuário - não capturar lead');
        return null;
      }

      // 🚫 FILTRO: NÃO capturar bots como leads
      if (userData.is_bot || userData.bot) {
        console.log(`🤖 Usuário é bot (${userData.username || userData.first_name || userData.id}) - não capturar lead`);
        return null;
      }

      // 🚫 FILTRO: bots oficiais do Telegram
      const botIdsToIgnore = ['1087968824', '136817688', '777000', '429000'];
      if (botIdsToIgnore.includes(userData.id.toString())) {
        console.log(`🚫 Bot oficial do Telegram detectado (${userData.username || userData.id}) - não capturar lead`);
        return null;
      }

      // Extrair informações da reação
      const oldReaction = reactionData.old_reaction || [];
      const newReaction = reactionData.new_reaction || [];
      
      const fakeMessage = {
        from: userData,
        chat: reactionData.chat,
        message_id: reactionData.message_id,
        reaction_added: newReaction.filter(r => !oldReaction.some(o => o.emoji === r.emoji || o.custom_emoji_id === r.custom_emoji_id)),
        reaction_removed: oldReaction.filter(r => !newReaction.some(n => n.emoji === r.emoji || n.custom_emoji_id === r.custom_emoji_id)),
        all_reactions: newReaction
      };

      const addedEmojis = fakeMessage.reaction_added.map(r => r.emoji || '🎭').join('');
      const removedEmojis = fakeMessage.reaction_removed.map(r => r.emoji || '🎭').join('');
      
      console.log(`👍 REAÇÃO: ${userData.first_name || userData.username || userData.id} | Adicionou: ${addedEmojis || 'nenhuma'} | Removeu: ${removedEmojis || 'nenhuma'}`);

      return await this.captureLeadFromMessage(userId, botUsername, fakeMessage, sourceType);
    } catch (error) {
      console.error('❌ Erro ao capturar lead de reação:', error);
      return null;
    }
  }

  /**
   * Configurar webhook para bot
   * @param {string} botToken - Token do bot
   * @param {string} webhookUrl - URL do webhook
   */
  async setupBotWebhook(botToken, webhookUrl) {
    try {
      const axios = require('axios');
      
      const response = await axios.post(`https://api.telegram.org/bot${botToken}/setWebhook`, {
        url: webhookUrl,
        allowed_updates: [
          'message',
          'edited_message', 
          'channel_post',
          'edited_channel_post',
          'callback_query',
          'inline_query',
          'chat_member',
          'my_chat_member',
          'chat_join_request',
          'message_reaction',      // ⭐ REAÇÕES!
          'message_reaction_count' // ⭐ CONTAGEM DE REAÇÕES!
        ],
        drop_pending_updates: true // Limpar updates pendentes
      });

      if (response.data.ok) {
        console.log(`✅ Webhook configurado para bot: ${webhookUrl}`);
        
        // Atualizar status do bot no banco
        await prisma.bot.updateMany({
          where: { token: botToken },
          data: { 
            status: 'ONLINE',
            lastActivity: new Date(),
            errorMessage: null
          }
        });

        return { success: true, message: 'Webhook configurado com sucesso' };
      } else {
        throw new Error(response.data.description || 'Erro ao configurar webhook');
      }
    } catch (error) {
      console.error('❌ Erro ao configurar webhook:', error);
      
      // Atualizar status de erro no bot
      await prisma.bot.updateMany({
        where: { token: botToken },
        data: { 
          status: 'ERROR',
          errorMessage: error.message,
          lastActivity: new Date()
        }
      });

      throw error;
    }
  }

  /**
   * Remover webhook de bot
   * @param {string} botToken - Token do bot
   */
  async removeBotWebhook(botToken) {
    try {
      const axios = require('axios');
      
      const response = await axios.post(`https://api.telegram.org/bot${botToken}/deleteWebhook`);

      if (response.data.ok) {
        console.log(`✅ Webhook removido do bot`);
        
        await prisma.bot.updateMany({
          where: { token: botToken },
          data: { 
            status: 'OFFLINE',
            lastActivity: new Date()
          }
        });

        return { success: true, message: 'Webhook removido com sucesso' };
      } else {
        throw new Error(response.data.description || 'Erro ao remover webhook');
      }
    } catch (error) {
      console.error('❌ Erro ao remover webhook:', error);
      throw error;
    }
  }

  /**
   * Obter estatísticas de leads por bot
   * @param {string} userId - ID do usuário
   */
  async getLeadStatsByBot(userId) {
    try {
      const stats = await prisma.lead.groupBy({
        by: ['sourceGroup'],
        where: { 
          userId: userId,
          sourceGroup: {
            startsWith: 'bot_'
          }
        },
        _count: { sourceGroup: true },
        _max: { capturedAt: true },
        orderBy: {
          _count: {
            sourceGroup: 'desc'
          }
        }
      });

      // Buscar todos os bots do usuário para mapear nomes
      const userBots = await prisma.bot.findMany({
        where: { userId: userId },
        select: { username: true, name: true }
      });

      // Criar mapeamento de username -> nome do bot
      const botNameMap = {};
      userBots.forEach(bot => {
        if (bot.username) {
          botNameMap[bot.username] = bot.name || bot.username;
        }
      });

      console.log('📊 Debug estatísticas:');
      console.log('📊 Stats encontradas:', stats.map(s => s.sourceGroup));
      console.log('📊 Bot name map:', botNameMap);

      // Função para formatar origem de forma limpa (igual ao leads.js)
      const formatSourceForStats = (sourceGroup) => {
        try {
          const parts = sourceGroup.split('_');
          if (parts.length < 2) return { name: sourceGroup, type: 'Bot', icon: '🤖' };

          const botUsername = parts[1];
          const botName = botNameMap[botUsername] || botUsername || 'Bot Não Identificado';
          
          console.log(`📊 Formatando: ${sourceGroup} -> botUsername: ${botUsername} -> botName: ${botName}`);
          
          if (sourceGroup.includes('_private')) {
            // Para conversa privada, mostrar apenas o bot
            return { name: botName, type: 'Bot', icon: '🤖' };
          } else if (sourceGroup.includes('_group_')) {
            // Para grupos, mostrar apenas o nome do grupo
            const groupIdentifier = parts.slice(3).join('_');
            let groupDisplay;
            if (/^\d+$/.test(groupIdentifier)) {
              groupDisplay = `Grupo ${groupIdentifier}`;
            } else {
              groupDisplay = groupIdentifier.replace(/_/g, ' ');
            }
            return { name: groupDisplay, type: 'Grupo', icon: '👥' };
          } else if (sourceGroup.includes('_channel_')) {
            // Para canais, mostrar apenas o nome do canal
            const channelIdentifier = parts.slice(3).join('_');
            let channelDisplay;
            if (/^\d+$/.test(channelIdentifier)) {
              channelDisplay = `Canal ${channelIdentifier}`;
            } else {
              channelDisplay = channelIdentifier.replace(/_/g, ' ');
            }
            return { name: channelDisplay, type: 'Canal', icon: '📢' };
          } else if (sourceGroup.includes('_callback')) {
            // Para botões, mostrar apenas o bot
            return { name: botName, type: 'Bot', icon: '🔘' };
          } else if (sourceGroup.includes('_inline')) {
            // Para inline, mostrar apenas o bot
            return { name: botName, type: 'Bot', icon: '🔍' };
          } else {
            // Fallback para bot
            return { name: botName, type: 'Bot', icon: '🤖' };
          }
        } catch (error) {
          console.error('Erro ao formatar sourceGroup para stats:', error);
          return { name: sourceGroup, type: 'Bot', icon: '🤖' };
        }
      };

      const formattedStats = stats.map(stat => {
        const formatted = formatSourceForStats(stat.sourceGroup);
        
        return {
          name: formatted.name,
          type: formatted.type,
          icon: formatted.icon,
          sourceGroup: stat.sourceGroup,
          count: stat._count.sourceGroup,
          lastCapture: stat._max.capturedAt
        };
      });

      console.log('📊 Stats formatadas:', formattedStats);

      // Agrupar por tipo para melhor organização
      const groupedStats = {
        'Grupo': formattedStats.filter(s => s.type === 'Grupo'),
        'Canal': formattedStats.filter(s => s.type === 'Canal'),
        'Bot': formattedStats.filter(s => s.type === 'Bot')
      };

      // Retornar array organizado por tipo
      const organizedStats = [];
      
      ['Grupo', 'Canal', 'Bot'].forEach(type => {
        if (groupedStats[type].length > 0) {
          organizedStats.push(...groupedStats[type]);
        }
      });

      return organizedStats;
    } catch (error) {
      console.error('❌ Erro ao obter estatísticas de leads:', error);
      throw error;
    }
  }

  /**
   * Log de atividade de lead
   */
  async logLeadActivity(userId, activityData) {
    try {
      await prisma.activity.create({
        data: {
          userId: userId,
          type: activityData.type,
          description: activityData.description,
          createdAt: new Date()
        }
      });
    } catch (error) {
      console.error('❌ Erro ao registrar atividade:', error);
    }
  }
}

module.exports = new LeadCaptureService(); 