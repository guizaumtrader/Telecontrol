const client = require('prom-client');
const { logger } = require('./logger');

// Configurar coleta padrão de métricas do sistema
client.collectDefaultMetrics({
  timeout: 5000,
  prefix: 'easytelegram_'
});

// Métricas customizadas
const metrics = {
  // Contador de requests HTTP
  httpRequests: new client.Counter({
    name: 'easytelegram_http_requests_total',
    help: 'Total number of HTTP requests',
    labelNames: ['method', 'route', 'status_code']
  }),

  // Duração de requests HTTP
  httpDuration: new client.Histogram({
    name: 'easytelegram_http_request_duration_seconds',
    help: 'Duration of HTTP requests in seconds',
    labelNames: ['method', 'route', 'status_code'],
    buckets: [0.1, 0.5, 1, 2, 5, 10]
  }),

  // Sessões ativas do Telegram
  activeSessions: new client.Gauge({
    name: 'easytelegram_active_sessions',
    help: 'Number of active Telegram sessions'
  }),

  // Monitoramentos ativos
  activeMonitorings: new client.Gauge({
    name: 'easytelegram_active_monitorings',
    help: 'Number of active clone monitorings'
  }),

  // Circuit breakers
  circuitBreakers: new client.Gauge({
    name: 'easytelegram_circuit_breakers',
    help: 'Circuit breaker states',
    labelNames: ['session', 'state']
  }),

  // Mensagens processadas
  messagesProcessed: new client.Counter({
    name: 'easytelegram_messages_processed_total',
    help: 'Total number of messages processed',
    labelNames: ['rule_id', 'status']
  }),

  // Cache hits/misses
  cacheOperations: new client.Counter({
    name: 'easytelegram_cache_operations_total',
    help: 'Total cache operations',
    labelNames: ['operation', 'result']
  }),

  // Conexões do banco de dados
  dbConnections: new client.Gauge({
    name: 'easytelegram_db_connections_active',
    help: 'Active database connections'
  }),

  // Operações do banco de dados
  dbOperations: new client.Histogram({
    name: 'easytelegram_db_operation_duration_seconds',
    help: 'Database operation duration',
    labelNames: ['operation', 'table'],
    buckets: [0.01, 0.05, 0.1, 0.5, 1, 2]
  }),

  // Health check status
  healthCheckStatus: new client.Gauge({
    name: 'easytelegram_health_check_status',
    help: 'Health check status (1=healthy, 0=unhealthy)',
    labelNames: ['service']
  }),

  // Uso de memória
  memoryUsage: new client.Gauge({
    name: 'easytelegram_memory_usage_bytes',
    help: 'Memory usage in bytes',
    labelNames: ['type']
  }),

  // Rate limit violations
  rateLimitViolations: new client.Counter({
    name: 'easytelegram_rate_limit_violations_total',
    help: 'Rate limit violations',
    labelNames: ['ip', 'endpoint']
  })
};

// Middleware para coletar métricas HTTP
const httpMetricsMiddleware = (req, res, next) => {
  const start = Date.now();
  
  res.on('finish', () => {
    const duration = (Date.now() - start) / 1000;
    const route = req.route ? req.route.path : req.path;
    
    metrics.httpRequests.inc({
      method: req.method,
      route: route,
      status_code: res.statusCode
    });
    
    metrics.httpDuration.observe(
      {
        method: req.method,
        route: route,
        status_code: res.statusCode
      },
      duration
    );
  });
  
  next();
};

// Função para atualizar métricas do sistema
const updateSystemMetrics = () => {
  try {
    const memUsage = process.memoryUsage();
    
    metrics.memoryUsage.set({ type: 'rss' }, memUsage.rss);
    metrics.memoryUsage.set({ type: 'heapUsed' }, memUsage.heapUsed);
    metrics.memoryUsage.set({ type: 'heapTotal' }, memUsage.heapTotal);
    metrics.memoryUsage.set({ type: 'external' }, memUsage.external);
    
    // Aqui você pode adicionar outras métricas do sistema
    
  } catch (error) {
    logger.error('Erro ao atualizar métricas do sistema:', error);
  }
};

// Função para atualizar métricas do Telegram
const updateTelegramMetrics = (telegramService) => {
  try {
    if (telegramService && telegramService.activeMonitoring) {
      metrics.activeSessions.set(telegramService.clients.size || 0);
      metrics.activeMonitorings.set(telegramService.activeMonitoring.size || 0);
      
      // Atualizar circuit breakers
      if (telegramService.circuitBreakers) {
        telegramService.circuitBreakers.forEach((breaker, sessionKey) => {
          metrics.circuitBreakers.set(
            { session: sessionKey, state: breaker.state },
            1
          );
        });
      }
    }
  } catch (error) {
    logger.error('Erro ao atualizar métricas do Telegram:', error);
  }
};

// Função para registrar operação de cache
const recordCacheOperation = (operation, result) => {
  metrics.cacheOperations.inc({ operation, result });
};

// Função para registrar operação do banco de dados
const recordDbOperation = (operation, table, duration) => {
  metrics.dbOperations.observe({ operation, table }, duration);
};

// Função para registrar mensagem processada
const recordMessageProcessed = (ruleId, status) => {
  metrics.messagesProcessed.inc({ rule_id: ruleId, status });
};

// Função para registrar violação de rate limit
const recordRateLimitViolation = (ip, endpoint) => {
  metrics.rateLimitViolations.inc({ ip, endpoint });
};

// Função para atualizar status de health check
const updateHealthCheckStatus = (service, isHealthy) => {
  metrics.healthCheckStatus.set({ service }, isHealthy ? 1 : 0);
};

// Inicializar coleta periódica de métricas
const startMetricsCollection = () => {
  // Atualizar métricas do sistema a cada 30 segundos
  setInterval(updateSystemMetrics, 30000);
  
  logger.info('Coleta de métricas iniciada');
};

// Endpoint para expor métricas
const getMetrics = async () => {
  return await client.register.metrics();
};

// Limpar métricas (útil para testes)
const clearMetrics = () => {
  client.register.clear();
};

module.exports = {
  metrics,
  httpMetricsMiddleware,
  updateSystemMetrics,
  updateTelegramMetrics,
  recordCacheOperation,
  recordDbOperation,
  recordMessageProcessed,
  recordRateLimitViolation,
  updateHealthCheckStatus,
  startMetricsCollection,
  getMetrics,
  clearMetrics,
  register: client.register
}; 