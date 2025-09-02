const axios = require('axios');
const { PrismaClient } = require('@prisma/client');
const flowExecutionService = require('./flowExecution.service');
const leadCaptureService = require('./leadCapture.service');

const prisma = new PrismaClient();

class TelegramPollingService {
  constructor() {
    this.isRunning = false;
    this.pollingIntervals = new Map(); // Bot ID -> Interval
    this.lastUpdateIds = new Map(); // Bot Token -> Last Update ID
    this.activeBots = new Map(); // Bot Token -> Bot Data
  }

  /**
   * Iniciar polling para todos os bots ativos
   */
  async startPolling() {
    try {
      console.log('🚀 INICIANDO SISTEMA DE POLLING...');
      
      // Buscar todos os bots com token
      const bots = await prisma.bot.findMany({
        where: {
          token: {
            not: null
          }
        }
      });

      if (bots.length === 0) {
        console.log('⚠️ Nenhum bot com token encontrado');
        return;
      }

      console.log(`✅ Encontrados ${bots.length} bot(s) para polling`);

      // Iniciar polling para cada bot
      for (const bot of bots) {
        this.startBotPolling(bot);
      }

      this.isRunning = true;
      console.log('🎯 SISTEMA DE POLLING ATIVO!');
      console.log('📱 Bots estão escutando mensagens via polling');

    } catch (error) {
      console.error('❌ Erro ao iniciar polling:', error);
    }
  }

  /**
   * Iniciar polling para um bot específico
   */
  async startBotPolling(bot) {
    try {
      console.log(`🤖 Iniciando polling para @${bot.username}...`);

      // Validar token primeiro
      const isValid = await this.validateBotToken(bot.token);
      if (!isValid) {
        console.log(`❌ Token inválido para @${bot.username}`);
        return;
      }

      // Armazenar dados do bot
      this.activeBots.set(bot.token, bot);

      // Limpar webhook se existir
      await this.clearWebhook(bot.token);

      // Configurar offset inicial
      this.lastUpdateIds.set(bot.token, 0);

      // Iniciar loop de polling
      const pollInterval = setInterval(async () => {
        await this.pollUpdates(bot.token);
      }, 3000); // Polling a cada 3 segundos para evitar sobrecarga

      // Armazenar interval para poder parar depois
      this.pollingIntervals.set(bot.id, pollInterval);

      console.log(`✅ Polling ativo para @${bot.username}`);

    } catch (error) {
      console.error(`❌ Erro ao iniciar polling para @${bot.username}:`, error);
    }
  }

  /**
   * Validar token do bot
   */
  async validateBotToken(token) {
    try {
      const response = await axios.get(`https://api.telegram.org/bot${token}/getMe`, {
        timeout: 10000
      });
      return response.data.ok;
    } catch (error) {
      return false;
    }
  }

  /**
   * Limpar webhook para usar polling
   */
  async clearWebhook(token) {
    try {
      await axios.post(`https://api.telegram.org/bot${token}/deleteWebhook`);
      console.log(`🗑️ Webhook removido para usar polling`);
    } catch (error) {
      console.log(`⚠️ Erro ao remover webhook: ${error.message}`);
    }
  }

  /**
   * Fazer polling de updates para um bot
   */
  async pollUpdates(botToken) {
    try {
      const offset = this.lastUpdateIds.get(botToken) + 1;

      const response = await axios.get(`https://api.telegram.org/bot${botToken}/getUpdates`, {
        params: {
          offset: offset,
          limit: 10, // Reduzir limite para evitar sobrecarga
          timeout: 2, // Timeout mais baixo
          allowed_updates: ['message', 'edited_message', 'callback_query']
        },
        timeout: 10000
      });

      if (!response.data.ok) {
        // Tratar erro 409 especificamente
        if (response.data.error_code === 409) {
          console.log(`⚠️ Conflito no polling (409) - pode haver outra instância rodando`);
          return;
        }
        console.error(`❌ Erro no polling: ${response.data.description}`);
        return;
      }

      const updates = response.data.result;

      if (updates.length > 0) {
        console.log(`📨 ${updates.length} nova(s) mensagem(ns) para bot ${botToken.substring(0, 10)}...`);

        // Processar cada update sequencialmente (não paralelo)
        for (const update of updates) {
          // Verificar se já processamos este update
          const processedKey = `${botToken}:${update.update_id}`;
          if (this.processedUpdates && this.processedUpdates.has(processedKey)) {
            console.log(`⚠️ Update ${update.update_id} já foi processado, pulando...`);
            continue;
          }

          await this.processUpdate(botToken, update);
          
          // Marcar como processado
          if (!this.processedUpdates) {
            this.processedUpdates = new Set();
          }
          this.processedUpdates.add(processedKey);
          
          // Atualizar offset APÓS processar
          this.lastUpdateIds.set(botToken, update.update_id);
        }

        // Limpar updates processados antigos (manter apenas 1000)
        if (this.processedUpdates && this.processedUpdates.size > 1000) {
          const toDelete = Array.from(this.processedUpdates).slice(0, 500);
          toDelete.forEach(key => this.processedUpdates.delete(key));
        }
      }

    } catch (error) {
      if (error.response && error.response.status === 409) {
        console.log(`⚠️ Erro 409 - Conflito no polling. Pausando por 5 segundos...`);
        // Pausar este bot por 5 segundos em caso de conflito
        setTimeout(() => {
          console.log(`🔄 Retomando polling para ${botToken.substring(0, 10)}...`);
        }, 5000);
        return;
      }
      
      if (error.code !== 'ECONNABORTED' && !error.message.includes('timeout')) {
        console.error(`❌ Erro no polling para ${botToken.substring(0, 10)}...:`, error.message);
      }
    }
  }

  /**
   * Processar um update recebido
   */
  async processUpdate(botToken, update) {
    try {
      console.log(`🔄 Processando update ${update.update_id}:`, {
        hasMessage: !!update.message,
        hasEditedMessage: !!update.edited_message,
        hasCallbackQuery: !!update.callback_query,
        content: update.message?.text || update.edited_message?.text || update.callback_query?.data || 'N/A'
      });

      // 1. Capturar lead (igual ao webhook)
      const leadResult = await leadCaptureService.processWebhookUpdate(botToken, update);
      
      if (leadResult && leadResult.lead) {
        console.log(`✅ Lead ${leadResult.isNew ? 'capturado' : 'atualizado'}: ${leadResult.lead.telegramId}`);
      }

      // 2. Executar fluxos
      let flowResult = null;
      
      if (update.callback_query) {
        console.log(`🔘 Processando callback de botão: ${update.callback_query.data}`);
        flowResult = await flowExecutionService.processCallbackQuery(botToken, update.callback_query);
      } else if (update.message || update.edited_message) {
        console.log(`💬 Processando mensagem para fluxo`);
        flowResult = await flowExecutionService.processMessageForFlow(botToken, update);
      }
      
      if (flowResult) {
        console.log(`✅ Fluxo executado:`, {
          type: flowResult.type,
          messageId: flowResult.messageId
        });
      } else {
        console.log(`ℹ️ Nenhum fluxo executado para este update`);
      }

    } catch (error) {
      console.error('❌ Erro ao processar update:', error);
    }
  }

  /**
   * Parar polling
   */
  async stopPolling() {
    try {
      console.log('🛑 Parando polling...');

      // Parar todos os intervals
      for (const [botId, interval] of this.pollingIntervals.entries()) {
        clearInterval(interval);
        console.log(`🛑 Polling parado para bot ${botId}`);
      }

      this.pollingIntervals.clear();
      this.activeBots.clear();
      this.lastUpdateIds.clear();
      this.isRunning = false;

      console.log('✅ Polling parado com sucesso');

    } catch (error) {
      console.error('❌ Erro ao parar polling:', error);
    }
  }

  /**
   * Recarregar bots (útil quando adicionar/remover bots)
   */
  async reloadBots() {
    console.log('🔄 Recarregando bots...');
    await this.stopPolling();
    setTimeout(() => {
      this.startPolling();
    }, 2000);
  }

  /**
   * Status do polling
   */
  getStatus() {
    return {
      isRunning: this.isRunning,
      activeBots: Array.from(this.activeBots.values()).map(bot => ({
        id: bot.id,
        username: bot.username,
        name: bot.name
      })),
      totalBots: this.activeBots.size
    };
  }
}

// Instância singleton
const telegramPollingService = new TelegramPollingService();

// Iniciar polling automaticamente quando o módulo for carregado
setTimeout(() => {
  telegramPollingService.startPolling();
}, 3000);

// Graceful shutdown
process.on('SIGINT', async () => {
  console.log('\n🛑 Recebido SIGINT. Parando polling...');
  await telegramPollingService.stopPolling();
  await prisma.$disconnect();
  process.exit(0);
});

process.on('SIGTERM', async () => {
  console.log('\n🛑 Recebido SIGTERM. Parando polling...');
  await telegramPollingService.stopPolling();
  await prisma.$disconnect();
  process.exit(0);
});

module.exports = telegramPollingService; 