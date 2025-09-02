const axios = require('axios');

async function testPolling() {
  try {
    console.log('🧪 TESTANDO SISTEMA DE POLLING...\n');

    // 1. Verificar se o servidor está rodando
    console.log('1️⃣ Verificando servidor...');
    try {
      const serverResponse = await axios.get('http://localhost:3000/api/polling/status');
      console.log('✅ Servidor rodando:', serverResponse.data.message);
      console.log('📊 Status:', JSON.stringify(serverResponse.data.polling, null, 2));
    } catch (error) {
      console.log('❌ Servidor não está rodando!');
      console.log('💡 Execute: npm run dev (na pasta backend)');
      return;
    }

    // 2. Verificar bots no banco
    console.log('\n2️⃣ Verificando configuração...');
    const { PrismaClient } = require('./backend/prisma/client');
    const prisma = new PrismaClient();

    try {
      const bots = await prisma.bot.findMany({
        where: { token: { not: null } }
      });

      const flows = await prisma.flow.findMany({
        where: { isActive: true }
      });

      console.log(`✅ Bots com token: ${bots.length}`);
      console.log(`✅ Fluxos ativos: ${flows.length}`);

      if (bots.length === 0) {
        console.log('❌ Nenhum bot com token encontrado!');
        await prisma.$disconnect();
        return;
      }

      if (flows.length === 0) {
        console.log('❌ Nenhum fluxo ativo encontrado!');
        await prisma.$disconnect();
        return;
      }

      // Verificar se algum bot está conectado a algum fluxo
      let connected = false;
      for (const flow of flows) {
        if (flow.selectedBots && flow.selectedBots.length > 0) {
          const connectedBots = bots.filter(bot => flow.selectedBots.includes(bot.id));
          if (connectedBots.length > 0) {
            console.log(`✅ Fluxo "${flow.name}" conectado a ${connectedBots.length} bot(s):`);
            connectedBots.forEach(bot => {
              console.log(`   - @${bot.username} (${bot.name})`);
            });
            connected = true;
          }
        }
      }

      if (!connected) {
        console.log('❌ Nenhum bot conectado a fluxos ativos!');
      }

      await prisma.$disconnect();

    } catch (dbError) {
      console.log('❌ Erro ao acessar banco:', dbError.message);
      return;
    }

    // 3. Instruções para teste
    console.log('\n3️⃣ COMO TESTAR:');
    console.log('');
    console.log('🎯 Agora você pode testar enviando mensagem para o bot!');
    console.log('');
    console.log('📱 Passos:');
    console.log('   1. Abra o Telegram');
    console.log('   2. Envie /start para @leitoroddsbot');
    console.log('   3. Aguarde as respostas automáticas');
    console.log('');
    console.log('📝 Sequência esperada:');
    console.log('   Você: /start');
    console.log('   Bot: eae');
    console.log('   (5 segundos depois)');
    console.log('   Bot: beleza');
    console.log('');
    console.log('🖥️ Acompanhe os logs no terminal onde rodou "npm run dev"');
    console.log('   Você deve ver logs como:');
    console.log('   📨 1 nova(s) mensagem(ns) para bot...');
    console.log('   💬 Processando mensagem para fluxo');
    console.log('   ✅ Fluxo executado');

  } catch (error) {
    console.error('❌ Erro no teste:', error);
  }
}

testPolling(); 