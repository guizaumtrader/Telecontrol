const { PrismaClient } = require('@prisma/client');
const telegramService = require('./telegramService');

const prisma = new PrismaClient();

class CloneService {
  constructor() {
    this.activeRules = new Map();
    this.tablesAvailable = false;
    this.initializeActiveRules();
  }

  // Verificar se as tabelas necessárias existem
  async checkTablesAvailability() {
    try {
      // Tentar acessar a tabela cloneRule
      await prisma.cloneRule.findFirst();
      this.tablesAvailable = true;
      console.log('✅ Tabelas completas do sistema disponíveis');
    } catch (error) {
      this.tablesAvailable = false;
      console.log('⚠️ Sistema rodando em modo simplificado (apenas User table disponível)');
      console.log('ℹ️ Funcionalidades de clonagem não estarão disponíveis até configurar o schema completo');
    }
  }

  // Inicializar regras ativas ao iniciar o servidor
  async initializeActiveRules() {
    try {
      console.log('Inicializando regras de clonagem ativas...');
      
      // Verificar disponibilidade das tabelas primeiro
      await this.checkTablesAvailability();
      
      if (!this.tablesAvailable) {
        console.log('ℹ️ Pulando inicialização de regras - schema simplificado detectado');
        return;
      }
      
      const activeRules = await prisma.cloneRule.findMany({
        where: { isActive: true },
        include: {
          sourceSession: true,
          targetSession: true,
          user: true
        }
      });
      
      console.log(`Encontradas ${activeRules.length} regras ativas`);
      
      // Iniciar monitoramento para cada regra ativa
      for (const rule of activeRules) {
        await this.startMonitoring(rule);
      }
    } catch (error) {
      console.error('Erro ao inicializar regras ativas:', error);
    }
  }

  // Obter todas as regras de um usuário
  async getUserRules(userId) {
    if (!this.tablesAvailable) {
      console.log('⚠️ Funcionalidade não disponível - schema simplificado');
      return [];
    }
    
    return await prisma.cloneRule.findMany({
      where: { userId },
      include: {
        sourceSession: {
          select: { id: true, sessionName: true, phoneNumber: true }
        },
        targetSession: {
          select: { id: true, sessionName: true, phoneNumber: true }
        }
      },
      orderBy: { createdAt: 'desc' }
    });
  }

  // Criar uma nova regra
  async createRule(userId, ruleData) {
    if (!this.tablesAvailable) {
      throw new Error('Funcionalidade não disponível - schema do banco de dados incompleto');
    }
    
    const rule = await prisma.cloneRule.create({
      data: {
        userId,
        name: ruleData.name,
        sourceSessionId: ruleData.sourceSessionId,
        targetSessionId: ruleData.targetSessionId,
        sourceGroupId: ruleData.sourceGroupId,
        targetGroupId: ruleData.targetGroupId,
        cloneMedia: ruleData.cloneMedia ?? true,
        delaySeconds: ruleData.delaySeconds ?? 0,
        substitutions: JSON.stringify(ruleData.substitutions || []),
        isActive: true
      },
      include: {
        sourceSession: true,
        targetSession: true
      }
    });

    // Registrar atividade
    try {
      await prisma.activity.create({
        data: {
          userId,
          type: 'CLONE_EXECUTED',
          description: `Regra de clonagem "${rule.name}" criada`
        }
      });
    } catch (e) {
      console.log('⚠️ Não foi possível registrar atividade - tabela não disponível');
    }

    // Iniciar monitoramento se a regra estiver ativa
    if (rule.isActive) {
      await this.startMonitoring(rule);
    }

    return rule;
  }

  // Atualizar uma regra existente
  async updateRule(ruleId, userId, ruleData) {
    if (!this.tablesAvailable) {
      throw new Error('Funcionalidade não disponível - schema do banco de dados incompleto');
    }
    
    // Verificar se a regra pertence ao usuário
    const existingRule = await prisma.cloneRule.findFirst({
      where: { id: ruleId, userId },
      include: {
        sourceSession: true,
        targetSession: true
      }
    });

    if (!existingRule) {
      throw new Error('Regra não encontrada');
    }

    // Parar monitoramento existente
    await this.stopMonitoring(ruleId);

    // Atualizar a regra
    const updatedRule = await prisma.cloneRule.update({
      where: { id: ruleId },
      data: {
        name: ruleData.name,
        sourceGroupId: ruleData.sourceGroupId,
        targetGroupId: ruleData.targetGroupId,
        cloneMedia: ruleData.cloneMedia,
        delaySeconds: ruleData.delaySeconds,
        substitutions: JSON.stringify(ruleData.substitutions || [])
      },
      include: {
        sourceSession: true,
        targetSession: true
      }
    });

    // Reiniciar monitoramento se a regra estiver ativa
    if (updatedRule.isActive) {
      await this.startMonitoring(updatedRule);
    }

    return updatedRule;
  }

  // Excluir uma regra
  async deleteRule(ruleId, userId) {
    if (!this.tablesAvailable) {
      throw new Error('Funcionalidade não disponível - schema do banco de dados incompleto');
    }
    
    // Verificar se a regra pertence ao usuário
    const rule = await prisma.cloneRule.findFirst({
      where: { id: ruleId, userId }
    });

    if (!rule) {
      throw new Error('Regra não encontrada');
    }

    // Parar monitoramento
    await this.stopMonitoring(ruleId);

    // Excluir a regra
    await prisma.cloneRule.delete({
      where: { id: ruleId }
    });

    return { success: true };
  }

  // Alternar status da regra (ativa/inativa)
  async toggleRuleStatus(ruleId, userId) {
    if (!this.tablesAvailable) {
      throw new Error('Funcionalidade não disponível - schema do banco de dados incompleto');
    }
    
    // Verificar se a regra pertence ao usuário
    const rule = await prisma.cloneRule.findFirst({
      where: { id: ruleId, userId },
      include: {
        sourceSession: true,
        targetSession: true
      }
    });

    if (!rule) {
      throw new Error('Regra não encontrada');
    }

    // Inverter status
    const newStatus = !rule.isActive;

    // CORREÇÃO: Parar monitoramento ANTES de atualizar o status para garantir limpeza completa
    if (rule.isActive) {
      console.log(`🛑 Parando monitoramento da regra ${ruleId} antes de alterar status...`);
      await this.stopMonitoring(ruleId);
      
      // Aguardar um momento para garantir que a limpeza seja concluída
      await new Promise(resolve => setTimeout(resolve, 1000));
    }

    // Atualizar status
    const updatedRule = await prisma.cloneRule.update({
      where: { id: ruleId },
      data: { isActive: newStatus },
      include: {
        sourceSession: true,
        targetSession: true
      }
    });

    // Iniciar monitoramento se o novo status for ativo
    if (newStatus) {
      console.log(`🟢 Iniciando monitoramento da regra ${ruleId} após ativar...`);
      await this.startMonitoring(updatedRule);
    }

    console.log(`✅ Status da regra ${ruleId} alterado para: ${newStatus ? 'ATIVA' : 'PAUSADA'}`);
    return updatedRule;
  }

  // Iniciar monitoramento de mensagens para uma regra
  async startMonitoring(rule) {
    if (!this.tablesAvailable) {
      console.log('⚠️ Não é possível iniciar monitoramento - schema simplificado');
      return { success: false, reason: 'schema_simplified' };
    }
    
    try {
      console.log(`Iniciando monitoramento para regra ${rule.id}`);
      
      // Start monitoring using TelegramService
      const result = await telegramService.startCloneMonitoring({
        id: rule.id,
        name: rule.name,
        sourceSession,
        targetSession,
        sourceGroupId: rule.sourceGroupId,
        targetGroupId: rule.targetGroupId,
        cloneMedia: rule.cloneMedia,
        delaySeconds: rule.delaySeconds,
        substitutions: rule.substitutions,
        filters: rule.filters,
        delayConfig: rule.delayConfig,
        messagePrefix: rule.messagePrefix,
        messageSuffix: rule.messageSuffix,
        preserveFormatting: rule.preserveFormatting,
        activeHours: rule.activeHours,
        ignoredUsers: rule.ignoredUsers
      });

      console.log(`Monitoramento iniciado com sucesso para regra ${rule.id}`);
      return result;
    } catch (error) {
      console.error(`Erro ao iniciar monitoramento para regra ${rule.id}:`, error);
      throw error;
    }
  }

  // Parar monitoramento de mensagens para uma regra
  async stopMonitoring(ruleId) {
    try {
      console.log(`🛑 [CloneService] Parando monitoramento para regra ${ruleId}`);

      // CORREÇÃO: Verificar no telegramService em vez da instância local
      if (!telegramService.activeMonitoring.has(ruleId)) {
        console.log(`ℹ️ [CloneService] Nenhum monitoramento ativo para regra ${ruleId}`);
        return { success: true };
      }

      // Parar monitoramento usando o telegramService
      const result = await telegramService.stopCloneMonitoring(ruleId);

      console.log(`✅ [CloneService] Monitoramento parado com sucesso para regra ${ruleId}`);
      return result;
    } catch (error) {
      console.error(`❌ [CloneService] Erro ao parar monitoramento para regra ${ruleId}:`, error);
      throw error;
    }
  }

  // Create a new clone rule with advanced features
  async createCloneRule(userId, ruleData) {
    if (!this.tablesAvailable) {
      throw new Error('Funcionalidade não disponível - schema do banco de dados incompleto');
    }
    
    try {
      console.log('Creating clone rule with data:', ruleData);

      // Validate required fields
      if (!ruleData.name || !ruleData.sourceSessionId || !ruleData.targetSessionId || 
          !ruleData.sourceGroupId || !ruleData.targetGroupId) {
        throw new Error('Campos obrigatórios não preenchidos');
      }

      // Prepare data for database
      const data = {
        userId,
        name: ruleData.name,
        sourceSessionId: ruleData.sourceSessionId,
        targetSessionId: ruleData.targetSessionId,
        sourceGroupId: ruleData.sourceGroupId,
        targetGroupId: ruleData.targetGroupId,
        cloneMedia: ruleData.cloneMedia !== undefined ? ruleData.cloneMedia : true,
        delaySeconds: ruleData.delaySeconds || 0,
        substitutions: ruleData.substitutions || [],
        
        // New advanced features
        filters: ruleData.filters || null,
        delayConfig: ruleData.delayConfig || null,
        messagePrefix: ruleData.messagePrefix || null,
        messageSuffix: ruleData.messageSuffix || null,
        preserveFormatting: ruleData.preserveFormatting || false,
        activeHours: ruleData.activeHours || null,
        ignoredUsers: ruleData.ignoredUsers || []
      };

      const cloneRule = await prisma.cloneRule.create({
        data,
        include: {
          sourceSession: true,
          targetSession: true,
          user: true
        }
      });

      console.log('Clone rule created:', cloneRule.id);

      // Start monitoring if rule is active
      if (cloneRule.isActive) {
        await this.startMonitoring(cloneRule);
      }

      return cloneRule;
    } catch (error) {
      console.error('Error creating clone rule:', error);
      throw new Error(`Falha ao criar regra de clonagem: ${error.message}`);
    }
  }

  // Update an existing clone rule
  async updateCloneRule(ruleId, userId, ruleData) {
    if (!this.tablesAvailable) {
      throw new Error('Funcionalidade não disponível - schema do banco de dados incompleto');
    }
    
    try {
      console.log('Updating clone rule:', ruleId);

      // Stop current monitoring if active
      if (telegramService.activeMonitoring.has(ruleId)) {
        await this.stopMonitoring(ruleId);
      }

      // Prepare data for update
      const data = {
        name: ruleData.name,
        sourceSessionId: ruleData.sourceSessionId,
        targetSessionId: ruleData.targetSessionId,
        sourceGroupId: ruleData.sourceGroupId,
        targetGroupId: ruleData.targetGroupId,
        cloneMedia: ruleData.cloneMedia !== undefined ? ruleData.cloneMedia : true,
        delaySeconds: ruleData.delaySeconds || 0,
        substitutions: ruleData.substitutions || [],
        
        // New advanced features
        filters: ruleData.filters || null,
        delayConfig: ruleData.delayConfig || null,
        messagePrefix: ruleData.messagePrefix || null,
        messageSuffix: ruleData.messageSuffix || null,
        preserveFormatting: ruleData.preserveFormatting || false,
        activeHours: ruleData.activeHours || null,
        ignoredUsers: ruleData.ignoredUsers || []
      };

      const cloneRule = await prisma.cloneRule.update({
        where: { 
          id: ruleId,
          userId: userId
        },
        data,
        include: {
          sourceSession: true,
          targetSession: true,
          user: true
        }
      });

      console.log('Clone rule updated:', cloneRule.id);

      // Start monitoring if rule is active
      if (cloneRule.isActive) {
        await this.startMonitoring(cloneRule);
      }

      return cloneRule;
    } catch (error) {
      console.error('Error updating clone rule:', error);
      throw new Error(`Falha ao atualizar regra de clonagem: ${error.message}`);
    }
  }

  // Get clone rules for a user with pagination and filters
  async getCloneRules(userId, { page = 1, limit = 10, status = null } = {}) {
    if (!this.tablesAvailable) {
      console.log('⚠️ Funcionalidade não disponível - schema simplificado');
      return {
        rules: [],
        pagination: {
          total: 0,
          page: 1,
          limit: 10,
          pages: 0
        }
      };
    }
    
    try {
      const skip = (page - 1) * limit;
      
      const where = { userId };
      if (status !== null) {
        where.isActive = status === 'active';
      }

      const [rules, total] = await Promise.all([
        prisma.cloneRule.findMany({
          where,
          include: {
            sourceSession: true,
            targetSession: true,
            _count: {
              select: { cloneLogs: true }
            }
          },
          orderBy: { createdAt: 'desc' },
          skip,
          take: limit
        }),
        prisma.cloneRule.count({ where })
      ]);

      return {
        rules,
        pagination: {
          total,
          page,
          limit,
          pages: Math.ceil(total / limit)
        }
      };
    } catch (error) {
      console.error('Error getting clone rules:', error);
      throw new Error(`Falha ao obter regras de clonagem: ${error.message}`);
    }
  }

  // Get clone logs for a rule
  async getCloneLogs(ruleId, userId, { page = 1, limit = 50, status = null } = {}) {
    if (!this.tablesAvailable) {
      console.log('⚠️ Funcionalidade não disponível - schema simplificado');
      return {
        logs: [],
        pagination: {
          total: 0,
          page: 1,
          limit: 50,
          pages: 0
        }
      };
    }
    
    try {
      const skip = (page - 1) * limit;
      
      // Verify rule ownership
      const rule = await prisma.cloneRule.findFirst({
        where: { id: ruleId, userId }
      });

      if (!rule) {
        throw new Error('Regra não encontrada');
      }

      const where = { cloneRuleId: ruleId };
      if (status) {
        where.status = status;
      }

      const [logs, total] = await Promise.all([
        prisma.cloneLog.findMany({
          where,
          orderBy: { timestamp: 'desc' },
          skip,
          take: limit
        }),
        prisma.cloneLog.count({ where })
      ]);

      return {
        logs,
        pagination: {
          total,
          page,
          limit,
          pages: Math.ceil(total / limit)
        }
      };
    } catch (error) {
      console.error('Error getting clone logs:', error);
      throw new Error(`Falha ao buscar logs de clonagem: ${error.message}`);
    }
  }

  // Get clone statistics
  async getCloneStats(userId, ruleId = null) {
    if (!this.tablesAvailable) {
      console.log('⚠️ Funcionalidade não disponível - schema simplificado');
      return {
        total: 0,
        success: 0,
        error: 0,
        filtered: 0,
        handler_error: 0
      };
    }
    
    try {
      const where = ruleId ? 
        { cloneRule: { userId, id: ruleId } } : 
        { cloneRule: { userId } };

      const stats = await prisma.cloneLog.groupBy({
        by: ['status'],
        where,
        _count: true
      });

      const result = {
        total: 0,
        success: 0,
        error: 0,
        filtered: 0,
        handler_error: 0
      };

      stats.forEach(stat => {
        result.total += stat._count;
        result[stat.status] = stat._count;
      });

      return result;
    } catch (error) {
      console.error('Error getting clone stats:', error);
      throw new Error(`Falha ao buscar estatísticas: ${error.message}`);
    }
  }
}

module.exports = new CloneService(); 