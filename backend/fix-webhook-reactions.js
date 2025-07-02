const axios = require('axios');

// Script para reconfigurar webhook e garantir captura de reações
// Execute com: node fix-webhook-reactions.js

async function fixWebhookReactions() {
  console.log('🔧 RECONFIGURANDO WEBHOOK PARA CAPTURAR REAÇÕES...\n');

  // ⚠️ TOKEN DO BOT IDENTIFICADO NOS LOGS
  const BOT_TOKEN = '8026741731:AAFaKSjluX3HpMC1g1Ny-EWvb-i-XMyFy3s';
  
  console.log('🤖 Usando token do bot: @testeplataftelegrameasy5bot');

  try {
    // 1. Verificar informações atuais do webhook
    console.log('📋 1. Verificando configuração atual do webhook...');
    const infoResponse = await axios.get(`https://api.telegram.org/bot${BOT_TOKEN}/getWebhookInfo`);
    
    if (infoResponse.data.ok) {
      const info = infoResponse.data.result;
      console.log('📊 Webhook atual:', {
        url: info.url || 'NENHUM',
        allowedUpdates: info.allowed_updates?.length ? info.allowed_updates : 'TODOS',
        pendingUpdates: info.pending_update_count || 0,
        lastError: info.last_error_message || 'NENHUM'
      });
    }

    // 2. Remover webhook atual
    console.log('\n🗑️ 2. Removendo webhook atual...');
    const deleteResponse = await axios.post(`https://api.telegram.org/bot${BOT_TOKEN}/deleteWebhook`);
    
    if (deleteResponse.data.ok) {
      console.log('✅ Webhook removido com sucesso');
    } else {
      console.log('⚠️ Erro ao remover webhook:', deleteResponse.data.description);
    }

    // Aguardar um pouco
    await new Promise(resolve => setTimeout(resolve, 2000));

    // 3. Configurar novo webhook com TODOS os tipos de update
    console.log('\n🔧 3. Configurando novo webhook...');
    
    // Usar a URL do ngrok que já estava funcionando
    const webhookUrl = 'https://9f9f-2804-7f0-6803-7769-141b-7ede-57d2-eb9e.ngrok-free.app/api/bot-webhook/webhook/' + BOT_TOKEN;
    console.log('🌐 URL do webhook:', webhookUrl);
    
    const setupResponse = await axios.post(`https://api.telegram.org/bot${BOT_TOKEN}/setWebhook`, {
      url: webhookUrl,
      allowed_updates: [
        'message',
        'edited_message',
        'channel_post',
        'edited_channel_post',
        'callback_query',
        'inline_query',
        'chat_member',
        'my_chat_member',
        'chat_join_request',
        'message_reaction',        // ⭐ ESSENCIAL: Reações individuais
        'message_reaction_count'   // ⭐ ESSENCIAL: Contagem de reações
      ],
      drop_pending_updates: true
    });

    if (setupResponse.data.ok) {
      console.log('✅ Webhook configurado com sucesso!');
    } else {
      console.log('❌ Erro ao configurar webhook:', setupResponse.data.description);
      return;
    }

    // 4. Verificar nova configuração
    console.log('\n📋 4. Verificando nova configuração...');
    const newInfoResponse = await axios.get(`https://api.telegram.org/bot${BOT_TOKEN}/getWebhookInfo`);
    
    if (newInfoResponse.data.ok) {
      const newInfo = newInfoResponse.data.result;
      console.log('🎉 Nova configuração:', {
        url: newInfo.url,
        allowedUpdates: newInfo.allowed_updates,
        hasReactions: newInfo.allowed_updates?.includes('message_reaction'),
        hasReactionCount: newInfo.allowed_updates?.includes('message_reaction_count')
      });
    }

    // 5. Verificar se bot é admin nos canais
    console.log('\n👮 5. VERIFICAÇÕES IMPORTANTES:');
    console.log('✅ Webhook reconfigurado para capturar reações individuais');
    console.log('⚠️ IMPORTANTE: Para capturar reações de usuários, o bot deve ser ADMINISTRADOR do canal');
    console.log('⚠️ IMPORTANTE: As reações devem estar PÚBLICAS (não anônimas) no canal');
    console.log('⚠️ IMPORTANTE: Se for canal privado, o bot deve ter permissão "Ler mensagens"');
    
    console.log('\n📝 COMO TESTAR:');
    console.log('1. Adicione o bot como ADMIN no canal "Origem TESTE ENVIO MSG"');
    console.log('2. Configure reações como públicas no canal');
    console.log('3. Faça uma reação 👍 em uma mensagem do canal');
    console.log('4. Verifique os logs do backend para ver se chegou message_reaction');
    console.log('5. Se só chegar message_reaction_count, as reações estão anônimas');

    console.log('\n🎯 PRÓXIMOS PASSOS:');
    console.log('1. Vá ao canal "Origem TESTE ENVIO MSG"');
    console.log('2. Adicione @testeplataftelegrameasy5bot como administrador');
    console.log('3. Dê permissões: Ler mensagens, Gerenciar mensagens');
    console.log('4. Configure reações como públicas (não anônimas)');
    console.log('5. Teste reagindo a uma mensagem');

  } catch (error) {
    console.error('❌ Erro ao reconfigurar webhook:', error.message);
    
    if (error.response) {
      console.error('📊 Detalhes do erro:', {
        status: error.response.status,
        data: error.response.data
      });
    }
  }

  console.log('\n🏁 PROCESSO CONCLUÍDO!');
}

// Executar
fixWebhookReactions(); 