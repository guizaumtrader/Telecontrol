const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');

async function recreateUser() {
  const prisma = new PrismaClient();

  try {
    console.log('🔄 Recriando usuário demo...');
    
    // Hash da senha
    const hashedPassword = await bcrypt.hash('123456', 12);

    // Criar usuário
    const user = await prisma.user.create({
      data: {
        email: 'demo@easy-telegram.com',
        password: hashedPassword,
        plano: 'PLANO_3'
      }
    });

    console.log('✅ Usuário demo criado com sucesso!');
    console.log('📧 Email: demo@easy-telegram.com');
    console.log('🔑 Senha: 123456');
    console.log('🎯 Plano: PLANO_3');
    console.log('🆔 ID:', user.id);

  } catch (error) {
    if (error.code === 'P2002') {
      console.log('ℹ️ Usuário já existe, tentando atualizar...');
      
      const user = await prisma.user.update({
        where: { email: 'demo@easy-telegram.com' },
        data: {
          password: await bcrypt.hash('123456', 12),
          plano: 'PLANO_3'
        }
      });
      
      console.log('✅ Usuário atualizado com sucesso!');
      console.log('📧 Email: demo@easy-telegram.com');
      console.log('🔑 Senha: 123456');
      
    } else {
      console.error('❌ Erro ao criar usuário:', error.message);
    }
  } finally {
    await prisma.$disconnect();
    process.exit(0);
  }
}

recreateUser(); 