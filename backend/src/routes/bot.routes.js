const express = require('express')
const router = express.Router()
const BotService = require('../services/bot.service')
const auth = require('../middleware/auth')
// Importar TelegramService e Prisma para buscar bots da sessão
const telegramService = require('../services/telegramService')
const { PrismaClient } = require('@prisma/client')

const prisma = new PrismaClient()

// Aplicar middleware de autenticação em todas as rotas
router.use(auth)

// GET /api/bots - Listar bots do usuário
router.get('/', async (req, res) => {
  try {
    const { search, status, page, limit } = req.query
    const userId = req.user.id

    const result = await BotService.getBots(userId, {
      search,
      status,
      page: parseInt(page) || 1,
      limit: parseInt(limit) || 10
    })

    res.json({
      success: true,
      data: result
    })
  } catch (error) {
    console.error('Erro ao listar bots:', error)
    res.status(500).json({
      success: false,
      message: 'Erro interno do servidor',
      error: error.message
    })
  }
})

// GET /api/bots/active - Obter bots ativos para dropdown
router.get('/active', async (req, res) => {
  try {
    const userId = req.user.id
    const bots = await BotService.getActiveBots(userId)

    res.json({
      success: true,
      data: bots
    })
  } catch (error) {
    console.error('Erro ao obter bots ativos:', error)
    res.status(500).json({
      success: false,
      message: 'Erro interno do servidor',
      error: error.message
    })
  }
})

// GET /api/bots/my-bots - Obter todos os bots do usuário (com filtro ativo/inativo)
router.get('/my-bots', async (req, res) => {
  try {
    const userId = req.user.id
    const { activeOnly } = req.query

    console.log(`📋 Listando bots do usuário ${userId}${activeOnly === 'true' ? ' (apenas ativos)' : ''}`)

    const whereClause = { userId }
    if (activeOnly === 'true') {
      whereClause.isActive = true
    }

    const bots = await prisma.bot.findMany({
      where: whereClause,
      include: {
        session: {
          select: {
            sessionName: true,
            phoneNumber: true,
            isConnected: true
          }
        }
      },
      orderBy: [
        { isActive: 'desc' }, // Ativos primeiro
        { createdAt: 'desc' }
      ]
    })

    console.log(`✅ Encontrados ${bots.length} bots`)

    res.json({
      success: true,
      data: {
        bots: bots.map(bot => ({
          id: bot.id,
          name: bot.name,
          username: bot.username,
          token: bot.token,
          hasToken: bot.hasToken,
          isActive: bot.isActive,
          status: bot.status,
          botLink: bot.botLink,
          source: bot.source,
          description: bot.description,
          lastActivity: bot.lastActivity,
          messagesCount: bot.messagesCount,
          session: bot.session,
          createdAt: bot.createdAt,
          updatedAt: bot.updatedAt
        })),
        total: bots.length,
        activeCount: bots.filter(bot => bot.isActive).length,
        inactiveCount: bots.filter(bot => !bot.isActive).length
      }
    })
  } catch (error) {
    console.error('Erro ao obter meus bots:', error)
    res.status(500).json({
      success: false,
      message: 'Erro interno do servidor',
      error: error.message
    })
  }
})

// GET /api/bots/from-session - Buscar bots reais da sessão conectada
router.get('/from-session', async (req, res) => {
  try {
    const userId = req.user.id
    
    console.log('🔍 Buscando bots da sessão conectada para usuário:', userId)
    
    // Buscar sessão ativa do usuário
    const session = await prisma.telegramSession.findFirst({
      where: {
        userId: userId,
        isConnected: true
      }
    })
    
    if (!session) {
      return res.json({
        success: true,
        message: 'Nenhuma sessão ativa encontrada. Conecte uma sessão primeiro.',
        data: {
          bots: [],
          users: [],
          total: 0,
          sessionInfo: null
        }
      })
    }
    
    console.log('📱 Sessão ativa encontrada:', session.sessionName)
    
    // Buscar contatos e bots da sessão
    const result = await telegramService.getContactsAndBots(session.sessionData, userId)
    
    res.json({
      success: true,
      message: `${result.bots.length} bots encontrados na sua instância conectada`,
      data: {
        ...result,
        sessionInfo: {
          sessionName: session.sessionName,
          phoneNumber: session.phoneNumber,
          lastActivity: session.lastActivity
        }
      }
    })
  } catch (error) {
    console.error('❌ Erro ao buscar bots da sessão:', error)
    res.status(500).json({
      success: false,
      message: 'Erro interno do servidor',
      error: error.message
    })
  }
})

// GET /api/bots/from-botfather - Buscar bots diretamente do @BotFather
router.get('/from-botfather', async (req, res) => {
  try {
    const userId = req.user.id
    const { forceRefresh } = req.query // Novo parâmetro para forçar refresh
    
    console.log('🤖 Buscando bots diretamente do @BotFather para usuário:', userId)
    if (forceRefresh === 'true') {
      console.log('🔄 Refresh forçado solicitado')
    }
    
    // Buscar sessão ativa do usuário
    const activeSession = await prisma.telegramSession.findFirst({
      where: {
        userId: userId,
        isConnected: true
      },
      orderBy: {
        lastActivity: 'desc'
      }
    })

    if (!activeSession) {
      return res.status(404).json({
        success: false,
        message: 'Nenhuma sessão ativa encontrada. Conecte uma sessão primeiro.'
      })
    }

    console.log('📱 Sessão ativa encontrada:', activeSession.sessionName)

    // Descriptografar dados da sessão
    const sessionData = {
      sessionString: telegramService.decryptSessionData(activeSession.sessionData),
      sessionName: activeSession.sessionName,
      phoneNumber: activeSession.phoneNumber
    }

    // Buscar bots do @BotFather com parâmetro forceRefresh
    const result = await telegramService.getBotsFromBotFather(
      sessionData, 
      userId, 
      activeSession.id, 
      forceRefresh === 'true'
    )
    
    console.log(`✅ Bots obtidos do @BotFather: ${result.total}`)

    const sessionInfo = {
      sessionName: activeSession.sessionName,
      phoneNumber: activeSession.phoneNumber,
      lastActivity: activeSession.lastActivity
    }

    res.json({
      success: true,
      data: {
        bots: result.bots,
        total: result.total,
        message: result.message,
        sessionInfo: sessionInfo,
        syncInfo: result.syncInfo
      }
    })

  } catch (error) {
    console.error('❌ Erro ao buscar bots do @BotFather:', error)
    res.status(500).json({
      success: false,
      message: 'Erro interno do servidor',
      error: error.message
    })
  }
})

// PUT /api/bots/update-from-botfather - Atualizar lista de bots do @BotFather
router.put('/update-from-botfather', async (req, res) => {
  try {
    const userId = req.user.id
    
    console.log('🔄 Atualizando lista de bots do @BotFather para usuário:', userId)
    
    // Buscar sessão ativa do usuário
    const activeSession = await prisma.telegramSession.findFirst({
      where: {
        userId: userId,
        isConnected: true
      },
      orderBy: {
        lastActivity: 'desc'
      }
    })

    if (!activeSession) {
      return res.status(404).json({
        success: false,
        message: 'Nenhuma sessão ativa encontrada. Conecte uma sessão primeiro.'
      })
    }

    console.log('📱 Sessão ativa encontrada:', activeSession.sessionName)

    // Descriptografar dados da sessão
    const sessionData = {
      sessionString: telegramService.decryptSessionData(activeSession.sessionData),
      sessionName: activeSession.sessionName,
      phoneNumber: activeSession.phoneNumber
    }

    // Atualizar bots do @BotFather
    const result = await telegramService.updateBotsFromBotFather(sessionData, userId, activeSession.id)
    
    console.log(`✅ Lista de bots atualizada: +${result.stats.added} -${result.stats.removed}`)

    const sessionInfo = {
      sessionName: activeSession.sessionName,
      phoneNumber: activeSession.phoneNumber,
      lastActivity: activeSession.lastActivity
    }

    res.json({
      success: true,
      data: {
        bots: result.bots,
        stats: result.stats,
        message: result.message,
        sessionInfo: sessionInfo,
        syncInfo: result.syncInfo
      }
    })

  } catch (error) {
    console.error('❌ Erro ao atualizar bots do @BotFather:', error)
    res.status(500).json({
      success: false,
      message: 'Erro interno do servidor',
      error: error.message
    })
  }
})

// GET /api/bots/token/:botName - Obter token específico do @BotFather
router.get('/token/:botName', async (req, res) => {
  try {
    const userId = req.user.id
    const { botName } = req.params
    
    console.log(`🔑 Obtendo token do bot ${botName} para usuário:`, userId)
    
    // Buscar sessão ativa do usuário
    const activeSession = await prisma.telegramSession.findFirst({
      where: {
        userId: userId,
        isConnected: true
      },
      orderBy: {
        lastActivity: 'desc'
      }
    })

    if (!activeSession) {
      return res.status(404).json({
        success: false,
        message: 'Nenhuma sessão ativa encontrada. Conecte uma sessão primeiro.'
      })
    }

    // Descriptografar dados da sessão
    const sessionData = {
      sessionString: telegramService.decryptSessionData(activeSession.sessionData),
      sessionName: activeSession.sessionName,
      phoneNumber: activeSession.phoneNumber
    }

    // Obter token específico do @BotFather
    const result = await telegramService.getBotTokenFromBotFather(sessionData, botName)
    
    if (result.success && result.token) {
      console.log(`✅ Token obtido para ${botName}, salvando no banco...`)
      
      // Atualizar bot no banco com o token obtido
      try {
        const updatedBot = await prisma.bot.updateMany({
          where: {
            userId: userId,
            sessionId: activeSession.id,
            name: botName
          },
          data: {
            token: result.token,
            hasToken: true,
            status: 'ONLINE',
            lastActivity: new Date(),
            errorMessage: null
          }
        })
        
        console.log(`💾 Token salvo no banco para ${botName}:`, updatedBot.count, 'registros atualizados')
      } catch (dbError) {
        console.error('❌ Erro ao salvar token no banco:', dbError)
        // Não falhar a requisição por erro de banco, o token foi obtido com sucesso
      }
    }

    console.log(`✅ Token obtido para ${botName}`)

    res.json({
      success: true,
      data: result
    })

  } catch (error) {
    console.error(`❌ Erro ao obter token do bot ${botName}:`, error)
    res.status(500).json({
      success: false,
      message: 'Erro ao obter token do bot',
      error: error.message
    })
  }
})

// POST /api/bots - Criar novo bot
router.post('/', async (req, res) => {
  try {
    const { name, token, description } = req.body
    const userId = req.user.id

    // Validações básicas
    if (!name?.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Nome do bot é obrigatório'
      })
    }

    if (!token?.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Token do bot é obrigatório'
      })
    }

    // Validar formato básico do token
    const tokenRegex = /^\d+:[A-Za-z0-9_-]+$/
    if (!tokenRegex.test(token.trim())) {
      return res.status(400).json({
        success: false,
        message: 'Formato do token inválido. Use o formato: 123456789:ABCDEFGHIJKLMNOPQRSTUVWXYZ'
      })
    }

    const bot = await BotService.createBot(userId, {
      name,
      token: token.trim(),
      description
    })

    res.status(201).json({
      success: true,
      message: 'Bot criado com sucesso',
      data: bot
    })
  } catch (error) {
    console.error('Erro ao criar bot:', error)
    
    if (error.message.includes('já está cadastrado') || 
        error.message.includes('Token inválido') ||
        error.message.includes('Erro ao conectar')) {
      return res.status(400).json({
        success: false,
        message: error.message
      })
    }

    res.status(500).json({
      success: false,
      message: 'Erro interno do servidor',
      error: error.message
    })
  }
})

// GET /api/bots/:id - Obter bot específico
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params
    const userId = req.user.id

    const bot = await BotService.getBotById(userId, id)

    res.json({
      success: true,
      data: bot
    })
  } catch (error) {
    console.error('Erro ao obter bot:', error)
    
    if (error.message === 'Bot não encontrado') {
      return res.status(404).json({
        success: false,
        message: error.message
      })
    }

    res.status(500).json({
      success: false,
      message: 'Erro interno do servidor',
      error: error.message
    })
  }
})

// PUT /api/bots/:id - Atualizar bot
router.put('/:id', async (req, res) => {
  try {
    const { id } = req.params
    const { name, token, description } = req.body
    const userId = req.user.id

    // Validações básicas
    if (name !== undefined && !name?.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Nome do bot não pode estar vazio'
      })
    }

    if (token !== undefined) {
      if (!token?.trim()) {
        return res.status(400).json({
          success: false,
          message: 'Token do bot não pode estar vazio'
        })
      }

      // Validar formato básico do token
      const tokenRegex = /^\d+:[A-Za-z0-9_-]+$/
      if (!tokenRegex.test(token.trim())) {
        return res.status(400).json({
          success: false,
          message: 'Formato do token inválido'
        })
      }
    }

    const bot = await BotService.updateBot(userId, id, {
      name,
      token: token?.trim(),
      description
    })

    res.json({
      success: true,
      message: 'Bot atualizado com sucesso',
      data: bot
    })
  } catch (error) {
    console.error('Erro ao atualizar bot:', error)
    
    if (error.message === 'Bot não encontrado') {
      return res.status(404).json({
        success: false,
        message: error.message
      })
    }

    if (error.message.includes('já está sendo usado') || 
        error.message.includes('Token inválido')) {
      return res.status(400).json({
        success: false,
        message: error.message
      })
    }

    res.status(500).json({
      success: false,
      message: 'Erro interno do servidor',
      error: error.message
    })
  }
})

// DELETE /api/bots/:id - Excluir bot
router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params
    const userId = req.user.id

    await BotService.deleteBot(userId, id)

    res.json({
      success: true,
      message: 'Bot excluído com sucesso'
    })
  } catch (error) {
    console.error('Erro ao excluir bot:', error)
    
    if (error.message === 'Bot não encontrado') {
      return res.status(404).json({
        success: false,
        message: error.message
      })
    }

    res.status(500).json({
      success: false,
      message: 'Erro interno do servidor',
      error: error.message
    })
  }
})

// POST /api/bots/:id/toggle - Alternar status do bot
router.post('/:id/toggle', async (req, res) => {
  try {
    const { id } = req.params
    const userId = req.user.id

    const bot = await BotService.toggleBotStatus(userId, id)

    res.json({
      success: true,
      message: `Bot ${bot.status === 'ONLINE' ? 'ativado' : 'desativado'} com sucesso`,
      data: bot
    })
  } catch (error) {
    console.error('Erro ao alterar status do bot:', error)
    
    if (error.message === 'Bot não encontrado') {
      return res.status(404).json({
        success: false,
        message: error.message
      })
    }

    res.status(500).json({
      success: false,
      message: 'Erro interno do servidor',
      error: error.message
    })
  }
})

// PUT /api/bots/:id/toggle-active - Alternar ativação do bot na plataforma
router.put('/:id/toggle-active', async (req, res) => {
  try {
    const { id } = req.params
    const userId = req.user.id

    console.log(`🔄 Alternando ativação do bot ${id} para usuário ${userId}`)

    // Buscar bot no banco
    const bot = await prisma.bot.findFirst({
      where: {
        id: id,
        userId: userId
      }
    })

    if (!bot) {
      return res.status(404).json({
        success: false,
        message: 'Bot não encontrado'
      })
    }

    const newActiveStatus = !bot.isActive;

    // Se estiver ativando o bot e ele não tem token, tentar capturar automaticamente
    let tokenCaptured = false;
    let tokenError = null;

    if (newActiveStatus && !bot.hasToken) {
      console.log(`🔑 Bot ${bot.name} sendo ativado sem token. Tentando capturar automaticamente...`);
      
      try {
        // Buscar sessão ativa do usuário
        const activeSession = await prisma.telegramSession.findFirst({
          where: {
            userId: userId,
            isConnected: true
          },
          orderBy: {
            lastActivity: 'desc'
          }
        });

        if (activeSession) {
          // Descriptografar dados da sessão
          const sessionData = {
            sessionString: telegramService.decryptSessionData(activeSession.sessionData),
            sessionName: activeSession.sessionName,
            phoneNumber: activeSession.phoneNumber
          };

          // Tentar obter token do @BotFather
          console.log(`📨 Buscando token do bot ${bot.name} no @BotFather...`);
          const tokenResult = await telegramService.getBotTokenFromBotFather(sessionData, bot.name);
          
          if (tokenResult.success && tokenResult.token) {
            // Atualizar bot com token obtido
            await prisma.bot.update({
              where: { id: bot.id },
              data: {
                token: tokenResult.token,
                hasToken: true,
                status: 'ONLINE',
                lastActivity: new Date(),
                errorMessage: null
              }
            });
            
            tokenCaptured = true;
            console.log(`✅ Token capturado automaticamente para ${bot.name}`);
          } else {
            tokenError = tokenResult.message || 'Não foi possível obter token automaticamente';
            console.log(`⚠️ Falha ao capturar token: ${tokenError}`);
          }
        } else {
          tokenError = 'Nenhuma sessão ativa encontrada para capturar token';
          console.log(`⚠️ ${tokenError}`);
        }
      } catch (error) {
        tokenError = `Erro ao capturar token: ${error.message}`;
        console.error(`❌ ${tokenError}`, error);
      }
    }

    // Alternar o status isActive
    const updateData = {
      isActive: newActiveStatus,
      updatedAt: new Date()
    };

    const updatedBot = await prisma.bot.update({
      where: { id: id },
      data: updateData
    });

    console.log(`✅ Bot ${updatedBot.username} ${updatedBot.isActive ? 'ativado' : 'desativado'} na plataforma`);

    // Montar resposta com informações sobre captura de token
    const response = {
      success: true,
      message: `Bot ${updatedBot.isActive ? 'ativado' : 'desativado'} na plataforma com sucesso`,
      data: {
        id: updatedBot.id,
        username: updatedBot.username,
        isActive: updatedBot.isActive,
        hasToken: tokenCaptured ? true : updatedBot.hasToken
      }
    };

    // Adicionar informações sobre captura de token se relevante
    if (newActiveStatus && !bot.hasToken) {
      response.tokenCapture = {
        attempted: true,
        success: tokenCaptured,
        error: tokenError
      };

      if (tokenCaptured) {
        response.message += ' e token capturado automaticamente';
        response.data.hasToken = true;
      } else {
        response.message += `, mas não foi possível capturar token automaticamente: ${tokenError}`;
      }
    }

    res.json(response);
  } catch (error) {
    console.error('Erro ao alternar ativação do bot:', error)
    res.status(500).json({
      success: false,
      message: 'Erro interno do servidor',
      error: error.message
    })
  }
})

// POST /api/bots/check-status - Verificar status de todos os bots
router.post('/check-status', async (req, res) => {
  try {
    const userId = req.user.id
    const results = await BotService.checkBotsStatus(userId)

    res.json({
      success: true,
      message: `Verificação concluída. ${results.length} bots atualizados.`,
      data: results
    })
  } catch (error) {
    console.error('Erro ao verificar status dos bots:', error)
    res.status(500).json({
      success: false,
      message: 'Erro interno do servidor',
      error: error.message
    })
  }
})

// POST /api/bots/validate-token - Validar token do bot
router.post('/validate-token', async (req, res) => {
  try {
    const { token } = req.body

    if (!token?.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Token é obrigatório'
      })
    }

    // Validar formato básico do token
    const tokenRegex = /^\d+:[A-Za-z0-9_-]+$/
    if (!tokenRegex.test(token.trim())) {
      return res.status(400).json({
        success: false,
        message: 'Formato do token inválido. Use o formato: 123456789:ABCDEFGHIJKLMNOPQRSTUVWXYZ'
      })
    }

    const validation = await BotService.validateBotToken(token.trim())

    if (validation.valid) {
      res.json({
        success: true,
        message: 'Token válido',
        data: {
          valid: true,
          botInfo: validation.botInfo
        }
      })
    } else {
      res.status(400).json({
        success: false,
        message: validation.error,
        data: {
          valid: false
        }
      })
    }
  } catch (error) {
    console.error('Erro ao validar token:', error)
    res.status(500).json({
      success: false,
      message: 'Erro interno do servidor',
      error: error.message
    })
  }
})

// POST /api/bots/create-with-botfather - Criar bot automaticamente via @BotFather
router.post('/create-with-botfather', async (req, res) => {
  try {
    const userId = req.user.id
    const { name, username, description } = req.body
    
    console.log('🤖 Solicitação para criar bot automaticamente:', { name, username, description })
    
    // Validações básicas
    if (!name?.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Nome do bot é obrigatório'
      })
    }
    
    if (!username?.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Username do bot é obrigatório'
      })
    }
    
    // Validar formato do username
    const usernameRegex = /^[a-zA-Z0-9_]+$/
    if (!usernameRegex.test(username.trim())) {
      return res.status(400).json({
        success: false,
        message: 'Username deve conter apenas letras, números e underscores'
      })
    }
    
    // Buscar sessão ativa do usuário
    const activeSession = await prisma.telegramSession.findFirst({
      where: {
        userId: userId,
        isConnected: true
      },
      orderBy: {
        lastActivity: 'desc'
      }
    })

    if (!activeSession) {
      return res.status(404).json({
        success: false,
        message: 'Nenhuma sessão ativa encontrada. Conecte uma sessão primeiro.'
      })
    }

    console.log('📱 Sessão ativa encontrada:', activeSession.sessionName)

    // Descriptografar dados da sessão
    const sessionData = {
      sessionString: telegramService.decryptSessionData(activeSession.sessionData),
      sessionName: activeSession.sessionName,
      phoneNumber: activeSession.phoneNumber
    }

    // Configuração do bot
    const botConfig = {
      name: name.trim(),
      username: username.trim(),
      description: description?.trim() || null
    }

    // Criar bot automaticamente via @BotFather
    const result = await telegramService.createBotWithBotFather(
      sessionData,
      userId,
      activeSession.id,
      botConfig
    )
    
    if (result.success) {
      console.log(`✅ Bot criado automaticamente: @${result.bot.username}`)
      
      res.status(201).json({
        success: true,
        message: result.message,
        data: {
          bot: result.bot,
          instructions: result.instructions,
          sessionInfo: {
            sessionName: activeSession.sessionName,
            phoneNumber: activeSession.phoneNumber,
            lastActivity: activeSession.lastActivity
          }
        }
      })
    } else {
      console.log(`❌ Falha ao criar bot: ${result.message}`)
      
      res.status(400).json({
        success: false,
        message: result.message,
        error: result.error
      })
    }

  } catch (error) {
    console.error('❌ Erro ao criar bot automaticamente:', error)
    
    res.status(500).json({
      success: false,
      message: 'Erro interno do servidor ao criar bot',
      error: error.message
    })
  }
})

// DELETE /api/bots/:id/delete-from-botfather - Excluir bot automaticamente do @BotFather
router.delete('/:id/delete-from-botfather', async (req, res) => {
  try {
    const userId = req.user.id
    const botId = req.params.id
    const { confirmation } = req.body
    
    console.log('🗑️ Solicitação para excluir bot automaticamente:', { botId, userId })
    
    // Validação obrigatória de confirmação
    if (confirmation !== 'DELETE_BOT_PERMANENTLY') {
      return res.status(400).json({
        success: false,
        message: 'Confirmação obrigatória não fornecida. Digite exatamente: DELETE_BOT_PERMANENTLY'
      })
    }
    
    // Buscar bot no banco de dados
    const bot = await prisma.bot.findFirst({
      where: {
        id: botId,
        userId: userId
      }
    })
    
    if (!bot) {
      return res.status(404).json({
        success: false,
        message: 'Bot não encontrado ou não pertence ao usuário'
      })
    }
    
    console.log(`🔍 Bot encontrado para exclusão: @${bot.username}`)
    
    // Verificações de segurança adicionais
    if (bot.isActive) {
      return res.status(400).json({
        success: false,
        message: 'Bot está ativo na plataforma. Desative-o primeiro antes de excluir.',
        requiresDeactivation: true,
        botUsername: bot.username
      })
    }
    
    // Buscar sessão ativa do usuário
    const session = await prisma.telegramSession.findFirst({
      where: {
        userId: userId,
        isConnected: true
      }
    })
    
    if (!session) {
      return res.status(400).json({
        success: false,
        message: 'Nenhuma sessão ativa encontrada. Conecte-se primeiro ao Telegram.'
      })
    }
    
    console.log(`📱 Sessão ativa encontrada: ${session.sessionName}`)
    
    // Verificar se há regras de clonagem usando este bot
    const cloneRules = await prisma.cloneRule.count({
      where: {
        OR: [
          { sourceSessionId: session.id },
          { targetSessionId: session.id }
        ],
        isActive: true
      }
    })
    
    if (cloneRules > 0) {
      console.warn(`⚠️ Bot possui ${cloneRules} regras de clonagem ativas`)
      return res.status(400).json({
        success: false,
        message: `Bot possui ${cloneRules} regra(s) de clonagem ativa(s). Desative todas as regras antes de excluir o bot.`,
        activeCloneRules: cloneRules,
        requiresCloneRuleDeactivation: true
      })
    }
    
    // Descriptografar dados da sessão
    let sessionData
    try {
      sessionData = telegramService.decryptSessionData(session.sessionData)
    } catch (error) {
      console.error('❌ Erro ao descriptografar sessão:', error)
      return res.status(500).json({
        success: false,
        message: 'Erro ao acessar dados da sessão'
      })
    }
    
    // Executar exclusão automática via @BotFather
    console.log(`🤖 Iniciando exclusão automática do bot @${bot.username}...`)
    
    const deletionResult = await telegramService.deleteBotFromBotFather(
      sessionData,
      userId,
      session.id,
      bot.username
    )
    
    if (deletionResult.success) {
      console.log(`✅ Bot @${bot.username} excluído com sucesso`)
      
      // Log da atividade
      await telegramService.logCloneActivity(null, {
        type: 'bot_deleted',
        description: `Bot @${bot.username} excluído automaticamente do @BotFather`,
        userId: userId,
        sessionId: session.id,
        botId: botId,
        botUsername: bot.username,
        deletedFromBotFather: deletionResult.deletedFromBotFather,
        deletedFromDatabase: deletionResult.deletedFromDatabase
      })
      
      res.json({
        success: true,
        message: deletionResult.message,
        bot: {
          id: bot.id,
          name: bot.name,
          username: bot.username
        },
        deletionDetails: {
          deletedFromBotFather: deletionResult.deletedFromBotFather,
          deletedFromDatabase: deletionResult.deletedFromDatabase,
          instructions: deletionResult.instructions
        }
      })
    } else {
      console.error(`❌ Falha ao excluir bot @${bot.username}:`, deletionResult.message)
      
      res.status(400).json({
        success: false,
        message: deletionResult.message,
        error: deletionResult.error,
        botUsername: bot.username
      })
    }
    
  } catch (error) {
    console.error('❌ Erro no endpoint de exclusão de bot:', error)
    res.status(500).json({
      success: false,
      message: 'Erro interno do servidor ao excluir bot',
      error: error.message
    })
  }
})

// Nova rota para obter token usando comando /token direto
router.get('/:id/token-direct', async (req, res) => {
  try {
    const { id: botId } = req.params;
    const userId = req.user.id;

    // Buscar bot no banco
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

    // Buscar sessão ativa do usuário
    const session = await prisma.telegramSession.findFirst({
      where: {
        userId: userId,
        isConnected: true
      }
    });

    if (!session) {
      return res.status(400).json({
        success: false,
        message: 'Nenhuma sessão ativa encontrada. Faça login primeiro.'
      });
    }

    // Obter token usando comando direto
    const result = await telegramService.getBotTokenDirect(session, bot.username);

    if (result.success) {
      // Atualizar token no banco se obtido com sucesso
      if (result.token) {
        await prisma.bot.update({
          where: { id: botId },
          data: { token: result.token }
        });
      }

      res.json({
        success: true,
        message: `Token obtido com sucesso para @${bot.username}`,
        token: result.token,
        botUsername: bot.username
      });
    } else {
      res.status(400).json({
        success: false,
        message: result.message,
        error: result.error
      });
    }

  } catch (error) {
    console.error('❌ Erro ao obter token:', error);
    res.status(500).json({
      success: false,
      message: 'Erro interno do servidor',
      error: error.message
    });
  }
});

module.exports = router 