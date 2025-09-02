const express = require('express');
const router = express.Router();
const { PrismaClient } = require('@prisma/client');
const authMiddleware = require('../middleware/auth');

const prisma = new PrismaClient();

// Listar todos os fluxos do usuário
router.get('/', authMiddleware, async (req, res) => {
  try {
    const userId = req.user.id;
    
    const flows = await prisma.flow.findMany({
      where: { userId },
      orderBy: { updatedAt: 'desc' }
    });
    
    res.json({
      success: true,
      data: flows
    });
  } catch (error) {
    console.error('Erro ao buscar fluxos:', error);
    res.status(500).json({
      success: false,
      error: 'Erro interno do servidor'
    });
  }
});

// Buscar um fluxo específico
router.get('/:id', authMiddleware, async (req, res) => {
  try {
    const userId = req.user.id;
    const flowId = req.params.id;
    
    const flow = await prisma.flow.findFirst({
      where: { 
        id: flowId,
        userId 
      }
    });
    
    if (!flow) {
      return res.status(404).json({
        success: false,
        error: 'Fluxo não encontrado'
      });
    }
    
    res.json({
      success: true,
      data: flow
    });
  } catch (error) {
    console.error('Erro ao buscar fluxo:', error);
    res.status(500).json({
      success: false,
      error: 'Erro interno do servidor'
    });
  }
});

// Criar novo fluxo
router.post('/', authMiddleware, async (req, res) => {
  try {
    const userId = req.user.id;
    const { name, description, isActive, nodes, connections, selectedBots } = req.body;
    
    const flow = await prisma.flow.create({
      data: {
        userId,
        name: name || 'Novo Fluxo',
        description: description || null,
        isActive: isActive || false,
        nodes: nodes || [],
        connections: connections || [],
        selectedBots: selectedBots || []
      }
    });
    
    res.status(201).json({
      success: true,
      data: flow
    });
  } catch (error) {
    console.error('Erro ao criar fluxo:', error);
    res.status(500).json({
      success: false,
      error: 'Erro interno do servidor'
    });
  }
});

// Atualizar fluxo existente
router.put('/:id', authMiddleware, async (req, res) => {
  try {
    const userId = req.user.id;
    const flowId = req.params.id;
    const { name, description, isActive, nodes, connections, selectedBots, triggers } = req.body;
    
    // Verificar se o fluxo pertence ao usuário
    const existingFlow = await prisma.flow.findFirst({
      where: { 
        id: flowId,
        userId 
      }
    });
    
    if (!existingFlow) {
      return res.status(404).json({
        success: false,
        error: 'Fluxo não encontrado'
      });
    }
    
    const updatedFlow = await prisma.flow.update({
      where: { id: flowId },
      data: {
        ...(name !== undefined && { name }),
        ...(description !== undefined && { description }),
        ...(isActive !== undefined && { isActive }),
        ...(nodes !== undefined && { nodes }),
        ...(connections !== undefined && { connections }),
        ...(selectedBots !== undefined && { selectedBots }),
        ...(triggers !== undefined && { triggers })
      }
    });
    
    res.json({
      success: true,
      data: updatedFlow
    });
  } catch (error) {
    console.error('Erro ao atualizar fluxo:', error);
    res.status(500).json({
      success: false,
      error: 'Erro interno do servidor'
    });
  }
});

// Deletar fluxo
router.delete('/:id', authMiddleware, async (req, res) => {
  try {
    const userId = req.user.id;
    const flowId = req.params.id;
    
    // Verificar se o fluxo pertence ao usuário
    const existingFlow = await prisma.flow.findFirst({
      where: { 
        id: flowId,
        userId 
      }
    });
    
    if (!existingFlow) {
      return res.status(404).json({
        success: false,
        error: 'Fluxo não encontrado'
      });
    }
    
    await prisma.flow.delete({
      where: { id: flowId }
    });
    
    res.json({
      success: true,
      message: 'Fluxo deletado com sucesso'
    });
  } catch (error) {
    console.error('Erro ao deletar fluxo:', error);
    res.status(500).json({
      success: false,
      error: 'Erro interno do servidor'
    });
  }
});

// Duplicar fluxo
router.post('/:id/duplicate', authMiddleware, async (req, res) => {
  try {
    const userId = req.user.id;
    const flowId = req.params.id;
    
    // Buscar o fluxo original
    const originalFlow = await prisma.flow.findFirst({
      where: { 
        id: flowId,
        userId 
      }
    });
    
    if (!originalFlow) {
      return res.status(404).json({
        success: false,
        error: 'Fluxo não encontrado'
      });
    }
    
    // Criar cópia do fluxo
    const duplicatedFlow = await prisma.flow.create({
      data: {
        userId,
        name: `${originalFlow.name} (Cópia)`,
        description: originalFlow.description,
        isActive: false, // Sempre inativo por padrão
        nodes: originalFlow.nodes,
        connections: originalFlow.connections,
        selectedBots: [] // Limpar bots selecionados
      }
    });
    
    res.status(201).json({
      success: true,
      data: duplicatedFlow
    });
  } catch (error) {
    console.error('Erro ao duplicar fluxo:', error);
    res.status(500).json({
      success: false,
      error: 'Erro interno do servidor'
    });
  }
});

module.exports = router; 