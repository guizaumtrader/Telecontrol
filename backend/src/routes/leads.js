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
        sourceGroups: [],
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

    // Buscar leads com paginação
    const [leads, total] = await Promise.all([
      prisma.lead.findMany({
        where,
        skip,
        take: limit,
        orderBy: { capturedAt: 'desc' }
      }),
      prisma.lead.count({ where })
    ]);

    // Buscar todos os bots do usuário para mapear nomes
    const userBots = await prisma.bot.findMany({
      where: { userId: req.user.id },
      select: { username: true, name: true }
    });

    // Criar mapeamento de username -> nome do bot
    const botNameMap = {};
    userBots.forEach(bot => {
      if (bot.username) {
        botNameMap[bot.username] = bot.name || bot.username;
      }
    });

    // Função para formatar nome do grupo de origem
    function formatSourceGroup(sourceGroup) {
      if (!sourceGroup) return 'Origem desconhecida';
      
      // Formato para links únicos: unique_link_{token}_{nome}
      if (sourceGroup.startsWith('unique_link_')) {
        const parts = sourceGroup.split('_');
        if (parts.length >= 4) {
          // Extrair nome do link (remover unique_link_ e token)
          const linkName = parts.slice(3).join('_').replace(/_/g, ' ');
          return `🔗 Link: ${linkName}`;
        }
        return '🔗 Link Único';
      }
      
      // Formato para bot: bot_{username}_group_{groupname} ou bot_{username}_channel_{channelname}
      if (sourceGroup.startsWith('bot_')) {
        const parts = sourceGroup.split('_');
        
        if (parts.length >= 4) {
          const botUsername = parts[1];
          const type = parts[2]; // 'group' ou 'channel'
          const groupName = parts.slice(3).join('_').replace(/_/g, ' ');
          
          if (type === 'channel') {
            return `📢 Canal: ${groupName}`;
          } else if (type === 'group') {
            return `👥 Grupo: ${groupName}`;
          } else {
            return `🤖 Bot: @${botUsername}`;
          }
        }
        
        // Fallback para formatos mais simples
        const botUsername = parts[1] || 'bot';
        return `🤖 Bot: @${botUsername}`;
      }
      
      // Outros formatos
      if (sourceGroup === 'manual') {
        return '📝 Manual';
      }
      
      if (sourceGroup.includes('webhook')) {
        return '🔗 Webhook';
      }
      
      // Formato padrão
      return sourceGroup.replace(/_/g, ' ');
    }

    // Formatar leads para o frontend
    const formattedLeads = leads.map(lead => ({
      ...lead,
      formattedSource: formatSourceGroup(lead.sourceGroup),
      displayName: `${lead.firstName || ''} ${lead.lastName || ''}`.trim() || 
                   (lead.username ? `@${lead.username}` : `User ${lead.telegramId}`)
    }));

    // Buscar todas as origens para filtro
    const sourceGroups = await prisma.lead.groupBy({
      by: ['sourceGroup'],
      where: { userId: req.user.id },
      _count: { sourceGroup: true },
      orderBy: { _count: { sourceGroup: 'desc' } }
    });

    const formattedSourceGroups = sourceGroups.map(group => ({
      name: group.sourceGroup,
      displayName: formatSourceGroup(group.sourceGroup),
      count: group._count.sourceGroup
    }));

    res.json({
      leads: formattedLeads,
      pagination: {
        total,
        page,
        pages: Math.ceil(total / limit)
      },
      sourceGroups: formattedSourceGroups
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

// Bulk delete leads
router.delete('/bulk', async (req, res) => {
  try {
    if (!tablesAvailable) {
      return res.status(400).json({ 
        error: 'Funcionalidade não disponível - Schema simplificado',
        requiresFullSchema: true
      });
    }

    const { leadIds } = req.body;
    
    if (!leadIds || !Array.isArray(leadIds) || leadIds.length === 0) {
      return res.status(400).json({ error: 'Lista de IDs de leads é obrigatória' });
    }

    // Verificar se todos os leads pertencem ao usuário
    const userLeads = await prisma.lead.findMany({
      where: {
        id: { in: leadIds },
        userId: req.user.id
      },
      select: { id: true }
    });

    if (userLeads.length !== leadIds.length) {
      return res.status(403).json({ error: 'Alguns leads não pertencem ao usuário' });
    }

    // Deletar leads
    const result = await prisma.lead.deleteMany({
      where: {
        id: { in: leadIds },
        userId: req.user.id
      }
    });

    res.json({
      success: true,
      message: `${result.count} leads deletados com sucesso`,
      deletedCount: result.count
    });
  } catch (error) {
    console.error('Bulk delete leads error:', error);
    res.status(500).json({ error: 'Erro ao deletar leads em massa' });
  }
});

// Get leads by source (for bulk selection)
router.get('/by-source/:sourceGroup', async (req, res) => {
  try {
    if (!tablesAvailable) {
      return res.json({
        leads: [],
        message: 'Funcionalidade não disponível - Schema simplificado'
      });
    }

    const { sourceGroup } = req.params;
    
    const leads = await prisma.lead.findMany({
      where: {
        userId: req.user.id,
        sourceGroup: sourceGroup
      },
      orderBy: { capturedAt: 'desc' },
      select: {
        id: true,
        telegramId: true,
        username: true,
        firstName: true,
        lastName: true,
        phoneNumber: true,
        sourceGroup: true,
        capturedAt: true
      }
    });

    // Formatar para exibição
    const formattedLeads = leads.map(lead => ({
      ...lead,
      displayName: `${lead.firstName || ''} ${lead.lastName || ''}`.trim() || 
                   (lead.username ? `@${lead.username}` : `User ${lead.telegramId}`)
    }));

    res.json({
      leads: formattedLeads,
      count: leads.length,
      sourceGroup: sourceGroup
    });
  } catch (error) {
    console.error('Get leads by source error:', error);
    res.status(500).json({ error: 'Erro ao buscar leads por origem' });
  }
});

module.exports = router; 