require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const compression = require('compression');
const morgan = require('morgan');
const path = require('path');

// Novos utilitários de produção
const { logger, logSecurity } = require('./utils/logger');
const cache = require('./utils/cache');
const { httpMetricsMiddleware, startMetricsCollection, getMetrics, updateTelegramMetrics } = require('./utils/metrics');

const authRoutes = require('./routes/auth');
const sessionRoutes = require('./routes/sessions');
const cloneRoutes = require('./routes/clone');
const campaignRoutes = require('./routes/campaigns');
const leadRoutes = require('./routes/leads');
const statsRoutes = require('./routes/stats');
const webhookRoutes = require('./routes/webhooks');
const groupRoutes = require('./routes/groups');
const subscriptionRoutes = require('./routes/subscriptions');
const botRoutes = require('./routes/bot.routes');
const botWebhookRoutes = require('./routes/bot-webhook.routes');
const productsRoutes = require('./routes/products.routes');
const productWebhookRoutes = require('./routes/product-webhook.routes');
const flowRoutes = require('./routes/flows');
// const welcomeRoutes = require('./routes/welcome.routes');


// Inicializar serviços
const cloneService = require('./services/cloneService');
const systemMonitor = require('./utils/systemMonitor');

// 🚀 NOVO: Serviço de polling (substitui webhooks)
const telegramPollingService = require('./services/telegramPolling.service');

const app = express();

// ===============================
// MIDDLEWARE DE PRODUÇÃO
// ===============================

// Compressão GZIP
app.use(compression({
  filter: (req, res) => {
    if (req.headers['x-no-compression']) {
      return false;
    }
    return compression.filter(req, res);
  },
  level: 6
}));

// Security middleware
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", "'unsafe-inline'", "'unsafe-eval'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      imgSrc: ["'self'", "data:", "https:"],
      connectSrc: ["'self'"],
      fontSrc: ["'self'"],
      objectSrc: ["'none'"],
      mediaSrc: ["'self'"],
      frameSrc: ["'none'"],
    },
  },
  crossOriginEmbedderPolicy: false
}));

// CORS configurado para produção
app.use(cors({
  origin: process.env.NODE_ENV === 'production' 
    ? ['https://app.easy-telegram.com'] 
    : function(origin, callback) {
        // Em desenvolvimento, permitir localhost em qualquer porta
        if (!origin || 
            origin.startsWith('http://localhost') || 
            origin.startsWith('http://127.0.0.1') ||
            origin.includes('ngrok-free.app')) {
          callback(null, true)
        } else {
          callback(new Error('Não permitido pelo CORS'))
        }
      },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'x-requested-with'],
  maxAge: 86400 // 24 horas
}));

// Logging de requests HTTP
app.use(morgan('combined', {
  stream: {
    write: (message) => logger.info(message.trim())
  },
  skip: (req, res) => {
    // Pular logs de health checks em produção
    return process.env.NODE_ENV === 'production' && req.url.includes('/health');
  }
}));

// Rate limiting avançado
const limiter = rateLimit({
  windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS) || 15000,
  max: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS) || 100,
  message: 'Muitas tentativas. Tente novamente em alguns minutos.',
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res) => {
    logSecurity('rate_limit_exceeded', {
      ip: req.ip,
      userAgent: req.get('User-Agent'),
      url: req.url
    });
    res.status(429).json({
      error: 'Rate limit excedido',
      retryAfter: Math.round(req.rateLimit.resetTime / 1000)
    });
  }
});

app.use('/api/', limiter);

// Métricas HTTP
app.use(httpMetricsMiddleware);

// Body parsing com limites de segurança
app.use(express.json({ 
  limit: '10mb',
  verify: (req, res, buf, encoding) => {
    if (buf && buf.length > 10 * 1024 * 1024) {
      logger.warn(`Request body muito grande: ${buf.length} bytes de ${req.ip}`);
    }
  }
}));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Static files com cache
app.use('/uploads', express.static(path.join(__dirname, '../uploads'), {
  maxAge: '1d',
  etag: true
}));

// ===============================
// ROUTES
// ===============================

// Rotas públicas (webhooks) - SEM AUTENTICAÇÃO
app.use('/api/products', productWebhookRoutes); // Webhook público primeiro

// Rotas protegidas - COM AUTENTICAÇÃO
app.use('/api/auth', authRoutes);
app.use('/api/sessions', sessionRoutes);
app.use('/api/clone', cloneRoutes);
app.use('/api/campaigns', campaignRoutes);
app.use('/api/leads', leadRoutes);
app.use('/api/stats', statsRoutes);
app.use('/api/webhooks', webhookRoutes);
app.use('/api/groups', groupRoutes);
app.use('/api/subscriptions', subscriptionRoutes);
app.use('/api/bots', botRoutes);
app.use('/api/bot-webhook', botWebhookRoutes);
app.use('/api/products', productsRoutes); // Rotas protegidas de produtos
app.use('/api/flows', flowRoutes); // Rotas para gerenciamento de fluxos
app.use('/api/welcome', welcomeRoutes); // Rotas para sistema de boas-vindas

// 🚀 NOVO: Rota para status do polling
app.get('/api/polling/status', (req, res) => {
  const status = telegramPollingService.getStatus();
  res.json({
    success: true,
    polling: status,
    message: status.isRunning ? 
      `✅ Polling ativo para ${status.totalBots} bot(s)` : 
      '❌ Polling inativo'
  });
});

app.use('/api/invite', require('./routes/invite.routes'));

// Rota especial para acesso aos links únicos (sem autenticação) - DEVE VIR ANTES DO FRONTEND
app.use('/invite', require('./routes/invite.routes'));

// ===============================
// MONITORING ENDPOINTS
// ===============================

// Debug endpoint (apenas em desenvolvimento)
if (process.env.NODE_ENV !== 'production') {
  app.get('/debug', (req, res) => {
    const fs = require('fs');
    const path = require('path');
    const debugPath = path.join(__dirname, '../../debug-frontend.html');
    
    if (fs.existsSync(debugPath)) {
      res.sendFile(debugPath);
    } else {
      res.status(404).send('Arquivo de debug não encontrado');
    }
  });
  
  app.get('/test-login', (req, res) => {
    const fs = require('fs');
    const path = require('path');
    const testPath = path.join(__dirname, '../../test-frontend-login.html');
    
    if (fs.existsSync(testPath)) {
      res.sendFile(testPath);
    } else {
      res.status(404).send('Arquivo de teste não encontrado');
    }
  });

  // Rota de teste para links únicos
  app.get('/test-link', (req, res) => {
    const fs = require('fs');
    const path = require('path');
    const testPath = path.join(__dirname, '../test-link.html');
    
    if (fs.existsSync(testPath)) {
      res.sendFile(testPath);
    } else {
      res.status(404).send('Arquivo de teste de link não encontrado');
    }
  });
}

// Health check básico
app.get('/api/health', (req, res) => {
  res.json({ 
    status: 'OK', 
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    version: process.env.npm_package_version || '1.0.0'
  });
});

// Health check detalhado
app.get('/api/health/detailed', async (req, res) => {
  try {
    const telegramService = require('./services/telegramService');
    const healthReport = telegramService.getSystemHealthReport();
    const monitorStats = systemMonitor.getMonitorStats();
    const cacheStats = cache.getStats();
    
    const isHealthy = healthReport.recommendations.length === 0;
    
    res.json({
      status: isHealthy ? 'healthy' : 'warning',
      timestamp: new Date().toISOString(),
      telegram: healthReport,
      monitor: monitorStats,
      cache: cacheStats,
      server: {
        uptime: process.uptime(),
        memory: process.memoryUsage(),
        version: process.version,
        pid: process.pid,
        env: process.env.NODE_ENV
      }
    });
  } catch (error) {
    logger.error('Erro no health check detalhado:', error);
    res.status(500).json({
      status: 'error',
      timestamp: new Date().toISOString(),
      error: process.env.NODE_ENV === 'development' ? error.message : 'Internal server error'
    });
  }
});

// Endpoint de métricas para Prometheus
app.get('/metrics', async (req, res) => {
  try {
    // Atualizar métricas do Telegram antes de servir
    const telegramService = require('./services/telegramService');
    updateTelegramMetrics(telegramService);
    
    const metrics = await getMetrics();
    res.set('Content-Type', 'text/plain');
    res.send(metrics);
  } catch (error) {
    logger.error('Erro ao gerar métricas:', error);
    res.status(500).send('Erro ao gerar métricas');
  }
});

// Endpoint para limpar cache (apenas em desenvolvimento)
if (process.env.NODE_ENV !== 'production') {
  app.post('/api/dev/cache/clear', async (req, res) => {
    try {
      await cache.flush();
      logger.info('Cache limpo via endpoint de desenvolvimento');
      res.json({ success: true, message: 'Cache limpo' });
    } catch (error) {
      logger.error('Erro ao limpar cache:', error);
      res.status(500).json({ error: 'Erro ao limpar cache' });
    }
  });
}

// ===============================
// FRONTEND STATIC FILES
// ===============================

// Servir arquivos estáticos do frontend build
const frontendPath = path.join(__dirname, '../../frontend/dist');
app.use(express.static(frontendPath, {
  maxAge: '1d',
  etag: true,
  index: false // Não servir index.html automaticamente
}));

// SPA fallback - todas as rotas não-API devem servir o index.html
app.get('*', (req, res, next) => {
  // Se for uma rota de API que não existe, deixar o 404 handler tratar
  if (req.path.startsWith('/api/') || req.path.startsWith('/u/')) {
    return next();
  }
  
  // Para todas as outras rotas, servir o index.html (React Router)
  const indexPath = path.join(frontendPath, 'index.html');
  
  // Verificar se o arquivo existe
  const fs = require('fs');
  if (fs.existsSync(indexPath)) {
    res.sendFile(indexPath);
  } else {
    logger.warn('Frontend build não encontrado em:', frontendPath);
    res.status(503).json({
      error: 'Frontend não disponível',
      message: 'Execute npm run build na pasta frontend'
    });
  }
});

// ===============================
// ERROR HANDLING
// ===============================

// Error handling melhorado
app.use((err, req, res, next) => {
  const errorId = Date.now().toString(36) + Math.random().toString(36).substr(2);
  
  logger.error('Erro não tratado:', {
    errorId,
    error: err.message,
    stack: err.stack,
    url: req.url,
    method: req.method,
    ip: req.ip,
    userAgent: req.get('User-Agent')
  });
  
  res.status(err.status || 500).json({ 
    error: 'Erro interno do servidor',
    errorId: errorId,
    message: process.env.NODE_ENV === 'development' ? err.message : undefined
  });
});

// ===============================
// STARTUP
// ===============================

// Função para encontrar uma porta disponível
const findAvailablePort = (startPort) => {
  return new Promise((resolve, reject) => {
    const net = require('net');
    const server = net.createServer();
    
    server.listen(startPort, (err) => {
      if (err) {
        server.close();
        // Se a porta está ocupada, tenta a próxima
        if (err.code === 'EADDRINUSE') {
          findAvailablePort(startPort + 1).then(resolve).catch(reject);
        } else {
          reject(err);
        }
      } else {
        const port = server.address().port;
        server.close(() => {
          resolve(port);
        });
      }
    });
    
    server.on('error', (err) => {
      if (err.code === 'EADDRINUSE') {
        findAvailablePort(startPort + 1).then(resolve).catch(reject);
      } else {
        reject(err);
      }
    });
  });
};

// Função de inicialização do servidor com detecção automática de porta
const startServer = async () => {
  try {
    const requestedPort = parseInt(process.env.PORT) || 3000;
    const availablePort = await findAvailablePort(requestedPort);
    
    if (availablePort !== requestedPort) {
      logger.warn(`⚠️ Porta ${requestedPort} ocupada, usando porta ${availablePort}`);
    }
    
    const server = app.listen(availablePort, () => {
      logger.info(`🚀 Easy-Telegram Server rodando na porta ${availablePort}`);
      logger.info(`📊 Dashboard: http://localhost:${availablePort}`);
      logger.info(`🔧 Environment: ${process.env.NODE_ENV}`);
      logger.info(`🏥 Health Check: http://localhost:${availablePort}/api/health/detailed`);
      logger.info(`📈 Metrics: http://localhost:${availablePort}/metrics`);
      
      // Inicializar sistemas de produção
      logger.info('⚙️ Inicializando serviços de produção...');
      
      // Inicializar coleta de métricas
      startMetricsCollection();
      
      // Inicializar monitor do sistema (após 5 segundos)
      setTimeout(() => {
        logger.info('🔍 Iniciando monitor do sistema...');
        systemMonitor.start(5); // Verificar a cada 5 minutos
      }, 5000);
      
      logger.info('✅ Servidor inicializado com sucesso');
    });

    // Configurar handlers de shutdown para o server
    const gracefulShutdown = async (signal) => {
      logger.info(`🛑 Recebido sinal ${signal} - iniciando shutdown graceful...`);
      
      try {
        // Parar de aceitar novas conexões
        if (server) {
          server.close(() => {
            logger.info('🔌 Servidor HTTP fechado');
          });
        }
        
        // Parar serviços
        systemMonitor.stop();
        await cache.disconnect();
        
        // Aguardar um tempo para requests em andamento terminarem
        setTimeout(() => {
          logger.info('✅ Shutdown graceful concluído');
          process.exit(0);
        }, 5000);
        
      } catch (error) {
        logger.error('❌ Erro durante shutdown:', error);
        process.exit(1);
      }
    };

    process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
    process.on('SIGINT', () => gracefulShutdown('SIGINT'));

    return server;
  } catch (error) {
    logger.error('💀 Erro fatal ao iniciar servidor:', error);
    process.exit(1);
  }
};

// Tratamento melhorado de erros não capturados
process.on('uncaughtException', (error) => {
  logger.error('💀 Erro não capturado:', {
    error: error.message,
    stack: error.stack,
    code: error.code
  });
  
  // Se for erro de porta, não sair do processo - será tratado pelo sistema de detecção
  if (error.code === 'EADDRINUSE') {
    logger.warn('🔄 Erro de porta detectado, tentando encontrar porta alternativa...');
    return;
  }
  
  // Para outros erros, tentar continuar
  setTimeout(() => {
    logger.info('🔄 Tentando continuar após erro não capturado...');
  }, 1000);
});

process.on('unhandledRejection', (reason, promise) => {
  logger.error('💀 Promise rejeitada não tratada:', {
    promise: promise,
    reason: reason
  });
  
  // Não sair do processo - apenas logar
});

// Inicializar o servidor
startServer();

module.exports = app;
