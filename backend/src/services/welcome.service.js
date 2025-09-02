const axios = require('axios');
const { logger } = require('../utils/logger');

class WelcomeService {
  constructor() {
    this.name = 'WelcomeService';
  }

  /**
   * Enviar mensagem de boas-vindas para o usuário
   */
  async sendWelcomeMessage(config, userId, username, firstName, lastName) {
    try {
      logger.info(`📤 Enviando mensagem de boas-vindas para usuário ${userId}`);
      
      // Preparar dados da mensagem
      const messageData = {
        chat_id: userId,
        text: config.welcomeMessage,
        parse_mode: 'HTML'
      };

      // Adicionar botão se configurado
      if (config.welcomeButtonText && config.welcomeButtonUrl) {
        const keyboard = {
          inline_keyboard: [
            [{
              text: config.welcomeButtonText,
              url: config.welcomeButtonUrl
            }]
          ]
        };
        messageData.reply_markup = JSON.stringify(keyboard);
      }

      // Enviar mensagem via API do bot
      const response = await axios.post(
        `https://api.telegram.org/bot${config.bot.token}/sendMessage`,
        messageData,
        { timeout: 10000 }
      );

      if (response.data.ok) {
        logger.info(`✅ Mensagem de boas-vindas enviada com sucesso para usuário ${userId}`);
        return {
          success: true,
          messageId: response.data.result.message_id
        };
      } else {
        logger.error(`❌ Erro da API do Telegram ao enviar boas-vindas:`, response.data);
        return {
          success: false,
          error: 'Erro da API do Telegram'
        };
      }

    } catch (error) {
      logger.error(`❌ Erro ao enviar mensagem de boas-vindas para usuário ${userId}:`, error);
      return {
        success: false,
        error: error.message
      };
    }
  }

  /**
   * Aceitar membro automaticamente no grupo/canal
   */
  async acceptMember(config, userId) {
    try {
      logger.info(`✅ Aceitando membro ${userId} automaticamente no grupo ${config.groupId}`);
      
      // Preparar dados para aceitar membro
      const acceptData = {
        chat_id: config.groupId,
        user_id: userId
      };

      // Enviar requisição para aceitar membro
      const response = await axios.post(
        `https://api.telegram.org/bot${config.bot.token}/approveChatJoinRequest`,
        acceptData,
        { timeout: 10000 }
      );

      if (response.data.ok) {
        logger.info(`✅ Membro ${userId} aceito com sucesso no grupo ${config.groupId}`);
        return {
          success: true
        };
      } else {
        logger.error(`❌ Erro ao aceitar membro ${userId}:`, response.data);
        return {
          success: false,
          error: 'Erro da API do Telegram'
        };
      }

    } catch (error) {
      logger.error(`❌ Erro ao aceitar membro ${userId}:`, error);
      return {
        success: false,
        error: error.message
      };
    }
  }

  /**
   * Processar entrada de membro completo
   */
  async processMemberJoin(config, userId, username, firstName, lastName) {
    try {
      logger.info(`🎉 Processando entrada de membro: ${userId} (@${username}) no grupo ${config.groupName}`);

      // Se aceitação automática estiver ativada
      if (config.autoAccept) {
        const acceptResult = await this.acceptMember(config, userId);
        if (!acceptResult.success) {
          logger.warn(`⚠️ Falha ao aceitar membro automaticamente: ${acceptResult.error}`);
        }
      }

      // Enviar mensagem de boas-vindas
      const welcomeResult = await this.sendWelcomeMessage(config, userId, username, firstName, lastName);
      
      if (welcomeResult.success) {
        logger.info(`✅ Boas-vindas processadas com sucesso para ${userId}`);
        return {
          success: true,
          messageId: welcomeResult.messageId
        };
      } else {
        logger.error(`❌ Falha ao enviar boas-vindas: ${welcomeResult.error}`);
        return {
          success: false,
          error: welcomeResult.error
        };
      }

    } catch (error) {
      logger.error(`❌ Erro ao processar entrada de membro ${userId}:`, error);
      return {
        success: false,
        error: error.message
      };
    }
  }

  /**
   * Verificar se o bot tem permissões necessárias no grupo
   */
  async checkBotPermissions(config) {
    try {
      logger.info(`🔍 Verificando permissões do bot no grupo ${config.groupId}`);
      
      const response = await axios.post(
        `https://api.telegram.org/bot${config.bot.token}/getChatMember`,
        {
          chat_id: config.groupId,
          user_id: config.bot.id
        },
        { timeout: 10000 }
      );

      if (response.data.ok) {
        const member = response.data.result;
        const hasPermissions = member.status === 'administrator' || member.status === 'creator';
        
        logger.info(`📋 Status do bot no grupo: ${member.status} (${hasPermissions ? 'Tem permissões' : 'Sem permissões'})`);
        
        return {
          success: true,
          hasPermissions,
          status: member.status,
          permissions: member.permissions || {}
        };
      } else {
        logger.error(`❌ Erro ao verificar permissões:`, response.data);
        return {
          success: false,
          error: 'Erro da API do Telegram'
        };
      }

    } catch (error) {
      logger.error(`❌ Erro ao verificar permissões do bot:`, error);
      return {
        success: false,
        error: error.message
      };
    }
  }

  /**
   * Testar configuração de boas-vindas
   */
  async testWelcomeConfig(config, testUserId) {
    try {
      logger.info(`🧪 Testando configuração de boas-vindas: ${config.name}`);
      
      // Verificar permissões
      const permissionsResult = await this.checkBotPermissions(config);
      if (!permissionsResult.success) {
        return {
          success: false,
          error: 'Não foi possível verificar permissões do bot'
        };
      }

      if (!permissionsResult.hasPermissions) {
        return {
          success: false,
          error: 'Bot não tem permissões de administrador no grupo'
        };
      }

      // Testar envio de mensagem
      const welcomeResult = await this.sendWelcomeMessage(
        config, 
        testUserId, 
        'test_user', 
        'Teste', 
        'Usuário'
      );

      if (welcomeResult.success) {
        logger.info(`✅ Teste de boas-vindas realizado com sucesso`);
        return {
          success: true,
          messageId: welcomeResult.messageId
        };
      } else {
        return {
          success: false,
          error: welcomeResult.error
        };
      }

    } catch (error) {
      logger.error(`❌ Erro ao testar configuração:`, error);
      return {
        success: false,
        error: error.message
      };
    }
  }
}

module.exports = new WelcomeService();
