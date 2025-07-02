const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');

async function createDemoUser() {
  const prisma = new PrismaClient();

  try {
    const hashedPassword = await bcrypt.hash('123456', 12);

    const user = await prisma.user.upsert({
      where: { email: 'demo@easy-telegram.com' },
      update: {},
      create: {
        email: 'demo@easy-telegram.com',
        password: hashedPassword,
        plano: 'PLANO_3'
      }
    });

    console.log('✅ Usuário demo criado com sucesso:', user);
  } catch (error) {
    console.error('❌ Erro ao criar usuário demo:', error);
  } finally {
    await prisma.$disconnect();
  }
}

createDemoUser(); 