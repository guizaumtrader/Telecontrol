const jwt = require('jsonwebtoken');
const AuthService = require('../services/auth.service');
const environment = require('../config/environment');
const logger = require('../config/logger');

class AuthMiddleware {
  constructor() {
    this.authService = new AuthService();
  }

  // Middleware principal de autenticação
  authenticate() {
    return async (req, res, next) => {
      try {
        const token = this.extractToken(req);
        
        if (!token) {
          logger.auth('Authentication failed - no token provided', { 
            ip: req.ip, 
            path: req.path 
          });
          
          return res.status(401).json({
            success: false,
            message: 'Token de acesso requerido',
            code: 'NO_TOKEN',
          });
        }

        // Validar token
        const decoded = await this.authService.validateToken(token);
        
        // Adicionar dados do usuário à requisição
        req.user = decoded;
        
        logger.auth('Authentication successful', { 
          userId: decoded.userId, 
          path: req.path 
        });
        
        next();
      } catch (error) {
        logger.auth('Authentication failed', { 
          error: error.message, 
          ip: req.ip, 
          path: req.path 
        });

        const statusCode = error.message.includes('inválido') || error.message.includes('expired') ? 401 : 500;
        
        res.status(statusCode).json({
          success: false,
          message: error.message || 'Falha na autenticação',
          code: 'INVALID_TOKEN',
        });
      }
    };
  }

  // Middleware opcional - não falha se não houver token
  optionalAuth() {
    return async (req, res, next) => {
      try {
        const token = this.extractToken(req);
        
        if (token) {
          const decoded = await this.authService.validateToken(token);
          req.user = decoded;
          
          logger.auth('Optional authentication successful', { 
            userId: decoded.userId, 
            path: req.path 
          });
        }
        
        next();
      } catch (error) {
        // Em autenticação opcional, apenas log do erro
        logger.auth('Optional authentication failed', { 
          error: error.message, 
          ip: req.ip, 
          path: req.path 
        });
        
        next(); // Continua sem user
      }
    };
  }

  // Middleware para verificar planos específicos
  requirePlan(allowedPlans) {
    if (!Array.isArray(allowedPlans)) {
      allowedPlans = [allowedPlans];
    }

    return (req, res, next) => {
      try {
        if (!req.user) {
          logger.auth('Plan verification failed - no user', { path: req.path });
          
          return res.status(401).json({
            success: false,
            message: 'Autenticação requerida',
            code: 'NO_AUTH',
          });
        }

        if (!allowedPlans.includes(req.user.plano)) {
          logger.auth('Plan verification failed - insufficient plan', { 
            userId: req.user.userId, 
            userPlan: req.user.plano, 
            requiredPlans: allowedPlans,
            path: req.path 
          });
          
          return res.status(403).json({
            success: false,
            message: 'Plano insuficiente para esta funcionalidade',
            code: 'INSUFFICIENT_PLAN',
            data: {
              currentPlan: req.user.plano,
              requiredPlans: allowedPlans,
            },
          });
        }

        logger.auth('Plan verification successful', { 
          userId: req.user.userId, 
          plan: req.user.plano,
          path: req.path 
        });
        
        next();
      } catch (error) {
        logger.error('Plan verification error', { 
          error: error.message, 
          userId: req.user?.userId,
          path: req.path 
        });
        
        res.status(500).json({
          success: false,
          message: 'Erro na verificação de plano',
          code: 'PLAN_VERIFICATION_ERROR',
        });
      }
    };
  }

  // Middleware para verificar se é o próprio usuário ou admin
  requireOwnership(resourceUserIdParam = 'userId') {
    return (req, res, next) => {
      try {
        if (!req.user) {
          return res.status(401).json({
            success: false,
            message: 'Autenticação requerida',
            code: 'NO_AUTH',
          });
        }

        const resourceUserId = req.params[resourceUserIdParam] || req.body.userId;
        
        if (req.user.userId !== resourceUserId) {
          logger.auth('Ownership verification failed', { 
            userId: req.user.userId, 
            resourceUserId,
            path: req.path 
          });
          
          return res.status(403).json({
            success: false,
            message: 'Acesso negado - recurso não pertence ao usuário',
            code: 'ACCESS_DENIED',
          });
        }

        logger.auth('Ownership verification successful', { 
          userId: req.user.userId,
          path: req.path 
        });
        
        next();
      } catch (error) {
        logger.error('Ownership verification error', { 
          error: error.message, 
          userId: req.user?.userId,
          path: req.path 
        });
        
        res.status(500).json({
          success: false,
          message: 'Erro na verificação de propriedade',
          code: 'OWNERSHIP_VERIFICATION_ERROR',
        });
      }
    };
  }

  // Extrair token do header Authorization
  extractToken(req) {
    const authHeader = req.headers.authorization;
    
    if (!authHeader) {
      return null;
    }

    const parts = authHeader.split(' ');
    
    if (parts.length !== 2 || parts[0] !== 'Bearer') {
      logger.auth('Invalid authorization header format', { authHeader });
      return null;
    }

    return parts[1];
  }

  // Middleware para refresh token específico
  requireRefreshToken() {
    return (req, res, next) => {
      try {
        const { refreshToken } = req.body;
        
        if (!refreshToken) {
          logger.auth('Refresh token missing');
          
          return res.status(400).json({
            success: false,
            message: 'Refresh token requerido',
            code: 'NO_REFRESH_TOKEN',
          });
        }

        // Validar formato do refresh token
        try {
          const decoded = jwt.verify(refreshToken, environment.auth.jwtSecret);
          
          if (decoded.type !== 'refresh') {
            throw new Error('Token type mismatch');
          }
          
          req.refreshTokenData = decoded;
          next();
        } catch (error) {
          logger.auth('Invalid refresh token', { error: error.message });
          
          return res.status(401).json({
            success: false,
            message: 'Refresh token inválido',
            code: 'INVALID_REFRESH_TOKEN',
          });
        }
      } catch (error) {
        logger.error('Refresh token middleware error', { error: error.message });
        
        res.status(500).json({
          success: false,
          message: 'Erro na validação do refresh token',
          code: 'REFRESH_TOKEN_ERROR',
        });
      }
    };
  }
}

module.exports = new AuthMiddleware(); 