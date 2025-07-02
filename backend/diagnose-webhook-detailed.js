const axios = require('axios');

// DIAGNÓSTICO AVANÇADO DE WEBHOOK - INTERAÇÕES DE CANAL
// Execute com: node diagnose-webhook-detailed.js

async function diagnoseWebhookDetailed() {
  console.log('🔍 DIAGNÓSTICO AVANÇADO DE WEBHOOK - INTERAÇÕES DE CANAL\n');

  // ⚠️ SUBSTITUA PELO TOKEN DO SEU BOT
  const BOT_TOKEN = 'SUBSTITUA_PELO_TOKEN_DO_BOT';
  
  if (BOT_TOKEN === 'SUBSTITUA_PELO_TOKEN_DO_BOT') {
    console.log('❌ ERRO: Você precisa substituir BOT_TOKEN pelo token real do seu bot!');
    console.log('📝 Abra o arquivo diagnose-webhook-detailed.js e edite a linha com BOT_TOKEN');
    return;
  }

  try {
    console.log('📋 1. VERIFICANDO CONFIGURAÇÃO ATUAL DO WEBHOOK...\n');
    
    const infoResponse = await axios.get(`https://api.telegram.org/bot${BOT_TOKEN}/getWebhookInfo`);
    
    if (infoResponse.data.ok) {
      const info = infoResponse.data.result;
      console.log('🔧 Configuração atual:', {
        url: info.url || 'NENHUM WEBHOOK',
        allowedUpdates: info.allowed_updates || 'TODOS OS TIPOS',
        pendingUpdates: info.pending_update_count || 0,
        lastError: info.last_error_message || 'NENHUM ERRO',
        hasReactionUpdates: info.allowed_updates?.includes('message_reaction') || 'NÃO ESPECIFICADO'
      });
    }

    console.log('\n📊 2. VERIFICANDO STATUS DO BOT...\n');
    
    const meResponse = await axios.get(`https://api.telegram.org/bot${BOT_TOKEN}/getMe`);
    if (meResponse.data.ok) {
      const botInfo = meResponse.data.result;
      console.log('🤖 Informações do bot:', {
        username: botInfo.username,
        nome: `${botInfo.first_name} ${botInfo.last_name || ''}`.trim(),
        canJoinGroups: botInfo.can_join_groups,
        canReadAllGroupMessages: botInfo.can_read_all_group_messages,
        supportsInlineQueries: botInfo.supports_inline_queries
      });
    }

    console.log('\n📢 3. ANÁLISE DOS TIPOS DE UPDATE PARA CANAIS...\n');
    
    console.log('🎯 TIPOS DE INTERAÇÃO EM CANAIS E SEUS UPDATES:');
    console.log('┌─────────────────────────────────────────────────────────────┐');
    console.log('│ TIPO DE INTERAÇÃO          │ UPDATE TYPE                    │');
    console.log('├─────────────────────────────────────────────────────────────┤');
    console.log('│ Post automático de canal   │ channel_post (sem "from")      │');
    console.log('│ Post de usuário em canal   │ channel_post (com "from")      │');
    console.log('│ Reação individual         │ message_reaction (com "user")   │');
    console.log('│ Contagem de reações       │ message_reaction_count         │');
    console.log('│ Usuário entra no canal    │ chat_member                    │');
    console.log('│ Usuário sai do canal      │ chat_member                    │');
    console.log('│ Solicitação de entrada    │ chat_join_request              │');
    console.log('└─────────────────────────────────────────────────────────────┘');

    console.log('\n🚨 4. PROBLEMAS COMUNS E SOLUÇÕES...\n');
    
    console.log('❌ PROBLEMA: Só recebo "channel_post" sem dados do usuário');
    console.log('   ✅ CAUSA: Posts automáticos de canal (não de usuários)');
    console.log('   📝 SOLUÇÃO: Normal - não deve capturar lead\n');

    console.log('❌ PROBLEMA: Não recebo "message_reaction" para reações');
    console.log('   🔍 POSSÍVEIS CAUSAS:');
    console.log('      1. Bot não é ADMINISTRADOR do canal');
    console.log('      2. Reações estão configuradas como ANÔNIMAS');
    console.log('      3. Canal tem configurações restritivas');
    console.log('      4. Webhook não foi configurado com "message_reaction"\n');

    console.log('❌ PROBLEMA: Não recebo dados de quem reagiu');
    console.log('   🔍 POSSÍVEIS CAUSAS:');
    console.log('      1. Reações ANÔNIMAS no canal (configuração do canal)');
    console.log('      2. Bot sem permissão "Ler mensagens"');
    console.log('      3. Usuários com privacidade restrita\n');

    console.log('📝 5. VERIFICAÇÕES OBRIGATÓRIAS...\n');
    
    console.log('✅ CHECKLIST - CONFIGURAÇÃO DO BOT NO CANAL:');
    console.log('   □ Bot adicionado como ADMINISTRADOR');
    console.log('   □ Bot tem permissão "Ler mensagens"');
    console.log('   □ Bot tem permissão "Gerenciar mensagens"');
    console.log('   □ Reações NÃO estão anônimas no canal');
    console.log('   □ Canal não é privado demais');
    
    console.log('\n🧪 6. TESTE RECOMENDADO...\n');
    
    console.log('📌 PARA TESTAR CAPTURA DE REAÇÕES:');
    console.log('   1. Adicione o bot como ADMIN no canal');
    console.log('   2. Vá em Configurações do Canal > Discussão');
    console.log('   3. Desabilite "Reações anônimas" se estiver ativa');
    console.log('   4. Poste uma mensagem no canal');
    console.log('   5. Reaja à mensagem com 👍');
    console.log('   6. Verifique logs do backend para ver se chegou "message_reaction"');
    
    console.log('\n💡 7. CONFIGURAÇÕES DO CANAL...\n');
    
    console.log('🔧 CONFIGURAÇÕES NECESSÁRIAS NO CANAL:');
    console.log('   • Tipo: Canal público ou privado');
    console.log('   • Reações: Públicas (não anônimas)');
    console.log('   • Bot: Administrador com permissões básicas');
    console.log('   • Histórico: Bot deve ver mensagens anteriores');

    console.log('\n🎯 8. COMANDOS PARA TESTAR WEBHOOK...\n');
    
    console.log('🧪 TESTE 1 - Verificar se webhook está recebendo:');
    console.log('   • Poste uma mensagem no canal');
    console.log('   • Deve aparecer "channel_post" nos logs');
    console.log('   • Se não aparecer, webhook não está funcionando');
    
    console.log('\n🧪 TESTE 2 - Verificar se bot é admin:');
    console.log('   • Tente adicionar/remover uma mensagem com o bot');
    console.log('   • Se der erro, bot não é admin');
    
    console.log('\n🧪 TESTE 3 - Verificar reações:');
    console.log('   • Reaja a uma mensagem');
    console.log('   • Deve aparecer "message_reaction" nos logs');
    console.log('   • Se só aparecer "message_reaction_count", reações são anônimas');

    console.log('\n📊 9. RECONFIGURAR WEBHOOK COM CONFIGURAÇÕES OTIMIZADAS...\n');
    
    // Reconfigurar webhook com configurações otimizadas
    const webhookUrl = 'http://localhost:3000/api/bot-webhook/webhook/' + BOT_TOKEN;
    
    console.log(`🔧 Reconfigurando webhook: ${webhookUrl}`);
    
    const setupResponse = await axios.post(`https://api.telegram.org/bot${BOT_TOKEN}/setWebhook`, {
      url: webhookUrl,
      allowed_updates: [
        'message',           // Mensagens privadas
        'edited_message',    // Mensagens editadas
        'channel_post',      // Posts de canal
        'edited_channel_post', // Posts editados
        'callback_query',    // Botões
        'inline_query',      // Queries inline
        'chat_member',       // Mudanças de membros
        'my_chat_member',    // Mudanças do bot
        'chat_join_request', // Solicitações de entrada
        'message_reaction',  // ⭐ REAÇÕES INDIVIDUAIS
        'message_reaction_count' // ⭐ CONTAGEM TOTAL
      ],
      drop_pending_updates: true,
      max_connections: 100  // Máximo de conexões simultâneas
    });

    if (setupResponse.data.ok) {
      console.log('✅ Webhook reconfigurado com configurações otimizadas!');
    } else {
      console.log('❌ Erro ao reconfigurar webhook:', setupResponse.data.description);
    }

    console.log('\n📋 10. VERIFICAÇÃO FINAL...\n');
    
    const finalInfoResponse = await axios.get(`https://api.telegram.org/bot${BOT_TOKEN}/getWebhookInfo`);
    
    if (finalInfoResponse.data.ok) {
      const finalInfo = finalInfoResponse.data.result;
      console.log('🎉 CONFIGURAÇÃO FINAL:');
      console.log('   URL:', finalInfo.url);
      console.log('   Updates permitidos:', finalInfo.allowed_updates);
      console.log('   Tem message_reaction:', finalInfo.allowed_updates?.includes('message_reaction') ? '✅' : '❌');
      console.log('   Updates pendentes:', finalInfo.pending_update_count || 0);
    }

    console.log('\n🏁 DIAGNÓSTICO CONCLUÍDO!\n');
    
    console.log('📝 PRÓXIMOS PASSOS:');
    console.log('   1. Verifique se o bot é ADMIN do canal');
    console.log('   2. Teste com uma reação e veja os logs');
    console.log('   3. Se continuar só recebendo "channel_post", o problema é configuração do canal');
    console.log('   4. Se receber "message_reaction_count" mas não "message_reaction", reações são anônimas');

  } catch (error) {
    console.error('❌ Erro no diagnóstico:', error.message);
    
    if (error.response) {
      console.error('📊 Detalhes do erro:', {
        status: error.response.status,
        data: error.response.data
      });
    }
  }
}

// Executar diagnóstico
diagnoseWebhookDetailed(); 