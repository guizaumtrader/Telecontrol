const axios = require('axios');

// Simular um callback de botão
async function testButtonCallback() {
  try {
    console.log('🧪 Testando callback de botão...');
    
    // Substitua pelo token do seu bot
    const botToken = 'SEU_BOT_TOKEN_AQUI';
    
    // Simular callback de botão
    const mockCallback = {
      id: 'test_callback_id',
      from: {
        id: 123456789, // ID do usuário
        is_bot: false,
        first_name: 'Teste',
        username: 'testuser'
      },
      message: {
        message_id: 1,
        from: {
          id: 123456789,
          is_bot: false,
          first_name: 'Teste'
        },
        chat: {
          id: 123456789,
          type: 'private'
        },
        date: Math.floor(Date.now() / 1000),
        text: 'E ai, guizaum!'
      },
      chat_instance: 'test_instance',
      data: 'goto:' // Simular callback data
    };
    
    // Fazer requisição para o webhook
    const response = await axios.post(
      `http://localhost:3000/api/bot-webhook/webhook/${botToken}`,
      {
        update_id: 123456,
        callback_query: mockCallback
      },
      {
        headers: {
          'Content-Type': 'application/json'
        }
      }
    );
    
    console.log('✅ Teste concluído:', response.data);
    
  } catch (error) {
    console.error('❌ Erro no teste:', error.response?.data || error.message);
  }
}

// Executar teste
testButtonCallback();
