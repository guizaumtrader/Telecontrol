const BaseRepository = require('./base.repository');
const logger = require('../config/logger');

class UserRepository extends BaseRepository {
  constructor() {
    super('user');
  }

  async findByEmail(email) {
    try {
      logger.database('Finding user by email', { email });
      
      const user = await this.prisma.user.findUnique({
        where: { email: email.toLowerCase() },
        include: {
          telegramSessions: {
            select: {
              id: true,
              sessionName: true,
              isConnected: true,
              lastActivity: true,
            },
          },
          _count: {
            select: {
              cloneRules: true,
              campaigns: true,
              leads: true,
              subscriptions: true,
            },
          },
        },
      });

      if (!user) {
        logger.database('User not found by email', { email });
      }

      return user;
    } catch (error) {
      logger.error('Error finding user by email', { error: error.message, email });
      throw error;
    }
  }

  async createUser(userData) {
    try {
      logger.database('Creating new user', { email: userData.email });
      
      const user = await this.prisma.user.create({
        data: {
          email: userData.email.toLowerCase(),
          password: userData.password,
          plano: userData.plano || 'PLANO_1',
        },
        select: {
          id: true,
          email: true,
          plano: true,
          createdAt: true,
        },
      });

      // Log activity
      await this.createActivity(user.id, 'USER_CREATED', 'Usuário criado com sucesso');

      logger.database('User created successfully', { userId: user.id });
      return user;
    } catch (error) {
      logger.error('Error creating user', { error: error.message, email: userData.email });
      throw error;
    }
  }

  async updatePassword(userId, hashedPassword) {
    try {
      logger.database('Updating user password', { userId });
      
      const user = await this.prisma.user.update({
        where: { id: userId },
        data: { 
          password: hashedPassword,
          updatedAt: new Date(),
        },
        select: {
          id: true,
          email: true,
          plano: true,
          updatedAt: true,
        },
      });

      // Log activity
      await this.createActivity(userId, 'PASSWORD_CHANGED', 'Senha alterada com sucesso');

      logger.database('Password updated successfully', { userId });
      return user;
    } catch (error) {
      logger.error('Error updating password', { error: error.message, userId });
      throw error;
    }
  }

  async updatePlan(userId, newPlan) {
    try {
      logger.database('Updating user plan', { userId, newPlan });
      
      const user = await this.prisma.user.update({
        where: { id: userId },
        data: { 
          plano: newPlan,
          updatedAt: new Date(),
        },
        select: {
          id: true,
          email: true,
          plano: true,
          updatedAt: true,
        },
      });

      // Log activity
      await this.createActivity(userId, 'PLAN_CHANGED', `Plano alterado para ${newPlan}`);

      logger.database('Plan updated successfully', { userId, newPlan });
      return user;
    } catch (error) {
      logger.error('Error updating plan', { error: error.message, userId, newPlan });
      throw error;
    }
  }

  async getUserStats(userId) {
    try {
      logger.database('Getting user statistics', { userId });
      
      const stats = await this.prisma.user.findUnique({
        where: { id: userId },
        select: {
          id: true,
          email: true,
          plano: true,
          createdAt: true,
          _count: {
            select: {
              telegramSessions: true,
              cloneRules: true,
              campaigns: true,
              leads: true,
              subscriptions: true,
              activities: true,
            },
          },
          telegramSessions: {
            select: {
              isConnected: true,
              lastActivity: true,
            },
          },
        },
      });

      if (!stats) {
        throw new Error('Usuário não encontrado');
      }

      // Calculate additional stats
      const connectedSessions = stats.telegramSessions.filter(s => s.isConnected).length;
      const lastActivity = stats.telegramSessions
        .map(s => s.lastActivity)
        .filter(Boolean)
        .sort((a, b) => new Date(b) - new Date(a))[0];

      const result = {
        user: {
          id: stats.id,
          email: stats.email,
          plano: stats.plano,
          createdAt: stats.createdAt,
        },
        counts: stats._count,
        connectedSessions,
        lastActivity,
      };

      logger.database('User statistics retrieved successfully', { userId });
      return result;
    } catch (error) {
      logger.error('Error getting user statistics', { error: error.message, userId });
      throw error;
    }
  }

  async createActivity(userId, type, description) {
    try {
      await this.prisma.activity.create({
        data: {
          userId,
          type,
          description,
        },
      });
    } catch (error) {
      // Log but don't throw - activity logging shouldn't break main flow
      logger.error('Error creating user activity', { error: error.message, userId, type });
    }
  }

  async getActivities(userId, options = {}) {
    try {
      const {
        page = 1,
        limit = 20,
        type = null,
      } = options;

      const skip = (page - 1) * limit;
      const where = { userId };
      
      if (type) {
        where.type = type;
      }

      logger.database('Getting user activities', { userId, page, limit, type });

      const [activities, total] = await Promise.all([
        this.prisma.activity.findMany({
          where,
          orderBy: { createdAt: 'desc' },
          skip,
          take: limit,
        }),
        this.prisma.activity.count({ where }),
      ]);

      return {
        activities,
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit),
          hasNext: skip + limit < total,
          hasPrev: skip > 0,
        },
      };
    } catch (error) {
      logger.error('Error getting user activities', { error: error.message, userId });
      throw error;
    }
  }
}

module.exports = UserRepository; 