const crypto = require('crypto');
const { PrismaClient } = require('@prisma/client');
const logger = require('../config/logger');
const telegramService = require('./telegramService');

const prisma = new PrismaClient();

class SubscriptionService {
  constructor() {
    this.verificationInterval = null;
    this.startPeriodicVerification();
  }

  /**
   * Criar assinatura via webhook externo
   */
  async createFromWebhook(webhookData) {
    try {
      logger.info('🔔 Criando assinatura via webhook', { webhookData });

      const {
        userId,
        sessionId,
        groupId,
        customerName,
        customerEmail,
        customerPhone,
        customerCPF,
        externalProductId,
        externalCustomerId,
        planType = 'MENSAL',
        planDays = 30
      } = webhookData;

      // Validações básicas
      if (!userId || !sessionId || !groupId || !customerName) {
        throw new Error('Dados obrigatórios não fornecidos');
      }

      // Verificar se bot e grupo existem
      const [session, group] = await Promise.all([
        prisma.telegramSession.findFirst({
          where: { id: sessionId, userId, isConnected: true }
        }),
        prisma.group.findFirst({
          where: { id: groupId, userId }
        })
      ]);

      if (!session) {
        throw new Error('Bot não encontrado ou desconectado');
      }

      if (!group) {
        throw new Error('Grupo/Canal não encontrado');
      }

      // Gerar token único para link personalizado
      const inviteToken = this.generateInviteToken();
      const inviteLink = this.generateInviteLink(inviteToken);

      // Calcular datas
      const startDate = new Date();
      const endDate = new Date(startDate.getTime() + (planDays * 24 * 60 * 60 * 1000));

      // Criar assinatura
      const subscription = await prisma.subscription.create({
        data: {
          userId,
          sessionId,
          groupId,
          customerName: customerName.trim(),
          customerEmail: customerEmail?.trim() || null,
          customerPhone: customerPhone?.trim() || null,
          customerCPF: customerCPF?.trim() || null,
          externalProductId: externalProductId?.toString() || null,
          externalCustomerId: externalCustomerId?.toString() || null,
          planType,
          planDays,
          startDate,
          endDate,
          status: 'ACTIVE',
          webhookData: JSON.stringify(webhookData),
          inviteToken,
          inviteLink
        },
        include: {
          session: { select: { sessionName: true } },
          group: { select: { name: true, type: true } }
        }
      });

      // Registrar atividade
      await prisma.activity.create({
        data: {
          userId,
          type: 'SUBSCRIPTION_CREATED_WEBHOOK',
          description: `Assinatura criada via webhook para ${customerName} no ${group.type === 'GROUP' ? 'grupo' : 'canal'} ${group.name}`
        }
      }).catch(() => {}); // Falha silenciosa

      logger.info('✅ Assinatura criada com sucesso', { 
        subscriptionId: subscription.id,
        inviteToken,
        customerName 
      });

      return {
        subscription,
        inviteLink,
        message: `Link de convite gerado para ${customerName}`
      };

    } catch (error) {
      logger.error('❌ Erro ao criar assinatura via webhook', { error: error.message, webhookData });
      throw error;
    }
  }

  /**
   * Processar clique no link personalizado
   */
  async processInviteClick(inviteToken, telegramUserId, username = null) {
    try {
      logger.info('🔗 Processando clique no link de convite', { inviteToken, telegramUserId });

      // Buscar assinatura pelo token
      const subscription = await prisma.subscription.findFirst({
        where: { 
          inviteToken,
          status: 'ACTIVE',
          endDate: { gte: new Date() }
        },
        include: {
          session: true,
          group: true,
          user: true
        }
      });

      if (!subscription) {
        throw new Error('Link inválido ou expirado');
      }

      // Atualizar dados do Telegram do cliente
      const updatedSubscription = await prisma.subscription.update({
        where: { id: subscription.id },
        data: {
          customerTgId: telegramUserId.toString(),
          customerUsername: username || null,
          lastVerification: new Date()
        }
      });

      // Adicionar ao grupo/canal
      const addResult = await this.addUserToGroup(subscription, telegramUserId);

      logger.info('✅ Usuário adicionado com sucesso', { 
        subscriptionId: subscription.id,
        telegramUserId,
        groupName: subscription.group.name 
      });

      return {
        success: true,
        message: `Bem-vindo ao ${subscription.group.type === 'GROUP' ? 'grupo' : 'canal'} ${subscription.group.name}!`,
        subscription: updatedSubscription,
        addResult
      };

    } catch (error) {
      logger.error('❌ Erro ao processar convite', { error: error.message, inviteToken, telegramUserId });
      throw error;
    }
  }

  /**
   * Expirar assinatura via webhook
   */
  async expireFromWebhook(webhookData) {
    try {
      logger.info('⏰ Expirando assinatura via webhook', { webhookData });

      const { externalCustomerId, externalProductId, customerEmail } = webhookData;

      // Buscar assinatura
      const whereClause = {};
      if (externalCustomerId) whereClause.externalCustomerId = externalCustomerId.toString();
      if (externalProductId) whereClause.externalProductId = externalProductId.toString();
      if (customerEmail) whereClause.customerEmail = customerEmail;

      const subscriptions = await prisma.subscription.findMany({
        where: {
          ...whereClause,
          status: 'ACTIVE'
        },
        include: {
          session: true,
          group: true
        }
      });

      if (subscriptions.length === 0) {
        throw new Error('Assinatura não encontrada');
      }

      const results = [];

      for (const subscription of subscriptions) {
        // Atualizar status
        await prisma.subscription.update({
          where: { id: subscription.id },
          data: { 
            status: 'EXPIRED',
            updatedAt: new Date()
          }
        });

        // Remover do grupo se tiver ID do Telegram
        if (subscription.customerTgId) {
          await this.removeUserFromGroup(subscription, subscription.customerTgId);
        }

        // Registrar atividade
        await prisma.activity.create({
          data: {
            userId: subscription.userId,
            type: 'SUBSCRIPTION_EXPIRED_WEBHOOK',
            description: `Assinatura de ${subscription.customerName} expirada via webhook`
          }
        }).catch(() => {});

        results.push({
          subscriptionId: subscription.id,
          customerName: subscription.customerName,
          groupName: subscription.group.name
        });
      }

      logger.info('✅ Assinaturas expiradas com sucesso', { count: results.length });

      return {
        success: true,
        expiredSubscriptions: results,
        message: `${results.length} assinatura(s) expirada(s)`
      };

    } catch (error) {
      logger.error('❌ Erro ao expirar assinatura via webhook', { error: error.message, webhookData });
      throw error;
    }
  }

  /**
   * Verificação periódica de membros nos grupos
   */
  async verifyGroupMembers() {
    try {
      logger.info('🔍 Iniciando verificação periódica de membros');

      const activeSubscriptions = await prisma.subscription.findMany({
        where: {
          status: 'ACTIVE',
          customerTgId: { not: null },
          endDate: { gte: new Date() }
        },
        include: {
          session: true,
          group: true
        }
      });

      logger.info(`📊 Verificando ${activeSubscriptions.length} assinaturas ativas`);

      let verified = 0;
      let removed = 0;
      let errors = 0;

      for (const subscription of activeSubscriptions) {
        try {
          const isInGroup = await this.checkUserInGroup(subscription, subscription.customerTgId);
          
          if (isInGroup) {
            // Atualizar última verificação
            await prisma.subscription.update({
              where: { id: subscription.id },
              data: { lastVerification: new Date() }
            });
            verified++;
          } else {
            // Usuário não está no grupo, tentar adicionar novamente
            await this.addUserToGroup(subscription, subscription.customerTgId);
            verified++;
          }

        } catch (error) {
          logger.error('❌ Erro na verificação individual', { 
            subscriptionId: subscription.id,
            error: error.message 
          });
          errors++;
        }

        // Pequeno delay para não sobrecarregar a API
        await new Promise(resolve => setTimeout(resolve, 1000));
      }

      logger.info('✅ Verificação concluída', { verified, removed, errors });

      return { verified, removed, errors };

    } catch (error) {
      logger.error('❌ Erro na verificação periódica', { error: error.message });
      throw error;
    }
  }

  /**
   * Adicionar usuário ao grupo
   */
  async addUserToGroup(subscription, telegramUserId) {
    try {
      const client = await telegramService.getClient(subscription.session.phoneNumber);
      
      if (!client) {
        throw new Error('Cliente Telegram não disponível');
      }

      // Tentar adicionar ao grupo/canal
      const result = await client.invoke({
        _: 'channels.inviteToChannel',
        channel: subscription.group.groupId,
        users: [telegramUserId]
      });

      // Marcar como adicionado
      await prisma.subscription.update({
        where: { id: subscription.id },
        data: { 
          addedToGroup: true,
          removedFromGroup: false,
          lastVerification: new Date()
        }
      });

      return result;

    } catch (error) {
      logger.error('❌ Erro ao adicionar usuário ao grupo', { 
        error: error.message,
        subscriptionId: subscription.id,
        telegramUserId 
      });
      throw error;
    }
  }

  /**
   * Remover usuário do grupo
   */
  async removeUserFromGroup(subscription, telegramUserId) {
    try {
      const client = await telegramService.getClient(subscription.session.phoneNumber);
      
      if (!client) {
        throw new Error('Cliente Telegram não disponível');
      }

      // Tentar remover do grupo/canal
      const result = await client.invoke({
        _: 'channels.editBanned',
        channel: subscription.group.groupId,
        participant: telegramUserId,
        banned_rights: {
          _: 'chatBannedRights',
          view_messages: true,
          send_messages: true,
          until_date: 0
        }
      });

      // Marcar como removido
      await prisma.subscription.update({
        where: { id: subscription.id },
        data: { 
          removedFromGroup: true,
          addedToGroup: false
        }
      });

      return result;

    } catch (error) {
      logger.error('❌ Erro ao remover usuário do grupo', { 
        error: error.message,
        subscriptionId: subscription.id,
        telegramUserId 
      });
      throw error;
    }
  }

  /**
   * Verificar se usuário está no grupo
   */
  async checkUserInGroup(subscription, telegramUserId) {
    try {
      const client = await telegramService.getClient(subscription.session.phoneNumber);
      
      if (!client) {
        return false;
      }

      const participants = await client.invoke({
        _: 'channels.getParticipants',
        channel: subscription.group.groupId,
        filter: { _: 'channelParticipantsRecent' },
        offset: 0,
        limit: 1000,
        hash: 0
      });

      return participants.users.some(user => user.id.toString() === telegramUserId.toString());

    } catch (error) {
      logger.error('❌ Erro ao verificar usuário no grupo', { 
        error: error.message,
        subscriptionId: subscription.id,
        telegramUserId 
      });
      return false;
    }
  }

  /**
   * Gerar token único para convite
   */
  generateInviteToken() {
    return crypto.randomBytes(32).toString('hex');
  }

  /**
   * Gerar link de convite
   */
  generateInviteLink(token) {
    const baseUrl = process.env.APP_URL || 'http://localhost:3000';
    return `${baseUrl}/invite/${token}`;
  }

  /**
   * Iniciar verificação periódica
   */
  startPeriodicVerification() {
    // Verificar a cada 10 minutos
    this.verificationInterval = setInterval(() => {
      this.verifyGroupMembers().catch(error => {
        logger.error('❌ Erro na verificação periódica automática', { error: error.message });
      });
    }, 10 * 60 * 1000);

    logger.info('🔄 Verificação periódica iniciada (10 minutos)');
  }

  /**
   * Parar verificação periódica
   */
  stopPeriodicVerification() {
    if (this.verificationInterval) {
      clearInterval(this.verificationInterval);
      this.verificationInterval = null;
      logger.info('⏹️ Verificação periódica parada');
    }
  }

  /**
   * Buscar assinatura por token
   */
  async findByToken(token) {
    try {
      const subscription = await prisma.subscription.findFirst({
        where: { 
          inviteToken: token,
          status: 'ACTIVE'
        },
        include: {
          session: {
            select: {
              id: true,
              sessionName: true,
              phoneNumber: true,
              isConnected: true
            }
          },
          group: {
            select: {
              id: true,
              name: true,
              groupId: true,
              type: true,
              telegramLink: true
            }
          },
          user: {
            select: {
              id: true,
              email: true
            }
          }
        }
      });

      return subscription;
    } catch (error) {
      logger.error('❌ Erro ao buscar assinatura por token', { error: error.message, token });
      throw error;
    }
  }

  /**
   * Obter opções para dropdowns (sessões e grupos)
   */
  async getOptions(userId) {
    try {
      const [sessions, groups, bots] = await Promise.all([
        prisma.telegramSession.findMany({
          where: {
            userId,
            isConnected: true
          },
          select: {
            id: true,
            sessionName: true,
            phoneNumber: true
          },
          orderBy: { sessionName: 'asc' }
        }),
        prisma.group.findMany({
          where: { userId },
          select: {
            id: true,
            name: true,
            type: true,
            groupId: true
          },
          orderBy: { name: 'asc' }
        }),
        // Buscar bots ativos do usuário
        prisma.bot.findMany({
          where: {
            userId,
            isActive: true,
            status: 'ONLINE'
          },
          select: {
            id: true,
            name: true,
            username: true,
            firstName: true
          },
          orderBy: { name: 'asc' }
        })
      ])

      return {
        sessions: sessions.map(session => ({
          id: session.id,
          name: session.sessionName,
          label: `${session.sessionName} (${session.phoneNumber})`
        })),
        groups: groups.map(group => ({
          id: group.id,
          name: group.name,
          label: `${group.name} (${group.type})`,
          type: group.type,
          groupId: group.groupId
        })),
        bots: bots.map(bot => ({
          id: bot.id,
          name: bot.name,
          label: `${bot.name} ${bot.username ? `(@${bot.username})` : ''}`,
          username: bot.username,
          firstName: bot.firstName
        }))
      }
    } catch (error) {
      console.error('Erro ao obter opções:', error)
      throw error
    }
  }

  /**
   * Listar assinaturas com filtros e estatísticas
   */
  async getSubscriptions(filters, pagination = {}) {
    try {
      const { page = 1, limit = 50 } = pagination
      const skip = (page - 1) * limit

      // Construir where clause
      const where = {
        userId: filters.userId
      }

      if (filters.status) {
        where.status = filters.status
      }
      if (filters.groupId) {
        where.groupId = filters.groupId
      }
      if (filters.sessionId) {
        where.sessionId = filters.sessionId
      }

      // Buscar assinaturas com relacionamentos
      const [subscriptions, total] = await Promise.all([
        prisma.subscription.findMany({
          where,
          include: {
            group: {
              select: {
                id: true,
                name: true,
                type: true,
                telegramId: true
              }
            },
            session: {
              select: {
                id: true,
                sessionName: true,
                phoneNumber: true
              }
            }
          },
          orderBy: { createdAt: 'desc' },
          skip,
          take: limit
        }),
        prisma.subscription.count({ where })
      ])

      // Calcular estatísticas
      const stats = await prisma.subscription.groupBy({
        by: ['status'],
        where: { userId: filters.userId },
        _count: { status: true }
      })

      const statsFormatted = {
        total: 0,
        active: 0,
        expired: 0,
        pending: 0,
        cancelled: 0
      }

      stats.forEach(stat => {
        const count = stat._count.status
        statsFormatted.total += count
        
        switch (stat.status) {
          case 'ACTIVE':
            statsFormatted.active = count
            break
          case 'EXPIRED':
            statsFormatted.expired = count
            break
          case 'PENDING':
            statsFormatted.pending = count
            break
          case 'CANCELLED':
            statsFormatted.cancelled = count
            break
        }
      })

      return {
        subscriptions,
        stats: statsFormatted,
        pagination: {
          page,
          limit,
          total,
          pages: Math.ceil(total / limit)
        }
      }
    } catch (error) {
      logger.error('Erro ao listar assinaturas:', error)
      throw error
    }
  }

  /**
   * Criar nova assinatura
   */
  async createSubscription(data) {
    try {
      // Definir duração baseada no tipo de plano
      const planDurations = {
        MENSAL: 30,
        TRIMESTRAL: 90,
        SEMESTRAL: 180,
        ANUAL: 365,
        VITALICIO: 3650
      }

      const planDays = planDurations[data.planType] || 30
      const startDate = new Date()
      const endDate = new Date()
      endDate.setDate(endDate.getDate() + planDays)

      // Gerar token único para link de convite
      const inviteToken = crypto.randomBytes(32).toString('hex')
      const inviteLink = `${process.env.FRONTEND_URL || 'http://localhost:3000'}/invite/${inviteToken}`

      const subscription = await prisma.subscription.create({
        data: {
          ...data,
          planDays,
          startDate,
          endDate,
          inviteToken,
          inviteLink,
          status: 'PENDING'
        },
        include: {
          group: {
            select: {
              id: true,
              name: true,
              type: true,
              telegramId: true
            }
          },
          session: {
            select: {
              id: true,
              sessionName: true,
              phoneNumber: true
            }
          }
        }
      })

      logger.info(`Nova assinatura criada: ${subscription.id} para ${subscription.customerName}`)
      return subscription
    } catch (error) {
      logger.error('Erro ao criar assinatura:', error)
      throw error
    }
  }

  /**
   * Obter assinatura por ID
   */
  async getSubscriptionById(id, userId) {
    try {
      const subscription = await prisma.subscription.findFirst({
        where: { id, userId },
        include: {
          group: {
            select: {
              id: true,
              name: true,
              type: true,
              telegramId: true
            }
          },
          session: {
            select: {
              id: true,
              sessionName: true,
              phoneNumber: true
            }
          }
        }
      })

      return subscription
    } catch (error) {
      logger.error('Erro ao obter assinatura:', error)
      throw error
    }
  }

  /**
   * Atualizar assinatura
   */
  async updateSubscription(id, data, userId) {
    try {
      // Verificar se a assinatura existe e pertence ao usuário
      const existing = await prisma.subscription.findFirst({
        where: { id, userId }
      })

      if (!existing) {
        return null
      }

      // Se mudou o tipo de plano, recalcular as datas
      let updateData = { ...data }
      
      if (data.planType && data.planType !== existing.planType) {
        const planDurations = {
          MENSAL: 30,
          TRIMESTRAL: 90,
          SEMESTRAL: 180,
          ANUAL: 365,
          VITALICIO: 3650
        }

        const planDays = planDurations[data.planType] || 30
        const startDate = existing.startDate
        const endDate = new Date(startDate)
        endDate.setDate(endDate.getDate() + planDays)

        updateData = {
          ...updateData,
          planDays,
          endDate
        }
      }

      const subscription = await prisma.subscription.update({
        where: { id },
        data: updateData,
        include: {
          group: {
            select: {
              id: true,
              name: true,
              type: true,
              telegramId: true
            }
          },
          session: {
            select: {
              id: true,
              sessionName: true,
              phoneNumber: true
            }
          }
        }
      })

      logger.info(`Assinatura atualizada: ${subscription.id}`)
      return subscription
    } catch (error) {
      logger.error('Erro ao atualizar assinatura:', error)
      throw error
    }
  }

  /**
   * Estender assinatura
   */
  async extendSubscription(id, days, userId) {
    try {
      const existing = await prisma.subscription.findFirst({
        where: { id, userId }
      })

      if (!existing) {
        return null
      }

      // Estender a partir da data atual de término
      const newEndDate = new Date(existing.endDate)
      newEndDate.setDate(newEndDate.getDate() + days)

      const subscription = await prisma.subscription.update({
        where: { id },
        data: {
          endDate: newEndDate,
          planDays: existing.planDays + days,
          // Se estava expirada, reativar
          ...(existing.status === 'EXPIRED' && { status: 'ACTIVE' })
        },
        include: {
          group: {
            select: {
              id: true,
              name: true,
              type: true,
              telegramId: true
            }
          },
          session: {
            select: {
              id: true,
              sessionName: true,
              phoneNumber: true
            }
          }
        }
      })

      logger.info(`Assinatura ${subscription.id} estendida por ${days} dias`)
      return subscription
    } catch (error) {
      logger.error('Erro ao estender assinatura:', error)
      throw error
    }
  }

  /**
   * Excluir assinatura
   */
  async deleteSubscription(id, userId) {
    try {
      const existing = await prisma.subscription.findFirst({
        where: { id, userId }
      })

      if (!existing) {
        return false
      }

      // Se estiver ativa, remover do grupo primeiro
      if (existing.status === 'ACTIVE' && existing.customerTgId) {
        try {
          await this.removeUserFromGroup(existing, existing.customerTgId)
        } catch (error) {
          logger.warn(`Erro ao remover usuário do grupo antes de excluir: ${error.message}`)
        }
      }

      await prisma.subscription.delete({
        where: { id }
      })

      logger.info(`Assinatura excluída: ${id}`)
      return true
    } catch (error) {
      logger.error('Erro ao excluir assinatura:', error)
      throw error
    }
  }

  /**
   * Ativar assinatura manualmente
   */
  async activateSubscription(id, userId) {
    try {
      const existing = await prisma.subscription.findFirst({
        where: { id, userId }
      })

      if (!existing) {
        return null
      }

      const subscription = await prisma.subscription.update({
        where: { id },
        data: { status: 'ACTIVE' },
        include: {
          group: {
            select: {
              id: true,
              name: true,
              type: true,
              telegramId: true
            }
          },
          session: {
            select: {
              id: true,
              sessionName: true,
              phoneNumber: true
            }
          }
        }
      })

      // Se tem ID do Telegram, adicionar ao grupo
      if (subscription.customerTgId) {
        try {
          await this.addUserToGroup(subscription, subscription.customerTgId)
        } catch (error) {
          logger.warn(`Erro ao adicionar usuário ao grupo: ${error.message}`)
        }
      }

      logger.info(`Assinatura ativada manualmente: ${subscription.id}`)
      return subscription
    } catch (error) {
      logger.error('Erro ao ativar assinatura:', error)
      throw error
    }
  }

  /**
   * Cancelar assinatura
   */
  async cancelSubscription(id, userId) {
    try {
      const existing = await prisma.subscription.findFirst({
        where: { id, userId }
      })

      if (!existing) {
        return null
      }

      // Se estiver ativa, remover do grupo
      if (existing.status === 'ACTIVE' && existing.customerTgId) {
        try {
          await this.removeUserFromGroup(existing, existing.customerTgId)
        } catch (error) {
          logger.warn(`Erro ao remover usuário do grupo: ${error.message}`)
        }
      }

      const subscription = await prisma.subscription.update({
        where: { id },
        data: { status: 'CANCELLED' },
        include: {
          group: {
            select: {
              id: true,
              name: true,
              type: true,
              telegramId: true
            }
          },
          session: {
            select: {
              id: true,
              sessionName: true,
              phoneNumber: true
            }
          }
        }
      })

      logger.info(`Assinatura cancelada: ${subscription.id}`)
      return subscription
    } catch (error) {
      logger.error('Erro ao cancelar assinatura:', error)
      throw error
    }
  }
}

module.exports = new SubscriptionService(); 