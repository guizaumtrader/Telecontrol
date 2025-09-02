const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const { logger } = require('../utils/logger');
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
const crypto = require('crypto');

/**
 * GET /welcome/configs - Listar todas as configurações de boas-vindas
 */
router.get('/configs', auth, async (req, res) => {
  try {
    const userId = req.user.id;
    
    const configs = await prisma.welcomeConfig.findMany({
      where: {
        userId: userId
      },
      include: {
        bot: {
          select: {
            id: true,
            name: true,
            username: true
          }
        }
      },
      orderBy: {
        createdAt: 'desc'
      }
    });

         // Mapear dados para o frontend
     const mappedConfigs = configs.map(config => ({
       id: config.id,
       name: config.name,
       botId: config.botId,
       botName: config.bot?.name || 'Bot não encontrado',
       groupId: config.groupId,
       groupName: config.groupName,
       groupType: config.groupType,
       autoAccept: config.autoAccept,
       welcomeMessage: config.welcomeMessage,
       welcomeButtonText: config.welcomeButtonText,
       welcomeButtonUrl: config.welcomeButtonUrl,
       flowId: config.flowId,
       isActive: config.isActive,
       createdAt: config.createdAt,
       updatedAt: config.updatedAt
     }));

    res.json({
      success: true,
      data: mappedConfigs
    });

  } catch (error) {
    logger.error('❌ Erro ao listar configurações de boas-vindas:', error);
    res.status(500).json({
      success: false,
      error: 'Erro interno do servidor'
    });
  }
});

/**
 * POST /welcome/configs - Criar nova configuração de boas-vindas
 */
router.post('/configs', auth, async (req, res) => {
  try {
    const userId = req.user.id;
         const {
       name,
       botId,
       groupId,
       groupName,
       groupType,
       autoAccept,
       welcomeMessage,
       welcomeButtonText,
       welcomeButtonUrl,
       flowId,
       isActive
     } = req.body;

    // Validações
    if (!name || !botId || !groupId || !groupName || !welcomeMessage) {
      return res.status(400).json({
        success: false,
        error: 'Campos obrigatórios não fornecidos'
      });
    }

    // Verificar se o bot pertence ao usuário
    const bot = await prisma.bot.findFirst({
      where: {
        id: botId,
        userId: userId
      }
    });

    if (!bot) {
      return res.status(400).json({
        success: false,
        error: 'Bot não encontrado ou não pertence ao usuário'
      });
    }

         // Criar configuração
     const config = await prisma.welcomeConfig.create({
       data: {
         name,
         botId,
         groupId,
         groupName,
         groupType: groupType || 'GROUP',
         autoAccept: autoAccept !== undefined ? autoAccept : true,
         welcomeMessage,
         welcomeButtonText: welcomeButtonText || 'Começar Agora',
         welcomeButtonUrl: welcomeButtonUrl || '',
         flowId: flowId || null,
         isActive: isActive !== undefined ? isActive : true,
         userId
       },
      include: {
        bot: {
          select: {
            id: true,
            name: true,
            username: true
          }
        }
      }
    });

    logger.info(`✅ Configuração de boas-vindas criada: ${config.name} para usuário ${userId}`);

    res.json({
      success: true,
      data: {
        id: config.id,
        name: config.name,
        botId: config.botId,
        botName: config.bot?.name || 'Bot não encontrado',
        groupId: config.groupId,
        groupName: config.groupName,
        groupType: config.groupType,
        autoAccept: config.autoAccept,
        welcomeMessage: config.welcomeMessage,
        welcomeButtonText: config.welcomeButtonText,
        welcomeButtonUrl: config.welcomeButtonUrl,
        isActive: config.isActive,
        createdAt: config.createdAt,
        updatedAt: config.updatedAt
      }
    });

  } catch (error) {
    logger.error('❌ Erro ao criar configuração de boas-vindas:', error);
    res.status(500).json({
      success: false,
      error: 'Erro interno do servidor'
    });
  }
});

/**
 * PUT /welcome/configs/:id - Atualizar configuração de boas-vindas
 */
router.put('/configs/:id', auth, async (req, res) => {
  try {
    const userId = req.user.id;
    const configId = req.params.id;
    const updates = req.body;

    // Verificar se a configuração pertence ao usuário
    const existingConfig = await prisma.welcomeConfig.findFirst({
      where: {
        id: configId,
        userId: userId
      }
    });

    if (!existingConfig) {
      return res.status(404).json({
        success: false,
        error: 'Configuração não encontrada'
      });
    }

    // Se estiver atualizando o bot, verificar se pertence ao usuário
    if (updates.botId) {
      const bot = await prisma.bot.findFirst({
        where: {
          id: updates.botId,
          userId: userId
        }
      });

      if (!bot) {
        return res.status(400).json({
          success: false,
          error: 'Bot não encontrado ou não pertence ao usuário'
        });
      }
    }

    // Atualizar configuração
    const updatedConfig = await prisma.welcomeConfig.update({
      where: {
        id: configId
      },
      data: updates,
      include: {
        bot: {
          select: {
            id: true,
            name: true,
            username: true
          }
        }
      }
    });

    logger.info(`✅ Configuração de boas-vindas atualizada: ${updatedConfig.name} para usuário ${userId}`);

    res.json({
      success: true,
      data: {
        id: updatedConfig.id,
        name: updatedConfig.name,
        botId: updatedConfig.botId,
        botName: updatedConfig.bot?.name || 'Bot não encontrado',
        groupId: updatedConfig.groupId,
        groupName: updatedConfig.groupName,
        groupType: updatedConfig.groupType,
        autoAccept: updatedConfig.autoAccept,
        welcomeMessage: updatedConfig.welcomeMessage,
        welcomeButtonText: updatedConfig.welcomeButtonText,
        welcomeButtonUrl: updatedConfig.welcomeButtonUrl,
        isActive: updatedConfig.isActive,
        createdAt: updatedConfig.createdAt,
        updatedAt: updatedConfig.updatedAt
      }
    });

  } catch (error) {
    logger.error('❌ Erro ao atualizar configuração de boas-vindas:', error);
    res.status(500).json({
      success: false,
      error: 'Erro interno do servidor'
    });
  }
});

/**
 * DELETE /welcome/configs/:id - Excluir configuração de boas-vindas
 */
router.delete('/configs/:id', auth, async (req, res) => {
  try {
    const userId = req.user.id;
    const configId = req.params.id;

    // Verificar se a configuração pertence ao usuário
    const existingConfig = await prisma.welcomeConfig.findFirst({
      where: {
        id: configId,
        userId: userId
      }
    });

    if (!existingConfig) {
      return res.status(404).json({
        success: false,
        error: 'Configuração não encontrada'
      });
    }

    // Excluir configuração
    await prisma.welcomeConfig.delete({
      where: {
        id: configId
      }
    });

    logger.info(`✅ Configuração de boas-vindas excluída: ${existingConfig.name} para usuário ${userId}`);

    res.json({
      success: true,
      message: 'Configuração excluída com sucesso'
    });

  } catch (error) {
    logger.error('❌ Erro ao excluir configuração de boas-vindas:', error);
    res.status(500).json({
      success: false,
      error: 'Erro interno do servidor'
    });
  }
});

 /**
  * POST /welcome/generate-invite - Gerar link único de convite via API do Telegram
  */
 router.post('/generate-invite', auth, async (req, res) => {
   try {
     const userId = req.user.id;
     const { configId, expiresIn = 24, memberLimit = 1 } = req.body; // expiresIn em horas, memberLimit padrão 1

     // Verificar se a configuração pertence ao usuário
     const config = await prisma.welcomeConfig.findFirst({
       where: {
         id: configId,
         userId: userId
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

     if (!config) {
       return res.status(404).json({
         success: false,
         error: 'Configuração não encontrada'
       });
     }

     // Gerar link único via API do Telegram
     const axios = require('axios');
     const inviteData = {
       chat_id: config.groupId,
       creates_join_request: true, // Força pedido de entrada
       expire_date: Math.floor((Date.now() + (expiresIn * 60 * 60 * 1000)) / 1000), // Timestamp em segundos
       member_limit: memberLimit, // Limite de membros (1 = uso único)
       name: `Convite ${config.name} - ${new Date().toLocaleDateString()}`
     };

     const response = await axios.post(
       `https://api.telegram.org/bot${config.bot.token}/createChatInviteLink`,
       inviteData,
       { timeout: 10000 }
     );

     if (response.data.ok) {
       const inviteLink = response.data.result.invite_link;
       const inviteId = response.data.result.invite_link.split('/').pop(); // Extrair ID do link

       // Salvar no banco para controle
       const invite = await prisma.welcomeInvite.create({
         data: {
           token: inviteId,
           configId: config.id,
           userId: userId,
           expiresAt: new Date(inviteData.expire_date * 1000),
           isUsed: false,
           telegramInviteLink: inviteLink
         }
       });

       logger.info(`✅ Link de convite do Telegram gerado: ${inviteLink} para configuração ${config.name}`);

       res.json({
         success: true,
         data: {
           inviteLink,
           inviteId,
           expiresAt: new Date(inviteData.expire_date * 1000),
           memberLimit,
           config: {
             name: config.name,
             groupName: config.groupName,
             groupType: config.groupType
           }
         }
       });
     } else {
       logger.error('❌ Erro da API do Telegram:', response.data);
       res.status(400).json({
         success: false,
         error: 'Erro ao gerar link via Telegram: ' + (response.data.description || 'Erro desconhecido')
       });
     }

   } catch (error) {
     logger.error('❌ Erro ao gerar link de convite:', error);
     res.status(500).json({
       success: false,
       error: 'Erro interno do servidor: ' + error.message
     });
   }
 });

 /**
  * GET /welcome/join/:token - Página de entrada via link único
  */
 router.get('/join/:token', async (req, res) => {
   try {
     const { token } = req.params;

     // Buscar convite
     const invite = await prisma.welcomeInvite.findFirst({
       where: {
         token,
         isUsed: false,
         expiresAt: {
           gt: new Date()
         }
       },
       include: {
         config: {
           include: {
             bot: {
               select: {
                 name: true,
                 username: true
               }
             }
           }
         }
       }
     });

     if (!invite) {
       return res.status(404).send(`
         <!DOCTYPE html>
         <html>
         <head>
           <title>Convite Expirado</title>
           <meta charset="utf-8">
           <meta name="viewport" content="width=device-width, initial-scale=1">
           <style>
             body { font-family: Arial, sans-serif; text-align: center; padding: 50px; }
             .error { color: #e74c3c; font-size: 24px; }
           </style>
         </head>
         <body>
           <div class="error">❌ Convite inválido ou expirado</div>
           <p>Este link de convite não é válido ou já expirou.</p>
         </body>
         </html>
       `);
     }

     // Gerar link do Telegram
     const telegramLink = `https://t.me/${invite.config.bot.username}?start=welcome_${token}`;

     res.send(`
       <!DOCTYPE html>
       <html>
       <head>
         <title>Entrar no ${invite.config.groupName}</title>
         <meta charset="utf-8">
         <meta name="viewport" content="width=device-width, initial-scale=1">
         <style>
           body { 
             font-family: Arial, sans-serif; 
             text-align: center; 
             padding: 50px; 
             background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
             color: white;
             min-height: 100vh;
             margin: 0;
             display: flex;
             align-items: center;
             justify-content: center;
           }
           .container {
             background: rgba(255,255,255,0.1);
             padding: 40px;
             border-radius: 20px;
             backdrop-filter: blur(10px);
             box-shadow: 0 8px 32px rgba(0,0,0,0.1);
             max-width: 400px;
             width: 100%;
           }
           .title { font-size: 28px; margin-bottom: 20px; }
           .subtitle { font-size: 16px; margin-bottom: 30px; opacity: 0.9; }
           .telegram-btn {
             display: inline-block;
             background: #0088cc;
             color: white;
             padding: 15px 30px;
             text-decoration: none;
             border-radius: 10px;
             font-size: 18px;
             font-weight: bold;
             transition: all 0.3s ease;
             margin: 10px;
           }
           .telegram-btn:hover {
             background: #006699;
             transform: translateY(-2px);
           }
           .info {
             margin-top: 30px;
             padding: 20px;
             background: rgba(255,255,255,0.1);
             border-radius: 10px;
             font-size: 14px;
           }
         </style>
       </head>
       <body>
         <div class="container">
           <div class="title">🎉 Bem-vindo!</div>
           <div class="subtitle">Você foi convidado para entrar no ${invite.config.groupType === 'GROUP' ? 'grupo' : 'canal'}</div>
           <div style="font-size: 20px; font-weight: bold; margin-bottom: 30px;">${invite.config.groupName}</div>
           
           <a href="${telegramLink}" class="telegram-btn">
             📱 Entrar via Telegram
           </a>
           
           <div class="info">
             <p><strong>Como funciona:</strong></p>
             <p>1. Clique no botão acima</p>
             <p>2. Você será redirecionado para o Telegram</p>
             <p>3. O bot irá aceitar você automaticamente</p>
             <p>4. Você receberá uma mensagem de boas-vindas</p>
           </div>
         </div>
       </body>
       </html>
     `);

   } catch (error) {
     logger.error('❌ Erro ao processar página de convite:', error);
     res.status(500).send('Erro interno do servidor');
   }
 });

 /**
  * POST /welcome/process - Processar entrada de membro (webhook)
  */
 
 /**
  * POST /welcome/join-request - Processar pedido de entrada via webhook do Telegram
  */
 router.post('/join-request', async (req, res) => {
   try {
     const { botId, groupId, userId, username, firstName, lastName, inviteLink } = req.body;

     if (!botId || !groupId || !userId) {
       return res.status(400).json({
         success: false,
         error: 'Dados obrigatórios não fornecidos'
       });
     }

     // Buscar configuração ativa para este bot e grupo
     const config = await prisma.welcomeConfig.findFirst({
       where: {
         botId: botId,
         groupId: groupId,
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

     if (!config) {
       logger.warn(`⚠️ Nenhuma configuração de boas-vindas encontrada para bot ${botId} e grupo ${groupId}`);
       return res.json({
         success: false,
         message: 'Nenhuma configuração de boas-vindas encontrada'
       });
     }

     // Se veio de um link de convite, verificar se é um dos nossos
     if (inviteLink) {
       const inviteId = inviteLink.split('/').pop();
       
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
             usedBy: userId.toString()
           }
         });

         logger.info(`✅ Convite do Telegram usado: ${inviteId} por usuário ${userId}`);
       } else {
         logger.warn(`⚠️ Convite do Telegram inválido ou expirado: ${inviteId}`);
       }
     }

     // Se aceitação automática estiver ativada, aceitar o membro
     if (config.autoAccept) {
       const welcomeService = require('../services/welcome.service');
       const acceptResult = await welcomeService.acceptMember(config, userId);
       if (!acceptResult.success) {
         logger.warn(`⚠️ Falha ao aceitar membro automaticamente: ${acceptResult.error}`);
       }
     }

     // Enviar mensagem de boas-vindas no privado
     if (config.welcomeMessage) {
       const welcomeService = require('../services/welcome.service');
       await welcomeService.sendWelcomeMessage(config, userId, username, firstName, lastName);
     }

     // Se há um fluxo configurado, executá-lo
     if (config.flowId) {
       try {
         const flowExecutionService = require('../services/flowExecution.service');
         const flow = await prisma.flow.findUnique({
           where: { id: config.flowId }
         });

         if (flow && flow.isActive) {
           logger.info(`🚀 Executando fluxo ${flow.name} para usuário ${userId}`);
           
           // Simular mensagem para disparar o fluxo
           const mockMessage = {
             text: '/start',
             from: {
               id: parseInt(userId),
               username: username,
               first_name: firstName,
               last_name: lastName
             },
             chat: {
               id: parseInt(userId),
               type: 'private'
             }
           };

           await flowExecutionService.processMessageForFlow(config.bot.token, {
             message: mockMessage
           });
         }
       } catch (flowError) {
         logger.error(`❌ Erro ao executar fluxo:`, flowError);
       }
     }

     logger.info(`✅ Pedido de entrada processado para usuário ${userId} no grupo ${groupId}`);

     res.json({
       success: true,
       message: 'Pedido de entrada processado com sucesso'
     });

   } catch (error) {
     logger.error('❌ Erro ao processar pedido de entrada:', error);
     res.status(500).json({
       success: false,
       error: 'Erro interno do servidor'
     });
   }
 });
 router.post('/process', async (req, res) => {
   try {
     const { botId, groupId, userId, username, firstName, lastName, startParam } = req.body;

     if (!botId || !groupId || !userId) {
       return res.status(400).json({
         success: false,
         error: 'Dados obrigatórios não fornecidos'
       });
     }

     // Buscar configuração ativa para este bot e grupo
     const config = await prisma.welcomeConfig.findFirst({
       where: {
         botId: botId,
         groupId: groupId,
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

     if (!config) {
       logger.warn(`⚠️ Nenhuma configuração de boas-vindas encontrada para bot ${botId} e grupo ${groupId}`);
       return res.json({
         success: false,
         message: 'Nenhuma configuração de boas-vindas encontrada'
       });
     }

     // Se veio de um link único, verificar e marcar como usado
     if (startParam && startParam.startsWith('welcome_')) {
       const token = startParam.replace('welcome_', '');
       
       const invite = await prisma.welcomeInvite.findFirst({
         where: {
           token,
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
             usedBy: userId.toString()
           }
         });

         logger.info(`✅ Convite único usado: ${token} por usuário ${userId}`);
       } else {
         logger.warn(`⚠️ Convite único inválido ou expirado: ${token}`);
         return res.json({
           success: false,
           message: 'Convite inválido ou expirado'
         });
       }
     }

     // Se aceitação automática estiver ativada, aceitar o membro
     if (config.autoAccept) {
       const welcomeService = require('../services/welcome.service');
       const acceptResult = await welcomeService.acceptMember(config, userId);
       if (!acceptResult.success) {
         logger.warn(`⚠️ Falha ao aceitar membro automaticamente: ${acceptResult.error}`);
       }
     }

     // Enviar mensagem de boas-vindas no privado
     if (config.welcomeMessage) {
       const welcomeService = require('../services/welcome.service');
       await welcomeService.sendWelcomeMessage(config, userId, username, firstName, lastName);
     }

     // Se há um fluxo configurado, executá-lo
     if (config.flowId) {
       try {
         const flowExecutionService = require('../services/flowExecution.service');
         const flow = await prisma.flow.findUnique({
           where: { id: config.flowId }
         });

         if (flow && flow.isActive) {
           logger.info(`🚀 Executando fluxo ${flow.name} para usuário ${userId}`);
           
           // Simular mensagem para disparar o fluxo
           const mockMessage = {
             text: '/start',
             from: {
               id: parseInt(userId),
               username: username,
               first_name: firstName,
               last_name: lastName
             },
             chat: {
               id: parseInt(userId),
               type: 'private'
             }
           };

           await flowExecutionService.processMessageForFlow(config.bot.token, {
             message: mockMessage
           });
         }
       } catch (flowError) {
         logger.error(`❌ Erro ao executar fluxo:`, flowError);
       }
     }

     logger.info(`✅ Boas-vindas processadas para usuário ${userId} no grupo ${groupId}`);

     res.json({
       success: true,
       message: 'Boas-vindas processadas com sucesso'
     });

   } catch (error) {
     logger.error('❌ Erro ao processar boas-vindas:', error);
     res.status(500).json({
       success: false,
       error: 'Erro interno do servidor'
     });
   }
 });

 module.exports = router;
