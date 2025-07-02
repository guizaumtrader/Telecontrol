const express = require('express');
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const { PrismaClient } = require('@prisma/client');
const subscriptionService = require('../services/subscription.service');
const logger = require('../config/logger');

const router = express.Router();
const prisma = new PrismaClient();

// Verificar se as tabelas necessárias existem
let tablesAvailable = false;

const checkTablesAvailability = async () => {
  try {
    await prisma.webhook.findFirst();
    await prisma.webhookPayload.findFirst();
    await prisma.telegramSession.findFirst();
    await prisma.cloneRule.findFirst();
    await prisma.activity.findFirst();
    tablesAvailable = true;
  } catch (error) {
    tablesAvailable = false;
  }
};

// Inicializar verificação
checkTablesAvailability();

// Middleware de autenticação simples
const getUserId = async (req) => {
  try {
    if (!tablesAvailable) {
      // Em modo simplificado, buscar apenas na tabela User
      let user = await prisma.user.findFirst();
      
      if (!user) {
        // Criar um usuário temporário se não existir nenhum
        user = await prisma.user.create({
          data: {
            email: 'admin@webhook.temp',
            password: '$2a$12$dummy.hash.for.temp.user', // Hash dummy
            plano: 'PLANO_10'
          }
        });
        console.log('Usuário temporário criado:', user.id);
      }
      
      return user.id;
    }

    let user = await prisma.user.findFirst();
    
    if (!user) {
      user = await prisma.user.create({
        data: {
          email: 'admin@webhook.temp',
          password: '$2a$12$dummy.hash.for.temp.user',
          plano: 'PLANO_10'
        }
      });
      console.log('Usuário temporário criado:', user.id);
    }
    
    return user.id;
  } catch (error) {
    console.error('Erro ao obter userId:', error);
    throw new Error('Erro ao obter usuário válido');
  }
};

// Webhook security middleware
const verifyWebhookSignature = (req, res, next) => {
  const signature = req.headers['x-webhook-signature'];
  const body = JSON.stringify(req.body);
  
  if (!signature) {
    return res.status(401).json({ error: 'Signature missing' });
  }

  const expectedSignature = crypto
    .createHmac('sha256', process.env.WEBHOOK_SECRET)
    .update(body)
    .digest('hex');

  if (signature !== expectedSignature) {
    return res.status(401).json({ error: 'Invalid signature' });
  }

  next();
};

// ===============================
// ENDPOINTS PARA SISTEMA DE WEBHOOKS
// ===============================

// Criar novo webhook
router.post('/create', async (req, res) => {
  try {
    if (!tablesAvailable) {
      return res.status(400).json({ 
        error: 'Funcionalidade não disponível - Schema simplificado',
        message: 'Configure o schema completo para usar webhooks',
        requiresFullSchema: true
      });
    }

    console.log('=== INICIO CRIAÇÃO WEBHOOK ===');
    console.log('Body recebido:', req.body);
    
    const { name } = req.body;
    console.log('Nome extraído:', name);
    
    const userId = await getUserId(req);
    console.log('UserId obtido:', userId);

    if (!name) {
      console.log('Erro: Nome não fornecido');
      return res.status(400).json({ error: 'Nome é obrigatório' });
    }

    // Gerar ID único e secret key
    const webhookId = `wh_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    const secretKey = `sk_${Math.random().toString(36).substr(2, 32)}`;
    console.log('IDs gerados:', { webhookId, secretKey });

    console.log('Tentando criar webhook no banco...');
    const webhook = await prisma.webhook.create({
      data: {
        userId: userId,
        webhookId: webhookId,
        name: name,
        secretKey: secretKey,
        status: 'PENDING'
      }
    });
    console.log('Webhook criado com sucesso:', webhook);

    res.status(201).json({
      success: true,
      webhook: {
        id: webhook.id,
        webhookId: webhook.webhookId,
        name: webhook.name,
        secretKey: webhook.secretKey,
        status: webhook.status,
        url: `${req.protocol}://${req.get('host')}/api/webhooks/receive/${webhook.webhookId}`,
        createdAt: webhook.createdAt
      }
    });

  } catch (error) {
    console.error('=== ERRO NA CRIAÇÃO DO WEBHOOK ===');
    console.error('Erro completo:', error);
    console.error('Stack trace:', error.stack);
    res.status(500).json({ 
      error: 'Erro interno do servidor',
      details: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

// Listar webhooks do usuário
router.get('/list', async (req, res) => {
  try {
    if (!tablesAvailable) {
      return res.json({
        success: true,
        webhooks: [],
        message: 'Funcionalidade não disponível - Schema simplificado'
      });
    }

    const userId = await getUserId(req);

    const webhooks = await prisma.webhook.findMany({
      where: { userId: userId },
      include: {
        _count: {
          select: { payloads: true }
        },
        payloads: {
          orderBy: { receivedAt: 'desc' },
          take: 1
        }
      },
      orderBy: { createdAt: 'desc' }
    });

    const formattedWebhooks = webhooks.map(webhook => ({
      id: webhook.id,
      webhookId: webhook.webhookId,
      name: webhook.name,
      secretKey: webhook.secretKey,
      status: webhook.status,
      url: `${req.protocol}://${req.get('host')}/api/webhooks/receive/${webhook.webhookId}`,
      totalEvents: webhook._count.payloads,
      lastEvent: webhook.payloads.length > 0 ? webhook.payloads[0].receivedAt : null,
      mappings: webhook.mappings,
      createdAt: webhook.createdAt
    }));

    res.json({
      success: true,
      webhooks: formattedWebhooks
    });

  } catch (error) {
    console.error('Erro ao listar webhooks:', error);
    res.status(500).json({ error: 'Erro interno do servidor' });
  }
});

// Atualizar webhook
router.put('/:webhookId', async (req, res) => {
  try {
    if (!tablesAvailable) {
      return res.status(400).json({ 
        error: 'Funcionalidade não disponível - Schema simplificado',
        requiresFullSchema: true
      });
    }

    const { webhookId } = req.params;
    const { name, mappings, status } = req.body;
    const userId = await getUserId(req);

    const webhook = await prisma.webhook.findFirst({
      where: { 
        webhookId: webhookId,
        userId: userId 
      }
    });

    if (!webhook) {
      return res.status(404).json({ error: 'Webhook não encontrado' });
    }

    const updatedWebhook = await prisma.webhook.update({
      where: { id: webhook.id },
      data: {
        ...(name && { name }),
        ...(mappings && { mappings }),
        ...(status && { status })
      }
    });

    res.json({
      success: true,
      webhook: updatedWebhook
    });

  } catch (error) {
    console.error('Erro ao atualizar webhook:', error);
    res.status(500).json({ error: 'Erro interno do servidor' });
  }
});

// Deletar webhook
router.delete('/:webhookId', async (req, res) => {
  try {
    if (!tablesAvailable) {
      return res.status(400).json({ 
        error: 'Funcionalidade não disponível - Schema simplificado',
        requiresFullSchema: true
      });
    }

    const { webhookId } = req.params;
    const userId = await getUserId(req);

    const webhook = await prisma.webhook.findFirst({
      where: { 
        webhookId: webhookId,
        userId: userId 
      }
    });

    if (!webhook) {
      return res.status(404).json({ error: 'Webhook não encontrado' });
    }

    await prisma.webhook.delete({
      where: { id: webhook.id }
    });

    res.json({
      success: true,
      message: 'Webhook deletado com sucesso'
    });

  } catch (error) {
    console.error('Erro ao deletar webhook:', error);
    res.status(500).json({ error: 'Erro interno do servidor' });
  }
});

// Receber webhook
router.post('/receive/:webhookId', async (req, res) => {
  try {
    if (!tablesAvailable) {
      return res.status(503).json({ 
        error: 'Serviço temporariamente indisponível - Schema simplificado',
        message: 'Configure o schema completo para processar webhooks'
      });
    }

    const { webhookId } = req.params;
    const payload = req.body;
    const ipAddress = req.ip;

    const webhook = await prisma.webhook.findFirst({
      where: { webhookId }
    });

    if (!webhook) {
      return res.status(404).json({ error: 'Webhook not found' });
    }

    // Store payload
    await prisma.webhookPayload.create({
      data: {
        webhookId: webhook.id,
        headers: JSON.stringify(req.headers),
        payloadData: payload,
        ipAddress: ipAddress
      }
    });

    // Update webhook stats
    await prisma.webhook.update({
      where: { id: webhook.id },
      data: {
        lastEventAt: new Date(),
        totalEvents: {
          increment: 1
        }
      }
    });

    res.status(200).json({ message: 'Webhook received successfully' });

  } catch (error) {
    console.error('Erro ao processar webhook:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Endpoint simplificado para teste
router.get('/test', (req, res) => {
  res.json({
    message: 'Sistema de webhooks funcionando',
    mode: tablesAvailable ? 'full' : 'simplified',
    timestamp: new Date().toISOString()
  });
});

// ===============================
// ENDPOINTS PARA ASSINATURAS VIA WEBHOOK
// ===============================

/**
 * POST /webhooks/subscription/purchase - Webhook de compra
 * Chamado quando um cliente compra um produto
 */
router.post('/subscription/purchase', async (req, res) => {
  try {
    logger.info('🛒 Webhook de compra recebido', { body: req.body });

    const {
      // Dados do cliente
      customer_name,
      customer_email,
      customer_phone,
      customer_cpf,
      
      // Dados do produto
      product_id,
      product_name,
      
      // Dados da compra
      transaction_id,
      amount,
      currency = 'BRL',
      
      // Configuração da assinatura (enviado pela plataforma de vendas)
      subscription_config
    } = req.body;

    // Validações básicas
    if (!customer_name || !customer_email) {
      return res.status(400).json({
        error: 'Dados do cliente incompletos',
        message: 'Nome e email são obrigatórios'
      });
    }

    if (!product_id || !subscription_config) {
      return res.status(400).json({
        error: 'Configuração de assinatura não encontrada',
        message: 'Produto deve ter configuração de assinatura associada'
      });
    }

    // Extrair configuração da assinatura
    const {
      user_id,        // ID do dono da plataforma
      session_id,     // Bot que vai gerenciar
      group_id,       // Grupo/Canal de destino
      plan_type = 'MENSAL',
      plan_days = 30
    } = subscription_config;

    if (!user_id || !session_id || !group_id) {
      return res.status(400).json({
        error: 'Configuração inválida',
        message: 'user_id, session_id e group_id são obrigatórios'
      });
    }

    // Criar assinatura
    const result = await subscriptionService.createFromWebhook({
      userId: user_id,
      sessionId: session_id,
      groupId: group_id,
      customerName: customer_name,
      customerEmail: customer_email,
      customerPhone: customer_phone,
      customerCPF: customer_cpf,
      externalProductId: product_id,
      externalCustomerId: transaction_id, // Usando transaction_id como customer_id
      planType: plan_type,
      planDays: plan_days
    });

    // Resposta de sucesso
    res.json({
      success: true,
      message: 'Assinatura criada com sucesso',
      data: {
        subscription_id: result.subscription.id,
        invite_link: result.inviteLink,
        customer_name: customer_name,
        group_name: result.subscription.group.name,
        expires_at: result.subscription.endDate
      }
    });

    // Log de sucesso
    logger.info('✅ Assinatura criada via webhook de compra', {
      subscriptionId: result.subscription.id,
      customerName: customer_name,
      productId: product_id
    });

  } catch (error) {
    logger.error('❌ Erro no webhook de compra', { error: error.message, body: req.body });
    
    res.status(500).json({
      error: 'Erro interno do servidor',
      message: error.message
    });
  }
});

/**
 * POST /webhooks/subscription/expire - Webhook de vencimento
 * Chamado quando uma assinatura vence
 */
router.post('/subscription/expire', async (req, res) => {
  try {
    logger.info('⏰ Webhook de vencimento recebido', { body: req.body });

    const {
      customer_email,
      customer_cpf,
      product_id,
      transaction_id,
      reason = 'expired'
    } = req.body;

    // Pelo menos um identificador deve ser fornecido
    if (!customer_email && !customer_cpf && !transaction_id) {
      return res.status(400).json({
        error: 'Identificador do cliente não fornecido',
        message: 'Forneça pelo menos email, CPF ou transaction_id'
      });
    }

    // Expirar assinatura
    const result = await subscriptionService.expireFromWebhook({
      customerEmail: customer_email,
      customerCPF: customer_cpf,
      externalProductId: product_id,
      externalCustomerId: transaction_id,
      reason
    });

    res.json({
      success: true,
      message: result.message,
      data: {
        expired_subscriptions: result.expiredSubscriptions
      }
    });

    logger.info('✅ Assinaturas expiradas via webhook', {
      count: result.expiredSubscriptions.length,
      reason
    });

  } catch (error) {
    logger.error('❌ Erro no webhook de vencimento', { error: error.message, body: req.body });
    
    res.status(500).json({
      error: 'Erro interno do servidor',
      message: error.message
    });
  }
});

/**
 * POST /webhooks/subscription/test - Endpoint de teste
 * Para testar a integração sem afetar dados reais
 */
router.post('/subscription/test', async (req, res) => {
  try {
    logger.info('🧪 Webhook de teste recebido', { body: req.body });

    const { action = 'purchase' } = req.body;

    if (action === 'purchase') {
      // Simular webhook de compra
      res.json({
        success: true,
        message: 'Webhook de compra simulado com sucesso',
        test_data: {
          subscription_id: 'test_' + Date.now(),
          invite_link: 'https://exemplo.com/invite/test_token',
          customer_name: req.body.customer_name || 'Cliente Teste',
          expires_at: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
        }
      });
    } else if (action === 'expire') {
      // Simular webhook de vencimento
      res.json({
        success: true,
        message: 'Webhook de vencimento simulado com sucesso',
        test_data: {
          expired_subscriptions: [
            {
              subscription_id: 'test_expired_' + Date.now(),
              customer_name: req.body.customer_name || 'Cliente Teste'
            }
          ]
        }
      });
    } else {
      res.status(400).json({
        error: 'Ação inválida',
        message: 'Use action: "purchase" ou "expire"'
      });
    }

  } catch (error) {
    logger.error('❌ Erro no webhook de teste', { error: error.message });
    res.status(500).json({
      error: 'Erro interno do servidor',
      message: error.message
    });
  }
});

module.exports = router; 