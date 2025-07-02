const express = require('express')
const { PrismaClient } = require('@prisma/client')
const authMiddleware = require('../middleware/auth')

const router = express.Router()
const prisma = new PrismaClient()

router.use(authMiddleware)

// Tipos de planos disponíveis
const PLAN_TYPES = {
  MENSAL: { days: 30, label: 'Mensal (30 dias)' },
  TRIMESTRAL: { days: 90, label: 'Trimestral (90 dias)' },
  SEMESTRAL: { days: 180, label: 'Semestral (180 dias)' },
  ANUAL: { days: 365, label: 'Anual (365 dias)' }
}

// GET /api/subscriptions - Listar todas as assinaturas
router.get('/', async (req, res) => {
  try {
    const { status, groupId, sessionId } = req.query

    const where = {
      userId: req.user.id
    }

    if (status) where.status = status
    if (groupId) where.groupId = groupId
    if (sessionId) where.sessionId = sessionId

    const subscriptions = await prisma.subscription.findMany({
      where,
      include: {
        session: {
          select: {
            id: true,
            sessionName: true,
            phoneNumber: true,
            isConnected: true
          }
        },
        group: {
          select: {
            id: true,
            name: true,
            groupId: true,
            type: true
          }
        }
      },
      orderBy: {
        createdAt: 'desc'
      }
    })

    // Calcular estatísticas
    const stats = {
      total: subscriptions.length,
      active: subscriptions.filter(s => s.status === 'ACTIVE').length,
      expired: subscriptions.filter(s => s.status === 'EXPIRED').length,
      pending: subscriptions.filter(s => s.status === 'PENDING').length,
      cancelled: subscriptions.filter(s => s.status === 'CANCELLED').length
    }

    res.json({
      subscriptions,
      stats,
      planTypes: PLAN_TYPES
    })
  } catch (error) {
    console.error('❌ Erro ao carregar assinaturas:', error)
    res.status(500).json({ error: 'Erro ao carregar assinaturas' })
  }
})

// POST /api/subscriptions - Criar nova assinatura
router.post('/', async (req, res) => {
  try {
    const {
      sessionId,
      groupId,
      customerName,
      customerPhone,
      customerUsername,
      customerTgId,
      planType
    } = req.body

    // Validações
    if (!sessionId) {
      return res.status(400).json({ error: 'Bot é obrigatório' })
    }

    if (!groupId) {
      return res.status(400).json({ error: 'Grupo/Canal é obrigatório' })
    }

    if (!customerName || !customerName.trim()) {
      return res.status(400).json({ error: 'Nome do cliente é obrigatório' })
    }

    if (!planType || !PLAN_TYPES[planType]) {
      return res.status(400).json({ error: 'Tipo de plano inválido' })
    }

    // Verificar se o bot existe e pertence ao usuário
    const session = await prisma.telegramSession.findFirst({
      where: {
        id: sessionId,
        userId: req.user.id
      }
    })

    if (!session) {
      return res.status(404).json({ error: 'Bot não encontrado' })
    }

    // Verificar se o grupo existe e pertence ao usuário
    const group = await prisma.group.findFirst({
      where: {
        id: groupId,
        userId: req.user.id
      }
    })

    if (!group) {
      return res.status(404).json({ error: 'Grupo/Canal não encontrado' })
    }

    // Verificar se já existe assinatura ativa para este cliente neste grupo
    if (customerTgId) {
      const existingSubscription = await prisma.subscription.findFirst({
        where: {
          userId: req.user.id,
          customerTgId,
          groupId,
          status: 'ACTIVE'
        }
      })

      if (existingSubscription) {
        return res.status(400).json({ error: 'Cliente já possui assinatura ativa neste grupo/canal' })
      }
    }

    const planConfig = PLAN_TYPES[planType]
    const startDate = new Date()
    const endDate = new Date(startDate.getTime() + (planConfig.days * 24 * 60 * 60 * 1000))

    const subscription = await prisma.subscription.create({
      data: {
        userId: req.user.id,
        sessionId,
        groupId,
        customerName: customerName.trim(),
        customerPhone: customerPhone?.trim() || null,
        customerUsername: customerUsername?.trim() || null,
        customerTgId: customerTgId?.trim() || null,
        planType,
        planDays: planConfig.days,
        startDate,
        endDate,
        status: 'ACTIVE'
      },
      include: {
        session: {
          select: {
            sessionName: true,
            phoneNumber: true
          }
        },
        group: {
          select: {
            name: true,
            groupId: true,
            type: true
          }
        }
      }
    })

    // Registrar atividade
    await prisma.activity.create({
      data: {
        userId: req.user.id,
        type: 'SUBSCRIPTION_CREATED',
        description: `Assinatura criada para ${customerName} no ${group.type === 'GROUP' ? 'grupo' : 'canal'} ${group.name}`
      }
    }).catch(() => {}) // Falha silenciosa

    res.status(201).json(subscription)
  } catch (error) {
    console.error('❌ Erro ao criar assinatura:', error)
    res.status(500).json({ error: 'Erro ao criar assinatura' })
  }
})

// PUT /api/subscriptions/:id - Atualizar assinatura
router.put('/:id', async (req, res) => {
  try {
    const { id } = req.params
    const {
      customerName,
      customerPhone,
      customerUsername,
      customerTgId,
      planType,
      status
    } = req.body

    // Verificar se a assinatura existe e pertence ao usuário
    const existingSubscription = await prisma.subscription.findFirst({
      where: {
        id,
        userId: req.user.id
      }
    })

    if (!existingSubscription) {
      return res.status(404).json({ error: 'Assinatura não encontrada' })
    }

    const updateData = {}

    if (customerName && customerName.trim()) {
      updateData.customerName = customerName.trim()
    }

    if (customerPhone !== undefined) {
      updateData.customerPhone = customerPhone?.trim() || null
    }

    if (customerUsername !== undefined) {
      updateData.customerUsername = customerUsername?.trim() || null
    }

    if (customerTgId !== undefined) {
      updateData.customerTgId = customerTgId?.trim() || null
    }

    if (status && ['ACTIVE', 'EXPIRED', 'CANCELLED', 'PENDING'].includes(status)) {
      updateData.status = status
    }

    // Se o tipo de plano mudou, recalcular datas
    if (planType && PLAN_TYPES[planType] && planType !== existingSubscription.planType) {
      const planConfig = PLAN_TYPES[planType]
      const startDate = existingSubscription.startDate
      const endDate = new Date(startDate.getTime() + (planConfig.days * 24 * 60 * 60 * 1000))
      
      updateData.planType = planType
      updateData.planDays = planConfig.days
      updateData.endDate = endDate
    }

    const updatedSubscription = await prisma.subscription.update({
      where: { id },
      data: updateData,
      include: {
        session: {
          select: {
            sessionName: true,
            phoneNumber: true
          }
        },
        group: {
          select: {
            name: true,
            groupId: true,
            type: true
          }
        }
      }
    })

    // Registrar atividade
    await prisma.activity.create({
      data: {
        userId: req.user.id,
        type: 'SUBSCRIPTION_UPDATED',
        description: `Assinatura de ${updatedSubscription.customerName} atualizada`
      }
    }).catch(() => {}) // Falha silenciosa

    res.json(updatedSubscription)
  } catch (error) {
    console.error('❌ Erro ao atualizar assinatura:', error)
    res.status(500).json({ error: 'Erro ao atualizar assinatura' })
  }
})

// DELETE /api/subscriptions/:id - Deletar assinatura
router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params

    // Verificar se a assinatura existe e pertence ao usuário
    const existingSubscription = await prisma.subscription.findFirst({
      where: {
        id,
        userId: req.user.id
      }
    })

    if (!existingSubscription) {
      return res.status(404).json({ error: 'Assinatura não encontrada' })
    }

    await prisma.subscription.delete({
      where: { id }
    })

    // Registrar atividade
    await prisma.activity.create({
      data: {
        userId: req.user.id,
        type: 'SUBSCRIPTION_DELETED',
        description: `Assinatura de ${existingSubscription.customerName} removida`
      }
    }).catch(() => {}) // Falha silenciosa

    res.json({ message: 'Assinatura removida com sucesso' })
  } catch (error) {
    console.error('❌ Erro ao deletar assinatura:', error)
    res.status(500).json({ error: 'Erro ao deletar assinatura' })
  }
})

// GET /api/subscriptions/expiring - Listar assinaturas expirando
router.get('/expiring', async (req, res) => {
  try {
    const { days = 7 } = req.query
    const checkDate = new Date()
    checkDate.setDate(checkDate.getDate() + parseInt(days))

    const expiringSubscriptions = await prisma.subscription.findMany({
      where: {
        userId: req.user.id,
        status: 'ACTIVE',
        endDate: {
          lte: checkDate
        }
      },
      include: {
        session: {
          select: {
            sessionName: true,
            phoneNumber: true
          }
        },
        group: {
          select: {
            name: true,
            groupId: true,
            type: true
          }
        }
      },
      orderBy: {
        endDate: 'asc'
      }
    })

    res.json(expiringSubscriptions)
  } catch (error) {
    console.error('❌ Erro ao carregar assinaturas expirando:', error)
    res.status(500).json({ error: 'Erro ao carregar assinaturas expirando' })
  }
})

// POST /api/subscriptions/:id/extend - Extender assinatura
router.post('/:id/extend', async (req, res) => {
  try {
    const { id } = req.params
    const { days } = req.body

    if (!days || days <= 0) {
      return res.status(400).json({ error: 'Quantidade de dias inválida' })
    }

    // Verificar se a assinatura existe e pertence ao usuário
    const existingSubscription = await prisma.subscription.findFirst({
      where: {
        id,
        userId: req.user.id
      }
    })

    if (!existingSubscription) {
      return res.status(404).json({ error: 'Assinatura não encontrada' })
    }

    const newEndDate = new Date(existingSubscription.endDate.getTime() + (days * 24 * 60 * 60 * 1000))

    const updatedSubscription = await prisma.subscription.update({
      where: { id },
      data: {
        endDate: newEndDate,
        status: 'ACTIVE' // Reativar se estava expirada
      },
      include: {
        session: {
          select: {
            sessionName: true,
            phoneNumber: true
          }
        },
        group: {
          select: {
            name: true,
            groupId: true,
            type: true
          }
        }
      }
    })

    // Registrar atividade
    await prisma.activity.create({
      data: {
        userId: req.user.id,
        type: 'SUBSCRIPTION_EXTENDED',
        description: `Assinatura de ${updatedSubscription.customerName} estendida por ${days} dias`
      }
    }).catch(() => {}) // Falha silenciosa

    res.json(updatedSubscription)
  } catch (error) {
    console.error('❌ Erro ao estender assinatura:', error)
    res.status(500).json({ error: 'Erro ao estender assinatura' })
  }
})

// GET /api/subscriptions/options - Buscar opções para dropdowns
router.get('/options', async (req, res) => {
  try {
    // Buscar bots conectados
    const sessions = await prisma.telegramSession.findMany({
      where: {
        userId: req.user.id,
        isConnected: true
      },
      select: {
        id: true,
        sessionName: true,
        phoneNumber: true
      },
      orderBy: {
        sessionName: 'asc'
      }
    })

    // Buscar grupos/canais
    const groups = await prisma.group.findMany({
      where: {
        userId: req.user.id
      },
      select: {
        id: true,
        name: true,
        groupId: true,
        type: true
      },
      orderBy: {
        name: 'asc'
      }
    })

    res.json({
      sessions,
      groups,
      planTypes: PLAN_TYPES
    })
  } catch (error) {
    console.error('❌ Erro ao carregar opções:', error)
    res.status(500).json({ error: 'Erro ao carregar opções' })
  }
})

module.exports = router 