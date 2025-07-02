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
    await prisma.lead.findFirst();
    tablesAvailable = true;
  } catch (error) {
    tablesAvailable = false;
  }
};

// Inicializar verificação
checkTablesAvailability();

router.use(authMiddleware);

// Get all leads
router.get('/', async (req, res) => {
  try {
    if (!tablesAvailable) {
      return res.json({
        leads: [],
        pagination: {
          total: 0,
          page: 1,
          pages: 0
        },
        message: 'Funcionalidade não disponível - Schema simplificado. Configure o schema completo para usar leads.'
      });
    }

    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 20;
    const search = req.query.search || '';
    const sourceGroup = req.query.sourceGroup || '';
    
    const skip = (page - 1) * limit;
    
    const where = {
      userId: req.user.id,
      ...(search && {
        OR: [
          { firstName: { contains: search } },
          { lastName: { contains: search } },
          { username: { contains: search } },
          { phoneNumber: { contains: search } }
        ]
      }),
      ...(sourceGroup && { sourceGroup })
    };

    const [leads, total] = await Promise.all([
      prisma.lead.findMany({
        where,
        skip,
        take: limit,
        orderBy: { capturedAt: 'desc' }
      }),
      prisma.lead.count({ where })
    ]);

    res.json({
      leads,
      pagination: {
        total,
        page,
        pages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    console.error('Get leads error:', error);
    res.status(500).json({ error: 'Erro ao carregar leads' });
  }
});

// Get lead by ID
router.get('/:leadId', async (req, res) => {
  try {
    if (!tablesAvailable) {
      return res.status(400).json({ 
        error: 'Funcionalidade não disponível - Schema simplificado',
        requiresFullSchema: true
      });
    }

    const { leadId } = req.params;
    
    const lead = await prisma.lead.findFirst({
      where: { id: leadId, userId: req.user.id }
    });

    if (!lead) {
      return res.status(404).json({ error: 'Lead não encontrado' });
    }

    res.json({ lead });
  } catch (error) {
    console.error('Get lead error:', error);
    res.status(500).json({ error: 'Erro ao carregar lead' });
  }
});

// Create lead manually
router.post('/', async (req, res) => {
  try {
    if (!tablesAvailable) {
      return res.status(400).json({ 
        error: 'Funcionalidade não disponível - Schema simplificado',
        message: 'Configure o schema completo para criar leads',
        requiresFullSchema: true
      });
    }

    const {
      firstName,
      lastName,
      username,
      phoneNumber,
      telegramId,
      sourceGroup
    } = req.body;

    if (!firstName || !telegramId) {
      return res.status(400).json({ error: 'Nome e ID do Telegram são obrigatórios' });
    }

    // Check if lead already exists
    const existingLead = await prisma.lead.findFirst({
      where: {
        userId: req.user.id,
        telegramId,
        sourceGroup: sourceGroup || 'manual'
      }
    });

    if (existingLead) {
      return res.status(400).json({ error: 'Lead já existe neste grupo' });
    }

    const lead = await prisma.lead.create({
      data: {
        userId: req.user.id,
        firstName,
        lastName,
        username,
        phoneNumber,
        telegramId,
        sourceGroup: sourceGroup || 'manual'
      }
    });

    res.status(201).json({ lead });
  } catch (error) {
    console.error('Create lead error:', error);
    res.status(500).json({ error: 'Erro ao criar lead' });
  }
});

// Update lead
router.put('/:leadId', async (req, res) => {
  try {
    if (!tablesAvailable) {
      return res.status(400).json({ 
        error: 'Funcionalidade não disponível - Schema simplificado',
        requiresFullSchema: true
      });
    }

    const { leadId } = req.params;
    const { firstName, lastName, username, phoneNumber } = req.body;

    const lead = await prisma.lead.findFirst({
      where: { id: leadId, userId: req.user.id }
    });

    if (!lead) {
      return res.status(404).json({ error: 'Lead não encontrado' });
    }

    const updatedLead = await prisma.lead.update({
      where: { id: leadId },
      data: {
        firstName,
        lastName,
        username,
        phoneNumber
      }
    });

    res.json({ lead: updatedLead });
  } catch (error) {
    console.error('Update lead error:', error);
    res.status(500).json({ error: 'Erro ao atualizar lead' });
  }
});

// Delete lead
router.delete('/:leadId', async (req, res) => {
  try {
    if (!tablesAvailable) {
      return res.status(400).json({ 
        error: 'Funcionalidade não disponível - Schema simplificado',
        requiresFullSchema: true
      });
    }

    const { leadId } = req.params;

    const lead = await prisma.lead.findFirst({
      where: { id: leadId, userId: req.user.id }
    });

    if (!lead) {
      return res.status(404).json({ error: 'Lead não encontrado' });
    }

    await prisma.lead.delete({
      where: { id: leadId }
    });

    res.json({ message: 'Lead removido com sucesso' });
  } catch (error) {
    console.error('Delete lead error:', error);
    res.status(500).json({ error: 'Erro ao remover lead' });
  }
});

// Get lead sources (unique source groups)
router.get('/sources/list', async (req, res) => {
  try {
    if (!tablesAvailable) {
      return res.json({
        sources: [],
        message: 'Funcionalidade não disponível - Schema simplificado'
      });
    }

    const sources = await prisma.lead.groupBy({
      by: ['sourceGroup'],
      where: { userId: req.user.id },
      _count: { sourceGroup: true }
    });

    const formattedSources = sources.map(source => ({
      name: source.sourceGroup,
      count: source._count.sourceGroup
    }));

    res.json({ sources: formattedSources });
  } catch (error) {
    console.error('Get lead sources error:', error);
    res.status(500).json({ error: 'Erro ao carregar fontes de leads' });
  }
});

// Export leads
router.get('/export/csv', async (req, res) => {
  try {
    if (!tablesAvailable) {
      return res.status(400).json({ 
        error: 'Funcionalidade não disponível - Schema simplificado',
        requiresFullSchema: true
      });
    }

    const leads = await prisma.lead.findMany({
      where: { userId: req.user.id },
      orderBy: { capturedAt: 'desc' }
    });

    // Create CSV content
    const csvHeader = 'Nome,Sobrenome,Username,Telefone,ID Telegram,Grupo Origem,Data Captura\n';
    const csvContent = leads.map(lead => 
      `"${lead.firstName || ''}","${lead.lastName || ''}","${lead.username || ''}","${lead.phoneNumber || ''}","${lead.telegramId}","${lead.sourceGroup}","${lead.capturedAt.toISOString()}"`
    ).join('\n');

    const csv = csvHeader + csvContent;

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename="leads.csv"');
    res.send(csv);
  } catch (error) {
    console.error('Export leads error:', error);
    res.status(500).json({ error: 'Erro ao exportar leads' });
  }
});

// Endpoint de teste
router.get('/test', (req, res) => {
  res.json({
    message: 'Sistema de leads funcionando',
    mode: tablesAvailable ? 'full' : 'simplified',
    timestamp: new Date().toISOString()
  });
});

module.exports = router; 