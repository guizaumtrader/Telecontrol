const express = require('express')
const { PrismaClient } = require('@prisma/client')
const authMiddleware = require('../middleware/auth')
const telegramService = require('../services/telegramService')

const router = express.Router()
const prisma = new PrismaClient()

router.use(authMiddleware)

// GET /api/groups - Listar todos os grupos do usuário
router.get('/', async (req, res) => {
  try {
    const groups = await prisma.group.findMany({
      where: {
        userId: req.user.id
      },
      orderBy: {
        createdAt: 'desc'
      }
    })

    res.json(groups)
  } catch (error) {
    console.error('❌ Erro ao carregar grupos:', error)
    res.status(500).json({ error: 'Erro ao carregar grupos' })
  }
})

// POST /api/groups - Criar novo grupo
router.post('/', async (req, res) => {
  try {
    const { name, groupId, type = 'GROUP' } = req.body

    // Validações
    if (!name || !name.trim()) {
      return res.status(400).json({ error: 'Nome do grupo é obrigatório' })
    }

    if (!groupId || !groupId.trim()) {
      return res.status(400).json({ error: 'ID do grupo é obrigatório' })
    }

    if (!['GROUP', 'CHANNEL'].includes(type)) {
      return res.status(400).json({ error: 'Tipo deve ser GROUP ou CHANNEL' })
    }

    // Verificar se já existe um grupo com este ID para o usuário
    const existingGroup = await prisma.group.findFirst({
      where: {
        userId: req.user.id,
        groupId: groupId.trim()
      }
    })

    if (existingGroup) {
      return res.status(400).json({ error: 'Já existe um grupo/canal com este ID' })
    }

    const group = await prisma.group.create({
      data: {
        userId: req.user.id,
        name: name.trim(),
        groupId: groupId.trim(),
        type
      }
    })

    // Registrar atividade
    await prisma.activity.create({
      data: {
        userId: req.user.id,
        type: 'GROUP_CREATED',
        description: `Grupo/Canal "${name.trim()}" adicionado`
      }
    }).catch(() => {}) // Falha silenciosa se tabela não existir

    res.status(201).json(group)
  } catch (error) {
    console.error('❌ Erro ao criar grupo:', error)
    res.status(500).json({ error: 'Erro ao criar grupo' })
  }
})

// PUT /api/groups/:id - Atualizar grupo
router.put('/:id', async (req, res) => {
  try {
    const { id } = req.params
    const { name, groupId, type } = req.body

    // Verificar se o grupo existe e pertence ao usuário
    const existingGroup = await prisma.group.findFirst({
      where: {
        id,
        userId: req.user.id
      }
    })

    if (!existingGroup) {
      return res.status(404).json({ error: 'Grupo não encontrado' })
    }

    // Validações
    if (!name || !name.trim()) {
      return res.status(400).json({ error: 'Nome do grupo é obrigatório' })
    }

    if (!groupId || !groupId.trim()) {
      return res.status(400).json({ error: 'ID do grupo é obrigatório' })
    }

    if (!['GROUP', 'CHANNEL'].includes(type)) {
      return res.status(400).json({ error: 'Tipo deve ser GROUP ou CHANNEL' })
    }

    // Verificar se já existe outro grupo com este ID
    if (groupId.trim() !== existingGroup.groupId) {
      const duplicateGroup = await prisma.group.findFirst({
        where: {
          userId: req.user.id,
          groupId: groupId.trim(),
          NOT: {
            id
          }
        }
      })

      if (duplicateGroup) {
        return res.status(400).json({ error: 'Já existe outro grupo/canal com este ID' })
      }
    }

    const updatedGroup = await prisma.group.update({
      where: { id },
      data: {
        name: name.trim(),
        groupId: groupId.trim(),
        type
      }
    })

    // Registrar atividade
    await prisma.activity.create({
      data: {
        userId: req.user.id,
        type: 'GROUP_UPDATED',
        description: `Grupo/Canal "${name.trim()}" atualizado`
      }
    }).catch(() => {}) // Falha silenciosa se tabela não existir

    res.json(updatedGroup)
  } catch (error) {
    console.error('❌ Erro ao atualizar grupo:', error)
    res.status(500).json({ error: 'Erro ao atualizar grupo' })
  }
})

// DELETE /api/groups/:id - Deletar grupo
router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params

    // Verificar se o grupo existe e pertence ao usuário
    const existingGroup = await prisma.group.findFirst({
      where: {
        id,
        userId: req.user.id
      }
    })

    if (!existingGroup) {
      return res.status(404).json({ error: 'Grupo não encontrado' })
    }

    await prisma.group.delete({
      where: { id }
    })

    // Registrar atividade
    await prisma.activity.create({
      data: {
        userId: req.user.id,
        type: 'GROUP_DELETED',
        description: `Grupo/Canal "${existingGroup.name}" removido`
      }
    }).catch(() => {}) // Falha silenciosa se tabela não existir

    res.json({ message: 'Grupo deletado com sucesso' })
  } catch (error) {
    console.error('❌ Erro ao deletar grupo:', error)
    res.status(500).json({ error: 'Erro ao deletar grupo' })
  }
})

// GET /api/groups/telegram/:sessionId - Buscar grupos do Telegram (funcionalidade adicional)
router.get('/telegram/:sessionId', async (req, res) => {
  try {
    const { sessionId } = req.params
    
    const session = await prisma.telegramSession.findFirst({
      where: {
        id: sessionId,
        userId: req.user.id
      }
    }).catch(() => null)

    if (!session) {
      return res.status(404).json({ error: 'Sessão não encontrada' })
    }

    if (!session.isConnected || !session.sessionData) {
      return res.status(400).json({ 
        error: 'Sessão não está conectada ao Telegram',
        needsConnection: true
      })
    }

    // Esta funcionalidade requer o TelegramService
    // Para o escopo atual, retornamos um array vazio
    res.json({ 
      groups: [],
      message: 'Funcionalidade de importação de grupos do Telegram será implementada em breve'
    })
  } catch (error) {
    console.error('❌ Erro ao buscar grupos do Telegram:', error)
    res.status(500).json({ error: 'Erro ao buscar grupos do Telegram' })
  }
})

// GET /api/groups/sync-from-telegram/:sessionId - Sincronizar grupos do Telegram
router.get('/sync-from-telegram/:sessionId', async (req, res) => {
  try {
    const { sessionId } = req.params
    
    const session = await prisma.telegramSession.findFirst({
      where: {
        id: sessionId,
        userId: req.user.id
      }
    })

    if (!session) {
      return res.status(404).json({ error: 'Sessão não encontrada' })
    }

    if (!session.isConnected || !session.sessionData) {
      return res.status(400).json({ 
        error: 'Sessão não está conectada ao Telegram',
        needsConnection: true
      })
    }

    console.log(`🔍 Sincronizando grupos do Telegram para usuário: ${req.user.id}`)
    
    // Buscar grupos atuais do banco de dados
    const existingGroups = await prisma.group.findMany({
      where: {
        userId: req.user.id
      }
    })

    // Buscar grupos do Telegram
    const telegramGroups = await telegramService.getGroupsAndChannels(session.sessionData)
    
    console.log(`📋 Encontrados ${telegramGroups.length} grupos no Telegram`)
    console.log(`📋 Existem ${existingGroups.length} grupos no banco`)

    let created = 0
    let updated = 0
    let deleted = 0

    // Criar/atualizar grupos encontrados no Telegram
    for (const tgGroup of telegramGroups) {
      const existingGroup = existingGroups.find(g => g.groupId === tgGroup.id)
      
      const groupData = {
        name: tgGroup.title,
        groupId: tgGroup.id,
        type: tgGroup.type === 'channel' ? 'CHANNEL' : 'GROUP',
        participantCount: tgGroup.membersCount || 0
      }

      if (existingGroup) {
        // Atualizar grupo existente se houve mudanças (INCLUINDO sessionId)
        const hasChanges = 
          existingGroup.name !== groupData.name ||
          existingGroup.type !== groupData.type ||
          existingGroup.participantCount !== groupData.participantCount ||
          existingGroup.sessionId !== sessionId  // CORREÇÃO: Verificar sessionId também

        if (hasChanges) {
          await prisma.group.update({
            where: { id: existingGroup.id },
            data: {
              ...groupData,
              sessionId  // CORREÇÃO: Incluir sessionId na atualização
            }
          })
          updated++
          console.log(`🔄 Grupo atualizado: ${groupData.name} (sessionId: ${sessionId})`)
        } else {
          console.log(`ℹ️ Grupo já está atualizado: ${groupData.name}`)
        }
      } else {
        // Criar novo grupo
        await prisma.group.create({
          data: {
            ...groupData,
            userId: req.user.id,
            sessionId
          }
        })
        created++
        console.log(`✅ Novo grupo criado: ${groupData.name}`)
      }
    }

    // Verificar grupos que não existem mais no Telegram (removidos/sem acesso)
    const telegramGroupIds = telegramGroups.map(g => g.id)
    const groupsToDelete = existingGroups.filter(g => !telegramGroupIds.includes(g.groupId))

    for (const groupToDelete of groupsToDelete) {
      // Apenas marcar como removido ou deletar dependendo da estratégia
      // Por segurança, vou apenas registrar mas não deletar automaticamente
      console.log(`⚠️ Grupo não encontrado no Telegram: ${groupToDelete.name} (ID: ${groupToDelete.groupId})`)
    }

    // Registrar atividade
    await prisma.activity.create({
      data: {
        userId: req.user.id,
        type: 'GROUPS_SYNCED',
        description: `Sincronização concluída: ${created} criados, ${updated} atualizados`
      }
    }).catch(() => {}) // Falha silenciosa se tabela não existir

    res.json({
      success: true,
      message: 'Sincronização concluída com sucesso',
      stats: {
        found: telegramGroups.length,
        created,
        updated,
        deleted,
        total: existingGroups.length + created
      },
      groups: telegramGroups
    })
  } catch (error) {
    console.error('❌ Erro ao sincronizar grupos do Telegram:', error)
    res.status(500).json({ 
      error: 'Erro ao sincronizar grupos do Telegram',
      details: error.message
    })
  }
})

// POST /api/groups/:groupId/bots/add - Adicionar bot como administrador em um grupo/canal
router.post('/:groupId/bots/add', async (req, res) => {
  try {
    const { groupId } = req.params
    const { botUsername, sessionId, adminPermissions } = req.body

    // Validações
    if (!botUsername || !botUsername.trim()) {
      return res.status(400).json({ error: 'Username do bot é obrigatório' })
    }

    if (!sessionId || !sessionId.trim()) {
      return res.status(400).json({ error: 'ID da sessão é obrigatório' })
    }

    // Verificar se o grupo existe e pertence ao usuário
    const group = await prisma.group.findFirst({
      where: {
        id: groupId,
        userId: req.user.id
      }
    })

    if (!group) {
      return res.status(404).json({ error: 'Grupo não encontrado' })
    }

    // Verificar se a sessão existe e está conectada
    const session = await prisma.telegramSession.findFirst({
      where: {
        id: sessionId,
        userId: req.user.id,
        isConnected: true
      }
    })

    if (!session) {
      return res.status(404).json({ error: 'Sessão não encontrada ou desconectada' })
    }

    // Descriptografar dados da sessão
    const sessionData = {
      sessionString: telegramService.decryptSessionData(session.sessionData),
      sessionName: session.sessionName,
      phoneNumber: session.phoneNumber
    }

    // Adicionar bot como administrador
    const result = await telegramService.addBotAsAdmin(
      sessionData, 
      group.groupId, 
      botUsername.startsWith('@') ? botUsername : `@${botUsername}`,
      adminPermissions
    )

    // Registrar atividade
    await prisma.activity.create({
      data: {
        userId: req.user.id,
        type: 'BOT_ADDED_AS_ADMIN',
        description: `Bot @${botUsername} adicionado como administrador no grupo "${group.name}"`
      }
    }).catch(() => {}) // Falha silenciosa se tabela não existir

    res.json({
      success: true,
      message: result.message,
      data: {
        groupName: group.name,
        groupId: group.groupId,
        botUsername: result.botUsername,
        sessionName: session.sessionName
      }
    })

  } catch (error) {
    console.error('❌ Erro ao adicionar bot como admin:', error)
    res.status(500).json({ 
      error: 'Erro ao adicionar bot como administrador',
      message: error.message 
    })
  }
})

// DELETE /api/groups/:groupId/bots/:botUsername - Remover bot do grupo/canal
router.delete('/:groupId/bots/:botUsername', async (req, res) => {
  try {
    const { groupId, botUsername } = req.params
    const { sessionId, removeFromGroup = false } = req.body

    // Validações
    if (!sessionId || !sessionId.trim()) {
      return res.status(400).json({ error: 'ID da sessão é obrigatório' })
    }

    // Verificar se o grupo existe e pertence ao usuário
    const group = await prisma.group.findFirst({
      where: {
        id: groupId,
        userId: req.user.id
      }
    })

    if (!group) {
      return res.status(404).json({ error: 'Grupo não encontrado' })
    }

    // Verificar se a sessão existe e está conectada
    const session = await prisma.telegramSession.findFirst({
      where: {
        id: sessionId,
        userId: req.user.id,
        isConnected: true
      }
    })

    if (!session) {
      return res.status(404).json({ error: 'Sessão não encontrada ou desconectada' })
    }

    // Descriptografar dados da sessão
    const sessionData = {
      sessionString: telegramService.decryptSessionData(session.sessionData),
      sessionName: session.sessionName,
      phoneNumber: session.phoneNumber
    }

    // Remover bot ou despromover
    const result = await telegramService.removeBotAdmin(
      sessionData, 
      group.groupId, 
      botUsername.startsWith('@') ? botUsername : `@${botUsername}`,
      removeFromGroup
    )

    // Registrar atividade
    const actionType = removeFromGroup ? 'BOT_REMOVED_FROM_GROUP' : 'BOT_DEMOTED'
    const actionDescription = removeFromGroup 
      ? `Bot @${botUsername} removido do grupo "${group.name}"`
      : `Bot @${botUsername} despromovido no grupo "${group.name}"`

    await prisma.activity.create({
      data: {
        userId: req.user.id,
        type: actionType,
        description: actionDescription
      }
    }).catch(() => {}) // Falha silenciosa se tabela não existir

    res.json({
      success: true,
      message: result.message,
      data: {
        groupName: group.name,
        groupId: group.groupId,
        botUsername: botUsername,
        action: result.action,
        sessionName: session.sessionName
      }
    })

  } catch (error) {
    console.error('❌ Erro ao gerenciar bot:', error)
    res.status(500).json({ 
      error: 'Erro ao gerenciar bot',
      message: error.message 
    })
  }
})

// GET /api/groups/:groupId/admins - Listar administradores do grupo/canal
router.get('/:groupId/admins', async (req, res) => {
  try {
    const { groupId } = req.params
    const { sessionId } = req.query

    // Validações
    if (!sessionId || !sessionId.trim()) {
      return res.status(400).json({ error: 'ID da sessão é obrigatório' })
    }

    // Verificar se o grupo existe e pertence ao usuário
    const group = await prisma.group.findFirst({
      where: {
        id: groupId,
        userId: req.user.id
      }
    })

    if (!group) {
      return res.status(404).json({ error: 'Grupo não encontrado' })
    }

    // Verificar se a sessão existe e está conectada
    const session = await prisma.telegramSession.findFirst({
      where: {
        id: sessionId,
        userId: req.user.id,
        isConnected: true
      }
    })

    if (!session) {
      return res.status(404).json({ error: 'Sessão não encontrada ou desconectada' })
    }

    // Descriptografar dados da sessão
    const sessionData = {
      sessionString: telegramService.decryptSessionData(session.sessionData),
      sessionName: session.sessionName,
      phoneNumber: session.phoneNumber
    }

    // Obter lista de administradores
    const result = await telegramService.getGroupAdmins(sessionData, group.groupId)

    res.json({
      success: true,
      data: {
        groupName: group.name,
        groupId: group.groupId,
        admins: result.admins,
        total: result.total,
        bots: result.bots,
        users: result.users,
        sessionName: session.sessionName
      }
    })

  } catch (error) {
    console.error('❌ Erro ao obter administradores:', error)
    res.status(500).json({ 
      error: 'Erro ao obter administradores',
      message: error.message 
    })
  }
})

// DELETE /api/groups/:groupId/admins/:adminId - Remover administrador do grupo/canal
router.delete('/:groupId/admins/:adminId', async (req, res) => {
  try {
    const { groupId, adminId } = req.params
    const { sessionId, removeFromGroup = false } = req.body

    // Validações
    if (!sessionId || !sessionId.trim()) {
      return res.status(400).json({ error: 'ID da sessão é obrigatório' })
    }

    // Verificar se o grupo existe e pertence ao usuário
    const group = await prisma.group.findFirst({
      where: {
        id: groupId,
        userId: req.user.id
      }
    })

    if (!group) {
      return res.status(404).json({ error: 'Grupo não encontrado' })
    }

    // Verificar se a sessão existe e está conectada
    const session = await prisma.telegramSession.findFirst({
      where: {
        id: sessionId,
        userId: req.user.id,
        isConnected: true
      }
    })

    if (!session) {
      return res.status(404).json({ error: 'Sessão não encontrada ou desconectada' })
    }

    // Descriptografar dados da sessão
    const sessionData = {
      sessionString: telegramService.decryptSessionData(session.sessionData),
      sessionName: session.sessionName,
      phoneNumber: session.phoneNumber
    }

    // Remover administrador
    const result = await telegramService.removeAdmin(
      sessionData, 
      group.groupId, 
      adminId,
      removeFromGroup
    )

    // Registrar atividade
    const actionType = removeFromGroup ? 'ADMIN_REMOVED_FROM_GROUP' : 'ADMIN_DEMOTED'
    const actionDescription = removeFromGroup 
      ? `Administrador removido do grupo "${group.name}"`
      : `Administrador despromovido no grupo "${group.name}"`

    await prisma.activity.create({
      data: {
        userId: req.user.id,
        type: actionType,
        description: actionDescription
      }
    }).catch(() => {}) // Falha silenciosa se tabela não existir

    res.json({
      success: true,
      message: result.message,
      data: {
        groupName: group.name,
        groupId: group.groupId,
        adminId: adminId,
        action: result.action,
        sessionName: session.sessionName
      }
    })

  } catch (error) {
    console.error('❌ Erro ao remover administrador:', error)
    res.status(500).json({ 
      error: 'Erro ao remover administrador',
      message: error.message 
    })
  }
})

// GET /api/groups/available-bots - Listar bots disponíveis do usuário
router.get('/available-bots', async (req, res) => {
  try {
    const { sessionId } = req.query

    // Validações
    if (!sessionId || !sessionId.trim()) {
      return res.status(400).json({ error: 'ID da sessão é obrigatório' })
    }

    // Verificar se a sessão existe e está conectada
    const session = await prisma.telegramSession.findFirst({
      where: {
        id: sessionId,
        userId: req.user.id,
        isConnected: true
      }
    })

    if (!session) {
      return res.status(404).json({ error: 'Sessão não encontrada ou desconectada' })
    }

    // Descriptografar dados da sessão
    const sessionData = {
      sessionString: telegramService.decryptSessionData(session.sessionData),
      sessionName: session.sessionName,
      phoneNumber: session.phoneNumber
    }

    // Obter bots disponíveis
    const result = await telegramService.getAvailableBotsForGroup(sessionData, req.user.id)

    res.json({
      success: true,
      data: {
        bots: result.bots,
        total: result.total,
        sessionName: session.sessionName
      }
    })

  } catch (error) {
    console.error('❌ Erro ao obter bots disponíveis:', error)
    res.status(500).json({ 
      error: 'Erro ao obter bots disponíveis',
      message: error.message 
    })
  }
})

// POST /api/groups/:groupId/members/add - Adicionar membro ao grupo/canal
router.post('/:groupId/members/add', async (req, res) => {
  try {
    const { groupId } = req.params
    const { usernameOrPhone, sessionId } = req.body

    // Validações
    if (!usernameOrPhone || !usernameOrPhone.trim()) {
      return res.status(400).json({ error: 'Username ou telefone é obrigatório' })
    }

    if (!sessionId || !sessionId.trim()) {
      return res.status(400).json({ error: 'ID da sessão é obrigatório' })
    }

    // Verificar se o grupo existe e pertence ao usuário
    const group = await prisma.group.findFirst({
      where: {
        id: groupId,
        userId: req.user.id
      }
    })

    if (!group) {
      return res.status(404).json({ error: 'Grupo não encontrado' })
    }

    // Verificar se a sessão existe e está conectada
    const session = await prisma.telegramSession.findFirst({
      where: {
        id: sessionId,
        userId: req.user.id,
        isConnected: true
      }
    })

    if (!session) {
      return res.status(404).json({ error: 'Sessão não encontrada ou desconectada' })
    }

    // Descriptografar dados da sessão
    const sessionData = {
      sessionString: telegramService.decryptSessionData(session.sessionData),
      sessionName: session.sessionName,
      phoneNumber: session.phoneNumber
    }

    // Adicionar membro ao grupo/canal
    const result = await telegramService.addMemberToGroup(
      sessionData,
      group.groupId,
      usernameOrPhone.trim()
    )

    // Registrar atividade
    const groupType = group.type === 'CHANNEL' ? 'canal' : 'grupo'
    await prisma.activity.create({
      data: {
        userId: req.user.id,
        type: 'MEMBER_ADDED_TO_GROUP',
        description: `Membro ${usernameOrPhone} adicionado ao ${groupType} "${group.name}"`
      }
    }).catch(() => {}) // Falha silenciosa se tabela não existir

    res.json({
      success: true,
      message: result.message,
      data: {
        groupName: group.name,
        groupId: group.groupId,
        memberAdded: usernameOrPhone.trim(),
        groupType: groupType,
        sessionName: session.sessionName
      }
    })

  } catch (error) {
    console.error('❌ Erro ao adicionar membro:', error)
    res.status(500).json({ 
      error: 'Erro ao adicionar membro',
      message: error.message 
    })
  }
})

module.exports = router 