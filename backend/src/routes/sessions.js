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
    tablesAvailable = true;
  } catch (error) {
    tablesAvailable = false;
  }
};

// Inicializar verificação
checkTablesAvailability();

router.use(authMiddleware);

// Get user's session limits
const getSessionLimit = (plano) => {
  const limits = {
    'PLANO_1': 1,
    'PLANO_3': 3,
    'PLANO_5': 5,
    'PLANO_10': 10
  };
  return limits[plano] || 1;
};

// Get all sessions
router.get('/', async (req, res) => {
  try {
    if (!tablesAvailable) {
      return res.json({
        sessions: [],
        limit: getSessionLimit(req.user.plano),
        used: 0,
        message: 'Funcionalidade não disponível - Schema simplificado. Configure o schema completo para usar sessões do Telegram.'
      });
    }

    const sessions = await prisma.telegramSession.findMany({
      where: { userId: req.user.id },
      orderBy: { createdAt: 'desc' }
    });

    const sessionLimit = getSessionLimit(req.user.plano);
    
    // Processar sessions para incluir status ativo/pausado
    const processedSessions = sessions.map(session => {
      const isActiveStatus = session.lastActivity !== null;
      return {
        ...session,
        isActiveStatus
      };
    });
    
    res.json({
      sessions: processedSessions,
      limit: sessionLimit,
      used: sessions.length
    });
  } catch (error) {
    console.error('Get sessions error:', error);
    res.status(500).json({ error: 'Erro ao carregar sessões' });
  }
});

// Start connection process
router.post('/connect', async (req, res) => {
  try {
    if (!tablesAvailable) {
      return res.status(400).json({ 
        error: 'Funcionalidade não disponível - Schema simplificado. Configure o schema completo para conectar sessões do Telegram.',
        requiresFullSchema: true
      });
    }

    const { sessionName, phoneNumber } = req.body;
    const userId = req.user.id;

    if (!sessionName || !phoneNumber) {
      return res.status(400).json({ error: 'Nome da sessão e telefone são obrigatórios' });
    }

    // Check session limit
    const currentSessions = await prisma.telegramSession.count({
      where: { userId }
    });
    
    const sessionLimit = getSessionLimit(req.user.plano);
    if (currentSessions >= sessionLimit) {
      return res.status(400).json({ 
        error: `Limite de ${sessionLimit} sessão(ões) atingido para seu plano` 
      });
    }

    // Check if session already exists
    const existingSession = await prisma.telegramSession.findUnique({
      where: {
        userId_phoneNumber: {
          userId,
          phoneNumber
        }
      }
    });

    if (existingSession) {
      return res.status(400).json({ error: 'Sessão já existe para este telefone' });
    }

    // Create session in database
    const session = await prisma.telegramSession.create({
      data: {
        userId,
        sessionName,
        phoneNumber,
        isConnected: false
      }
    });

    // Start Telegram connection process
    const connectionResult = await telegramService.startConnection(phoneNumber, session.id);

    if (!connectionResult.success) {
      await prisma.telegramSession.delete({
        where: { id: session.id }
      });
      return res.status(500).json({ error: connectionResult.error || 'Erro ao conectar com Telegram' });
    }

    res.json({
      message: 'Processo de conexão iniciado',
      sessionId: session.id,
      needsCode: connectionResult.needsCode,
      phoneCodeHash: connectionResult.phoneCodeHash
    });
  } catch (error) {
    console.error('Connect session error:', error);
    res.status(500).json({ error: error.message || 'Erro ao iniciar conexão' });
  }
});

// Verify code
router.post('/verify-code', async (req, res) => {
  try {
    if (!tablesAvailable) {
      return res.status(400).json({ 
        error: 'Funcionalidade não disponível - Schema simplificado',
        requiresFullSchema: true
      });
    }

    const { sessionId, code, password } = req.body;

    if (!sessionId || !code) {
      return res.status(400).json({ error: 'Session ID e código são obrigatórios' });
    }

    const session = await prisma.telegramSession.findFirst({
      where: {
        id: sessionId,
        userId: req.user.id
      }
    });

    if (!session) {
      return res.status(404).json({ error: 'Sessão não encontrada' });
    }

    // Verificar código com Telegram API
    const result = await telegramService.verifyCode(sessionId, code, password);
    
    if (!result.success) {
      if (result.needsPassword) {
        return res.status(400).json({ 
          error: 'Senha 2FA necessária',
          needsPassword: true
        });
      }
      return res.status(400).json({ error: result.error || 'Código inválido' });
    }

    await prisma.telegramSession.update({
      where: { id: sessionId },
      data: {
        isConnected: true,
        lastActivity: new Date(),
        sessionData: result.sessionData
      }
    });

    // Tentar registrar atividade se tabela existir
    try {
      await prisma.activity.create({
        data: {
          userId: req.user.id,
          type: 'SESSION_CONNECTED',
          description: `Sessão ${session.sessionName} conectada com sucesso`
        }
      });
    } catch (e) {
      console.log('⚠️ Não foi possível registrar atividade - tabela não disponível');
    }

    res.json({ message: 'Conectado com sucesso!' });
  } catch (error) {
    console.error('Verify code error:', error);
    res.status(500).json({ error: error.message || 'Erro ao verificar código' });
  }
});

// Disconnect session
router.post('/:sessionId/disconnect', async (req, res) => {
  try {
    if (!tablesAvailable) {
      return res.status(400).json({ 
        error: 'Funcionalidade não disponível - Schema simplificado',
        requiresFullSchema: true
      });
    }

    const { sessionId } = req.params;
    
    const session = await prisma.telegramSession.findFirst({
      where: {
        id: sessionId,
        userId: req.user.id
      }
    });

    if (!session) {
      return res.status(404).json({ error: 'Sessão não encontrada' });
    }

    await prisma.telegramSession.update({
      where: { id: sessionId },
      data: {
        isConnected: false,
        sessionData: null
      }
    });

    // Tentar registrar atividade se tabela existir
    try {
      await prisma.activity.create({
        data: {
          userId: req.user.id,
          type: 'SESSION_DISCONNECTED',
          description: `Sessão ${session.sessionName} desconectada`
        }
      });
    } catch (e) {
      console.log('⚠️ Não foi possível registrar atividade - tabela não disponível');
    }

    res.json({ message: 'Sessão desconectada com sucesso' });
  } catch (error) {
    console.error('Disconnect session error:', error);
    res.status(500).json({ error: 'Erro ao desconectar sessão' });
  }
});

// Delete session
router.delete('/:sessionId', async (req, res) => {
  try {
    if (!tablesAvailable) {
      return res.status(400).json({ 
        error: 'Funcionalidade não disponível - Schema simplificado',
        requiresFullSchema: true
      });
    }

    const { sessionId } = req.params;
    
    const session = await prisma.telegramSession.findFirst({
      where: {
        id: sessionId,
        userId: req.user.id
      }
    });

    if (!session) {
      return res.status(404).json({ error: 'Sessão não encontrada' });
    }

    await prisma.telegramSession.delete({
      where: { id: sessionId }
    });

    res.json({ message: 'Sessão removida com sucesso' });
  } catch (error) {
    console.error('Delete session error:', error);
    res.status(500).json({ error: 'Erro ao remover sessão' });
  }
});

// Toggle session active status
router.patch('/:sessionId/toggle-active', async (req, res) => {
  try {
    if (!tablesAvailable) {
      return res.status(400).json({ 
        error: 'Funcionalidade não disponível - Schema simplificado',
        requiresFullSchema: true
      });
    }

    const { sessionId } = req.params;
    
    const session = await prisma.telegramSession.findFirst({
      where: {
        id: sessionId,
        userId: req.user.id
      }
    });

    if (!session) {
      return res.status(404).json({ error: 'Sessão não encontrada' });
    }

    // Solução inteligente: usar lastActivity para controlar status
    const isCurrentlyActive = session.lastActivity !== null;
    const newStatus = !isCurrentlyActive;
    
    const updateData = {
      lastActivity: newStatus ? new Date() : null
    };
    
    const updatedSession = await prisma.telegramSession.update({
      where: { id: sessionId },
      data: updateData
    });

    // Tentar registrar atividade se tabela existir
    try {
      await prisma.activity.create({
        data: {
          userId: req.user.id,
          type: newStatus ? 'SESSION_CONNECTED' : 'SESSION_DISCONNECTED',
          description: `Sessão ${session.sessionName} ${newStatus ? 'ativada' : 'pausada'}`
        }
      });
    } catch (e) {
      console.log('⚠️ Não foi possível registrar atividade - tabela não disponível');
    }

    res.json({ 
      session: { ...updatedSession, isActiveStatus: newStatus },
      message: `Sessão ${newStatus ? 'ativada' : 'pausada'} com sucesso` 
    });
  } catch (error) {
    console.error('Toggle session status error:', error);
    res.status(500).json({ error: 'Erro ao alterar status da sessão' });
  }
});

// Get groups and channels from session
router.get('/:sessionId/groups', async (req, res) => {
  try {
    if (!tablesAvailable) {
      return res.status(400).json({ 
        error: 'Funcionalidade não disponível - Schema simplificado',
        requiresFullSchema: true
      });
    }

    const { sessionId } = req.params;
    
    console.log(`🔍 Buscando grupos para sessão: ${sessionId}`);
    
    const session = await prisma.telegramSession.findFirst({
      where: {
        id: sessionId,
        userId: req.user.id
      }
    });

    if (!session) {
      console.log(`❌ Sessão ${sessionId} não encontrada`);
      return res.status(404).json({ error: 'Sessão não encontrada' });
    }

    console.log(`📊 Status da sessão ${session.sessionName}:`);
    console.log(`   - isConnected: ${session.isConnected}`);
    console.log(`   - sessionData: ${session.sessionData ? 'EXISTS' : 'NULL'}`);
    console.log(`   - lastActivity: ${session.lastActivity}`);

    if (!session.isConnected) {
      console.log(`❌ Sessão ${session.sessionName} não está marcada como conectada`);
      return res.status(400).json({ error: 'Sessão não está conectada ao Telegram' });
    }
    
    if (!session.sessionData) {
      console.log(`❌ Sessão ${session.sessionName} não tem dados de sessão`);
      return res.status(400).json({ 
        error: 'Dados da sessão não encontrados. Reconecte a sessão.',
        needsReconnection: true,
        sessionId: session.id
      });
    }

    console.log(`✅ Tentando obter grupos via telegramService...`);
    
    // Obter grupos e canais através do serviço do Telegram
    const groups = await telegramService.getGroupsAndChannels(session.sessionData);
    
    console.log(`✅ Grupos obtidos com sucesso: ${groups.length} grupos`);
    res.json({ groups });
  } catch (error) {
    console.error('❌ Get groups error:', error);
    res.status(500).json({ 
      error: error.message || 'Erro ao obter grupos',
      details: error.stack
    });
  }
});

// Force reconnection for sessions with missing sessionData
router.post('/:sessionId/force-reconnect', async (req, res) => {
  try {
    if (!tablesAvailable) {
      return res.status(400).json({ 
        error: 'Funcionalidade não disponível - Schema simplificado',
        requiresFullSchema: true
      });
    }

    const { sessionId } = req.params;
    
    console.log(`🔄 Forçando reconexão para sessão: ${sessionId}`);
    
    const session = await prisma.telegramSession.findFirst({
      where: {
        id: sessionId,
        userId: req.user.id
      }
    });

    if (!session) {
      return res.status(404).json({ error: 'Sessão não encontrada' });
    }

    console.log(`📱 Reconectando sessão: ${session.sessionName} (${session.phoneNumber})`);

    // Reset session data and connection status
    await prisma.telegramSession.update({
      where: { id: sessionId },
      data: {
        isConnected: false,
        sessionData: null
      }
    });

    // Start new connection process
    const connectionResult = await telegramService.startConnection(session.phoneNumber, sessionId);

    if (!connectionResult.success) {
      console.log(`❌ Erro ao reconectar: ${connectionResult.error}`);
      return res.status(500).json({ error: connectionResult.error || 'Erro ao reconectar com Telegram' });
    }

    console.log(`✅ Processo de reconexão iniciado com sucesso`);

    res.json({
      message: 'Processo de reconexão iniciado. Verifique seu Telegram para o código.',
      sessionId: session.id,
      needsCode: connectionResult.needsCode,
      phoneCodeHash: connectionResult.phoneCodeHash
    });
  } catch (error) {
    console.error('❌ Force reconnect error:', error);
    res.status(500).json({ error: error.message || 'Erro ao reconectar sessão' });
  }
});

// Get last message from a group
router.get('/:sessionId/group/:groupId/lastmessage', async (req, res) => {
  try {
    const { sessionId, groupId } = req.params;
    
    const session = await prisma.telegramSession.findFirst({
      where: {
        id: sessionId,
        userId: req.user.id
      }
    });

    if (!session) {
      return res.status(404).json({ error: 'Sessão não encontrada' });
    }

    if (!session.isConnected || !session.sessionData) {
      return res.status(400).json({ error: 'Sessão não está conectada' });
    }

    // Obter última mensagem através do serviço do Telegram
    const lastMessage = await telegramService.getLastMessageFromGroup(session.sessionData, groupId);
    
    res.json({ message: lastMessage });
  } catch (error) {
    console.error('Get last message error:', error);
    res.status(500).json({ error: 'Erro ao obter última mensagem do grupo' });
  }
});

module.exports = router; 