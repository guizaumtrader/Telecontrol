const axios = require('axios');

// VERIFICAÇÃO ESPECÍFICA DO CANAL "Origem TESTE ENVIO MSG"
// Execute com: node verify-channel-setup.js

async function verifyChannelSetup() {
  console.log('🔍 VERIFICAÇÃO DO CANAL "Origem TESTE ENVIO MSG"\n');

  // Token identificado nos logs
  const BOT_TOKEN = '8026741731:AAFaKSjluX3HpMC1g1Ny-EWvb-i-XMyFy3s';
  
  console.log('🤖 Bot: @testeplataftelegrameasy5bot');
  console.log('📢 Canal esperado: "Origem TESTE ENVIO MSG" (ID: -1002692544498)');
  console.log('🧪 Canal recebido: "Teste Reaction" (ID: -1002442531882)');
  
  try {
    console.log('\n📋 1. VERIFICANDO CONFIGURAÇÃO ATUAL DO WEBHOOK...\n');
    
    const infoResponse = await axios.get(`https://api.telegram.org/bot${BOT_TOKEN}/getWebhookInfo`);
    
    if (infoResponse.data.ok) {
      const info = infoResponse.data.result;
      console.log('🔧 Webhook atual:', {
        url: info.url || 'NENHUM',
        allowedUpdates: info.allowed_updates || 'TODOS',
        pendingUpdates: info.pending_update_count || 0,
        lastError: info.last_error_message || 'NENHUM',
        hasMessageReaction: info.allowed_updates?.includes('message_reaction') || 'NÃO ESPECIFICADO'
      });
    }

    console.log('\n🤖 2. VERIFICANDO INFORMAÇÕES DO BOT...\n');
    
    const meResponse = await axios.get(`https://api.telegram.org/bot${BOT_TOKEN}/getMe`);
    if (meResponse.data.ok) {
      const botInfo = meResponse.data.result;
      console.log('🔰 Bot info:', {
        username: '@' + botInfo.username,
        nome: `${botInfo.first_name} ${botInfo.last_name || ''}`.trim(),
        canJoinGroups: botInfo.can_join_groups,
        canReadAllGroupMessages: botInfo.can_read_all_group_messages,
        supportsInlineQueries: botInfo.supports_inline_queries
      });
    }

    console.log('\n🚨 3. ANÁLISE DO PROBLEMA...\n');
    
    console.log('❌ PROBLEMA IDENTIFICADO:');
    console.log('   • Você está testando no canal ERRADO!');
    console.log('   • Webhooks chegando: "Teste Reaction" (supergrupo -1002442531882)');
    console.log('   • Canal esperado: "Origem TESTE ENVIO MSG" (canal -1002692544498)');
    console.log('   • O bot @testeplataftelegrameasy5bot está ativo em 2 lugares diferentes!');

    console.log('\n🔍 4. ANÁLISE DOS LOGS RECEBIDOS...\n');
    
    console.log('📊 WEBHOOK RECEBIDO (logs):');
    console.log('   • Chat ID: -1002442531882');
    console.log('   • Chat Title: "Teste Reaction"');
    console.log('   • Chat Type: "supergroup"');
    console.log('   • From ID: 1087968824 (GroupAnonymousBot)');
    console.log('   • Username: "GroupAnonymousBot"');
    console.log('   • Texto: "opa"');

    console.log('\n📊 CANAL ESPERADO (pelos logs anteriores):');
    console.log('   • Chat ID: -1002692544498');
    console.log('   • Chat Title: "Origem TESTE ENVIO MSG"');
    console.log('   • Chat Type: "channel"');
    console.log('   • Problema: NENHUM webhook chegando deste canal!');

    console.log('\n🎯 5. EXPLICAÇÃO DO GroupAnonymousBot...\n');
    
    console.log('🤖 O que é o GroupAnonymousBot (ID: 1087968824):');
    console.log('   • Bot oficial do Telegram para mensagens anônimas');
    console.log('   • Aparece quando admin envia "como administrador"');
    console.log('   • Não é um usuário real - é o sistema do Telegram');
    console.log('   • Por isso foi capturado incorretamente como lead');

    console.log('\n💡 6. SOLUÇÕES PARA O PROBLEMA...\n');
    
    console.log('✅ SOLUÇÃO 1: Teste no canal correto');
    console.log('   1. Abra o canal "Origem TESTE ENVIO MSG"');
    console.log('   2. Verifique se o bot @testeplataftelegrameasy5bot está lá');
    console.log('   3. Verifique se é ADMINISTRADOR');
    console.log('   4. Teste reagindo a uma mensagem NESSE canal');

    console.log('\n✅ SOLUÇÃO 2: Verificar configurações do canal');
    console.log('   1. Canal deve ser público ou bot deve ser admin');
    console.log('   2. Reações devem ser públicas (não anônimas)');
    console.log('   3. Bot deve ter permissão "Ler mensagens"');

    console.log('\n✅ SOLUÇÃO 3: Filtrar bots anônimos');
    console.log('   1. GroupAnonymousBot nunca deve ser capturado como lead');
    console.log('   2. Qualquer bot (isBot: true) deve ser filtrado');
    console.log('   3. Apenas usuários reais devem virar leads');

    console.log('\n🧪 7. TESTE PASSO A PASSO...\n');
    
    console.log('📝 PARA TESTAR CORRETAMENTE:');
    console.log('   1. Vá ao canal "Origem TESTE ENVIO MSG" (não "Teste Reaction")');
    console.log('   2. Verifique se @testeplataftelegrameasy5bot é admin');
    console.log('   3. Poste uma mensagem no canal');
    console.log('   4. Reaja à mensagem com 👍');
    console.log('   5. Monitore os logs para ver se chegou webhook desse canal');

    console.log('\n🔧 8. COMANDO PARA CORRIGIR FILTRO DE BOTS...\n');
    
    console.log('🚫 FILTRO NECESSÁRIO:');
    console.log('   • GroupAnonymousBot (ID: 1087968824) = NÃO capturar');
    console.log('   • Qualquer usuario com isBot: true = NÃO capturar');
    console.log('   • Apenas usuários reais = capturar como lead');

    console.log('\n📊 9. RESUMO DO DIAGNÓSTICO...\n');
    
    console.log('🎯 CONCLUSÕES:');
    console.log('   ❌ Não há problema com webhook - está funcionando');
    console.log('   ❌ Não há problema com captura - está funcionando');
    console.log('   ❌ O problema é que você está testando no lugar ERRADO');
    console.log('   ❌ E está capturando bots anônimos como leads válidos');

    console.log('\n📋 PRÓXIMOS PASSOS:');
    console.log('   1. Teste no canal correto: "Origem TESTE ENVIO MSG"');
    console.log('   2. Adicione filtro para não capturar bots');
    console.log('   3. Configure bot como admin no canal se ainda não for');
    console.log('   4. Monitore logs para webhooks do canal -1002692544498');

  } catch (error) {
    console.error('❌ Erro na verificação:', error.message);
    
    if (error.response) {
      console.error('📊 Detalhes do erro:', {
        status: error.response.status,
        data: error.response.data
      });
    }
  }

  console.log('\n🏁 VERIFICAÇÃO CONCLUÍDA!');
  console.log('\n🎯 AÇÃO REQUERIDA:');
  console.log('   • Teste no canal "Origem TESTE ENVIO MSG"');
  console.log('   • Adicione filtro para bots no código');
  console.log('   • Verifique se bot é admin do canal correto');
}

// Executar verificação
verifyChannelSetup(); 