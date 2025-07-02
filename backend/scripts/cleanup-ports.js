#!/usr/bin/env node

const { exec } = require('child_process');
const { promisify } = require('util');
const execAsync = promisify(exec);

console.log('🧹 Iniciando limpeza de portas...');

async function cleanupPorts() {
  const ports = [3000, 3001, 5173]; // Portas comuns da aplicação
  
  for (const port of ports) {
    try {
      console.log(`🔍 Verificando porta ${port}...`);
      
      // Verificar se há processo usando a porta
      const { stdout } = await execAsync(`netstat -ano | findstr :${port}`);
      
      if (stdout.trim()) {
        console.log(`⚠️ Porta ${port} em uso:`);
        console.log(stdout);
        
        // Extrair PIDs dos processos
        const lines = stdout.trim().split('\n');
        const pids = new Set();
        
        lines.forEach(line => {
          const match = line.match(/\s+(\d+)\s*$/);
          if (match && match[1] !== '0') {
            pids.add(match[1]);
          }
        });
        
        // Tentar finalizar os processos
        for (const pid of pids) {
          try {
            await execAsync(`taskkill /f /pid ${pid}`);
            console.log(`✅ Processo ${pid} finalizado`);
          } catch (error) {
            console.log(`⚠️ Não foi possível finalizar processo ${pid}: ${error.message}`);
          }
        }
      } else {
        console.log(`✅ Porta ${port} disponível`);
      }
    } catch (error) {
      console.log(`✅ Porta ${port} disponível (${error.message})`);
    }
  }
  
  // Aguardar um momento para as portas serem liberadas
  console.log('⏳ Aguardando liberação das portas...');
  await new Promise(resolve => setTimeout(resolve, 2000));
  
  console.log('✅ Limpeza de portas concluída!');
}

// Função para verificar se todas as portas estão livres
async function verifyPorts() {
  console.log('\n🔍 Verificação final das portas:');
  
  for (const port of [3000, 3001, 5173]) {
    try {
      const { stdout } = await execAsync(`netstat -ano | findstr :${port}`);
      if (stdout.trim()) {
        console.log(`❌ Porta ${port} ainda em uso`);
      } else {
        console.log(`✅ Porta ${port} disponível`);
      }
    } catch (error) {
      console.log(`✅ Porta ${port} disponível`);
    }
  }
}

if (require.main === module) {
  cleanupPorts()
    .then(() => verifyPorts())
    .then(() => {
      console.log('\n🎉 Script de limpeza concluído com sucesso!');
      process.exit(0);
    })
    .catch((error) => {
      console.error('❌ Erro durante a limpeza:', error);
      process.exit(1);
    });
}

module.exports = { cleanupPorts, verifyPorts }; 