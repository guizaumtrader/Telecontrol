const express = require('express')
const router = express.Router()
const subscriptionService = require('../services/subscription.service')
const authMiddleware = require('../middleware/auth.middleware')
const logger = require('../utils/logger')

// Aplicar middleware de autenticação em todas as rotas
router.use(authMiddleware)

// GET /api/subscriptions/options - Carregar opções para dropdowns
router.get('/options', async (req, res) => {
  try {
    const options = await subscriptionService.getOptions(req.user.id)
    
    res.json({
      success: true,
      sessions: options.sessions || [],
      groups: options.groups || [],
      planTypes: {
        MENSAL: { label: 'Mensal (30 dias)', days: 30 },
        TRIMESTRAL: { label: 'Trimestral (90 dias)', days: 90 },
        SEMESTRAL: { label: 'Semestral (180 dias)', days: 180 },
        ANUAL: { label: 'Anual (365 dias)', days: 365 },
        VITALICIO: { label: 'Vitalício', days: 3650 }
      }
    })
  } catch (error) {
    logger.error('Erro ao carregar opções:', error)
    res.status(500).json({
      success: false,
      error: 'Erro interno do servidor'
    })
  }
})

// GET /api/subscriptions - Listar assinaturas com filtros
router.get('/', async (req, res) => {
  try {
    const { status, groupId, sessionId, page = 1, limit = 50 } = req.query
    
    const filters = {
      userId: req.user.id,
      ...(status && { status }),
      ...(groupId && { groupId }),
      ...(sessionId && { sessionId })
    }

    const result = await subscriptionService.getSubscriptions(filters, {
      page: parseInt(page),
      limit: parseInt(limit)
    })

    res.json({
      success: true,
      subscriptions: result.subscriptions,
      stats: result.stats,
      pagination: result.pagination
    })
  } catch (error) {
    logger.error('Erro ao listar assinaturas:', error)
    res.status(500).json({
      success: false,
      error: 'Erro interno do servidor'
    })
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

    // Validações básicas
    if (!sessionId || !groupId || !customerName || !planType) {
      return res.status(400).json({
        success: false,
        error: 'Campos obrigatórios: sessionId, groupId, customerName, planType'
      })
    }

    const subscriptionData = {
      sessionId,
      groupId,
      customerName,
      customerPhone: customerPhone || null,
      customerUsername: customerUsername || null,
      customerTgId: customerTgId || null,
      planType,
      userId: req.user.id
    }

    const subscription = await subscriptionService.createSubscription(subscriptionData)

    res.status(201).json({
      success: true,
      subscription
    })
  } catch (error) {
    logger.error('Erro ao criar assinatura:', error)
    res.status(500).json({
      success: false,
      error: error.message || 'Erro interno do servidor'
    })
  }
})

// GET /api/subscriptions/:id - Obter assinatura específica
router.get('/:id', async (req, res) => {
  try {
    const subscription = await subscriptionService.getSubscriptionById(req.params.id, req.user.id)
    
    if (!subscription) {
      return res.status(404).json({
        success: false,
        error: 'Assinatura não encontrada'
      })
    }

    res.json({
      success: true,
      subscription
    })
  } catch (error) {
    logger.error('Erro ao obter assinatura:', error)
    res.status(500).json({
      success: false,
      error: 'Erro interno do servidor'
    })
  }
})

// PUT /api/subscriptions/:id - Atualizar assinatura
router.put('/:id', async (req, res) => {
  try {
    const {
      customerName,
      customerPhone,
      customerUsername,
      customerTgId,
      planType
    } = req.body

    const updateData = {
      customerName,
      customerPhone: customerPhone || null,
      customerUsername: customerUsername || null,
      customerTgId: customerTgId || null,
      planType
    }

    const subscription = await subscriptionService.updateSubscription(
      req.params.id,
      updateData,
      req.user.id
    )

    if (!subscription) {
      return res.status(404).json({
        success: false,
        error: 'Assinatura não encontrada'
      })
    }

    res.json({
      success: true,
      subscription
    })
  } catch (error) {
    logger.error('Erro ao atualizar assinatura:', error)
    res.status(500).json({
      success: false,
      error: error.message || 'Erro interno do servidor'
    })
  }
})

// POST /api/subscriptions/:id/extend - Estender assinatura
router.post('/:id/extend', async (req, res) => {
  try {
    const { days } = req.body

    if (!days || isNaN(days) || days <= 0) {
      return res.status(400).json({
        success: false,
        error: 'Número de dias inválido'
      })
    }

    const subscription = await subscriptionService.extendSubscription(
      req.params.id,
      parseInt(days),
      req.user.id
    )

    if (!subscription) {
      return res.status(404).json({
        success: false,
        error: 'Assinatura não encontrada'
      })
    }

    res.json({
      success: true,
      subscription,
      message: `Assinatura estendida por ${days} dias`
    })
  } catch (error) {
    logger.error('Erro ao estender assinatura:', error)
    res.status(500).json({
      success: false,
      error: error.message || 'Erro interno do servidor'
    })
  }
})

// DELETE /api/subscriptions/:id - Excluir assinatura
router.delete('/:id', async (req, res) => {
  try {
    const deleted = await subscriptionService.deleteSubscription(req.params.id, req.user.id)

    if (!deleted) {
      return res.status(404).json({
        success: false,
        error: 'Assinatura não encontrada'
      })
    }

    res.json({
      success: true,
      message: 'Assinatura excluída com sucesso'
    })
  } catch (error) {
    logger.error('Erro ao excluir assinatura:', error)
    res.status(500).json({
      success: false,
      error: error.message || 'Erro interno do servidor'
    })
  }
})

// POST /api/subscriptions/:id/activate - Ativar assinatura manualmente
router.post('/:id/activate', async (req, res) => {
  try {
    const subscription = await subscriptionService.activateSubscription(req.params.id, req.user.id)

    if (!subscription) {
      return res.status(404).json({
        success: false,
        error: 'Assinatura não encontrada'
      })
    }

    res.json({
      success: true,
      subscription,
      message: 'Assinatura ativada com sucesso'
    })
  } catch (error) {
    logger.error('Erro ao ativar assinatura:', error)
    res.status(500).json({
      success: false,
      error: error.message || 'Erro interno do servidor'
    })
  }
})

// POST /api/subscriptions/:id/cancel - Cancelar assinatura
router.post('/:id/cancel', async (req, res) => {
  try {
    const subscription = await subscriptionService.cancelSubscription(req.params.id, req.user.id)

    if (!subscription) {
      return res.status(404).json({
        success: false,
        error: 'Assinatura não encontrada'
      })
    }

    res.json({
      success: true,
      subscription,
      message: 'Assinatura cancelada com sucesso'
    })
  } catch (error) {
    logger.error('Erro ao cancelar assinatura:', error)
    res.status(500).json({
      success: false,
      error: error.message || 'Erro interno do servidor'
    })
  }
})

module.exports = router 