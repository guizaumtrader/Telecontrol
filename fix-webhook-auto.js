const axios = require('axios');
const readline = require('readline');

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
});

async function getNewUrl() {
  return new Promise((resolve) => {
    console.log('\n🔧 PRECISAMOS DA NOVA URL DO SEU TÚNEL:');
    console.log('1. Se você usar ngrok: Execute "ngrok http 3000" e copie a URL https://');
    console.log('2. Se você usar localtunnel: Execute "lt --port 3000" e copie a URL');
    console.log('3. Exemplo: https://abc123.ngrok.io\n');
    
    rl.question('Cole sua nova URL aqui: ', (url) => {
      resolve(url.trim());
    });
  });
}

async function fixWebhookAuto() {
  try {
    const botToken = '7269974181:AAHm9B98Gi5MIUc4YSlWrf5uvpSvlcN-wQM';
    
    // Tentar detectar ngrok automaticamente
    console.log('🔍 Tentando detectar ngrok automaticamente...');
    try {
      const ngrokApiResponse = await axios.get('http://localhost:4040/api/tunnels');
      const tunnels = ngrokApiResponse.data.tunnels;
      const httpsTunnel = tunnels.find(t => t.proto === 'https' && t.config.addr === 'http://localhost:3000');
      
      if (httpsTunnel) {
        const detectedUrl = httpsTunnel.public_url;
        console.log('✅ URL do ngrok detectada automaticamente:', detectedUrl);
        await configureWebhook(detectedUrl, botToken);
        rl.close();
        return;
      }
    } catch (error) {
      console.log('❌ Não foi possível detectar ngrok automaticamente');
    }
    
    // Se não conseguiu detectar, pedir para o usuário
    const newUrl = await getNewUrl();
    
    if (!newUrl || !newUrl.startsWith('http')) {
      console.log('❌ URL inválida! Deve começar com https://');
      rl.close();
      return;
    }
    
    await configureWebhook(newUrl, botToken);
    rl.close();
    
  } catch (error) {
    console.error('❌ Erro:', error.message);
    rl.close();
  }
}

async function configureWebhook(baseUrl, botToken) {
  try {
    const webhookUrl = `${baseUrl}/api/bot-webhook/webhook/${botToken}`;
    
    console.log('\n🔧 Reconfigurando webhook...');
    console.log('📍 Nova URL:', webhookUrl);
    
    // Testar se a URL responde primeiro
    console.log('🧪 Testando conectividade...');
    try {
      const testResponse = await axios.get(`${baseUrl}/api/bot-webhook/test`, {
        timeout: 10000,
        headers: {
          'ngrok-skip-browser-warning': 'true'
        }
      });
      console.log('✅ Servidor respondendo:', testResponse.data.message);
    } catch (error) {
      console.log('❌ Servidor não responde! Verifique se:');
      console.log('  - O backend está rodando (npm run dev)');
      console.log('  - O túnel está ativo (ngrok/localtunnel)');
      console.log('  - A URL está correta');
      return;
    }

    // Configurar webhook
    const response = await axios.post(`https://api.telegram.org/bot${botToken}/setWebhook`, {
      url: webhookUrl,
      allowed_updates: ['message', 'edited_message', 'callback_query'],
      drop_pending_updates: true
    });

    if (response.data.ok) {
      console.log('\n🎉 WEBHOOK RECONFIGURADO COM SUCESSO!');
      console.log('');
      console.log('🎯 TESTE AGORA:');
      console.log('   Envie /start para @leitoroddsbot');
      console.log('');
      console.log('📝 Sequência esperada:');
      console.log('   1. Você: /start');
      console.log('   2. Bot: eae');
      console.log('   3. (5 segundos depois)');
      console.log('   4. Bot: beleza');
      
    } else {
      console.log('❌ Erro ao configurar webhook:', response.data.description);
    }

  } catch (error) {
    console.log('❌ Erro ao reconfigurar webhook:', error.message);
  }
}

fixWebhookAuto(); 