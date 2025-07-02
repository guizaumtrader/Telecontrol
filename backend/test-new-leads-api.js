const axios = require('axios');

const BASE_URL = 'http://localhost:3001';

// Simulação de autenticação - substitua pelo seu token válido
const AUTH_TOKEN = 'your_auth_token_here';

const headers = {
  'Authorization': `Bearer ${AUTH_TOKEN}`,
  'Content-Type': 'application/json'
};

async function testLeadsAPI() {
  console.log('🧪 Testando nova API de leads...\n');
  
  try {
    // 1. Testar GET /api/leads com formatação melhorada
    console.log('📋 1. Testando GET /api/leads...');
    const leadsResponse = await axios.get(`${BASE_URL}/api/leads`, { headers });
    
    console.log(`✅ Status: ${leadsResponse.status}`);
    console.log(`📊 Total de leads: ${leadsResponse.data.pagination?.total || 0}`);
    console.log(`📦 Source groups: ${leadsResponse.data.sourceGroups?.length || 0}`);
    
    if (leadsResponse.data.leads && leadsResponse.data.leads.length > 0) {
      const firstLead = leadsResponse.data.leads[0];
      console.log(`📝 Primeiro lead formatado:`);
      console.log(`   - Nome: ${firstLead.displayName}`);
      console.log(`   - Origem formatada: ${firstLead.formattedSource}`);
      console.log(`   - Origem raw: ${firstLead.sourceGroup}`);
    }
    
    if (leadsResponse.data.sourceGroups && leadsResponse.data.sourceGroups.length > 0) {
      console.log(`📊 Source groups formatados:`);
      leadsResponse.data.sourceGroups.slice(0, 3).forEach(group => {
        console.log(`   - ${group.displayName} (${group.count} leads)`);
      });
    }
    
    console.log('\n');
    
    // 2. Testar GET /api/leads/by-source/:sourceGroup
    if (leadsResponse.data.sourceGroups && leadsResponse.data.sourceGroups.length > 0) {
      const firstSource = leadsResponse.data.sourceGroups[0];
      console.log(`📋 2. Testando GET /api/leads/by-source/${firstSource.name}...`);
      
      try {
        const bySourceResponse = await axios.get(
          `${BASE_URL}/api/leads/by-source/${encodeURIComponent(firstSource.name)}`, 
          { headers }
        );
        
        console.log(`✅ Status: ${bySourceResponse.status}`);
        console.log(`📊 Leads da origem: ${bySourceResponse.data.count}`);
        console.log(`📝 Origem: ${bySourceResponse.data.sourceGroup}`);
        
        if (bySourceResponse.data.leads.length > 0) {
          console.log(`👤 Primeiro lead da origem: ${bySourceResponse.data.leads[0].displayName}`);
        }
      } catch (error) {
        console.log(`❌ Erro ao buscar por origem: ${error.response?.status} - ${error.response?.data?.error}`);
      }
    }
    
    console.log('\n');
    
    // 3. Testar DELETE /api/leads/bulk (sem realmente deletar)
    console.log('📋 3. Testando DELETE /api/leads/bulk (simulação)...');
    
    // Simular erro de validação enviando array vazio
    try {
      const bulkDeleteResponse = await axios.delete(`${BASE_URL}/api/leads/bulk`, {
        headers,
        data: { leadIds: [] }
      });
    } catch (error) {
      if (error.response?.status === 400) {
        console.log(`✅ Validação funcionando: ${error.response.data.error}`);
      } else {
        console.log(`❌ Erro inesperado: ${error.response?.status} - ${error.response?.data?.error}`);
      }
    }
    
    console.log('\n');
    
    // 4. Testar filtro por sourceGroup
    if (leadsResponse.data.sourceGroups && leadsResponse.data.sourceGroups.length > 0) {
      const firstSource = leadsResponse.data.sourceGroups[0];
      console.log(`📋 4. Testando filtro por sourceGroup: ${firstSource.displayName}...`);
      
      try {
        const filteredResponse = await axios.get(
          `${BASE_URL}/api/leads?sourceGroup=${encodeURIComponent(firstSource.name)}`, 
          { headers }
        );
        
        console.log(`✅ Status: ${filteredResponse.status}`);
        console.log(`📊 Leads filtrados: ${filteredResponse.data.leads.length}`);
        console.log(`📦 Todas origens iguais: ${filteredResponse.data.leads.every(lead => lead.sourceGroup === firstSource.name)}`);
        
      } catch (error) {
        console.log(`❌ Erro ao filtrar: ${error.response?.status} - ${error.response?.data?.error}`);
      }
    }
    
    console.log('\n✅ Testes concluídos!');
    
  } catch (error) {
    console.error('❌ Erro durante testes:', error.message);
    
    if (error.response?.status === 401) {
      console.log('\n💡 Dica: Atualize o AUTH_TOKEN no script com um token válido.');
      console.log('Você pode obter um token fazendo login na aplicação e pegando do localStorage.');
    }
  }
}

// Função para testar sem autenticação (endpoints públicos se existirem)
async function testPublicEndpoints() {
  console.log('🧪 Testando endpoints sem autenticação...\n');
  
  try {
    // Testar se servidor está rodando
    const healthResponse = await axios.get(`${BASE_URL}/`);
    console.log(`✅ Servidor respondendo: ${healthResponse.status}`);
  } catch (error) {
    console.log(`❌ Servidor não responde em ${BASE_URL}`);
    console.log('💡 Certifique-se de que o servidor backend está rodando com "npm start"');
  }
}

// Executar testes
async function runTests() {
  await testPublicEndpoints();
  console.log('\n' + '='.repeat(50) + '\n');
  await testLeadsAPI();
}

if (require.main === module) {
  runTests();
}

module.exports = { testLeadsAPI, testPublicEndpoints }; 