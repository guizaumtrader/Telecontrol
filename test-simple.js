const axios = require('axios');

async function testSimple() {
  try {
    console.log('🧪 Testando status do polling...\n');
    
    const response = await axios.get('http://localhost:3000/api/polling/status');
    
    console.log('✅ Resposta do servidor:');
    console.log(JSON.stringify(response.data, null, 2));
    
    if (response.data.polling.isRunning) {
      console.log('\n🎉 SISTEMA DE POLLING ESTÁ ATIVO!');
      console.log(`📱 ${response.data.polling.totalBots} bot(s) em polling`);
      
      if (response.data.polling.activeBots.length > 0) {
        console.log('\n🤖 Bots ativos:');
        response.data.polling.activeBots.forEach(bot => {
          console.log(`   - @${bot.username} (${bot.name})`);
        });
      }
      
      console.log('\n🎯 TESTE AGORA:');
      console.log('   Envie /start para @leitoroddsbot no Telegram');
      console.log('   O bot deve responder automaticamente!');
      
    } else {
      console.log('\n❌ Polling não está ativo');
    }
    
  } catch (error) {
    if (error.code === 'ECONNREFUSED') {
      console.log('❌ Servidor não está rodando!');
      console.log('💡 Execute: npm run dev (na pasta backend)');
    } else {
      console.log('❌ Erro:', error.message);
    }
  }
}

testSimple(); 