const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const UserRepository = require('../repositories/user.repository');
const environment = require('../config/environment');
const logger = require('../config/logger');

class AuthService {
  constructor() {
    this.userRepository = new UserRepository();
  }

  async login(loginData) {
    try {
      logger.auth('Login attempt', { email: loginData.email });

      // Buscar usuário
      const user = await this.userRepository.findByEmail(loginData.email);
      if (!user) {
        logger.auth('Login failed - user not found', { email: loginData.email });
        throw new Error('Credenciais inválidas');
      }

      // Verificar senha
      const isValidPassword = await bcrypt.compare(loginData.password, user.password);
      if (!isValidPassword) {
        logger.auth('Login failed - invalid password', { email: loginData.email });
        throw new Error('Credenciais inválidas');
      }

      // Gerar tokens
      const token = this.generateAccessToken(user);
      const refreshToken = this.generateRefreshToken(user);

      // Log activity
      await this.userRepository.createActivity(user.id, 'LOGIN', 'Login realizado com sucesso');

      logger.auth('Login successful', { userId: user.id, email: user.email });

      return {
        user: {
          id: user.id,
          email: user.email,
          plano: user.plano,
          createdAt: user.createdAt,
        },
        token,
        refreshToken,
      };
    } catch (error) {
      logger.error('Error during login', { error: error.message, email: loginData.email });
      throw error;
    }
  }

  async register(registerData) {
    try {
      logger.auth('Registration attempt', { email: registerData.email });

      // Verificar se usuário já existe
      const existingUser = await this.userRepository.findByEmail(registerData.email);
      if (existingUser) {
        logger.auth('Registration failed - user already exists', { email: registerData.email });
        throw new Error('Este email já está em uso');
      }

      // Hash da senha
      const hashedPassword = await bcrypt.hash(registerData.password, environment.auth.bcryptRounds);

      // Criar usuário
      const user = await this.userRepository.createUser({
        email: registerData.email,
        password: hashedPassword,
        plano: registerData.plano,
      });

      // Gerar tokens
      const token = this.generateAccessToken(user);
      const refreshToken = this.generateRefreshToken(user);

      logger.auth('Registration successful', { userId: user.id, email: user.email });

      return {
        user,
        token,
        refreshToken,
      };
    } catch (error) {
      logger.error('Error during registration', { error: error.message, email: registerData.email });
      throw error;
    }
  }

  async changePassword(userId, passwordData) {
    try {
      logger.auth('Password change attempt', { userId });

      // Buscar usuário
      const user = await this.userRepository.findByEmail(userId);
      if (!user) {
        throw new Error('Usuário não encontrado');
      }

      // Verificar senha atual
      const isValidCurrentPassword = await bcrypt.compare(passwordData.currentPassword, user.password);
      if (!isValidCurrentPassword) {
        logger.auth('Password change failed - invalid current password', { userId });
        throw new Error('Senha atual incorreta');
      }

      // Hash da nova senha
      const hashedNewPassword = await bcrypt.hash(passwordData.newPassword, environment.auth.bcryptRounds);

      // Atualizar senha
      const updatedUser = await this.userRepository.updatePassword(userId, hashedNewPassword);

      logger.auth('Password changed successfully', { userId });

      return updatedUser;
    } catch (error) {
      logger.error('Error changing password', { error: error.message, userId });
      throw error;
    }
  }

  async refreshToken(refreshTokenData) {
    try {
      logger.auth('Token refresh attempt');

      // Verificar refresh token
      let decoded;
      try {
        decoded = jwt.verify(refreshTokenData.refreshToken, environment.auth.jwtSecret);
      } catch (error) {
        logger.auth('Token refresh failed - invalid token');
        throw new Error('Token de atualização inválido');
      }

      // Buscar usuário
      const user = await this.userRepository.findById(decoded.userId);
      if (!user) {
        logger.auth('Token refresh failed - user not found', { userId: decoded.userId });
        throw new Error('Usuário não encontrado');
      }

      // Gerar novo token
      const newToken = this.generateAccessToken(user);

      logger.auth('Token refreshed successfully', { userId: user.id });

      return {
        token: newToken,
        user: {
          id: user.id,
          email: user.email,
          plano: user.plano,
        },
      };
    } catch (error) {
      logger.error('Error refreshing token', { error: error.message });
      throw error;
    }
  }

  async validateToken(token) {
    try {
      const decoded = jwt.verify(token, environment.auth.jwtSecret);
      
      // Buscar usuário para garantir que ainda existe
      const user = await this.userRepository.findById(decoded.userId);
      if (!user) {
        throw new Error('Usuário não encontrado');
      }

      return {
        userId: user.id,
        email: user.email,
        plano: user.plano,
      };
    } catch (error) {
      logger.auth('Token validation failed', { error: error.message });
      throw new Error('Token inválido');
    }
  }

  generateAccessToken(user) {
    return jwt.sign(
      {
        userId: user.id,
        email: user.email,
        plano: user.plano,
      },
      environment.auth.jwtSecret,
      {
        expiresIn: environment.auth.jwtExpiration,
        issuer: 'easy-telegram',
        audience: 'easy-telegram-client',
      }
    );
  }

  generateRefreshToken(user) {
    return jwt.sign(
      {
        userId: user.id,
        type: 'refresh',
      },
      environment.auth.jwtSecret,
      {
        expiresIn: environment.auth.refreshTokenExpiration,
        issuer: 'easy-telegram',
        audience: 'easy-telegram-client',
      }
    );
  }

  async logout(userId) {
    try {
      logger.auth('Logout', { userId });

      // Log activity
      await this.userRepository.createActivity(userId, 'LOGOUT', 'Logout realizado');

      logger.auth('Logout successful', { userId });

      return { success: true, message: 'Logout realizado com sucesso' };
    } catch (error) {
      logger.error('Error during logout', { error: error.message, userId });
      throw error;
    }
  }

  async getProfile(userId) {
    try {
      logger.auth('Getting user profile', { userId });

      const userStats = await this.userRepository.getUserStats(userId);

      logger.auth('Profile retrieved successfully', { userId });

      return userStats;
    } catch (error) {
      logger.error('Error getting profile', { error: error.message, userId });
      throw error;
    }
  }
}

module.exports = AuthService; 