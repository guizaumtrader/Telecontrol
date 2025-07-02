const axios = require('axios');

// TESTE ESPECÍFICO DE INTERAÇÕES DE CANAL
// Execute com: node test-channel-interactions.js

async function testChannelInteractions() {
  console.log('🧪 TESTE DE INTERAÇÕES DE CANAL\n');

  const webhookUrl = 'http://localhost:3000/api/bot-webhook/webhook/8026741731:AAFaKSjluX3HpMC1g1Ny-EWvb-i-XMyFy3s';

  // Teste 1: Post automático de canal (como está chegando)
  console.log('🧪 TESTE 1: Post automático de canal (atual)');
  const channelPost = {
    "update_id": 270990119,
    "channel_post": {
      "message_id": 39,
      "sender_chat": {
        "id": -1002692544498,
        "title": "Origem TESTE ENVIO MSG",
        "type": "channel"
      },
      "chat": {
        "id": -1002692544498,
        "title": "Origem TESTE ENVIO MSG",
        "type": "channel"
      },
      "date": 1751478061,
      "text": "Post automático - não deve capturar lead"
    }
  };

  try {
    await axios.post(webhookUrl, channelPost);
    console.log('✅ Post automático enviado - não deve capturar lead\n');
  } catch (error) {
    console.error('❌ Erro:', error.message);
  }

  // Teste 2: Post de usuário em canal (como deveria ser para capturar)
  console.log('🧪 TESTE 2: Post de usuário em canal (como deveria ser)');
  const userChannelPost = {
    "update_id": 270990120,
    "channel_post": {
      "message_id": 40,
      "from": {  // ⭐ ESTE CAMPO ESTÁ FALTANDO NOS WEBHOOKS REAIS
        "id": 123456789,
        "is_bot": false,
        "first_name": "João",
        "last_name": "Silva",
        "username": "joaosilva",
        "language_code": "pt-br"
      },
      "chat": {
        "id": -1002692544498,
        "title": "Origem TESTE ENVIO MSG",
        "type": "channel"
      },
      "date": Math.floor(Date.now() / 1000),
      "text": "Post de usuário - DEVERIA capturar lead"
    }
  };

  try {
    await axios.post(webhookUrl, userChannelPost);
    console.log('✅ Post de usuário enviado - DEVERIA capturar lead\n');
  } catch (error) {
    console.error('❌ Erro:', error.message);
  }

  // Teste 3: Reação individual (o que queremos capturar)
  console.log('🧪 TESTE 3: Reação individual de usuário');
  const userReaction = {
    "update_id": 270990121,
    "message_reaction": {
      "chat": {
        "id": -1002692544498,
        "title": "Origem TESTE ENVIO MSG",
        "type": "channel"
      },
      "message_id": 39,
      "user": {  // ⭐ DADOS DO USUÁRIO QUE REAGIU
        "id": 987654321,
        "is_bot": false,
        "first_name": "Maria",
        "last_name": "Santos",
        "username": "mariasantos",
        "language_code": "pt-br"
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
    await axios.post(webhookUrl, userReaction);
    console.log('✅ Reação individual enviada - DEVE capturar lead\n');
  } catch (error) {
    console.error('❌ Erro:', error.message);
  }

  // Teste 4: Contagem de reações (sem dados de usuário)
  console.log('🧪 TESTE 4: Contagem de reações (anônima)');
  const reactionCount = {
    "update_id": 270990122,
    "message_reaction_count": {
      "chat": {
        "id": -1002692544498,
        "title": "Origem TESTE ENVIO MSG",
        "type": "channel"
      },
      "message_id": 39,
      "date": Math.floor(Date.now() / 1000),
      "reactions": [
        {
          "type": {
            "type": "emoji",
            "emoji": "👍"
          },
          "total_count": 5
        },
        {
          "type": {
            "type": "emoji", 
            "emoji": "❤️"
          },
          "total_count": 3
        }
      ]
    }
  };

  try {
    await axios.post(webhookUrl, reactionCount);
    console.log('✅ Contagem de reações enviada - não captura lead específico\n');
  } catch (error) {
    console.error('❌ Erro:', error.message);
  }

  // Teste 5: Entrada de usuário no canal
  console.log('🧪 TESTE 5: Usuário entra no canal');
  const userJoin = {
    "update_id": 270990123,
    "chat_member": {
      "chat": {
        "id": -1002692544498,
        "title": "Origem TESTE ENVIO MSG",
        "type": "channel"
      },
      "from": {
        "id": 111222333,
        "is_bot": false,
        "first_name": "Carlos",
        "last_name": "Oliveira",
        "username": "carlosoliveira"
      },
      "date": Math.floor(Date.now() / 1000),
      "old_chat_member": {
        "user": {
          "id": 111222333,
          "is_bot": false,
          "first_name": "Carlos",
          "last_name": "Oliveira",
          "username": "carlosoliveira"
        },
        "status": "left"
      },
      "new_chat_member": {
        "user": {
          "id": 111222333,
          "is_bot": false,
          "first_name": "Carlos",
          "last_name": "Oliveira",
          "username": "carlosoliveira"
        },
        "status": "member"
      }
    }
  };

  try {
    await axios.post(webhookUrl, userJoin);
    console.log('✅ Entrada de usuário enviada - DEVE capturar lead\n');
  } catch (error) {
    console.error('❌ Erro:', error.message);
  }

  console.log('🎯 RESUMO DOS TESTES:\n');
  console.log('📊 Verifique os logs do backend para ver quais capturaram leads:');
  console.log('   • Teste 1 (post automático): ❌ Não deve capturar');
  console.log('   • Teste 2 (post de usuário): ✅ Deve capturar');
  console.log('   • Teste 3 (reação individual): ✅ Deve capturar');
  console.log('   • Teste 4 (contagem reações): ❌ Não captura usuário específico');
  console.log('   • Teste 5 (entrada no canal): ✅ Deve capturar');

  console.log('\n🔍 ANÁLISE:');
  console.log('Se o seu webhook real só está recebendo o Teste 1 (post automático),');
  console.log('significa que o canal está configurado para posts automáticos apenas,');
  console.log('ou que o bot não tem as permissões corretas para ver interações de usuários.');

  console.log('\n📝 SOLUÇÕES:');
  console.log('1. Adicione o bot como ADMINISTRADOR do canal');
  console.log('2. Configure reações como PÚBLICAS (não anônimas)');
  console.log('3. Dê permissão "Ler mensagens" para o bot');
  console.log('4. Teste reagindo a uma mensagem para ver se chega message_reaction');
}

// Executar teste
testChannelInteractions(); 