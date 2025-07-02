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
        // Atualizar grupo existente se houve mudanças
        const hasChanges = 
          existingGroup.name !== groupData.name ||
          existingGroup.type !== groupData.type ||
          existingGroup.participantCount !== groupData.participantCount

        if (hasChanges) {
          await prisma.group.update({
            where: { id: existingGroup.id },
            data: groupData
          })
          updated++
          console.log(`🔄 Grupo atualizado: ${groupData.name}`)
        }
      } else {
        // Criar novo grupo
        await prisma.group.create({
          data: {
            ...groupData,
            userId: req.user.id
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

module.exports = router 