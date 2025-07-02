const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');

const prisma = new PrismaClient();

async function seedDemo() {
  try {
    console.log('🌱 Criando usuário demo para acesso ao sistema...');

    // Criar apenas o usuário demo - SEM DADOS MOCKADOS
    const hashedPassword = await bcrypt.hash('123456', 12);
    
    const demoUser = await prisma.user.upsert({
      where: { email: 'demo@easy-telegram.com' },
      update: {},
      create: {
        email: 'demo@easy-telegram.com',
        password: hashedPassword,
        plano: 'PLANO_3'
      }
    });

    console.log('✅ Usuário demo criado:', demoUser.email);
    console.log('🚫 NENHUM dado mockado foi criado (conforme solicitado)');
    console.log('💡 Sistema limpo e pronto para dados REAIS');
    console.log('\n🌐 Para acessar:');
    console.log('   - URL: http://localhost:3000');
    console.log('   - Email: demo@easy-telegram.com');
    console.log('   - Senha: 123456');

    return demoUser;

  } catch (error) {
    console.error('❌ Erro ao criar usuário demo:', error);
    throw error;
  } finally {
    await prisma.$disconnect();
  }
}

module.exports = { seedDemo }; 