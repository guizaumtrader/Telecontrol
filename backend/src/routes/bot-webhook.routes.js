const express = require('express');
const authMiddleware = require('../middleware/auth');
const leadCaptureService = require('../services/leadCapture.service');
const flowExecutionService = require('../services/flowExecution.service');
const welcomeService = require('../services/welcome.service');
const { PrismaClient } = require('@prisma/client');

const router = express.Router();
const prisma = new PrismaClient();

// Middleware de log para webhooks
const webhookLogger = (req, res, next) => {
  const timestamp = new Date().toISOString();
  console.log(`📨 [${timestamp}] Webhook recebido: ${req.method} ${req.path}`);
  console.log(`📨 Headers:`, Object.keys(req.headers));
  next();
};

// Teste de webhook (endpoint público para testar se está funcionando)
router.get('/test', (req, res) => {
  res.json({
    success: true,
    message: 'Sistema de webhook para bots está funcionando',
    timestamp: new Date().toISOString(),
    baseUrl: process.env.WEBHOOK_BASE_URL || 'http://localhost:3000',
    endpoints: {
      webhook: '/api/bot-webhook/webhook/:botToken',
      setup: '/api/bot-webhook/setup/:botId',
      remove: '/api/bot-webhook/setup/:botId (DELETE)',
      setupAll: '/api/bot-webhook/setup-all',
      stats: '/api/bot-webhook/leads-stats',
      info: '/api/bot-webhook/info/:botId'
    }
  });
});

// Webhook endpoint para receber updates dos bots
// Esta rota NÃO usa auth middleware pois é chamada pelo Telegram
router.post('/webhook/:botToken', webhookLogger, async (req, res) => {
  try {
    const { botToken } = req.params;
    const update = req.body;

    console.log(`📨 WEBHOOK RECEBIDO:`, {
      botToken: botToken.substring(0, 10) + '...',
      updateId: update.update_id,
      timestamp: new Date().toISOString(),
      updateTypes: {
        message: !!update.message,
        edited_message: !!update.edited_message,
        channel_post: !!update.channel_post,
        edited_channel_post: !!update.edited_channel_post,
        callback_query: !!update.callback_query,
        inline_query: !!update.inline_query,
        chat_member: !!update.chat_member,
        my_chat_member: !!update.my_chat_member,
        chat_join_request: !!update.chat_join_request,
        message_reaction: !!update.message_reaction,
        message_reaction_count: !!update.message_reaction_count
      },
      updateContent: JSON.stringify(update, null, 2)
    });

    // Processar update e capturar lead se aplicável
    const result = await leadCaptureService.processWebhookUpdate(botToken, update);

    if (result && result.lead) {
      console.log(`✅ Lead ${result.isNew ? 'capturado' : 'atualizado'}: ${result.lead.telegramId}`);
    } else {
      console.log(`ℹ️ Update processado mas sem captura de lead`);
    }

    // NOVO: Processar mensagem para execução de fluxos
    try {
      console.log(`🎯 Verificando se há fluxos para executar...`);
      
      let flowResult = null;
      
      // Processar callback de botões
      if (update.callback_query) {
        console.log(`🔘 === CALLBACK DETECTADO NO WEBHOOK ===`);
        console.log(`🔘 Bot Token: ${botToken.substring(0, 10)}...`);
        console.log(`🔘 Callback Data: ${update.callback_query.data}`);
        console.log(`🔘 User ID: ${update.callback_query.from.id}`);
        console.log(`🔘 Chat ID: ${update.callback_query.message.chat.id}`);
        flowResult = await flowExecutionService.processCallbackQuery(botToken, update.callback_query);
      }
      // Processar mensagens normais
      else if (update.message || update.edited_message) {
        console.log(`💬 Processando mensagem para fluxo`);
        flowResult = await flowExecutionService.processMessageForFlow(botToken, update);
      }
      
      if (flowResult) {
        console.log(`✅ Fluxo executado com sucesso:`, {
          type: flowResult.type,
          messageId: flowResult.messageId
        });
      } else {
        console.log(`ℹ️ Nenhum fluxo executado para esta mensagem`);
      }
    } catch (flowError) {
      console.error('❌ Erro ao executar fluxo:', flowError);
      // Não falhar o webhook por erro de fluxo
    }

    // NOVO: Processar pedidos de entrada (chat_join_request)
    try {
      if (update.chat_join_request) {
        console.log(`🚪 === PEDIDO DE ENTRADA DETECTADO ===`);
        console.log(`🚪 Bot Token: ${botToken.substring(0, 10)}...`);
        console.log(`🚪 Chat ID: ${update.chat_join_request.chat.id}`);
        console.log(`🚪 User ID: ${update.chat_join_request.from.id}`);
        console.log(`🚪 Username: @${update.chat_join_request.from.username}`);
        console.log(`🚪 Invite Link: ${update.chat_join_request.invite_link?.invite_link || 'N/A'}`);

        // Buscar bot pelo token
        const bot = await prisma.bot.findFirst({
          where: {
            token: botToken
          }
        });

        if (!bot) {
          console.log(`⚠️ Bot não encontrado para token: ${botToken.substring(0, 10)}...`);
          return;
        }

        // Buscar configuração de boas-vindas para este bot e grupo
        const config = await prisma.welcomeConfig.findFirst({
          where: {
            botId: bot.id,
            groupId: update.chat_join_request.chat.id.toString(),
            isActive: true
          },
          include: {
            bot: {
              select: {
                id: true,
                name: true,
                username: true,
                token: true
              }
            }
          }
        });

        if (config) {
          console.log(`✅ Configuração de boas-vindas encontrada: ${config.name}`);
          
          // Se veio de um link de convite, verificar se é um dos nossos
          if (update.chat_join_request.invite_link?.invite_link) {
            const inviteId = update.chat_join_request.invite_link.invite_link.split('/').pop();
            
            const invite = await prisma.welcomeInvite.findFirst({
              where: {
                token: inviteId,
                configId: config.id,
                isUsed: false,
                expiresAt: {
                  gt: new Date()
                }
              }
            });

            if (invite) {
              // Marcar como usado
              await prisma.welcomeInvite.update({
                where: { id: invite.id },
                data: { 
                  isUsed: true,
                  usedAt: new Date(),
                  usedBy: update.chat_join_request.from.id.toString()
                }
              });

              console.log(`✅ Convite do Telegram usado: ${inviteId} por usuário ${update.chat_join_request.from.id}`);
            } else {
              console.log(`⚠️ Convite do Telegram inválido ou expirado: ${inviteId}`);
            }
          }

          // Usar o novo método que integra aceitação automática e execução de fluxo
          if (config.autoAccept) {
            const result = await welcomeService.processMemberJoinWithFlow(
              config,
              update.chat_join_request.from.id,
              update.chat_join_request.from.username,
              update.chat_join_request.from.first_name,
              update.chat_join_request.from.last_name
            );
            
            if (result.success) {
              console.log(`✅ Processamento de boas-vindas concluído para usuário ${update.chat_join_request.from.id}`);
              if (result.flowExecuted) {
                console.log(`🚀 Fluxo executado com sucesso`);
              } else if (result.welcomeMessageSent) {
                console.log(`📤 Mensagem de boas-vindas enviada`);
              }
            } else {
              console.log(`❌ Erro no processamento: ${result.error}`);
            }
          } else {
            console.log(`⚠️ Aceitação automática desabilitada para o grupo`);
          }
        } else if (config.welcomeMessage) {
                // Se não há fluxo configurado, enviar mensagem de boas-vindas tradicional
                const welcomeResult = await welcomeService.sendWelcomeMessage(
                  config, 
                  update.chat_join_request.from.id,
                  update.chat_join_request.from.username,
                  update.chat_join_request.from.first_name,
                  update.chat_join_request.from.last_name
                );
                
                if (welcomeResult.success) {
                  console.log(`✅ Mensagem de boas-vindas enviada para ${update.chat_join_request.from.id}`);
                } else {
                  console.log(`⚠️ Falha ao enviar boas-vindas: ${welcomeResult.error}`);
                }
              }
          } else {
            console.log(`⚠️ Aceitação automática desabilitada para o grupo ${config.groupName}`);
          }
        } else {
          console.log(`⚠️ Nenhuma configuração de boas-vindas encontrada para bot ${bot.id} e grupo ${update.chat_join_request.chat.id}`);
        }
      }
    } catch (welcomeError) {
      console.error('❌ Erro ao processar pedido de entrada:', welcomeError);
      // Não falhar o webhook por erro de boas-vindas
    }

    // Sempre responder com OK para o Telegram
    res.status(200).json({ ok: true });

  } catch (error) {
    console.error('❌ Erro ao processar webhook:', error);
    // Mesmo com erro, responder OK para evitar reenvios do Telegram
    res.status(200).json({ ok: true, error: error.message });
  }
});

// Rotas protegidas para gerenciar webhooks
router.use(authMiddleware);

// Configurar webhook para um bot específico
router.post('/setup/:botId', async (req, res) => {
  try {
    const { botId } = req.params;
    const userId = req.user.id;

    // Buscar bot do usuário
    const bot = await prisma.bot.findFirst({
      where: {
        id: botId,
        userId: userId
      }
    });

    if (!bot) {
      return res.status(404).json({
        success: false,
        message: 'Bot não encontrado'
      });
    }

    if (!bot.token) {
      return res.status(400).json({
        success: false,
        message: 'Bot não possui token configurado'
      });
    }

    // Construir URL do webhook
    const baseUrl = process.env.WEBHOOK_BASE_URL || req.get('origin') || `http://localhost:${process.env.PORT || 3000}`;
    const webhookUrl = `${baseUrl}/api/bot-webhook/webhook/${bot.token}`;

    console.log(`🔧 Configurando webhook para @${bot.username}: ${webhookUrl}`);

    // Configurar webhook via serviço
    const result = await leadCaptureService.setupBotWebhook(bot.token, webhookUrl);

    res.json({
      success: true,
      message: `Webhook configurado para @${bot.username}`,
      webhookUrl: webhookUrl,
      bot: {
        id: bot.id,
        username: bot.username,
        name: bot.name
      }
    });

  } catch (error) {
    console.error('❌ Erro ao configurar webhook:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Erro ao configurar webhook'
    });
  }
});

// Remover webhook de um bot específico
router.delete('/setup/:botId', async (req, res) => {
  try {
    const { botId } = req.params;
    const userId = req.user.id;

    // Buscar bot do usuário
    const bot = await prisma.bot.findFirst({
      where: {
        id: botId,
        userId: userId
      }
    });

    if (!bot) {
      return res.status(404).json({
        success: false,
        message: 'Bot não encontrado'
      });
    }

    if (!bot.token) {
      return res.status(400).json({
        success: false,
        message: 'Bot não possui token configurado'
      });
    }

    console.log(`🗑️ Removendo webhook do @${bot.username}`);

    // Remover webhook via serviço
    const result = await leadCaptureService.removeBotWebhook(bot.token);

    res.json({
      success: true,
      message: `Webhook removido do @${bot.username}`,
      bot: {
        id: bot.id,
        username: bot.username,
        name: bot.name
      }
    });

  } catch (error) {
    console.error('❌ Erro ao remover webhook:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Erro ao remover webhook'
    });
  }
});

// Configurar webhooks para todos os bots ativos do usuário
router.post('/setup-all', async (req, res) => {
  try {
    const userId = req.user.id;

    // Buscar todos os bots com token do usuário
    const bots = await prisma.bot.findMany({
      where: {
        userId: userId,
        isActive: true,
        token: {
          not: null
        }
      }
    });

    if (bots.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Nenhum bot com token encontrado'
      });
    }

    const results = [];
    const baseUrl = process.env.WEBHOOK_BASE_URL || req.get('origin') || `http://localhost:${process.env.PORT || 3000}`;

    // Configurar webhook para cada bot
    for (const bot of bots) {
      try {
        const webhookUrl = `${baseUrl}/api/bot-webhook/webhook/${bot.token}`;
        
        const result = await leadCaptureService.setupBotWebhook(bot.token, webhookUrl);
        
        results.push({
          bot: `@${bot.username}`,
          success: true,
          webhookUrl: webhookUrl
        });

        console.log(`✅ Webhook configurado para @${bot.username}`);

      } catch (error) {
        results.push({
          bot: `@${bot.username}`,
          success: false,
          error: error.message
        });

        console.error(`❌ Erro ao configurar webhook para @${bot.username}:`, error.message);
      }
    }

    const successCount = results.filter(r => r.success).length;
    const errorCount = results.filter(r => !r.success).length;

    res.json({
      success: true,
      message: `Webhooks configurados: ${successCount} sucessos, ${errorCount} erros`,
      results: results,
      summary: {
        total: bots.length,
        success: successCount,
        errors: errorCount
      }
    });

  } catch (error) {
    console.error('❌ Erro ao configurar webhooks em massa:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Erro ao configurar webhooks'
    });
  }
});

// Obter estatísticas de leads por bot
router.get('/leads-stats', async (req, res) => {
  try {
    const userId = req.user.id;

    const stats = await leadCaptureService.getLeadStatsByBot(userId);

    res.json({
      success: true,
      stats: stats,
      total: stats.reduce((sum, stat) => sum + stat.count, 0)
    });

  } catch (error) {
    console.error('❌ Erro ao obter estatísticas de leads:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Erro ao obter estatísticas'
    });
  }
});

// Obter informações de webhook de um bot
router.get('/info/:botId', async (req, res) => {
  try {
    const { botId } = req.params;
    const userId = req.user.id;

    // Buscar bot do usuário
    const bot = await prisma.bot.findFirst({
      where: {
        id: botId,
        userId: userId
      }
    });

    if (!bot) {
      return res.status(404).json({
        success: false,
        message: 'Bot não encontrado'
      });
    }

    if (!bot.token) {
      return res.status(400).json({
        success: false,
        message: 'Bot não possui token configurado'
      });
    }

    // Verificar status do webhook via API do Telegram
    const axios = require('axios');
    const response = await axios.get(`https://api.telegram.org/bot${bot.token}/getWebhookInfo`);

    if (response.data.ok) {
      const webhookInfo = response.data.result;
      
      res.json({
        success: true,
        bot: {
          id: bot.id,
          username: bot.username,
          name: bot.name,
          status: bot.status
        },
        webhook: {
          url: webhookInfo.url || null,
          hasCustomCertificate: webhookInfo.has_custom_certificate || false,
          pendingUpdateCount: webhookInfo.pending_update_count || 0,
          lastErrorDate: webhookInfo.last_error_date ? new Date(webhookInfo.last_error_date * 1000) : null,
          lastErrorMessage: webhookInfo.last_error_message || null,
          maxConnections: webhookInfo.max_connections || 40,
          allowedUpdates: webhookInfo.allowed_updates || [],
          isActive: !!webhookInfo.url
        }
      });
    } else {
      throw new Error(response.data.description || 'Erro ao obter informações do webhook');
    }

  } catch (error) {
    console.error('❌ Erro ao obter informações do webhook:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Erro ao obter informações do webhook'
    });
  }
});

// NOVO: Endpoint de diagnóstico completo para webhook
router.get('/diagnose/:botId', async (req, res) => {
  try {
    const { botId } = req.params;
    const userId = req.user.id;

    // Buscar bot do usuário
    const bot = await prisma.bot.findFirst({
      where: {
        id: botId,
        userId: userId
      }
    });

    if (!bot) {
      return res.status(404).json({
        success: false,
        message: 'Bot não encontrado'
      });
    }

    const diagnosis = {
      bot: {
        id: bot.id,
        username: bot.username,
        name: bot.name,
        hasToken: !!bot.token,
        isActive: bot.isActive,
        status: bot.status
      },
      webhook: {
        configured: false,
        url: null,
        pendingUpdates: 0,
        lastError: null,
        allowedUpdates: []
      },
      recommendations: []
    };

    if (!bot.token) {
      diagnosis.recommendations.push('❌ Bot não possui token configurado. Configure o token primeiro.');
      return res.json({ success: true, diagnosis });
    }

    // Verificar status do webhook via API do Telegram
    try {
      const axios = require('axios');
      const response = await axios.get(`https://api.telegram.org/bot${bot.token}/getWebhookInfo`);

      if (response.data.ok) {
        const webhookInfo = response.data.result;
        
        diagnosis.webhook = {
          configured: !!webhookInfo.url,
          url: webhookInfo.url || null,
          pendingUpdates: webhookInfo.pending_update_count || 0,
          lastError: webhookInfo.last_error_message || null,
          lastErrorDate: webhookInfo.last_error_date ? new Date(webhookInfo.last_error_date * 1000).toISOString() : null,
          allowedUpdates: webhookInfo.allowed_updates || [],
          maxConnections: webhookInfo.max_connections || 40
        };

        // Análise e recomendações
        if (!webhookInfo.url) {
          diagnosis.recommendations.push('❌ Webhook não configurado. Configure o webhook para capturar leads.');
        } else {
          diagnosis.recommendations.push('✅ Webhook configurado corretamente.');
          
          // Verificar se as reações estão habilitadas
          const hasReactions = webhookInfo.allowed_updates?.includes('message_reaction');
          if (!hasReactions) {
            diagnosis.recommendations.push('⚠️ Reações não habilitadas no webhook. Reconfigure para capturar reações.');
          } else {
            diagnosis.recommendations.push('✅ Captura de reações habilitada.');
          }

          // Verificar updates pendentes
          if (webhookInfo.pending_update_count > 0) {
            diagnosis.recommendations.push(`⚠️ ${webhookInfo.pending_update_count} updates pendentes. Pode indicar problemas na entrega.`);
          }

          // Verificar erros recentes
          if (webhookInfo.last_error_message) {
            diagnosis.recommendations.push(`❌ Último erro: ${webhookInfo.last_error_message}`);
          }
        }

        // Verificar se o bot está como admin em canais (não pode verificar via API diretamente)
        diagnosis.recommendations.push('💡 IMPORTANTE: Certifique-se de que o bot é ADMINISTRADOR no canal para receber interações de outros usuários.');
        diagnosis.recommendations.push('💡 Para testar: Envie uma mensagem privada para o bot primeiro.');

      } else {
        diagnosis.recommendations.push(`❌ Erro ao verificar webhook: ${response.data.description}`);
      }
    } catch (error) {
      diagnosis.recommendations.push(`❌ Erro ao acessar API do Telegram: ${error.message}`);
    }

    res.json({
      success: true,
      diagnosis: diagnosis
    });

  } catch (error) {
    console.error('❌ Erro no diagnóstico:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Erro no diagnóstico'
    });
  }
});

module.exports = router;