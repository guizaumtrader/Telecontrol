const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

// SCRIPT PARA LIMPAR LEADS DE BOTS CAPTURADOS INCORRETAMENTE
// Execute com: node clean-bot-leads.js

async function cleanBotLeads() {
  console.log('🧹 LIMPANDO LEADS DE BOTS CAPTURADOS INCORRETAMENTE...\n');

  try {
    // IDs de bots conhecidos que não devem ser leads
    const botIdsToRemove = [
      '1087968824', // GroupAnonymousBot
      '136817688',  // Channel_Bot
      '777000',     // Telegram
      '429000',     // Telegram Bot
    ];

    // Usernames de bots que não devem ser leads
    const botUsernamesToRemove = [
      'GroupAnonymousBot',
      'Channel_Bot',
      'telegram',
      'TelegramBot'
    ];

    console.log('🔍 1. BUSCANDO LEADS DE BOTS PARA REMOVER...\n');

    // Buscar leads por ID
    const leadsByIds = await prisma.lead.findMany({
      where: {
        telegramId: {
          in: botIdsToRemove
        }
      }
    });

    // Buscar leads por username
    const leadsByUsernames = await prisma.lead.findMany({
      where: {
        username: {
          in: botUsernamesToRemove
        }
      }
    });

    // Combinar resultados únicos
    const allBotLeads = [...leadsByIds, ...leadsByUsernames].filter((lead, index, arr) => 
      arr.findIndex(l => l.id === lead.id) === index
    );

    if (allBotLeads.length === 0) {
      console.log('✅ Nenhum lead de bot encontrado para remover.');
      return;
    }

    console.log(`🚨 Encontrados ${allBotLeads.length} leads de bots para remover:\n`);

    allBotLeads.forEach((lead, index) => {
      console.log(`${index + 1}. ID: ${lead.id.slice(-8)} | Telegram ID: ${lead.telegramId} | Username: @${lead.username || 'N/A'} | Nome: ${lead.firstName || 'N/A'} | Origem: ${lead.sourceGroup}`);
    });

    console.log('\n🗑️ 2. REMOVENDO LEADS DE BOTS...\n');

    // Remover leads
    for (const lead of allBotLeads) {
      console.log(`🗑️ Removendo lead: ${lead.telegramId} (@${lead.username || 'sem username'})`);
      
      await prisma.lead.delete({
        where: { id: lead.id }
      });
      
      console.log(`✅ Lead ${lead.id.slice(-8)} removido com sucesso`);
    }

    console.log(`\n✅ ${allBotLeads.length} leads de bots removidos com sucesso!`);

    console.log('\n📊 3. VERIFICANDO LEADS RESTANTES...\n');

    const remainingLeads = await prisma.lead.findMany({
      orderBy: { capturedAt: 'desc' },
      take: 10
    });

    if (remainingLeads.length === 0) {
      console.log('📭 Nenhum lead restante no banco.');
    } else {
      console.log(`📋 ${remainingLeads.length} leads restantes (últimos 10):\n`);
      
      remainingLeads.forEach((lead, index) => {
        console.log(`${index + 1}. ${lead.telegramId} | @${lead.username || 'N/A'} | ${lead.firstName || 'N/A'} ${lead.lastName || ''} | ${lead.sourceGroup}`);
      });
    }

    console.log('\n🎯 4. RESUMO DA LIMPEZA...\n');
    console.log(`✅ Leads de bots removidos: ${allBotLeads.length}`);
    console.log(`📋 Total de leads restantes: ${remainingLeads.length}`);
    console.log('🔧 Sistema agora filtra bots automaticamente');
    console.log('🧪 Próximo teste deve ser no canal correto: "Origem TESTE ENVIO MSG"');

  } catch (error) {
    console.error('❌ Erro ao limpar leads de bots:', error);
  } finally {
    await prisma.$disconnect();
  }
}

// Executar limpeza
cleanBotLeads(); 