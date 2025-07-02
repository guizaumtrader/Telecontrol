const winston = require('winston');
const DailyRotateFile = require('winston-daily-rotate-file');
const path = require('path');

// Criar diretório de logs se não existir
const logsDir = path.join(__dirname, '../../logs');

// Configurar formatos
const logFormat = winston.format.combine(
  winston.format.timestamp({
    format: 'YYYY-MM-DD HH:mm:ss'
  }),
  winston.format.errors({ stack: true }),
  winston.format.json()
);

const consoleFormat = winston.format.combine(
  winston.format.colorize(),
  winston.format.timestamp({
    format: 'HH:mm:ss'
  }),
  winston.format.printf(({ timestamp, level, message, ...meta }) => {
    const metaStr = Object.keys(meta).length ? ` ${JSON.stringify(meta)}` : '';
    return `${timestamp} [${level}]: ${message}${metaStr}`;
  })
);

// Configurar transports
const transports = [
  // Console para desenvolvimento
  new winston.transports.Console({
    level: process.env.NODE_ENV === 'production' ? 'info' : 'debug',
    format: consoleFormat,
    handleExceptions: true,
    handleRejections: true
  }),

  // Arquivo para todos os logs
  new DailyRotateFile({
    filename: path.join(logsDir, 'app-%DATE%.log'),
    datePattern: 'YYYY-MM-DD',
    maxSize: '20m',
    maxFiles: '14d',
    level: 'info',
    format: logFormat,
    handleExceptions: true,
    handleRejections: true
  }),

  // Arquivo separado para erros
  new DailyRotateFile({
    filename: path.join(logsDir, 'error-%DATE%.log'),
    datePattern: 'YYYY-MM-DD',
    maxSize: '10m',
    maxFiles: '30d',
    level: 'error',
    format: logFormat,
    handleExceptions: true,
    handleRejections: true
  }),

  // Arquivo separado para atividades do Telegram
  new DailyRotateFile({
    filename: path.join(logsDir, 'telegram-%DATE%.log'),
    datePattern: 'YYYY-MM-DD',
    maxSize: '50m',
    maxFiles: '7d',
    level: 'info',
    format: logFormat,
    handleExceptions: false
  })
];

// Criar logger principal
const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || 'info',
  format: logFormat,
  transports,
  exitOnError: false,
  silent: process.env.NODE_ENV === 'test'
});

// Logger específico para Telegram
const telegramLogger = winston.createLogger({
  level: 'info',
  format: logFormat,
  transports: [
    new winston.transports.Console({
      level: 'debug',
      format: consoleFormat
    }),
    new DailyRotateFile({
      filename: path.join(logsDir, 'telegram-%DATE%.log'),
      datePattern: 'YYYY-MM-DD',
      maxSize: '50m',
      maxFiles: '7d',
      format: logFormat
    })
  ]
});

// Logger para auditoria de segurança
const securityLogger = winston.createLogger({
  level: 'info',
  format: logFormat,
  transports: [
    new DailyRotateFile({
      filename: path.join(logsDir, 'security-%DATE%.log'),
      datePattern: 'YYYY-MM-DD',
      maxSize: '10m',
      maxFiles: '90d',
      format: logFormat
    })
  ]
});

// Métodos utilitários
const createChildLogger = (service) => {
  return logger.child({ service });
};

// Logs estruturados para métricas
const logMetrics = (metric, value, tags = {}) => {
  logger.info('METRICS', {
    metric,
    value,
    tags,
    timestamp: new Date().toISOString()
  });
};

// Log de auditoria de segurança
const logSecurity = (event, details) => {
  securityLogger.warn('SECURITY_EVENT', {
    event,
    details,
    timestamp: new Date().toISOString(),
    ip: details.ip || 'unknown',
    userAgent: details.userAgent || 'unknown'
  });
};

// Log de atividades do Telegram
const logTelegram = (action, details) => {
  telegramLogger.info('TELEGRAM_ACTION', {
    action,
    details,
    timestamp: new Date().toISOString()
  });
};

module.exports = {
  logger,
  telegramLogger,
  securityLogger,
  createChildLogger,
  logMetrics,
  logSecurity,
  logTelegram
}; 