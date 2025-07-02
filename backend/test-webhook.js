const axios = require('axios');

// SCRIPT DE TESTE PARA WEBHOOK
// Execute com: node test-webhook.js

async function testWebhook() {
  console.log('🧪 INICIANDO TESTE DE WEBHOOK...\n');

  // Configurar o update de teste (simular uma mensagem de canal)
  const testUpdate = {
    "update_id": 123456789,
    "channel_post": {
      "message_id": 123,
      "sender_chat": {
        "id": -1001234567890,
        "title": "Meu Canal de Teste",
        "username": "meucanalteste",
        "type": "channel"
      },
      "chat": {
        "id": -1001234567890,
        "title": "Meu Canal de Teste",
        "username": "meucanalteste",
        "type": "channel"
      },
      "date": Math.floor(Date.now() / 1000),
      "text": "Esta é uma mensagem de teste do canal!"
    }
  };

  const testReaction = {
    "update_id": 123456790,
    "message_reaction": {
      "chat": {
        "id": -1001234567890,
        "title": "Meu Canal de Teste",
        "username": "meucanalteste",
        "type": "channel"
      },
      "message_id": 123,
      "user": {
        "id": 987654321,
        "is_bot": false,
        "first_name": "João",
        "last_name": "Teste",
        "username": "joaoteste"
      },
      "date": Math.floor(Date.now() / 1000),
      "old_reaction": [],
      "new_reaction": [
        {
          "type": "emoji",
          "emoji": "👍"
        }
      ]
    }
  };

  try {
    // TESTE 1: Mensagem de canal
    console.log('📢 Teste 1: Enviando POST DE CANAL...');
    console.log('Update:', JSON.stringify(testUpdate, null, 2));
    
    const response1 = await axios.post('http://localhost:3000/api/bot-webhook/webhook/SUBSTITUA_PELO_TOKEN_DO_BOT', testUpdate, {
      headers: {
        'Content-Type': 'application/json'
      }
    });
    
    console.log('✅ Resposta 1:', response1.data);
    console.log('Status:', response1.status);

    // Aguardar um pouco
    await new Promise(resolve => setTimeout(resolve, 1000));

    // TESTE 2: Reação
    console.log('\n👍 Teste 2: Enviando REAÇÃO...');
    console.log('Update:', JSON.stringify(testReaction, null, 2));
    
    const response2 = await axios.post('http://localhost:3000/api/bot-webhook/webhook/SUBSTITUA_PELO_TOKEN_DO_BOT', testReaction, {
      headers: {
        'Content-Type': 'application/json'
      }
    });
    
    console.log('✅ Resposta 2:', response2.data);
    console.log('Status:', response2.status);

  } catch (error) {
    console.error('❌ Erro no teste:', error.message);
    
    if (error.response) {
      console.error('Status:', error.response.status);
      console.error('Data:', error.response.data);
    }
  }

  console.log('\n🏁 TESTE CONCLUÍDO!');
  console.log('\n📋 INSTRUÇÕES:');
  console.log('1. Substitua "SUBSTITUA_PELO_TOKEN_DO_BOT" pelo token real do seu bot');
  console.log('2. Certifique-se de que o backend está rodando na porta 3000');
  console.log('3. Verifique os logs do console do backend para ver se os updates foram processados');
}

// Executar teste
testWebhook(); 