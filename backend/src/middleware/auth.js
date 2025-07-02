const jwt = require('jsonwebtoken');
const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

const authMiddleware = async (req, res, next) => {
  try {
    const token = req.header('Authorization')?.replace('Bearer ', '');
    
    if (!token) {
      return res.status(401).json({ error: 'Token de acesso requerido' });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    
    // Verificar se o token tem o campo correto de ID do usuário
    const userId = decoded.userId || decoded.id;
    
    if (!userId) {
      console.error('Token JWT inválido - sem userId:', decoded);
      return res.status(401).json({ error: 'Token inválido - ID do usuário não encontrado' });
    }

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, email: true, plano: true }
    });

    if (!user) {
      return res.status(401).json({ error: 'Usuário não encontrado' });
    }

    req.user = user;
    next();
  } catch (error) {
    console.error('Auth middleware error:', error);
    
    // Mensagens de erro mais específicas
    let errorMessage = 'Token inválido';
    if (error.name === 'TokenExpiredError') {
      errorMessage = 'Token expirado - faça login novamente';
    } else if (error.name === 'JsonWebTokenError') {
      errorMessage = 'Token inválido - faça login novamente';
    }
    
    res.status(401).json({ error: errorMessage });
  }
};

module.exports = authMiddleware; 