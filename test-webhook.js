const axios = require('axios');

async function testWebhook() {
  try {
    console.log('🧪 TESTANDO WEBHOOK MANUALMENTE...\n');

    // 1. Verificar se o servidor local está respondendo
    console.log('1️⃣ Testando servidor local:');
    try {
      const localResponse = await axios.get('http://localhost:3000/api/bot-webhook/test');
      console.log('✅ Servidor local funcionando:', localResponse.data.message);
    } catch (error) {
      console.log('❌ Servidor local não responde:', error.message);
      return;
    }

    // 2. Verificar ngrok
    console.log('\n2️⃣ Testando ngrok:');
    const ngrokUrl = 'https://9f9f-2804-7f0-6803-7769-141b-7ede-57d2-eb9e.ngrok-free.app';
    try {
      const ngrokResponse = await axios.get(`${ngrokUrl}/api/bot-webhook/test`, {
        headers: {
          'ngrok-skip-browser-warning': 'true'
        }
      });
      console.log('✅ Ngrok funcionando:', ngrokResponse.data.message);
    } catch (error) {
      console.log('❌ Ngrok não responde:', error.message);
      console.log('💡 PROBLEMA: Ngrok pode ter expirado ou mudado de URL');
      return;
    }

    // 3. Simular webhook do Telegram
    console.log('\n3️⃣ Simulando mensagem do Telegram:');
    const botToken = '7269974181:AAHm9B98Gi5MIUc4YSlWrf5uvpSvlcN-wQM';
    const webhookUrl = `${ngrokUrl}/api/bot-webhook/webhook/${botToken}`;
    
    const fakeUpdate = {
      update_id: 123456789,
      message: {
        message_id: 1,
        from: {
          id: 123456789,
          is_bot: false,
          first_name: 'Test',
          username: 'testuser'
        },
        chat: {
          id: 123456789,
          first_name: 'Test',
          username: 'testuser',
          type: 'private'
        },
        date: Math.floor(Date.now() / 1000),
        text: '/start'
      }
    };

    try {
      const webhookResponse = await axios.post(webhookUrl, fakeUpdate, {
        headers: {
          'Content-Type': 'application/json',
          'ngrok-skip-browser-warning': 'true'
        }
      });
      console.log('✅ Webhook respondeu:', webhookResponse.data);
    } catch (error) {
      console.log('❌ Webhook falhou:', error.message);
      if (error.response) {
        console.log('Detalhes do erro:', error.response.data);
      }
    }

    // 4. Verificar webhook atual do bot
    console.log('\n4️⃣ Verificando webhook do bot no Telegram:');
    try {
      const webhookInfo = await axios.get(`https://api.telegram.org/bot${botToken}/getWebhookInfo`);
      if (webhookInfo.data.ok) {
        const info = webhookInfo.data.result;
        console.log('📍 URL atual:', info.url);
        console.log('📊 Updates pendentes:', info.pending_update_count);
        console.log('⚠️ Último erro:', info.last_error_message || 'Nenhum');
        console.log('📅 Data último erro:', info.last_error_date ? new Date(info.last_error_date * 1000) : 'N/A');
      }
    } catch (error) {
      console.log('❌ Erro ao verificar webhook:', error.message);
    }

    // 5. Reconfigurar webhook se necessário
    console.log('\n5️⃣ Reconfigurando webhook:');
    try {
      const setWebhookResponse = await axios.post(`https://api.telegram.org/bot${botToken}/setWebhook`, {
        url: webhookUrl,
        allowed_updates: ['message', 'edited_message', 'callback_query'],
        drop_pending_updates: true
      });
      
      if (setWebhookResponse.data.ok) {
        console.log('✅ Webhook reconfigurado com sucesso!');
      } else {
        console.log('❌ Erro ao reconfigurar:', setWebhookResponse.data.description);
      }
    } catch (error) {
      console.log('❌ Erro ao reconfigurar webhook:', error.message);
    }

  } catch (error) {
    console.error('❌ Erro no teste:', error);
  }
}

testWebhook(); 