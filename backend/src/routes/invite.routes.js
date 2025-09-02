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
      return res.status(400).send(`
        <!DOCTYPE html>
        <html lang="pt-BR">
        <head>
          <meta charset="UTF-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
          <title>Link Inválido</title>
          <style>
            body { font-family: Arial, sans-serif; text-align: center; padding: 50px; background: #f5f5f5; }
            .container { max-width: 500px; margin: 0 auto; background: white; padding: 30px; border-radius: 10px; box-shadow: 0 2px 10px rgba(0,0,0,0.1); }
            .error { color: #e74c3c; font-size: 18px; }
          </style>
        </head>
        <body>
          <div class="container">
            <h1 class="error">❌ Link Inválido</h1>
            <p>Este link de convite não é válido.</p>
          </div>
        </body>
        </html>
      `);
    }

    // Verificar se o token existe e está válido
    const subscription = await subscriptionService.findByToken(token);
    
    if (!subscription) {
      return res.status(404).send(`
        <!DOCTYPE html>
        <html lang="pt-BR">
        <head>
          <meta charset="UTF-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
          <title>Link Expirado</title>
          <style>
            body { font-family: Arial, sans-serif; text-align: center; padding: 50px; background: #f5f5f5; }
            .container { max-width: 500px; margin: 0 auto; background: white; padding: 30px; border-radius: 10px; box-shadow: 0 2px 10px rgba(0,0,0,0.1); }
            .error { color: #e74c3c; font-size: 18px; }
          </style>
        </head>
        <body>
          <div class="container">
            <h1 class="error">⏰ Link Expirado</h1>
            <p>Este link de convite não é válido ou já expirou.</p>
            <p>Entre em contato com quem compartilhou este link para obter um novo.</p>
          </div>
        </body>
        </html>
      `);
    }

    // Retornar página de instruções para o usuário
    const isExpired = new Date() > subscription.endDate;
    
    // 🎯 CORREÇÃO: Usar link direto do canal/grupo em vez de bot genérico
    let channelLink = '';
    
    // Prioridade 1: Se tem link personalizado configurado
    if (subscription.group.telegramLink) {
      channelLink = subscription.group.telegramLink;
      console.log('✅ Usando link personalizado:', channelLink);
    } else {
      // Prioridade 2: Gerar link baseado no tipo e ID
      if (subscription.group.type === 'CHANNEL') {
        // Para canais: tentar formato público primeiro
        channelLink = `https://t.me/joinchat/${subscription.group.groupId}`;
      } else if (subscription.group.type === 'GROUP') {
        // Para grupos: usar joinchat com o ID
        channelLink = `https://t.me/joinchat/${subscription.group.groupId}`;
      } else {
        // Fallback genérico
        channelLink = `https://t.me/joinchat/${subscription.group.groupId}`;
      }
      console.log('⚠️  Usando link gerado automaticamente:', channelLink);
      console.log('💡 Dica: Configure o telegramLink correto no banco para melhor resultado');
    }
    
    console.log('🔗 Canal Link final:', channelLink, 'para grupo:', subscription.group.name, 'tipo:', subscription.group.type);
    
    res.send(`
      <!DOCTYPE html>
      <html lang="pt-BR">
      <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Convite para ${subscription.group.name}</title>
        <style>
          body { 
            font-family: Arial, sans-serif; 
            text-align: center; 
            padding: 20px; 
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            min-height: 100vh;
            margin: 0;
            display: flex;
            align-items: center;
            justify-content: center;
          }
          .container { 
            max-width: 500px; 
            background: white; 
            padding: 40px; 
            border-radius: 15px; 
            box-shadow: 0 10px 30px rgba(0,0,0,0.2);
          }
          .success { color: #27ae60; font-size: 24px; margin-bottom: 20px; }
          .group-name { color: #2c3e50; font-size: 20px; font-weight: bold; margin: 15px 0; }
          .customer-name { color: #7f8c8d; font-size: 16px; margin-bottom: 25px; }
          .telegram-btn { 
            display: inline-block;
            background: #0088cc; 
            color: white; 
            padding: 15px 30px; 
            text-decoration: none; 
            border-radius: 25px; 
            font-size: 18px;
            margin: 20px 0;
            transition: background 0.3s;
          }
          .telegram-btn:hover { background: #006699; }
          .instructions { 
            text-align: left; 
            background: #f8f9fa; 
            padding: 20px; 
            border-radius: 10px; 
            margin-top: 25px;
          }
          .instructions h3 { color: #2c3e50; margin-top: 0; }
          .instructions ol { padding-left: 20px; }
          .instructions li { margin: 10px 0; color: #555; }
          .expiry { color: #e74c3c; font-size: 14px; margin-top: 20px; }
          ${isExpired ? '.expired { color: #e74c3c; font-size: 18px; }' : ''}
        </style>
      </head>
      <body>
        <div class="container">
          ${isExpired ? `
            <h1 class="expired">⏰ Convite Expirado</h1>
            <p>Este convite para <strong>${subscription.group.name}</strong> expirou em ${subscription.endDate.toLocaleDateString('pt-BR')}.</p>
            <p>Entre em contato para obter um novo convite.</p>
          ` : `
            <h1 class="success">🎉 Convite Válido!</h1>
            <div class="group-name">📱 ${subscription.group.name}</div>
            <div class="customer-name">👤 ${subscription.customerName}</div>
            
            <a href="${channelLink}" class="telegram-btn">
              📲 Entrar no ${subscription.group.type === 'GROUP' ? 'Grupo' : 'Canal'}
            </a>
            
            <div class="instructions">
              <h3>📋 Como funciona:</h3>
              <ol>
                <li>Clique no botão azul acima</li>
                <li>Você será redirecionado para o Telegram</li>
                <li>Solicite acesso ao ${subscription.group.type === 'GROUP' ? 'grupo' : 'canal'}</li>
                <li>Aguarde a aprovação do administrador</li>
              </ol>
              <p><strong>💡 Dica:</strong> Se o link não funcionar, copie e cole no Telegram: <code>${channelLink}</code></p>
            </div>
            
            <div class="expiry">
              ⏰ Este convite expira em: ${subscription.endDate.toLocaleDateString('pt-BR')} às ${subscription.endDate.toLocaleTimeString('pt-BR')}
            </div>
          `}
        </div>
      </body>
      </html>
    `);

  } catch (error) {
    logger.error('❌ Erro ao processar link de convite', { error: error.message, token: req.params.token });
    res.status(500).send(`
      <!DOCTYPE html>
      <html lang="pt-BR">
      <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Erro no Servidor</title>
        <style>
          body { font-family: Arial, sans-serif; text-align: center; padding: 50px; background: #f5f5f5; }
          .container { max-width: 500px; margin: 0 auto; background: white; padding: 30px; border-radius: 10px; box-shadow: 0 2px 10px rgba(0,0,0,0.1); }
          .error { color: #e74c3c; font-size: 18px; }
        </style>
      </head>
      <body>
        <div class="container">
          <h1 class="error">⚠️ Erro no Servidor</h1>
          <p>Ocorreu um erro ao processar seu convite.</p>
          <p>Tente novamente em alguns minutos.</p>
        </div>
      </body>
      </html>
    `);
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