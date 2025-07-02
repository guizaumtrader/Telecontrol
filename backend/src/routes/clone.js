const express = require('express');
const { PrismaClient } = require('@prisma/client');
const authMiddleware = require('../middleware/auth');
const cloneService = require('../services/cloneService');

const router = express.Router();
const prisma = new PrismaClient();

router.use(authMiddleware);

// Get clone rules by session (deve ficar antes de rotas com :ruleId)
router.get('/by-session/:sessionId', async (req, res) => {
  try {
    const { sessionId } = req.params;
    
    // Verify session belongs to user
    const session = await prisma.telegramSession.findFirst({
      where: { id: sessionId, userId: req.user.id }
    });
    
    if (!session) {
      return res.status(404).json({ error: 'Sessão não encontrada' });
    }
    
    // Get rules where this session is either source or target
    const rules = await prisma.cloneRule.findMany({
      where: {
        userId: req.user.id,
        OR: [
          { sourceSessionId: sessionId },
          { targetSessionId: sessionId }
        ]
      },
      include: {
        sourceSession: true,
        targetSession: true
      },
      orderBy: { createdAt: 'desc' }
    });
    
    res.json({ rules });
  } catch (error) {
    console.error('Get clone rules by session error:', error);
    res.status(500).json({ error: 'Erro ao carregar regras da sessão' });
  }
});

// Get all clone rules
router.get('/', async (req, res) => {
  try {
    const result = await cloneService.getCloneRules(req.user.id, {
      page: parseInt(req.query.page) || 1,
      limit: parseInt(req.query.limit) || 100, // Aumentar limite para mostrar todas as regras
      status: req.query.status || null
    });
    res.json({ cloneRules: result.rules, pagination: result.pagination });
  } catch (error) {
    console.error('Get clone rules error:', error);
    res.status(500).json({ error: 'Erro ao carregar regras de clonagem' });
  }
});

// Create clone rule
router.post('/', async (req, res) => {
  try {
    const {
      name,
      sourceSessionId,
      targetSessionId,
      sourceGroupId,
      targetGroupId,
      cloneMedia = true,
      delaySeconds = 0,
      substitutions = [],
      filters,
      delayConfig,
      messagePrefix,
      messageSuffix,
      preserveFormatting,
      activeHours,
      ignoredUsers
    } = req.body;

    if (!name || !sourceSessionId || !targetSessionId || !sourceGroupId || !targetGroupId) {
      return res.status(400).json({ error: 'Todos os campos obrigatórios devem ser preenchidos' });
    }

    // Verify sessions belong to user
    const sourceSessions = await prisma.telegramSession.count({
      where: { id: sourceSessionId, userId: req.user.id }
    });
    const targetSessions = await prisma.telegramSession.count({
      where: { id: targetSessionId, userId: req.user.id }
    });

    if (sourceSessions === 0 || targetSessions === 0) {
      return res.status(400).json({ error: 'Sessões inválidas' });
    }

    const cloneRule = await cloneService.createCloneRule(req.user.id, {
      name,
      sourceSessionId,
      targetSessionId,
      sourceGroupId,
      targetGroupId,
      cloneMedia,
      delaySeconds,
      substitutions,
      filters,
      delayConfig,
      messagePrefix,
      messageSuffix,
      preserveFormatting,
      activeHours,
      ignoredUsers
    });

    res.status(201).json({ cloneRule });
  } catch (error) {
    console.error('Create clone rule error:', error);
    res.status(500).json({ error: 'Erro ao criar regra de clonagem' });
  }
});

// Update clone rule
router.put('/:ruleId', async (req, res) => {
  try {
    const { ruleId } = req.params;
    const {
      name,
      sourceSessionId,
      targetSessionId,
      sourceGroupId,
      targetGroupId,
      cloneMedia,
      delaySeconds,
      substitutions,
      filters,
      delayConfig,
      messagePrefix,
      messageSuffix,
      preserveFormatting,
      activeHours,
      ignoredUsers
    } = req.body;

    const updatedRule = await cloneService.updateCloneRule(ruleId, req.user.id, {
      name,
      sourceSessionId,
      targetSessionId,
      sourceGroupId,
      targetGroupId,
      cloneMedia,
      delaySeconds,
      substitutions,
      filters,
      delayConfig,
      messagePrefix,
      messageSuffix,
      preserveFormatting,
      activeHours,
      ignoredUsers
    });

    res.json({ cloneRule: updatedRule });
  } catch (error) {
    console.error('Update clone rule error:', error);
    
    if (error.message === 'Regra não encontrada') {
      return res.status(404).json({ error: 'Regra não encontrada' });
    }
    
    res.status(500).json({ error: 'Erro ao atualizar regra de clonagem' });
  }
});

// Toggle clone rule status
router.patch('/:ruleId/toggle', async (req, res) => {
  try {
    const { ruleId } = req.params;
    const updatedRule = await cloneService.toggleRuleStatus(ruleId, req.user.id);
    res.json({ cloneRule: updatedRule });
  } catch (error) {
    console.error('Toggle clone rule error:', error);
    
    if (error.message === 'Regra não encontrada') {
      return res.status(404).json({ error: 'Regra não encontrada' });
    }
    
    res.status(500).json({ error: 'Erro ao alterar status da regra' });
  }
});

// Delete clone rule
router.delete('/:ruleId', async (req, res) => {
  try {
    const { ruleId } = req.params;
    await cloneService.deleteRule(ruleId, req.user.id);
    res.json({ message: 'Regra removida com sucesso' });
  } catch (error) {
    console.error('Delete clone rule error:', error);
    
    if (error.message === 'Regra não encontrada') {
      return res.status(404).json({ error: 'Regra não encontrada' });
    }
    
    res.status(500).json({ error: 'Erro ao remover regra de clonagem' });
  }
});

module.exports = router; 