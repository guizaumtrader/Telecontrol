const Redis = require('ioredis');
const { logger } = require('./logger');

class CacheService {
  constructor() {
    this.isConnected = false;
    this.client = null;
    this.initializeRedis();
  }

  initializeRedis() {
    try {
      const redisConfig = {
        host: process.env.REDIS_HOST || 'localhost',
        port: parseInt(process.env.REDIS_PORT) || 6379,
        password: process.env.REDIS_PASSWORD || undefined,
        db: parseInt(process.env.REDIS_DB) || 0,
        retryDelayOnFailover: 100,
        maxRetriesPerRequest: 3,
        lazyConnect: true,
        keepAlive: 30000,
        family: 4,
        keyPrefix: process.env.REDIS_KEY_PREFIX || 'easy-telegram:',
        // Configurações para produção
        connectTimeout: 10000,
        commandTimeout: 5000,
        retryDelayOnClusterDown: 300,
        maxRetriesPerRequest: null,
        showFriendlyErrorStack: process.env.NODE_ENV !== 'production'
      };

      // Se não há configuração Redis, usar modo fallback
      if (!process.env.REDIS_HOST && process.env.NODE_ENV === 'production') {
        logger.warn('Redis não configurado em produção - usando cache em memória');
        this.useMemoryFallback();
        return;
      }

      this.client = new Redis(redisConfig);

      this.client.on('connect', () => {
        logger.info('Redis conectado com sucesso');
        this.isConnected = true;
      });

      this.client.on('error', (error) => {
        logger.error('Erro no Redis:', error);
        this.isConnected = false;
        
        // Fallback para cache em memória
        if (!this.memoryCache) {
          logger.warn('Fallback para cache em memória ativado');
          this.useMemoryFallback();
        }
      });

      this.client.on('close', () => {
        logger.warn('Conexão Redis fechada');
        this.isConnected = false;
      });

      this.client.on('reconnecting', () => {
        logger.info('Reconectando ao Redis...');
      });

    } catch (error) {
      logger.error('Falha ao inicializar Redis:', error);
      this.useMemoryFallback();
    }
  }

  // Fallback para cache em memória quando Redis não está disponível
  useMemoryFallback() {
    this.memoryCache = new Map();
    this.memoryTTL = new Map();
    
    // Limpeza automática do cache em memória
    setInterval(() => {
      const now = Date.now();
      for (const [key, expiry] of this.memoryTTL.entries()) {
        if (expiry <= now) {
          this.memoryCache.delete(key);
          this.memoryTTL.delete(key);
        }
      }
    }, 60000); // Limpeza a cada minuto
    
    logger.info('Cache em memória inicializado');
  }

  async set(key, value, ttlSeconds = 3600) {
    try {
      const serializedValue = JSON.stringify(value);
      
      if (this.isConnected && this.client) {
        await this.client.setex(key, ttlSeconds, serializedValue);
      } else if (this.memoryCache) {
        this.memoryCache.set(key, serializedValue);
        this.memoryTTL.set(key, Date.now() + (ttlSeconds * 1000));
      }
      
      logger.debug(`Cache SET: ${key} (TTL: ${ttlSeconds}s)`);
    } catch (error) {
      logger.error(`Erro ao definir cache ${key}:`, error);
    }
  }

  async get(key) {
    try {
      let value = null;
      
      if (this.isConnected && this.client) {
        value = await this.client.get(key);
      } else if (this.memoryCache) {
        const expiry = this.memoryTTL.get(key);
        if (expiry && expiry > Date.now()) {
          value = this.memoryCache.get(key);
        } else if (expiry) {
          // Expirado
          this.memoryCache.delete(key);
          this.memoryTTL.delete(key);
        }
      }
      
      if (value) {
        logger.debug(`Cache HIT: ${key}`);
        return JSON.parse(value);
      } else {
        logger.debug(`Cache MISS: ${key}`);
        return null;
      }
    } catch (error) {
      logger.error(`Erro ao obter cache ${key}:`, error);
      return null;
    }
  }

  async del(key) {
    try {
      if (this.isConnected && this.client) {
        await this.client.del(key);
      } else if (this.memoryCache) {
        this.memoryCache.delete(key);
        this.memoryTTL.delete(key);
      }
      
      logger.debug(`Cache DEL: ${key}`);
    } catch (error) {
      logger.error(`Erro ao deletar cache ${key}:`, error);
    }
  }

  async exists(key) {
    try {
      if (this.isConnected && this.client) {
        return await this.client.exists(key) === 1;
      } else if (this.memoryCache) {
        const expiry = this.memoryTTL.get(key);
        return expiry && expiry > Date.now() && this.memoryCache.has(key);
      }
      return false;
    } catch (error) {
      logger.error(`Erro ao verificar cache ${key}:`, error);
      return false;
    }
  }

  async flush() {
    try {
      if (this.isConnected && this.client) {
        await this.client.flushdb();
      } else if (this.memoryCache) {
        this.memoryCache.clear();
        this.memoryTTL.clear();
      }
      
      logger.info('Cache limpo');
    } catch (error) {
      logger.error('Erro ao limpar cache:', error);
    }
  }

  // Cache específico para sessões Telegram
  async setSession(sessionId, sessionData, ttlSeconds = 7200) { // 2 horas
    await this.set(`session:${sessionId}`, sessionData, ttlSeconds);
  }

  async getSession(sessionId) {
    return await this.get(`session:${sessionId}`);
  }

  async delSession(sessionId) {
    await this.del(`session:${sessionId}`);
  }

  // Cache para grupos e canais
  async setGroups(sessionId, groups, ttlSeconds = 1800) { // 30 minutos
    await this.set(`groups:${sessionId}`, groups, ttlSeconds);
  }

  async getGroups(sessionId) {
    return await this.get(`groups:${sessionId}`);
  }

  // Cache para rate limiting
  async incrementCounter(key, ttlSeconds = 900) { // 15 minutos
    try {
      if (this.isConnected && this.client) {
        const multi = this.client.multi();
        multi.incr(key);
        multi.expire(key, ttlSeconds);
        const results = await multi.exec();
        return results[0][1]; // Retorna o valor incrementado
      } else {
        // Fallback simples para memória
        const current = this.memoryCache.get(key) || 0;
        const newValue = parseInt(current) + 1;
        this.memoryCache.set(key, newValue);
        this.memoryTTL.set(key, Date.now() + (ttlSeconds * 1000));
        return newValue;
      }
    } catch (error) {
      logger.error(`Erro ao incrementar counter ${key}:`, error);
      return 1;
    }
  }

  // Métricas do cache
  getStats() {
    const stats = {
      connected: this.isConnected,
      type: this.isConnected ? 'redis' : 'memory'
    };

    if (this.memoryCache) {
      stats.memoryEntries = this.memoryCache.size;
    }

    return stats;
  }

  async disconnect() {
    if (this.client) {
      await this.client.quit();
    }
    logger.info('Cache desconectado');
  }
}

// Exportar instância singleton
module.exports = new CacheService(); 