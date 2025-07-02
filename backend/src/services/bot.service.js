const { PrismaClient } = require('@prisma/client')
const axios = require('axios')

const prisma = new PrismaClient()

class BotService {
  // Validar token do bot com a API do Telegram
  async validateBotToken(token) {
    try {
      const response = await axios.get(`https://api.telegram.org/bot${token}/getMe`, {
        timeout: 10000
      })
      
      if (response.data.ok) {
        return {
          valid: true,
          botInfo: response.data.result
        }
      }
      
      return { valid: false, error: 'Token inválido' }
    } catch (error) {
      console.error('Erro ao validar token:', error.message)
      return { 
        valid: false, 
        error: error.response?.data?.description || 'Erro ao conectar com o Telegram' 
      }
    }
  }

  // Criar novo bot
  async createBot(userId, { name, token, description }) {
    try {
      // Validar token
      const validation = await this.validateBotToken(token)
      if (!validation.valid) {
        throw new Error(validation.error)
      }

      const { botInfo } = validation

      // Verificar se o bot já existe
      const existingBot = await prisma.bot.findUnique({
        where: { token }
      })

      if (existingBot) {
        throw new Error('Este bot já está cadastrado no sistema')
      }

      // Criar bot
      const bot = await prisma.bot.create({
        data: {
          userId,
          name: name.trim(),
          token,
          username: botInfo.username,
          firstName: botInfo.first_name,
          description: description?.trim() || null,
          status: 'ONLINE',
          lastActivity: new Date()
        }
      })

      console.log(`✅ Bot criado: ${bot.name} (@${bot.username})`)
      return bot
    } catch (error) {
      console.error('Erro ao criar bot:', error)
      throw error
    }
  }

  // Listar bots do usuário
  async getBots(userId, { search, status, page = 1, limit = 10 } = {}) {
    try {
      const skip = (page - 1) * limit
      
      const where = {
        userId,
        isActive: true
      }

      if (search) {
        where.OR = [
          { name: { contains: search, mode: 'insensitive' } },
          { username: { contains: search, mode: 'insensitive' } },
          { firstName: { contains: search, mode: 'insensitive' } }
        ]
      }

      if (status) {
        where.status = status
      }

      const [bots, total] = await Promise.all([
        prisma.bot.findMany({
          where,
          orderBy: { createdAt: 'desc' },
          skip,
          take: limit
        }),
        prisma.bot.count({ where })
      ])

      // Estatísticas
      const stats = await prisma.bot.groupBy({
        by: ['status'],
        where: { userId, isActive: true },
        _count: { status: true }
      })

      const statsFormatted = {
        total,
        online: stats.find(s => s.status === 'ONLINE')?._count?.status || 0,
        offline: stats.find(s => s.status === 'OFFLINE')?._count?.status || 0,
        error: stats.find(s => s.status === 'ERROR')?._count?.status || 0
      }

      return {
        bots,
        pagination: {
          page,
          limit,
          total,
          pages: Math.ceil(total / limit)
        },
        stats: statsFormatted
      }
    } catch (error) {
      console.error('Erro ao listar bots:', error)
      throw error
    }
  }

  // Obter bot específico
  async getBotById(userId, botId) {
    try {
      const bot = await prisma.bot.findFirst({
        where: {
          id: botId,
          userId,
          isActive: true
        }
      })

      if (!bot) {
        throw new Error('Bot não encontrado')
      }

      return bot
    } catch (error) {
      console.error('Erro ao obter bot:', error)
      throw error
    }
  }

  // Atualizar bot
  async updateBot(userId, botId, { name, token, description }) {
    try {
      const existingBot = await this.getBotById(userId, botId)

      let updateData = {
        name: name?.trim(),
        description: description?.trim() || null,
        updatedAt: new Date()
      }

      // Se o token mudou, validar
      if (token && token !== existingBot.token) {
        const validation = await this.validateBotToken(token)
        if (!validation.valid) {
          throw new Error(validation.error)
        }

        // Verificar se o novo token já existe
        const tokenExists = await prisma.bot.findUnique({
          where: { token }
        })

        if (tokenExists && tokenExists.id !== botId) {
          throw new Error('Este token já está sendo usado por outro bot')
        }

        const { botInfo } = validation
        updateData = {
          ...updateData,
          token,
          username: botInfo.username,
          firstName: botInfo.first_name,
          status: 'ONLINE',
          lastActivity: new Date(),
          errorMessage: null
        }
      }

      const bot = await prisma.bot.update({
        where: { id: botId },
        data: updateData
      })

      console.log(`✅ Bot atualizado: ${bot.name}`)
      return bot
    } catch (error) {
      console.error('Erro ao atualizar bot:', error)
      throw error
    }
  }

  // Excluir bot
  async deleteBot(userId, botId) {
    try {
      const bot = await this.getBotById(userId, botId)

      await prisma.bot.update({
        where: { id: botId },
        data: { 
          isActive: false,
          status: 'OFFLINE',
          updatedAt: new Date()
        }
      })

      console.log(`🗑️ Bot excluído: ${bot.name}`)
      return { success: true }
    } catch (error) {
      console.error('Erro ao excluir bot:', error)
      throw error
    }
  }

  // Alternar status do bot
  async toggleBotStatus(userId, botId) {
    try {
      const bot = await this.getBotById(userId, botId)
      
      let newStatus = 'OFFLINE'
      let errorMessage = null

      if (bot.status === 'OFFLINE' || bot.status === 'ERROR') {
        // Tentar ativar - validar token
        const validation = await this.validateBotToken(bot.token)
        if (validation.valid) {
          newStatus = 'ONLINE'
        } else {
          newStatus = 'ERROR'
          errorMessage = validation.error
        }
      }

      const updatedBot = await prisma.bot.update({
        where: { id: botId },
        data: {
          status: newStatus,
          errorMessage,
          lastActivity: newStatus === 'ONLINE' ? new Date() : bot.lastActivity,
          updatedAt: new Date()
        }
      })

      console.log(`🔄 Status do bot alterado: ${bot.name} -> ${newStatus}`)
      return updatedBot
    } catch (error) {
      console.error('Erro ao alterar status do bot:', error)
      throw error
    }
  }

  // Verificar status de todos os bots do usuário
  async checkBotsStatus(userId) {
    try {
      const bots = await prisma.bot.findMany({
        where: {
          userId,
          isActive: true,
          status: { in: ['ONLINE', 'ERROR'] }
        }
      })

      const results = []

      for (const bot of bots) {
        try {
          const validation = await this.validateBotToken(bot.token)
          const newStatus = validation.valid ? 'ONLINE' : 'ERROR'
          const errorMessage = validation.valid ? null : validation.error

          if (bot.status !== newStatus || bot.errorMessage !== errorMessage) {
            await prisma.bot.update({
              where: { id: bot.id },
              data: {
                status: newStatus,
                errorMessage,
                lastActivity: validation.valid ? new Date() : bot.lastActivity,
                updatedAt: new Date()
              }
            })

            results.push({
              botId: bot.id,
              name: bot.name,
              oldStatus: bot.status,
              newStatus,
              errorMessage
            })
          }
        } catch (error) {
          console.error(`Erro ao verificar bot ${bot.name}:`, error)
        }
      }

      return results
    } catch (error) {
      console.error('Erro ao verificar status dos bots:', error)
      throw error
    }
  }

  // Obter bots ativos para dropdown (usado no sistema de assinaturas)
  async getActiveBots(userId) {
    try {
      const bots = await prisma.bot.findMany({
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

      return bots.map(bot => ({
        id: bot.id,
        name: bot.name,
        label: `${bot.name} ${bot.username ? `(@${bot.username})` : ''}`,
        username: bot.username,
        firstName: bot.firstName
      }))
    } catch (error) {
      console.error('Erro ao obter bots ativos:', error)
      throw error
    }
  }
}

module.exports = new BotService() 