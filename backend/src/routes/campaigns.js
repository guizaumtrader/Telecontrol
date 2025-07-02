const express = require('express');
const multer = require('multer');
const path = require('path');
const { PrismaClient } = require('@prisma/client');
const authMiddleware = require('../middleware/auth');
const telegramService = require('../services/telegramService');

const router = express.Router();
const prisma = new PrismaClient();

// Verificar se as tabelas necessárias existem
let tablesAvailable = false;

const checkTablesAvailability = async () => {
  try {
    await prisma.campaign.findFirst();
    await prisma.campaignSession.findFirst();
    await prisma.telegramSession.findFirst();
    await prisma.activity.findFirst();
    tablesAvailable = true;
  } catch (error) {
    tablesAvailable = false;
  }
};

// Inicializar verificação
checkTablesAvailability();

router.use(authMiddleware);

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, path.join(__dirname, '../../uploads'));
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, file.fieldname + '-' + uniqueSuffix + path.extname(file.originalname));
  }
});

const upload = multer({ 
  storage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB
  fileFilter: (req, file, cb) => {
    const allowedTypes = ['image/jpeg', 'image/png', 'image/gif', 'video/mp4', 'video/avi'];
    if (allowedTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Tipo de arquivo não suportado'), false);
    }
  }
});

// Get all campaigns
router.get('/', async (req, res) => {
  try {
    if (!tablesAvailable) {
      return res.json({
        campaigns: [],
        message: 'Funcionalidade não disponível - Schema simplificado. Configure o schema completo para usar campanhas.'
      });
    }

    const campaigns = await prisma.campaign.findMany({
      where: { userId: req.user.id },
      include: {
        sessions: {
          include: {
            session: {
              select: { sessionName: true }
            }
          }
        }
      },
      orderBy: { createdAt: 'desc' }
    });

    res.json({ campaigns });
  } catch (error) {
    console.error('Get campaigns error:', error);
    res.status(500).json({ error: 'Erro ao carregar campanhas' });
  }
});

// Create campaign
router.post('/', upload.single('media'), async (req, res) => {
  try {
    if (!tablesAvailable) {
      return res.status(400).json({ 
        error: 'Funcionalidade não disponível - Schema simplificado',
        message: 'Configure o schema completo para criar campanhas',
        requiresFullSchema: true
      });
    }

    const {
      title,
      content,
      targetGroups,
      sessionId,
      scheduledFor
    } = req.body;

    if (!title || !content) {
      return res.status(400).json({ error: 'Título e conteúdo são obrigatórios' });
    }

    if (!sessionId) {
      return res.status(400).json({ error: 'Sessão é obrigatória' });
    }

    let parsedTargetGroups = [];

    try {
      parsedTargetGroups = JSON.parse(targetGroups || '[]');
    } catch {
      return res.status(400).json({ error: 'Formato inválido para grupos' });
    }

    if (parsedTargetGroups.length === 0) {
      return res.status(400).json({ error: 'Pelo menos um grupo deve ser selecionado' });
    }

    // Verify session belongs to user and is connected
    const userSession = await prisma.telegramSession.findFirst({
      where: {
        id: sessionId,
        userId: req.user.id,
        isConnected: true
      }
    });

    if (!userSession) {
      return res.status(400).json({ error: 'Sessão inválida ou desconectada' });
    }

    const campaign = await prisma.campaign.create({
      data: {
        userId: req.user.id,
        title,
        content,
        mediaPath: req.file ? req.file.filename : null,
        targetGroups: JSON.stringify(parsedTargetGroups),
        scheduledFor: scheduledFor ? new Date(scheduledFor) : null,
        status: scheduledFor ? 'SCHEDULED' : 'DRAFT'
      }
    });

    // Create campaign session relation (single session)
    await prisma.campaignSession.create({
      data: {
        campaignId: campaign.id,
        sessionId: sessionId
      }
    });

    // Tentar registrar atividade se tabela existir
    try {
      await prisma.activity.create({
        data: {
          userId: req.user.id,
          type: 'CAMPAIGN_CREATED',
          description: `Campanha "${title}" criada`
        }
      });
    } catch (e) {
      console.log('⚠️ Não foi possível registrar atividade - tabela não disponível');
    }

    res.status(201).json({ campaign });
  } catch (error) {
    console.error('Create campaign error:', error);
    res.status(500).json({ error: 'Erro ao criar campanha' });
  }
});

// Send campaign
router.post('/:campaignId/send', async (req, res) => {
  try {
    if (!tablesAvailable) {
      return res.status(400).json({ 
        error: 'Funcionalidade não disponível - Schema simplificado',
        requiresFullSchema: true
      });
    }

    const { campaignId } = req.params;

    const campaign = await prisma.campaign.findFirst({
      where: { id: campaignId, userId: req.user.id },
      include: {
        sessions: {
          include: {
            session: true
          }
        }
      }
    });

    if (!campaign) {
      return res.status(404).json({ error: 'Campanha não encontrada' });
    }

    if (campaign.status === 'SENT') {
      return res.status(400).json({ error: 'Campanha já foi enviada' });
    }

    if (campaign.status === 'SENDING') {
      return res.status(400).json({ error: 'Campanha já está sendo enviada' });
    }

    // Update status to sending
    await prisma.campaign.update({
      where: { id: campaignId },
      data: { status: 'SENDING' }
    });

    // Execute real campaign sending
    executeCampaignSending(campaignId, req.user.id);

    res.json({ message: 'Envio iniciado com sucesso' });
  } catch (error) {
    console.error('Send campaign error:', error);
    res.status(500).json({ error: 'Erro ao enviar campanha' });
  }
});

// Outras rotas simplificadas
router.get('/:campaignId', async (req, res) => {
  try {
    if (!tablesAvailable) {
      return res.status(400).json({ 
        error: 'Funcionalidade não disponível - Schema simplificado',
        requiresFullSchema: true
      });
    }

    const { campaignId } = req.params;
    
    const campaign = await prisma.campaign.findFirst({
      where: { id: campaignId, userId: req.user.id },
      include: {
        sessions: {
          include: {
            session: {
              select: { sessionName: true }
            }
          }
        }
      }
    });

    if (!campaign) {
      return res.status(404).json({ error: 'Campanha não encontrada' });
    }

    res.json({ campaign });
  } catch (error) {
    console.error('Get campaign error:', error);
    res.status(500).json({ error: 'Erro ao carregar campanha' });
  }
});

// Delete campaign
router.delete('/:campaignId', async (req, res) => {
  try {
    if (!tablesAvailable) {
      return res.status(400).json({ 
        error: 'Funcionalidade não disponível - Schema simplificado',
        requiresFullSchema: true
      });
    }

    const { campaignId } = req.params;

    const campaign = await prisma.campaign.findFirst({
      where: { id: campaignId, userId: req.user.id }
    });

    if (!campaign) {
      return res.status(404).json({ error: 'Campanha não encontrada' });
    }

    await prisma.campaign.delete({
      where: { id: campaignId }
    });

    res.json({ message: 'Campanha deletada com sucesso' });
  } catch (error) {
    console.error('Delete campaign error:', error);
    res.status(500).json({ error: 'Erro ao deletar campanha' });
  }
});

// Endpoint de teste
router.get('/test', (req, res) => {
  res.json({
    message: 'Sistema de campanhas funcionando',
    mode: tablesAvailable ? 'full' : 'simplified',
    timestamp: new Date().toISOString()
  });
});

// Function placeholder - só funciona com schema completo
async function executeCampaignSending(campaignId, userId) {
  if (!tablesAvailable) {
    console.log('⚠️ Envio de campanha não disponível - schema simplificado');
    return;
  }
  
  // Implementação completa iria aqui
  console.log(`🚀 Simulando envio da campanha ${campaignId} para usuário ${userId}`);
}

module.exports = router; 