const express = require('express')
const router = express.Router()
const { PrismaClient } = require('@prisma/client')
const authMiddleware = require('../middleware/auth')
const logger = require('../utils/logger')

const prisma = new PrismaClient()

// Aplicar middleware de autenticação
router.use(authMiddleware)

// GET /api/products - Listar produtos do usuário
router.get('/', async (req, res) => {
  try {
    const products = await prisma.product.findMany({
      where: { userId: req.user.id },
      include: {
        session: { select: { sessionName: true, phoneNumber: true } },
        group: { select: { name: true, type: true } },
        _count: { select: { subscriptions: true } }
      },
      orderBy: { createdAt: 'desc' }
    })

    res.json({
      success: true,
      products: products.map(product => ({
        ...product,
        activeSubscriptions: product._count.subscriptions
      }))
    })
  } catch (error) {
    logger.error('Erro ao listar produtos:', error)
    res.status(500).json({
      success: false,
      error: 'Erro interno do servidor'
    })
  }
})

// POST /api/products - Criar novo produto
router.post('/', async (req, res) => {
  try {
    const {
      sessionId,
      groupId,
      name,
      description,
      price,
      planType = 'MENSAL',
      planDays = 30,
      externalProductId,
      externalOfferId,
      platformName,
      allowMultiple = true,
      maxSubscriptions
    } = req.body

    // Validações
    if (!sessionId || !groupId || !name) {
      return res.status(400).json({
        success: false,
        error: 'Campos obrigatórios: sessionId, groupId, name'
      })
    }

    // Verificar se sessão e grupo pertencem ao usuário
    const [session, group] = await Promise.all([
      prisma.telegramSession.findFirst({
        where: { id: sessionId, userId: req.user.id }
      }),
      prisma.group.findFirst({
        where: { id: groupId, userId: req.user.id }
      })
    ])

    if (!session) {
      return res.status(404).json({
        success: false,
        error: 'Sessão não encontrada'
      })
    }

    if (!group) {
      return res.status(404).json({
        success: false,
        error: 'Grupo/Canal não encontrado'
      })
    }

    // Criar produto
    const product = await prisma.product.create({
      data: {
        userId: req.user.id,
        sessionId,
        groupId,
        name: name.trim(),
        description: description?.trim(),
        price: price ? parseFloat(price) : null,
        planType,
        planDays: parseInt(planDays),
        externalProductId: externalProductId?.trim(),
        externalOfferId: externalOfferId?.trim(),
        platformName: platformName?.toUpperCase(),
        allowMultiple,
        maxSubscriptions: maxSubscriptions ? parseInt(maxSubscriptions) : null
      },
      include: {
        session: { select: { sessionName: true, phoneNumber: true } },
        group: { select: { name: true, type: true } }
      }
    })

    res.status(201).json({
      success: true,
      product
    })
  } catch (error) {
    logger.error('Erro ao criar produto:', error)
    res.status(500).json({
      success: false,
      error: error.message || 'Erro interno do servidor'
    })
  }
})

// GET /api/products/:id - Obter produto específico
router.get('/:id', async (req, res) => {
  try {
    const product = await prisma.product.findFirst({
      where: { 
        id: req.params.id,
        userId: req.user.id 
      },
      include: {
        session: { select: { sessionName: true, phoneNumber: true } },
        group: { select: { name: true, type: true } },
        subscriptions: {
          select: {
            id: true,
            customerName: true,
            status: true,
            startDate: true,
            endDate: true
          },
          orderBy: { createdAt: 'desc' }
        }
      }
    })

    if (!product) {
      return res.status(404).json({
        success: false,
        error: 'Produto não encontrado'
      })
    }

    res.json({
      success: true,
      product
    })
  } catch (error) {
    logger.error('Erro ao obter produto:', error)
    res.status(500).json({
      success: false,
      error: 'Erro interno do servidor'
    })
  }
})

// PUT /api/products/:id - Atualizar produto
router.put('/:id', async (req, res) => {
  try {
    const {
      name,
      description,
      price,
      planType,
      planDays,
      externalProductId,
      externalOfferId,
      platformName,
      allowMultiple,
      maxSubscriptions,
      isActive
    } = req.body

    const product = await prisma.product.update({
      where: { 
        id: req.params.id,
        userId: req.user.id 
      },
      data: {
        name: name?.trim(),
        description: description?.trim(),
        price: price ? parseFloat(price) : null,
        planType,
        planDays: planDays ? parseInt(planDays) : undefined,
        externalProductId: externalProductId?.trim(),
        externalOfferId: externalOfferId?.trim(),
        platformName: platformName?.toUpperCase(),
        allowMultiple,
        maxSubscriptions: maxSubscriptions ? parseInt(maxSubscriptions) : null,
        isActive
      },
      include: {
        session: { select: { sessionName: true, phoneNumber: true } },
        group: { select: { name: true, type: true } }
      }
    })

    res.json({
      success: true,
      product
    })
  } catch (error) {
    logger.error('Erro ao atualizar produto:', error)
    res.status(500).json({
      success: false,
      error: error.message || 'Erro interno do servidor'
    })
  }
})

// DELETE /api/products/:id - Excluir produto
router.delete('/:id', async (req, res) => {
  try {
    // Verificar se há assinaturas ativas
    const activeSubscriptions = await prisma.subscription.count({
      where: {
        productId: req.params.id,
        status: 'ACTIVE'
      }
    })

    if (activeSubscriptions > 0) {
      return res.status(400).json({
        success: false,
        error: `Não é possível excluir produto com ${activeSubscriptions} assinatura(s) ativa(s)`
      })
    }

    await prisma.product.delete({
      where: { 
        id: req.params.id,
        userId: req.user.id 
      }
    })

    res.json({
      success: true,
      message: 'Produto excluído com sucesso'
    })
  } catch (error) {
    logger.error('Erro ao excluir produto:', error)
    res.status(500).json({
      success: false,
      error: error.message || 'Erro interno do servidor'
    })
  }
})

// GET /api/products/:id/webhook-url - Obter URL do webhook para o produto
router.get('/:id/webhook-url', async (req, res) => {
  try {
    const product = await prisma.product.findFirst({
      where: { 
        id: req.params.id,
        userId: req.user.id 
      }
    })

    if (!product) {
      return res.status(404).json({
        success: false,
        error: 'Produto não encontrado'
      })
    }

    const baseUrl = process.env.WEBHOOK_BASE_URL || `${req.protocol}://${req.get('host')}`
    const webhookUrl = `${baseUrl}/api/products/webhook/${product.id}`

    res.json({
      success: true,
      webhookUrl,
      instructions: {
        hotmart: 'Configure esta URL no painel do Hotmart em Ferramentas > Postback',
        monetizze: 'Configure esta URL no painel da Monetizze em Configurações > Webhook',
        kiwify: 'Configure esta URL no painel da Kiwify em Produto > Webhook'
      }
    })
  } catch (error) {
    logger.error('Erro ao gerar URL do webhook:', error)
    res.status(500).json({
      success: false,
      error: 'Erro interno do servidor'
    })
  }
})

module.exports = router 