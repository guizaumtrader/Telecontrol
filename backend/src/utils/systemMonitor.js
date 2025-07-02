const telegramService = require('../services/telegramService');
const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

class SystemMonitor {
  constructor() {
    this.isRunning = false;
    this.interval = null;
    this.tablesAvailable = false;
    this.alertThresholds = {
      memoryMB: 500,
      reconnectionQueue: 5,
      circuitBreakerFailures: 10,
      inactiveTime: 15 * 60 * 1000 // 15 minutos
    };
    this.checkTablesAvailability();
  }

  // Verificar se as tabelas necessárias existem
  async checkTablesAvailability() {
    try {
      // Tentar acessar a tabela cloneRule
      await prisma.cloneRule.findFirst();
      this.tablesAvailable = true;
      console.log('✅ SystemMonitor: Tabelas completas disponíveis');
    } catch (error) {
      this.tablesAvailable = false;
      console.log('⚠️ SystemMonitor: Rodando em modo simplificado (apenas User table)');
    }
  }

  // Iniciar monitoramento automático
  start(intervalMinutes = 5) {
    if (this.isRunning) {
      console.log('⚠️ Monitor já está em execução');
      return;
    }

    this.isRunning = true;
    this.interval = setInterval(async () => {
      await this.performHealthCheck();
    }, intervalMinutes * 60 * 1000);

    console.log(`🔍 Monitor do sistema iniciado (verificação a cada ${intervalMinutes} minutos)`);
  }

  // Parar monitoramento
  stop() {
    if (this.interval) {
      clearInterval(this.interval);
      this.interval = null;
    }
    this.isRunning = false;
    console.log('🛑 Monitor do sistema parado');
  }

  // Verificação de saúde completa
  async performHealthCheck() {
    try {
      console.log('🔍 Executando verificação de saúde automática...');
      
      const report = telegramService.getSystemHealthReport();
      const issues = await this.analyzeHealthReport(report);
      
      if (issues.length > 0) {
        console.warn(`⚠️ ${issues.length} problemas detectados:`);
        issues.forEach(issue => console.warn(`  - ${issue}`));
        
        // Tentar correções automáticas
        await this.performAutomaticRemediation(issues, report);
      } else {
        console.log('✅ Sistema saudável - nenhum problema detectado');
      }
      
    } catch (error) {
      console.error('❌ Erro na verificação de saúde:', error);
    }
  }

  // Analisar relatório de saúde
  async analyzeHealthReport(report) {
    const issues = [];
    
    // Verificar uso de memória
    const memoryMB = report.memoryUsage.heapUsed / 1024 / 1024;
    if (memoryMB > this.alertThresholds.memoryMB) {
      issues.push(`Alto uso de memória: ${memoryMB.toFixed(2)}MB`);
    }
    
    // Verificar fila de reconexão
    if (report.reconnectionQueue > this.alertThresholds.reconnectionQueue) {
      issues.push(`Muitas reconexões pendentes: ${report.reconnectionQueue}`);
    }
    
    // Verificar circuit breakers
    for (const [sessionKey, breaker] of Object.entries(report.circuitBreakers)) {
      if (breaker.failures > this.alertThresholds.circuitBreakerFailures) {
        issues.push(`Session ${sessionKey} com muitas falhas: ${breaker.failures}`);
      }
    }
    
    // Verificar monitoramentos inativos
    const inactiveCount = await this.checkInactiveMonitorings();
    if (inactiveCount > 0) {
      issues.push(`${inactiveCount} monitoramentos inativos detectados`);
    }
    
    return issues;
  }

  // Verificar monitoramentos inativos
  async checkInactiveMonitorings() {
    try {
      // Se as tabelas não estão disponíveis, retornar 0
      if (!this.tablesAvailable) {
        return 0;
      }
      
      const cutoffTime = new Date(Date.now() - this.alertThresholds.inactiveTime);
      
      const inactiveRules = await prisma.cloneRule.findMany({
        where: {
          isActive: true,
          updatedAt: {
            lt: cutoffTime
          }
        }
      });
      
      return inactiveRules.length;
    } catch (error) {
      console.error('Erro ao verificar monitoramentos inativos:', error);
      return 0;
    }
  }

  // Correções automáticas
  async performAutomaticRemediation(issues, report) {
    console.log('🔧 Iniciando correções automáticas...');
    
    let actionsPerformed = 0;
    
    // Limpeza automática se há problemas de memória ou reconexões
    if (issues.some(issue => issue.includes('memória') || issue.includes('reconexões'))) {
      try {
        const cleaned = await telegramService.performDeepCleanup();
        console.log(`🧹 Limpeza automática executada: ${cleaned} itens removidos`);
        actionsPerformed++;
      } catch (error) {
        console.error('Erro na limpeza automática:', error);
      }
    }
    
    // Forçar garbage collection se uso de memória alto
    if (issues.some(issue => issue.includes('memória'))) {
      if (global.gc) {
        global.gc();
        console.log('🗑️ Garbage collection forçado');
        actionsPerformed++;
      }
    }
    
    // Resetar circuit breakers com muitas falhas (após 1 hora)
    for (const [sessionKey, breaker] of Object.entries(report.circuitBreakers)) {
      if (breaker.failures > 20 && breaker.nextAttempt) {
        const nextAttempt = new Date(breaker.nextAttempt);
        const hourAgo = new Date(Date.now() - 60 * 60 * 1000);
        
        if (nextAttempt < hourAgo) {
          console.log(`🔄 Resetando circuit breaker para ${sessionKey}`);
          // Resetar através do serviço
          telegramService.recordCircuitBreakerSuccess(sessionKey);
          actionsPerformed++;
        }
      }
    }
    
    console.log(`🔧 Correções automáticas concluídas: ${actionsPerformed} ações realizadas`);
  }

  // Obter estatísticas do monitor
  getMonitorStats() {
    return {
      isRunning: this.isRunning,
      uptime: this.isRunning ? Date.now() - this.startTime : 0,
      alertThresholds: this.alertThresholds,
      lastCheckTime: this.lastCheckTime || null
    };
  }
}

// Instância singleton
const systemMonitor = new SystemMonitor();

module.exports = systemMonitor; 