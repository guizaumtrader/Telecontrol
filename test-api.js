const axios = require('axios');

async function testFlowsAPI() {
  console.log('🧪 TESTANDO API DE FLUXOS...\n');
  
  try {
    // 1. Teste básico da API
    console.log('1️⃣ Testando conexão com backend...');
    const healthCheck = await axios.get('http://localhost:3000/api/polling/status');
    console.log('✅ Backend está rodando:', healthCheck.data.success);
    
    // 2. Teste da rota de fluxos (sem autenticação)
    console.log('\n2️⃣ Testando rota de fluxos...');
    try {
      const flowsResponse = await axios.get('http://localhost:3000/api/flows');
      console.log('❌ Rota sem auth deveria dar erro 401');
    } catch (error) {
      if (error.response && error.response.status === 401) {
        console.log('✅ Rota protegida funcionando (erro 401 esperado)');
      } else {
        console.log('❌ Erro inesperado:', error.message);
      }
    }
    
    // 3. Teste com token falso
    console.log('\n3️⃣ Testando com token inválido...');
    try {
      const fakeTokenResponse = await axios.get('http://localhost:3000/api/flows', {
        headers: {
          'Authorization': 'Bearer token_falso'
        }
      });
      console.log('❌ Token falso deveria dar erro');
    } catch (error) {
      if (error.response && error.response.status === 401) {
        console.log('✅ Validação de token funcionando (erro 401 esperado)');
      } else {
        console.log('❌ Erro inesperado:', error.message);
      }
    }
    
    // 4. Simular criação de fluxo
    console.log('\n4️⃣ Simulando erro de salvamento...');
    try {
      const createResponse = await axios.post('http://localhost:3000/api/flows', {
        name: 'Teste',
        nodes: [],
        connections: [],
        selectedBots: [],
        triggers: []
      }, {
        headers: {
          'Authorization': 'Bearer token_falso',
          'Content-Type': 'application/json'
        }
      });
    } catch (error) {
      console.log('📋 ERRO CAPTURADO:');
      console.log('   Status:', error.response?.status);
      console.log('   Message:', error.response?.data?.error || error.message);
      console.log('   URL:', error.config?.url);
      console.log('   Method:', error.config?.method);
      
      if (error.response?.status === 401) {
        console.log('\n💡 DIAGNÓSTICO:');
        console.log('   ✓ API está funcionando');
        console.log('   ✓ Rota existe');
        console.log('   ❌ Problema: TOKEN DE AUTENTICAÇÃO');
        console.log('\n🔧 SOLUÇÃO:');
        console.log('   1. Verifique se você está logado no sistema');
        console.log('   2. Faça logout e login novamente');
        console.log('   3. Verifique o localStorage do navegador');
        console.log('   4. F12 → Application → Local Storage → token');
      }
    }
    
  } catch (error) {
    console.log('❌ ERRO GERAL:', error.message);
    if (error.code === 'ECONNREFUSED') {
      console.log('\n💡 DIAGNÓSTICO: Backend não está rodando');
      console.log('🔧 SOLUÇÃO: Execute "cd backend && npm run dev"');
    }
  }
}

testFlowsAPI(); 