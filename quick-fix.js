const axios = require('axios');

async function quickFix() {
  console.log('🔧 CONFIGURADOR RÁPIDO DE WEBHOOK\n');
  
  // A URL que você deve substituir aqui:
  const novaUrl = 'COLE_SUA_URL_AQUI'; // ← MUDE ESTA LINHA
  
  if (novaUrl === 'COLE_SUA_URL_AQUI') {
    console.log('❌ VOCÊ PRECISA EDITAR O ARQUIVO!');
    console.log('');
    console.log('1️⃣ Abra o arquivo: quick-fix.js');
    console.log('2️⃣ Na linha 7, substitua COLE_SUA_URL_AQUI pela sua URL do ngrok');
    console.log('3️⃣ Exemplo: const novaUrl = "https://abc123.ngrok.io";');
    console.log('4️⃣ Salve o arquivo e execute novamente: node ../quick-fix.js');
    return;
  }
  
  const botToken = '7269974181:AAHm9B98Gi5MIUc4YSlWrf5uvpSvlcN-wQM';
  const webhookUrl = `${novaUrl}/api/bot-webhook/webhook/${botToken}`;
  
  try {
    console.log('🧪 Testando conectividade...');
    await axios.get(`${novaUrl}/api/bot-webhook/test`, {
      headers: { 'ngrok-skip-browser-warning': 'true' }
    });
    console.log('✅ Servidor respondendo!');
    
    console.log('🔧 Configurando webhook...');
    const response = await axios.post(`https://api.telegram.org/bot${botToken}/setWebhook`, {
      url: webhookUrl,
      allowed_updates: ['message', 'edited_message', 'callback_query'],
      drop_pending_updates: true
    });
    
    if (response.data.ok) {
      console.log('\n🎉 SUCESSO! WEBHOOK CONFIGURADO!');
      console.log('');
      console.log('🎯 TESTE AGORA: Envie /start para @leitoroddsbot');
      console.log('');
      console.log('Sequência esperada:');
      console.log('  Você: /start');
      console.log('  Bot: eae');
      console.log('  (5 segundos)');
      console.log('  Bot: beleza');
    } else {
      console.log('❌ Erro:', response.data.description);
    }
    
  } catch (error) {
    console.log('❌ Erro:', error.message);
    console.log('');
    console.log('💡 Verifique se:');
    console.log('  - O ngrok está rodando');
    console.log('  - O backend está rodando (npm run dev)');
    console.log('  - A URL está correta');
  }
}

quickFix(); 