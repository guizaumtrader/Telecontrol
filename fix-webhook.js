const axios = require('axios');

async function fixWebhook() {
  // 🔧 COLOQUE SUA NOVA URL AQUI:
  const newNgrokUrl = 'https://SUA_NOVA_URL_AQUI.ngrok.io'; // ← MUDE AQUI
  
  const botToken = '7269974181:AAHm9B98Gi5MIUc4YSlWrf5uvpSvlcN-wQM';
  const webhookUrl = `${newNgrokUrl}/api/bot-webhook/webhook/${botToken}`;

  try {
    console.log('🔧 Reconfigurando webhook...');
    console.log('📍 Nova URL:', webhookUrl);

    const response = await axios.post(`https://api.telegram.org/bot${botToken}/setWebhook`, {
      url: webhookUrl,
      allowed_updates: ['message', 'edited_message', 'callback_query'],
      drop_pending_updates: true
    });

    if (response.data.ok) {
      console.log('✅ WEBHOOK RECONFIGURADO COM SUCESSO!');
      console.log('🎯 Agora teste enviando /start para @leitoroddsbot');
      
      // Testar se está funcionando
      console.log('\n🧪 Testando...');
      const testResponse = await axios.get(`${newNgrokUrl}/api/bot-webhook/test`);
      console.log('✅ Servidor respondendo:', testResponse.data.message);
      
    } else {
      console.log('❌ Erro:', response.data.description);
    }

  } catch (error) {
    console.log('❌ Erro ao reconfigurar:', error.message);
  }
}

fixWebhook(); 