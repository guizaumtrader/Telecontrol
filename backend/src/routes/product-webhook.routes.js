const express = require('express')
const router = express.Router()
const { PrismaClient } = require('@prisma/client')
const crypto = require('crypto')
const subscriptionService = require('../services/subscription.service')
const logger = require('../utils/logger')

const prisma = new PrismaClient()

// Middleware para log de webhooks
const webhookLogger = (req, res, next) => {
  const timestamp = new Date().toISOString()
  console.log(`🔔 [${timestamp}] Webhook de produto recebido: ${req.method} ${req.path}`)
  console.log(`🔔 Headers:`, Object.keys(req.headers))
  console.log(`🔔 Body:`, JSON.stringify(req.body, null, 2))
  next()
}

// POST /api/products/webhook/:productId - Webhook público para receber compras
router.post('/webhook/:productId', webhookLogger, async (req, res) => {
  try {
    const { productId } = req.params
    const webhookData = req.body

    console.log(`🔔 Processando webhook para produto: ${productId}`)

    // Buscar produto
    const product = await prisma.product.findFirst({
      where: { 
        id: productId,
        isActive: true 
      },
      include: {
        user: true,
        session: true,
        group: true
      }
    })

    if (!product) {
      console.log(`❌ Produto não encontrado: ${productId}`)
      return res.status(404).json({
        success: false,
        error: 'Produto não encontrado'
      })
    }

    // Processar webhook baseado na plataforma
    let processedData
    switch (product.platformName) {
      case 'HOTMART':
        processedData = await processHotmartWebhook(webhookData, product)
        break
      case 'MONETIZZE':
        processedData = await processMonetizzeWebhook(webhookData, product)
        break
      case 'KIWIFY':
        processedData = await processKiwifyWebhook(webhookData, product)
        break
      default:
        processedData = await processGenericWebhook(webhookData, product)
    }

    if (!processedData) {
      console.log(`ℹ️ Webhook ignorado - evento não relevante`)
      return res.json({ success: true, message: 'Evento ignorado' })
    }

    // Criar assinatura automaticamente
    const result = await createSubscriptionFromWebhook(processedData, product)

    console.log(`✅ Assinatura criada via webhook: ${result.subscription.id}`)
    
    res.json({
      success: true,
      message: 'Webhook processado com sucesso',
      subscriptionId: result.subscription.id,
      inviteLink: result.inviteLink
    })

  } catch (error) {
    console.error('❌ Erro ao processar webhook:', error)
    // Sempre retornar 200 para evitar reenvios desnecessários
    res.json({
      success: false,
      error: error.message,
      message: 'Erro processado'
    })
  }
})

// Processar webhook do Hotmart
async function processHotmartWebhook(data, product) {
  const { event, data: eventData } = data

  // Apenas processar compras aprovadas
  if (event !== 'PURCHASE_COMPLETE' && event !== 'PURCHASE_APPROVED') {
    return null
  }

  const buyer = eventData.buyer || {}
  const purchase = eventData.purchase || {}

  return {
    customerName: buyer.name || 'Cliente',
    customerEmail: buyer.email,
    customerPhone: buyer.checkout_phone,
    customerCPF: buyer.document,
    externalProductId: purchase.product?.id?.toString(),
    externalCustomerId: buyer.id?.toString(),
    externalTransactionId: purchase.transaction?.toString(),
    externalStatus: purchase.status,
    planType: product.planType,
    planDays: product.planDays,
    webhookData: data
  }
}

// Processar webhook da Monetizze
async function processMonetizzeWebhook(data, product) {
  const { tipoEvento, comprador, produto, transacao } = data

  // Apenas processar vendas aprovadas
  if (tipoEvento !== 'venda' && tipoEvento !== 'aprovacao') {
    return null
  }

  return {
    customerName: comprador?.nome || 'Cliente',
    customerEmail: comprador?.email,
    customerPhone: comprador?.telefone,
    customerCPF: comprador?.documento,
    externalProductId: produto?.codigo?.toString(),
    externalCustomerId: comprador?.id?.toString(),
    externalTransactionId: transacao?.codigo?.toString(),
    externalStatus: transacao?.status,
    planType: product.planType,
    planDays: product.planDays,
    webhookData: data
  }
}

// Processar webhook da Kiwify
async function processKiwifyWebhook(data, product) {
  const { event_type, Customer, Product, Order } = data

  // Apenas processar pedidos pagos
  if (event_type !== 'order.paid') {
    return null
  }

  return {
    customerName: Customer?.full_name || 'Cliente',
    customerEmail: Customer?.email,
    customerPhone: Customer?.mobile,
    customerCPF: Customer?.CPF,
    externalProductId: Product?.Id?.toString(),
    externalCustomerId: Customer?.id?.toString(),
    externalTransactionId: Order?.id?.toString(),
    externalStatus: Order?.order_status,
    planType: product.planType,
    planDays: product.planDays,
    webhookData: data
  }
}

// Processar webhook genérico
async function processGenericWebhook(data, product) {
  // Tentar extrair dados de forma genérica
  const customerName = data.customer_name || data.nome || data.name || 'Cliente'
  const customerEmail = data.customer_email || data.email
  const customerPhone = data.customer_phone || data.telefone || data.phone

  return {
    customerName,
    customerEmail,
    customerPhone,
    externalProductId: data.product_id || data.produto_id,
    externalCustomerId: data.customer_id || data.cliente_id,
    externalTransactionId: data.transaction_id || data.transacao_id,
    externalStatus: data.status,
    planType: product.planType,
    planDays: product.planDays,
    webhookData: data
  }
}

// Criar assinatura a partir do webhook
async function createSubscriptionFromWebhook(processedData, product) {
  try {
    // Verificar se já existe assinatura para este cliente/produto
    const existingSubscription = await prisma.subscription.findFirst({
      where: {
        productId: product.id,
        customerEmail: processedData.customerEmail,
        status: 'ACTIVE'
      }
    })

    if (existingSubscription && !product.allowMultiple) {
      console.log(`ℹ️ Cliente já possui assinatura ativa para este produto`)
      return { subscription: existingSubscription, inviteLink: existingSubscription.inviteLink }
    }

    // Gerar token único para o link
    const inviteToken = crypto.randomBytes(32).toString('hex')
    const baseUrl = process.env.WEBHOOK_BASE_URL || 'http://localhost:3000'
    const inviteLink = `${baseUrl}/invite/${inviteToken}`

    // Calcular datas
    const startDate = new Date()
    const endDate = new Date(startDate.getTime() + (processedData.planDays * 24 * 60 * 60 * 1000))

    // Criar assinatura
    const subscription = await prisma.subscription.create({
      data: {
        userId: product.userId,
        sessionId: product.sessionId,
        groupId: product.groupId,
        productId: product.id,
        customerName: processedData.customerName,
        customerEmail: processedData.customerEmail,
        customerPhone: processedData.customerPhone,
        customerCPF: processedData.customerCPF,
        externalProductId: processedData.externalProductId,
        externalCustomerId: processedData.externalCustomerId,
        externalTransactionId: processedData.externalTransactionId,
        externalStatus: processedData.externalStatus,
        planType: processedData.planType,
        planDays: processedData.planDays,
        startDate,
        endDate,
        status: 'ACTIVE',
        inviteToken,
        inviteLink,
        webhookData: processedData.webhookData
      },
      include: {
        product: true,
        group: true,
        session: true
      }
    })

    // Log da criação
    console.log(`✅ Nova assinatura criada:`, {
      id: subscription.id,
      customer: subscription.customerName,
      product: product.name,
      group: product.group.name,
      inviteLink
    })

    return { subscription, inviteLink }

  } catch (error) {
    console.error('❌ Erro ao criar assinatura via webhook:', error)
    throw error
  }
}

// GET /api/products/webhook/:productId/test - Testar webhook
router.get('/webhook/:productId/test', async (req, res) => {
  try {
    const { productId } = req.params

    const product = await prisma.product.findFirst({
      where: { id: productId },
      include: {
        user: true,
        session: true,
        group: true
      }
    })

    if (!product) {
      return res.status(404).json({
        success: false,
        error: 'Produto não encontrado'
      })
    }

    const baseUrl = process.env.WEBHOOK_BASE_URL || `${req.protocol}://${req.get('host')}`
    const webhookUrl = `${baseUrl}/api/products/webhook/${productId}`

    res.json({
      success: true,
      product: {
        id: product.id,
        name: product.name,
        platform: product.platformName,
        group: product.group.name
      },
      webhookUrl,
      testData: getTestWebhookData(product.platformName),
      instructions: `Para testar, envie um POST para ${webhookUrl} com os dados de exemplo`
    })

  } catch (error) {
    console.error('Erro ao testar webhook:', error)
    res.status(500).json({
      success: false,
      error: 'Erro interno do servidor'
    })
  }
})

// Dados de teste para diferentes plataformas
function getTestWebhookData(platform) {
  switch (platform) {
    case 'HOTMART':
      return {
        event: 'PURCHASE_COMPLETE',
        data: {
          buyer: {
            name: 'Maria Silva',
            email: 'maria@exemplo.com',
            checkout_phone: '+5511999999999',
            document: '123.456.789-00'
          },
          purchase: {
            product: { id: 12345 },
            transaction: 'HP123456789',
            status: 'COMPLETE'
          }
        }
      }
    
    case 'MONETIZZE':
      return {
        tipoEvento: 'venda',
        comprador: {
          nome: 'Maria Silva',
          email: 'maria@exemplo.com',
          telefone: '+5511999999999',
          documento: '123.456.789-00'
        },
        produto: { codigo: 12345 },
        transacao: { codigo: 'MZ123456789', status: 'aprovada' }
      }
    
    case 'KIWIFY':
      return {
        event_type: 'order.paid',
        Customer: {
          full_name: 'Maria Silva',
          email: 'maria@exemplo.com',
          mobile: '+5511999999999',
          CPF: '123.456.789-00'
        },
        Product: { Id: 12345 },
        Order: { id: 'KW123456789', order_status: 'paid' }
      }
    
    default:
      return {
        customer_name: 'Maria Silva',
        customer_email: 'maria@exemplo.com',
        customer_phone: '+5511999999999',
        product_id: 12345,
        transaction_id: 'TEST123456789',
        status: 'approved'
      }
  }
}

module.exports = router 