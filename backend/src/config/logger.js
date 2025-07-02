const winston = require('winston');
const DailyRotateFile = require('winston-daily-rotate-file');
const path = require('path');

// Definir níveis customizados
const customLevels = {
  levels: {
    error: 0,
    warn: 1,
    info: 2,
    http: 3,
    debug: 4,
  },
  colors: {
    error: 'red',
    warn: 'yellow',
    info: 'green',
    http: 'magenta',
    debug: 'blue',
  },
};

// Configurar cores
winston.addColors(customLevels.colors);

// Formato personalizado
const logFormat = winston.format.combine(
  winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
  winston.format.errors({ stack: true }),
  winston.format.json(),
  winston.format.prettyPrint()
);

// Formato para console (desenvolvimento)
const consoleFormat = winston.format.combine(
  winston.format.colorize({ all: true }),
  winston.format.timestamp({ format: 'HH:mm:ss' }),
  winston.format.printf(({ timestamp, level, message, service, ...meta }) => {
    let log = `${timestamp} [${level}]`;
    if (service) log += ` [${service}]`;
    log += `: ${message}`;
    
    if (Object.keys(meta).length > 0) {
      log += ` ${JSON.stringify(meta, null, 2)}`;
    }
    
    return log;
  })
);

// Diretório de logs
const logsDir = path.join(__dirname, '../../logs');

// Configurar transports
const transports = [
  // Console (apenas em desenvolvimento)
  ...(process.env.NODE_ENV !== 'production' ? [
    new winston.transports.Console({
      format: consoleFormat,
      level: 'debug',
    }),
  ] : []),

  // Arquivo para todos os logs
  new DailyRotateFile({
    filename: path.join(logsDir, 'app-%DATE%.log'),
    datePattern: 'YYYY-MM-DD',
    maxSize: '20m',
    maxFiles: '14d',
    format: logFormat,
    level: 'info',
  }),

  // Arquivo específico para erros
  new DailyRotateFile({
    filename: path.join(logsDir, 'error-%DATE%.log'),
    datePattern: 'YYYY-MM-DD',
    maxSize: '20m',
    maxFiles: '30d',
    format: logFormat,
    level: 'error',
  }),

  // Arquivo específico para Telegram
  new DailyRotateFile({
    filename: path.join(logsDir, 'telegram-%DATE%.log'),
    datePattern: 'YYYY-MM-DD',
    maxSize: '20m',
    maxFiles: '7d',
    format: logFormat,
    level: 'debug',
  }),
];

// Criar logger
const logger = winston.createLogger({
  levels: customLevels.levels,
  format: logFormat,
  defaultMeta: { service: 'easy-telegram' },
  transports,
  exitOnError: false,
});

// Métodos utilitários
logger.telegram = (message, meta = {}) => {
  logger.info(message, { ...meta, category: 'telegram' });
};

logger.auth = (message, meta = {}) => {
  logger.info(message, { ...meta, category: 'auth' });
};

logger.api = (message, meta = {}) => {
  logger.info(message, { ...meta, category: 'api' });
};

logger.database = (message, meta = {}) => {
  logger.info(message, { ...meta, category: 'database' });
};

// Capturar uncaught exceptions
logger.exceptions.handle(
  new DailyRotateFile({
    filename: path.join(logsDir, 'exceptions-%DATE%.log'),
    datePattern: 'YYYY-MM-DD',
    maxSize: '20m',
    maxFiles: '30d',
  })
);

// Capturar unhandled promise rejections
process.on('unhandledRejection', (ex) => {
  throw ex;
});

module.exports = logger; 