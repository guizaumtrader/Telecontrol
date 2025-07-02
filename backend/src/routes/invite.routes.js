const express = require('express');
const subscriptionService = require('../services/subscription.service');
const logger = require('../config/logger');

const router = express.Router();

/**
 * GET /invite/:token - Processar clique no link de convite
 * Esta rota será chamada quando o usuário clicar no link personalizado
 */
router.get('/:token', async (req, res) => {
  try {
    const { token } = req.params;
    
    if (!token) {
      return res.status(400).json({ 
        error: 'Token não fornecido',
        message: 'Link inválido' 
      });
    }

    // Verificar se o token existe e está válido
    const subscription = await subscriptionService.findByToken(token);
    
    if (!subscription) {
      return res.status(404).json({
        error: 'Link inválido ou expirado',
        message: 'Este link de convite não é válido ou já expirou.'
      });
    }

    // Retornar página de instruções para o usuário
    res.json({
      success: true,
      message: 'Link válido! Clique no botão abaixo para entrar no grupo.',
      subscription: {
        customerName: subscription.customerName,
        groupName: subscription.group.name,
        groupType: subscription.group.type,
        expiresAt: subscription.endDate
      },
      telegramLink: `https://t.me/bot?start=${token}`,
      instructions: [
        '1. Clique no link do Telegram acima',
        '2. Inicie uma conversa com o bot',
        '3. Você será automaticamente adicionado ao grupo/canal'
      ]
    });

  } catch (error) {
    logger.error('❌ Erro ao processar link de convite', { error: error.message, token: req.params.token });
    res.status(500).json({ 
      error: 'Erro interno do servidor',
      message: 'Tente novamente em alguns minutos' 
    });
  }
});

/**
 * POST /invite/process - Processar entrada via bot
 * Esta rota será chamada pelo bot quando o usuário iniciar conversa
 */
router.post('/process', async (req, res) => {
  try {
    const { token, telegramUserId, username, firstName, lastName } = req.body;

    if (!token || !telegramUserId) {
      return res.status(400).json({ 
        error: 'Dados obrigatórios não fornecidos',
        message: 'Token e ID do Telegram são obrigatórios' 
      });
    }

    // Processar convite
    const result = await subscriptionService.processInviteClick(
      token, 
      telegramUserId.toString(), 
      username
    );

    res.json({
      success: true,
      message: result.message,
      data: {
        groupName: result.subscription.group?.name,
        groupType: result.subscription.group?.type,
        customerName: result.subscription.customerName,
        expiresAt: result.subscription.endDate
      }
    });

  } catch (error) {
    logger.error('❌ Erro ao processar entrada via bot', { error: error.message, body: req.body });
    
    // Diferentes tipos de erro
    if (error.message.includes('inválido ou expirado')) {
      return res.status(404).json({
        error: 'Link inválido',
        message: 'Este link de convite não é válido ou já expirou.'
      });
    }

    if (error.message.includes('Cliente Telegram não disponível')) {
      return res.status(503).json({
        error: 'Serviço temporariamente indisponível',
        message: 'O bot responsável está temporariamente offline. Tente novamente em alguns minutos.'
      });
    }

    res.status(500).json({ 
      error: 'Erro interno do servidor',
      message: 'Não foi possível processar sua solicitação. Tente novamente em alguns minutos.' 
    });
  }
});

/**
 * GET /invite/validate/:token - Validar token sem processar
 * Para verificar se um link é válido antes de mostrar para o usuário
 */
router.get('/validate/:token', async (req, res) => {
  try {
    const { token } = req.params;
    
    const subscription = await subscriptionService.findByToken(token);
    
    if (!subscription) {
      return res.status(404).json({
        valid: false,
        message: 'Link inválido ou expirado'
      });
    }

    res.json({
      valid: true,
      message: 'Link válido',
      data: {
        customerName: subscription.customerName,
        groupName: subscription.group.name,
        groupType: subscription.group.type,
        expiresAt: subscription.endDate,
        isExpired: new Date() > subscription.endDate
      }
    });

  } catch (error) {
    logger.error('❌ Erro ao validar token', { error: error.message, token: req.params.token });
    res.status(500).json({ 
      valid: false,
      message: 'Erro ao validar link' 
    });
  }
});

module.exports = router; 