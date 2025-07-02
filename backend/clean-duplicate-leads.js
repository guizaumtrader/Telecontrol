const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

async function cleanDuplicateLeads() {
  console.log('🧹 Iniciando limpeza de leads duplicados...\n');
  
  try {
    // 1. Buscar todos os leads
    const allLeads = await prisma.lead.findMany({
      orderBy: { capturedAt: 'asc' }
    });
    
    console.log(`📊 Total de leads encontrados: ${allLeads.length}`);
    
    // 2. Agrupar por userId + telegramId + bot (extraído do sourceGroup)
    const leadsGrouped = {};
    
    allLeads.forEach(lead => {
      // Extrair bot do sourceGroup (formato: bot_BOTNAME_TYPE_...)
      const botMatch = lead.sourceGroup.match(/^bot_([^_]+)/);
      const botUsername = botMatch ? botMatch[1] : 'unknown';
      
      // Chave única: userId + telegramId + bot
      const key = `${lead.userId}_${lead.telegramId}_${botUsername}`;
      
      if (!leadsGrouped[key]) {
        leadsGrouped[key] = [];
      }
      
      leadsGrouped[key].push(lead);
    });
    
    console.log(`📊 Grupos únicos (userId + telegramId + bot): ${Object.keys(leadsGrouped).length}`);
    
    // 3. Identificar duplicatas
    let duplicatesFound = 0;
    let leadsToDelete = [];
    
    for (const [key, leads] of Object.entries(leadsGrouped)) {
      if (leads.length > 1) {
        duplicatesFound++;
        
        // Manter o primeiro lead (mais antigo) e marcar os outros para deleção
        const leadsToKeep = leads[0];
        const duplicates = leads.slice(1);
        
        console.log(`\n🔍 Duplicata encontrada:`);
        console.log(`   Usuário: ${leadsToKeep.firstName} ${leadsToKeep.lastName} (@${leadsToKeep.username || 'N/A'})`);
        console.log(`   Telegram ID: ${leadsToKeep.telegramId}`);
        console.log(`   Bot: ${key.split('_')[2]}`);
        console.log(`   Total de entradas: ${leads.length}`);
        console.log(`   Manter: ${leadsToKeep.capturedAt} (${leadsToKeep.sourceGroup})`);
        
        duplicates.forEach(duplicate => {
          console.log(`   Deletar: ${duplicate.capturedAt} (${duplicate.sourceGroup})`);
          leadsToDelete.push(duplicate.id);
        });
      }
    }
    
    console.log(`\n📊 Resumo:`);
    console.log(`   - Leads únicos: ${Object.keys(leadsGrouped).length - duplicatesFound}`);
    console.log(`   - Grupos com duplicatas: ${duplicatesFound}`);
    console.log(`   - Leads para deletar: ${leadsToDelete.length}`);
    
    if (leadsToDelete.length === 0) {
      console.log('\n✅ Nenhuma duplicata encontrada!');
      return;
    }
    
    // 4. Confirmar deleção
    console.log(`\n⚠️  Será deletado ${leadsToDelete.length} leads duplicados.`);
    console.log('Digite "confirmar" para prosseguir ou qualquer outra coisa para cancelar:');
    
    const readline = require('readline').createInterface({
      input: process.stdin,
      output: process.stdout
    });
    
    const answer = await new Promise((resolve) => {
      readline.question('> ', resolve);
    });
    
    readline.close();
    
    if (answer.toLowerCase() !== 'confirmar') {
      console.log('❌ Operação cancelada.');
      return;
    }
    
    // 5. Deletar leads duplicados
    console.log('\n🗑️  Deletando leads duplicados...');
    
    const deleteResult = await prisma.lead.deleteMany({
      where: {
        id: { in: leadsToDelete }
      }
    });
    
    console.log(`✅ ${deleteResult.count} leads duplicados deletados com sucesso!`);
    
    // 6. Verificar resultado final
    const finalCount = await prisma.lead.count();
    console.log(`📊 Total de leads após limpeza: ${finalCount}`);
    console.log(`📉 Leads removidos: ${allLeads.length - finalCount}`);
    
  } catch (error) {
    console.error('❌ Erro durante limpeza de duplicatas:', error);
  } finally {
    await prisma.$disconnect();
  }
}

// Executar se for chamado diretamente
if (require.main === module) {
  cleanDuplicateLeads();
}

module.exports = { cleanDuplicateLeads }; 