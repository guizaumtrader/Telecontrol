const rateLimit = require('express-rate-limit');
const slowDown = require('express-slow-down');
const helmet = require('helmet');
const cors = require('cors');
const environment = require('../config/environment');
const logger = require('../config/logger');

class SecurityMiddleware {
  // Rate limiting geral
  static generalRateLimit() {
    return rateLimit({
      windowMs: environment.security.rateLimitWindow,
      max: environment.security.rateLimitMax,
      message: {
        success: false,
        message: 'Muitas tentativas. Tente novamente em alguns minutos.',
        code: 'RATE_LIMIT_EXCEEDED',
      },
      standardHeaders: true,
      legacyHeaders: false,
    });
  }

  // Rate limiting específico para autenticação
  static authRateLimit() {
    return rateLimit({
      windowMs: 15 * 60 * 1000, // 15 minutos
      max: 5, // 5 tentativas por IP
      message: {
        success: false,
        message: 'Muitas tentativas de login. Tente novamente em 15 minutos.',
        code: 'AUTH_RATE_LIMIT_EXCEEDED',
      },
      standardHeaders: true,
      legacyHeaders: false,
      skipSuccessfulRequests: true,
    });
  }

  // Slow down para requests em geral
  static slowDownMiddleware() {
    return slowDown({
      windowMs: 15 * 60 * 1000, // 15 minutos
      delayAfter: environment.security.slowDownThreshold,
      delayMs: () => 500,
      maxDelayMs: 20000,
      validate: { delayMs: false },
    });
  }

  // Configuração CORS
  static corsMiddleware() {
    const corsOptions = {
      origin: (origin, callback) => {
        // Permitir requests sem origin (ex: mobile apps)
        if (!origin) return callback(null, true);
        
        const allowedOrigins = Array.isArray(environment.server.corsOrigin) 
          ? environment.server.corsOrigin 
          : [environment.server.corsOrigin];
          
        if (allowedOrigins.includes(origin) || environment.isDevelopment()) {
          callback(null, true);
        } else {
          logger.warn('CORS blocked request', { origin, path: '/' });
          callback(new Error('Não permitido pelo CORS'));
        }
      },
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
      allowedHeaders: [
        'Origin',
        'X-Requested-With',
        'Content-Type',
        'Accept',
        'Authorization',
        'Cache-Control',
        'Pragma',
      ],
      exposedHeaders: ['X-Total-Count', 'X-RateLimit-Limit', 'X-RateLimit-Remaining'],
      maxAge: 86400, // 24 horas
    };

    return cors(corsOptions);
  }

  // Helmet para headers de segurança
  static helmetMiddleware() {
    return helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'"],
          scriptSrc: ["'self'"],
          imgSrc: ["'self'", "data:", "https:"],
          connectSrc: ["'self'"],
          fontSrc: ["'self'"],
          objectSrc: ["'none'"],
          mediaSrc: ["'self'"],
          frameSrc: ["'none'"],
        },
      },
      crossOriginEmbedderPolicy: false,
      hsts: {
        maxAge: 31536000,
        includeSubDomains: true,
        preload: true,
      },
    });
  }

  // Middleware para log de requisições suspeitas
  static suspiciousActivityLogger() {
    return (req, res, next) => {
      const suspiciousPatterns = [
        /\.(php|asp|jsp)$/i,
        /\/wp-admin/i,
        /\/admin/i,
        /\/phpMyAdmin/i,
        /\.env$/i,
        /\/\.git/i,
        /<script/i,
        /javascript:/i,
        /eval\(/i,
        /union.*select/i,
      ];

      const isSuspicious = suspiciousPatterns.some(pattern => 
        pattern.test(req.path) || pattern.test(req.get('User-Agent') || '')
      );

      if (isSuspicious) {
        logger.warn('Suspicious activity detected', {
          ip: req.ip,
          path: req.path,
          method: req.method,
          userAgent: req.get('User-Agent'),
          referer: req.get('Referer'),
          query: req.query,
        });
      }

      next();
    };
  }

  // Middleware para validar tamanho do body
  static bodySizeLimit() {
    return (req, res, next) => {
      const contentLength = parseInt(req.get('Content-Length') || '0');
      
      if (contentLength > environment.security.maxFileSize) {
        logger.warn('Request body too large', {
          ip: req.ip,
          path: req.path,
          contentLength,
          maxAllowed: environment.security.maxFileSize,
        });
        
        return res.status(413).json({
          success: false,
          message: 'Tamanho do arquivo muito grande',
          code: 'PAYLOAD_TOO_LARGE',
          maxSize: environment.security.maxFileSize,
        });
      }
      
      next();
    };
  }

  // Middleware para sanitizar headers
  static sanitizeHeaders() {
    return (req, res, next) => {
      // Remove headers potencialmente perigosos
      delete req.headers['x-forwarded-host'];
      delete req.headers['x-original-url'];
      delete req.headers['x-rewrite-url'];
      
      // Validar Content-Type para requests POST/PUT
      if (['POST', 'PUT', 'PATCH'].includes(req.method)) {
        const contentType = req.get('Content-Type');
        if (contentType && !contentType.startsWith('application/json') && !contentType.startsWith('multipart/form-data')) {
          logger.warn('Invalid content type', {
            ip: req.ip,
            path: req.path,
            contentType,
          });
        }
      }
      
      next();
    };
  }

  // Middleware para log de todas as requisições
  static requestLogger() {
    return (req, res, next) => {
      const start = Date.now();
      
      res.on('finish', () => {
        const duration = Date.now() - start;
        
        logger.http('HTTP Request', {
          method: req.method,
          path: req.path,
          statusCode: res.statusCode,
          duration: `${duration}ms`,
          ip: req.ip,
          userAgent: req.get('User-Agent'),
          userId: req.user?.userId,
        });
      });
      
      next();
    };
  }

  // Combinar todos os middlewares de segurança
  static applyAll() {
    return [
      this.helmetMiddleware(),
      this.corsMiddleware(),
      this.requestLogger(),
      this.suspiciousActivityLogger(),
      this.sanitizeHeaders(),
      this.bodySizeLimit(),
      this.slowDownMiddleware(),
      this.generalRateLimit(),
    ];
  }
}

module.exports = SecurityMiddleware; 