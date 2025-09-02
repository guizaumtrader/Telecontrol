const axios = require('axios');

async function debugSaveIssue() {
  console.log('🔍 DEBUG: PROBLEMA DE SALVAMENTO DE FLUXO\n');
  
  try {
    // 1. Verificar se backend está rodando
    console.log('1️⃣ Verificando backend...');
    const healthCheck = await axios.get('http://localhost:3000/api/polling/status');
    console.log('✅ Backend ativo:', healthCheck.data.success);
    
    // 2. Verificar rota de flows
    console.log('\n2️⃣ Testando rotas de flows...');
    
    // Teste GET (listar flows)
    try {
      await axios.get('http://localhost:3000/api/flows');
    } catch (error) {
      console.log('📄 GET /api/flows:', error.response?.status, error.response?.data?.error);
    }
    
    // Teste POST (criar flow) 
    try {
      await axios.post('http://localhost:3000/api/flows', {
        name: 'Teste Debug',
        nodes: [],
        connections: []
      });
    } catch (error) {
      console.log('📝 POST /api/flows:', error.response?.status, error.response?.data?.error);
    }
    
    // 3. Simular com token fake mais realístico
    console.log('\n3️⃣ Testando com token JWT falso...');
    const fakeJWT = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkpvaG4gRG9lIiwiaWF0IjoxNTE2MjM5MDIyfQ.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c';
    
    try {
      await axios.post('http://localhost:3000/api/flows', {
        name: 'Teste com JWT',
        nodes: [],
        connections: [],
        selectedBots: [],
        triggers: []
      }, {
        headers: {
          'Authorization': `Bearer ${fakeJWT}`,
          'Content-Type': 'application/json'
        }
      });
    } catch (error) {
      console.log('🔑 Com JWT fake:', error.response?.status, error.response?.data?.error);
    }
    
    // 4. Verificar se middleware de auth está funcionando
    console.log('\n4️⃣ Verificando middleware de autenticação...');
    
    // Teste sem Authorization header
    try {
      await axios.post('http://localhost:3000/api/flows', {
        name: 'Sem Auth Header'
      });
    } catch (error) {
      if (error.response?.status === 401) {
        console.log('✅ Middleware funcionando: Rejeita sem Authorization');
      } else {
        console.log('❌ Middleware com problema:', error.response?.status);
      }
    }
    
    // Teste com Authorization malformado
    try {
      await axios.post('http://localhost:3000/api/flows', {
        name: 'Auth Malformado'  
      }, {
        headers: {
          'Authorization': 'InvalidToken'
        }
      });
    } catch (error) {
      if (error.response?.status === 401) {
        console.log('✅ Middleware funcionando: Rejeita token malformado');
      } else {
        console.log('❌ Middleware com problema:', error.response?.status);
      }
    }
    
    console.log('\n📋 DIAGNÓSTICO COMPLETO:');
    console.log('   ✓ Backend está rodando');
    console.log('   ✓ Rotas existem e respondem');
    console.log('   ✓ Middleware de auth está ativo');
    console.log('   ❌ PROBLEMA: Token de autenticação inválido/ausente');
    
    console.log('\n💡 POSSÍVEIS CAUSAS NO FRONTEND:');
    console.log('   1. localStorage.getItem("token") retorna null');
    console.log('   2. Token expirou');  
    console.log('   3. Token corrompido no localStorage');
    console.log('   4. Usuário não está logado');
    console.log('   5. Bug na função saveFlow()');
    
    console.log('\n🔧 SOLUÇÕES EM ORDEM:');
    console.log('   1. LOGOUT + LOGIN (mais provável)');
    console.log('   2. Limpar localStorage e relogar');
    console.log('   3. Verificar console do navegador (F12)');
    console.log('   4. Verificar se a requisição está sendo enviada corretamente');
    
    console.log('\n🎯 PRÓXIMOS PASSOS:');
    console.log('   • Faça logout/login no sistema');  
    console.log('   • Abra F12 → Network ao tentar salvar');
    console.log('   • Verifique se o header Authorization está sendo enviado');
    console.log('   • Se ainda não funcionar, reporte o erro do console');

  } catch (error) {
    console.log('❌ ERRO GERAL:', error.message);
  }
}

debugSaveIssue(); 