require('dotenv').config();
const logger = require('./logger');

class EnvironmentConfig {
  constructor() {
    this.validateEnvironment();
  }

  validateEnvironment() {
    const required = [
      'DATABASE_URL',
      'JWT_SECRET',
      'PORT',
    ];

    const missing = required.filter(key => !process.env[key]);
    
    if (missing.length > 0) {
      logger.error('Missing required environment variables', { missing });
      throw new Error(`Missing required environment variables: ${missing.join(', ')}`);
    }

    logger.info('Environment validation passed');
  }

  get database() {
    return {
      url: process.env.DATABASE_URL,
      maxConnections: parseInt(process.env.DB_MAX_CONNECTIONS) || 10,
      timeout: parseInt(process.env.DB_TIMEOUT) || 30000,
    };
  }

  get server() {
    return {
      port: parseInt(process.env.PORT) || 3000,
      host: process.env.HOST || '0.0.0.0',
      env: process.env.NODE_ENV || 'development',
      corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:5173',
    };
  }

  get auth() {
    return {
      jwtSecret: process.env.JWT_SECRET,
      jwtExpiration: process.env.JWT_EXPIRATION || '24h',
      refreshTokenExpiration: process.env.REFRESH_TOKEN_EXPIRATION || '7d',
      bcryptRounds: parseInt(process.env.BCRYPT_ROUNDS) || 12,
    };
  }

  get telegram() {
    return {
      apiId: process.env.TELEGRAM_API_ID,
      apiHash: process.env.TELEGRAM_API_HASH,
      sessionDir: process.env.TELEGRAM_SESSION_DIR || './sessions',
      maxRetries: parseInt(process.env.TELEGRAM_MAX_RETRIES) || 3,
      requestDelay: parseInt(process.env.TELEGRAM_REQUEST_DELAY) || 1000,
    };
  }

  get redis() {
    return {
      url: process.env.REDIS_URL || 'redis://localhost:6379',
      maxRetries: parseInt(process.env.REDIS_MAX_RETRIES) || 3,
      retryDelay: parseInt(process.env.REDIS_RETRY_DELAY) || 1000,
    };
  }

  get security() {
    return {
      rateLimitWindow: parseInt(process.env.RATE_LIMIT_WINDOW) || 900000, // 15 min
      rateLimitMax: parseInt(process.env.RATE_LIMIT_MAX) || 100,
      slowDownThreshold: parseInt(process.env.SLOW_DOWN_THRESHOLD) || 50,
      maxFileSize: parseInt(process.env.MAX_FILE_SIZE) || 10 * 1024 * 1024, // 10MB
    };
  }

  get monitoring() {
    return {
      enableMetrics: process.env.ENABLE_METRICS === 'true',
      metricsPort: parseInt(process.env.METRICS_PORT) || 9090,
      healthCheckInterval: parseInt(process.env.HEALTH_CHECK_INTERVAL) || 30000,
    };
  }

  isDevelopment() {
    return this.server.env === 'development';
  }

  isProduction() {
    return this.server.env === 'production';
  }

  isTest() {
    return this.server.env === 'test';
  }
}

module.exports = new EnvironmentConfig(); 