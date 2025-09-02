const express = require('express');
const router = express.Router();
const { PrismaClient } = require('@prisma/client');
const authMiddleware = require('../middleware/auth');

const prisma = new PrismaClient();

// Middleware de autenticação
router.use(authMiddleware);

// Listar todos os grupos do usuário
router.get('/', async (req, res) => {
  try {
    const groups = await prisma.group.findMany({
      where: { userId: req.user.id },
      select: {
        id: true,
        name: true,
        groupId: true,
        type: true,
        participantCount: true,
        telegramLink: true,
        createdAt: true,
        updatedAt: true
      },
      orderBy: { name: 'asc' }
    });

    res.json(groups);
  } catch (error) {
    console.error('Erro ao listar grupos:', error);
    res.status(500).json({ error: 'Erro interno do servidor' });
  }
});

// Atualizar link do Telegram de um grupo
router.put('/:groupId/telegram-link', async (req, res) => {
  try {
    const { groupId } = req.params;
    const { telegramLink } = req.body;

    // Validar se o link é válido
    if (telegramLink && !telegramLink.startsWith('https://t.me/') && !telegramLink.startsWith('https://telegram.me/')) {
      return res.status(400).json({ error: 'Link inválido. Use formato: https://t.me/...' });
    }

    // Verificar se o grupo pertence ao usuário
    const group = await prisma.group.findFirst({
      where: { 
        id: groupId,
        userId: req.user.id 
      }
    });

    if (!group) {
      return res.status(404).json({ error: 'Grupo não encontrado' });
    }

    // Atualizar o link
    const updatedGroup = await prisma.group.update({
      where: { id: groupId },
      data: { telegramLink: telegramLink || null }
    });

    res.json({
      success: true,
      message: 'Link atualizado com sucesso',
      group: {
        id: updatedGroup.id,
        name: updatedGroup.name,
        telegramLink: updatedGroup.telegramLink
      }
    });
  } catch (error) {
    console.error('Erro ao atualizar link do grupo:', error);
    res.status(500).json({ error: 'Erro interno do servidor' });
  }
});

// Obter detalhes de um grupo específico
router.get('/:groupId', async (req, res) => {
  try {
    const { groupId } = req.params;

    const group = await prisma.group.findFirst({
      where: { 
        id: groupId,
        userId: req.user.id 
      },
      include: {
        products: {
          select: {
            id: true,
            name: true,
            isActive: true
          }
        },
        subscriptions: {
          select: {
            id: true,
            customerName: true,
            status: true,
            endDate: true
          },
          orderBy: { createdAt: 'desc' },
          take: 10
        }
      }
    });

    if (!group) {
      return res.status(404).json({ error: 'Grupo não encontrado' });
    }

    res.json(group);
  } catch (error) {
    console.error('Erro ao obter grupo:', error);
    res.status(500).json({ error: 'Erro interno do servidor' });
  }
});

module.exports = router; 