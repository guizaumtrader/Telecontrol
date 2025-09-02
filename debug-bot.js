const { PrismaClient } = require('@prisma/client');
const axios = require('axios');

const prisma = new PrismaClient();

async function debugBot() {
  try {
    console.log('🔍 DIAGNÓSTICO DO BOT - Verificando configurações...\n');

    // 1. Verificar bots no banco
    console.log('1️⃣ VERIFICANDO BOTS NO BANCO DE DADOS:');
    const bots = await prisma.bot.findMany({
      include: {
        user: {
          select: { id: true, email: true }
        }
      }
    });

    if (bots.length === 0) {
      console.log('❌ Nenhum bot encontrado no banco de dados!');
      return;
    }

    console.log(`✅ Encontrados ${bots.length} bot(s):`);
    bots.forEach(bot => {
      console.log(`   - @${bot.username} (${bot.name}) - Status: ${bot.status} - Token: ${bot.token ? 'OK' : 'FALTANDO'}`);
    });

    // 2. Verificar fluxos ativos
    console.log('\n2️⃣ VERIFICANDO FLUXOS ATIVOS:');
    const flows = await prisma.flow.findMany({
      where: { isActive: true }
    });

    if (flows.length === 0) {
      console.log('❌ Nenhum fluxo ativo encontrado!');
      return;
    }

    console.log(`✅ Encontrados ${flows.length} fluxo(s) ativo(s):`);
    flows.forEach(flow => {
      console.log(`   - "${flow.name}" - Bots conectados: ${flow.selectedBots?.length || 0} - Nós: ${Array.isArray(flow.nodes) ? flow.nodes.length : 'N/A'}`);
      if (flow.selectedBots && flow.selectedBots.length > 0) {
        console.log(`     Bots IDs: [${flow.selectedBots.join(', ')}]`);
      }
    });

    // 3. Verificar se bots têm fluxos ativos
    console.log('\n3️⃣ VERIFICANDO CONEXÃO BOTS → FLUXOS:');
    for (const bot of bots) {
      const botFlows = flows.filter(flow => 
        flow.selectedBots && flow.selectedBots.includes(bot.id)
      );
      
      if (botFlows.length > 0) {
        console.log(`✅ Bot @${bot.username} tem ${botFlows.length} fluxo(s) ativo(s)`);
        botFlows.forEach(flow => {
          console.log(`   - Fluxo: "${flow.name}"`);
        });
      } else {
        console.log(`❌ Bot @${bot.username} não tem fluxos ativos conectados`);
      }
    }

    // 4. Verificar webhook de cada bot
    console.log('\n4️⃣ VERIFICANDO WEBHOOKS DOS BOTS:');
    for (const bot of bots) {
      if (!bot.token) {
        console.log(`❌ Bot @${bot.username} não tem token`);
        continue;
      }

      try {
        console.log(`🔍 Verificando webhook do bot @${bot.username}...`);
        const response = await axios.get(`https://api.telegram.org/bot${bot.token}/getWebhookInfo`);
        
        if (response.data.ok) {
          const info = response.data.result;
          console.log(`   URL: ${info.url || 'NÃO CONFIGURADO'}`);
          console.log(`   Pendentes: ${info.pending_update_count || 0}`);
          console.log(`   Último erro: ${info.last_error_message || 'Nenhum'}`);
          
          if (!info.url) {
            console.log(`   ❌ WEBHOOK NÃO CONFIGURADO para @${bot.username}`);
            
            // Configurar webhook automaticamente
            const baseUrl = process.env.WEBHOOK_BASE_URL || 'http://localhost:3000';
            const webhookUrl = `${baseUrl}/api/bot-webhook/webhook/${bot.token}`;
            
            console.log(`   🔧 Configurando webhook automaticamente: ${webhookUrl}`);
            
            const setWebhookResponse = await axios.post(`https://api.telegram.org/bot${bot.token}/setWebhook`, {
              url: webhookUrl,
              allowed_updates: [
                'message',
                'edited_message',
                'callback_query'
              ]
            });
            
            if (setWebhookResponse.data.ok) {
              console.log(`   ✅ Webhook configurado com sucesso!`);
              
              // Atualizar status no banco
              await prisma.bot.update({
                where: { id: bot.id },
                data: { 
                  status: 'ONLINE',
                  lastActivity: new Date(),
                  errorMessage: null
                }
              });
            } else {
              console.log(`   ❌ Erro ao configurar webhook: ${setWebhookResponse.data.description}`);
            }
          } else {
            console.log(`   ✅ Webhook já configurado`);
          }
        } else {
          console.log(`   ❌ Erro ao verificar webhook: ${response.data.description}`);
        }
      } catch (error) {
        console.log(`   ❌ Erro ao acessar API do Telegram: ${error.message}`);
      }
    }

    // 5. Testar fluxo específico
    console.log('\n5️⃣ TESTANDO ESTRUTURA DO FLUXO:');
    const activeFlow = flows[0]; // Pegar primeiro fluxo ativo
    if (activeFlow) {
      console.log(`🧪 Testando fluxo: "${activeFlow.name}"`);
      
      const nodes = Array.isArray(activeFlow.nodes) ? activeFlow.nodes : [];
      const connections = Array.isArray(activeFlow.connections) ? activeFlow.connections : [];
      
      console.log(`   Nós: ${nodes.length}`);
      console.log(`   Conexões: ${connections.length}`);
      
      if (nodes.length > 0) {
        console.log('   📋 Nós encontrados:');
        nodes.forEach((node, index) => {
          console.log(`     ${index + 1}. ${node.type} - ID: ${node.id} - Label: ${node.data?.label || 'N/A'}`);
          if (node.type === 'text') {
            console.log(`        Conteúdo: "${node.data?.content || 'VAZIO'}"`);
          }
        });
      }
      
      if (connections.length > 0) {
        console.log('   🔗 Conexões encontradas:');
        connections.forEach((conn, index) => {
          console.log(`     ${index + 1}. ${conn.from} → ${conn.to}`);
        });
      }
      
      // Encontrar nó inicial
      const nodesWithInput = new Set(connections.map(conn => conn.to));
      const startNode = nodes.find(node => !nodesWithInput.has(node.id));
      
      if (startNode) {
        console.log(`   🚀 Nó inicial encontrado: ${startNode.type} (ID: ${startNode.id})`);
      } else {
        console.log(`   ❌ Nenhum nó inicial encontrado! Verifique as conexões.`);
      }
    }

    // 6. Verificar variáveis de ambiente
    console.log('\n6️⃣ VERIFICANDO CONFIGURAÇÕES:');
    console.log(`   WEBHOOK_BASE_URL: ${process.env.WEBHOOK_BASE_URL || 'NÃO DEFINIDO (usando localhost)'}`);
    console.log(`   PORT: ${process.env.PORT || 3000}`);
    console.log(`   NODE_ENV: ${process.env.NODE_ENV || 'development'}`);

    console.log('\n✅ DIAGNÓSTICO CONCLUÍDO!');
    console.log('\n💡 PRÓXIMOS PASSOS:');
    console.log('1. Certifique-se de que pelo menos um bot tem webhook configurado');
    console.log('2. Certifique-se de que pelo menos um fluxo está ativo');
    console.log('3. Certifique-se de que o bot está conectado ao fluxo');
    console.log('4. Teste enviando /start para o bot');

  } catch (error) {
    console.error('❌ Erro no diagnóstico:', error);
  } finally {
    await prisma.$disconnect();
  }
}

debugBot(); 