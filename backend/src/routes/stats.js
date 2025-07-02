const express = require('express');
const { PrismaClient } = require('@prisma/client');
const authMiddleware = require('../middleware/auth');
const telegramService = require('../services/telegramService');

const router = express.Router();
const prisma = new PrismaClient();

// Verificar se as tabelas necessárias existem
let tablesAvailable = false;

const checkTablesAvailability = async () => {
  try {
    await prisma.telegramSession.findFirst();
    await prisma.cloneRule.findFirst();
    await prisma.activity.findFirst();
    tablesAvailable = true;
  } catch (error) {
    tablesAvailable = false;
  }
};

// Inicializar verificação
checkTablesAvailability();

router.use(authMiddleware);

// Get dashboard statistics
router.get('/dashboard', async (req, res) => {
  try {
    if (!tablesAvailable) {
      return res.json({
        activeSessions: 0,
        activeClones: 0,
        messagesThisMonth: 0,
        recentActivities: [],
        chartData: {
          sessions: Array(7).fill(0),
          messages: Array(7).fill(0),
          labels: []
        },
        message: 'Funcionalidade não disponível - Schema simplificado. Configure o schema completo para visualizar estatísticas.'
      });
    }

    const userId = req.user.id;
    
    // Get active sessions count
    const activeSessions = await prisma.telegramSession.count({
      where: {
        userId,
        isConnected: true
      }
    });

    // Get active clone rules count
    const activeClones = await prisma.cloneRule.count({
      where: {
        userId,
        isActive: true
      }
    });

    // Get messages count for this month
    const thisMonth = new Date();
    thisMonth.setDate(1);
    thisMonth.setHours(0, 0, 0, 0);

    const messagesActivity = await prisma.activity.count({
      where: {
        userId,
        type: 'MESSAGE_SENT',
        createdAt: {
          gte: thisMonth
        }
      }
    });

    // Get recent activities
    const recentActivities = await prisma.activity.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: 10
    });

    // Get chart data for last 7 days
    const sessions = await prisma.telegramSession.findMany({
      where: { userId },
      select: {
        createdAt: true,
        lastActivity: true
      }
    });

    const clones = await prisma.cloneRule.findMany({
      where: { userId },
      select: {
        createdAt: true,
        updatedAt: true
      }
    });

    // Generate chart data
    const chartData = generateChartData(sessions, clones);

    res.json({
      activeSessions,
      activeClones,
      messagesThisMonth: messagesActivity,
      recentActivities,
      chartData
    });
  } catch (error) {
    console.error('Dashboard stats error:', error);
    res.status(500).json({ error: 'Erro ao carregar estatísticas' });
  }
});

// Get detailed statistics
router.get('/detailed', async (req, res) => {
  try {
    if (!tablesAvailable) {
      return res.json({
        overview: {
          activeSessions: 0,
          totalSessions: 0,
          activeCloneRules: 0,
          totalCloneRules: 0,
          recentErrors: 0
        },
        performance: {
          messagesLastHour: 0,
          messagesLast24h: 0,
          messagesLast7d: 0,
          successRate: 0,
          averageDelay: 0
        },
        message: 'Funcionalidade não disponível - Schema simplificado'
      });
    }

    const userId = req.user.id;

    const overview = {
      activeSessions: await prisma.telegramSession.count({ where: { isConnected: true } }),
      totalSessions: await prisma.telegramSession.count(),
      activeCloneRules: await prisma.cloneRule.count({ where: { isActive: true } }),
      totalCloneRules: await prisma.cloneRule.count(),
      recentErrors: await prisma.cloneRule.count({
        where: {
          userId,
          updatedAt: {
            gte: new Date(Date.now() - 24 * 60 * 60 * 1000)
          }
        }
      })
    };

    // Performance metrics would go here in full implementation
    const performance = {
      messagesLastHour: 0,
      messagesLast24h: 0,
      messagesLast7d: 0,
      successRate: 0,
      averageDelay: 0
    };

    res.json({
      overview,
      performance
    });
  } catch (error) {
    console.error('Detailed stats error:', error);
    res.status(500).json({ error: 'Erro ao carregar estatísticas detalhadas' });
  }
});

// NOVO ENDPOINT: Health Check do Sistema Telegram
router.get('/telegram-health', async (req, res) => {
  try {
    console.log('📊 Gerando relatório de saúde do sistema Telegram...');
    
    const healthReport = telegramService.getSystemHealthReport();
    
    // Adicionar informações do banco de dados
    const dbStats = {
      activeSessions: await prisma.telegramSession.count({ where: { isConnected: true } }),
      totalSessions: await prisma.telegramSession.count(),
      activeCloneRules: await prisma.cloneRule.count({ where: { isActive: true } }),
      totalCloneRules: await prisma.cloneRule.count(),
      recentErrors: await prisma.cloneRule.count({
        where: {
          lastError: { not: null },
          updatedAt: { gte: new Date(Date.now() - 24 * 60 * 60 * 1000) }
        }
      })
    };
    
    // Combinar relatórios
    const completeReport = {
      ...healthReport,
      database: dbStats,
      status: healthReport.recommendations.length === 0 ? 'healthy' : 'warning',
      score: Math.max(0, 100 - (healthReport.recommendations.length * 20))
    };
    
    console.log(`📊 Relatório gerado - Status: ${completeReport.status}, Score: ${completeReport.score}`);
    
    res.json({
      success: true,
      data: completeReport
    });
  } catch (error) {
    console.error('❌ Erro ao gerar relatório de saúde:', error);
    res.status(500).json({
      success: false,
      error: 'Erro ao gerar relatório de saúde do sistema'
    });
  }
});

// NOVO ENDPOINT: Limpeza do Sistema
router.post('/telegram-cleanup', async (req, res) => {
  try {
    console.log('🧹 Iniciando limpeza do sistema Telegram...');
    
    const cleanedItems = await telegramService.performDeepCleanup();
    
    res.json({
      success: true,
      message: `Limpeza concluída: ${cleanedItems} itens removidos`,
      data: { cleanedItems }
    });
  } catch (error) {
    console.error('❌ Erro na limpeza do sistema:', error);
    res.status(500).json({
      success: false,
      error: 'Erro ao executar limpeza do sistema'
    });
  }
});

// Helper function to generate chart data
function generateChartData(sessions, clones) {
  const days = 7;
  const labels = [];
  const sessionData = Array(days).fill(0);
  const messageData = Array(days).fill(0);

  // Generate labels for last 7 days
  for (let i = days - 1; i >= 0; i--) {
    const date = new Date();
    date.setDate(date.getDate() - i);
    labels.push(date.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }));
  }

  // Count sessions and activities by day
  // Implementation would go here for full functionality

  return {
    sessions: sessionData,
    messages: messageData,
    labels
  };
}

module.exports = router; 