const AuthService = require('../services/auth.service');
const AuthDTO = require('../dtos/auth.dto');
const logger = require('../config/logger');

class AuthController {
  constructor() {
    this.authService = new AuthService();
  }

  async login(req, res) {
    try {
      logger.api('Login request received', { ip: req.ip, userAgent: req.get('User-Agent') });

      const loginData = AuthDTO.formatLoginRequest(req.body);
      const result = await this.authService.login(loginData);

      const response = AuthDTO.formatAuthResponse(result.user, result.token, result.refreshToken);

      logger.api('Login response sent successfully', { userId: result.user.id });

      res.status(200).json(response);
    } catch (error) {
      logger.error('Login controller error', { 
        error: error.message, 
        ip: req.ip,
        body: { email: req.body.email }
      });

      const statusCode = error.message === 'Credenciais inválidas' ? 401 : 500;
      
      res.status(statusCode).json({
        success: false,
        message: error.message || 'Erro interno do servidor',
        ...(process.env.NODE_ENV === 'development' && { stack: error.stack }),
      });
    }
  }

  async register(req, res) {
    try {
      logger.api('Register request received', { ip: req.ip, email: req.body.email });

      const registerData = AuthDTO.formatRegisterRequest(req.body);
      const result = await this.authService.register(registerData);

      const response = AuthDTO.formatAuthResponse(result.user, result.token, result.refreshToken);

      logger.api('Register response sent successfully', { userId: result.user.id });

      res.status(201).json(response);
    } catch (error) {
      logger.error('Register controller error', { 
        error: error.message, 
        ip: req.ip,
        body: { email: req.body.email }
      });

      const statusCode = error.message === 'Este email já está em uso' ? 409 : 500;
      
      res.status(statusCode).json({
        success: false,
        message: error.message || 'Erro interno do servidor',
        ...(process.env.NODE_ENV === 'development' && { stack: error.stack }),
      });
    }
  }

  async changePassword(req, res) {
    try {
      logger.api('Change password request received', { userId: req.user.userId });

      const result = await this.authService.changePassword(req.user.userId, req.body);

      logger.api('Change password response sent successfully', { userId: req.user.userId });

      res.status(200).json({
        success: true,
        message: 'Senha alterada com sucesso',
        data: {
          user: {
            id: result.id,
            email: result.email,
            plano: result.plano,
            updatedAt: result.updatedAt,
          },
        },
      });
    } catch (error) {
      logger.error('Change password controller error', { 
        error: error.message, 
        userId: req.user?.userId 
      });

      const statusCode = error.message === 'Senha atual incorreta' ? 400 : 500;
      
      res.status(statusCode).json({
        success: false,
        message: error.message || 'Erro interno do servidor',
        ...(process.env.NODE_ENV === 'development' && { stack: error.stack }),
      });
    }
  }

  async refreshToken(req, res) {
    try {
      logger.api('Refresh token request received', { ip: req.ip });

      const result = await this.authService.refreshToken(req.body);

      logger.api('Refresh token response sent successfully', { userId: result.user.id });

      res.status(200).json({
        success: true,
        message: 'Token atualizado com sucesso',
        data: result,
      });
    } catch (error) {
      logger.error('Refresh token controller error', { 
        error: error.message, 
        ip: req.ip 
      });

      const statusCode = error.message.includes('inválido') ? 401 : 500;
      
      res.status(statusCode).json({
        success: false,
        message: error.message || 'Erro interno do servidor',
        ...(process.env.NODE_ENV === 'development' && { stack: error.stack }),
      });
    }
  }

  async logout(req, res) {
    try {
      logger.api('Logout request received', { userId: req.user.userId });

      const result = await this.authService.logout(req.user.userId);

      logger.api('Logout response sent successfully', { userId: req.user.userId });

      res.status(200).json({
        success: true,
        message: result.message,
      });
    } catch (error) {
      logger.error('Logout controller error', { 
        error: error.message, 
        userId: req.user?.userId 
      });

      res.status(500).json({
        success: false,
        message: error.message || 'Erro interno do servidor',
        ...(process.env.NODE_ENV === 'development' && { stack: error.stack }),
      });
    }
  }

  async getProfile(req, res) {
    try {
      logger.api('Get profile request received', { userId: req.user.userId });

      const result = await this.authService.getProfile(req.user.userId);

      logger.api('Get profile response sent successfully', { userId: req.user.userId });

      res.status(200).json({
        success: true,
        message: 'Perfil recuperado com sucesso',
        data: result,
      });
    } catch (error) {
      logger.error('Get profile controller error', { 
        error: error.message, 
        userId: req.user?.userId 
      });

      res.status(500).json({
        success: false,
        message: error.message || 'Erro interno do servidor',
        ...(process.env.NODE_ENV === 'development' && { stack: error.stack }),
      });
    }
  }

  async validateToken(req, res) {
    try {
      logger.api('Validate token request received', { userId: req.user.userId });

      res.status(200).json({
        success: true,
        message: 'Token válido',
        data: {
          user: req.user,
        },
      });
    } catch (error) {
      logger.error('Validate token controller error', { 
        error: error.message, 
        userId: req.user?.userId 
      });

      res.status(500).json({
        success: false,
        message: error.message || 'Erro interno do servidor',
        ...(process.env.NODE_ENV === 'development' && { stack: error.stack }),
      });
    }
  }
}

module.exports = AuthController; 