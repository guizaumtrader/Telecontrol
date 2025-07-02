const { TelegramClient } = require('telegram');
const { StringSession } = require('telegram/sessions');
const { NewMessage, Raw } = require('telegram/events');
const input = require('input');
const crypto = require('crypto');
const { Api } = require("telegram/tl");
const Long = require("long");
const { PrismaClient } = require('@prisma/client');
const fs = require('fs');
const path = require('path');
const { CustomFile } = require('telegram/tl/custom/file');

const prisma = new PrismaClient();

class TelegramService {
  constructor() {
    // VALIDAÇÃO ROBUSTA DAS CONFIGURAÇÕES DA API
    const rawApiId = process.env.TELEGRAM_API_ID;
    const rawApiHash = process.env.TELEGRAM_API_HASH;
    
    // Validar e converter apiId com verificação rigorosa
    this.apiId = this.validateAndParseApiId(rawApiId);
    this.apiHash = this.validateApiHash(rawApiHash);
    
    this.encryptionKey = process.env.SESSION_ENCRYPTION_KEY;
    this.clients = new Map(); // Store active client sessions
    this.authCallbacks = new Map(); // Store authentication callbacks
    this.activeMonitoring = new Map(); // Store active monitoring sessions
    this.messageMapping = new Map(); // Map original message IDs to cloned message IDs
    this.reconnectionInProgress = false; // Added for new handleConnectionError logic
    this.cleanupInterval = null; // Para limpeza automática
    
    // NOVA ARQUITETURA: Circuit Breaker e Rate Limiting
    this.connectionStates = new Map(); // Estado de conexão por sessão
    this.circuitBreakers = new Map(); // Circuit breakers por sessão
    this.reconnectionQueue = new Map(); // Fila de reconexões pendentes
    this.healthChecks = new Map(); // Health checks ativos
    
    // Validação final das configurações
    this.validateConfiguration();
    
    // Inicializar limpeza automática a cada 5 minutos
    this.initializeCleanup();
    
    // NOVA FUNCIONALIDADE: Inicializar sistema de health check
    this.initializeHealthChecks();
  }

  // NOVA FUNCIONALIDADE: Validação robusta do API ID
  validateAndParseApiId(rawApiId) {
    if (!rawApiId) {
      console.error('❌ TELEGRAM_API_ID não está definido no arquivo .env');
      return 0;
    }
    
    // Remover espaços em branco e caracteres inválidos
    const cleanApiId = String(rawApiId).trim();
    
    // Verificar se é um número válido
    if (!/^\d+$/.test(cleanApiId)) {
      console.error(`❌ TELEGRAM_API_ID deve ser um número válido. Valor recebido: "${cleanApiId}"`);
      return 0;
    }
    
    const parsedId = parseInt(cleanApiId, 10);
    
    // Verificar se o parsing foi bem-sucedido e se é um número válido
    if (isNaN(parsedId) || parsedId <= 0) {
      console.error(`❌ TELEGRAM_API_ID inválido após parsing. Valor original: "${rawApiId}", Valor parsed: ${parsedId}`);
      return 0;
    }
    
    console.log(`✅ TELEGRAM_API_ID validado com sucesso: ${parsedId}`);
    return parsedId;
  }

  // NOVA FUNCIONALIDADE: Validação robusta do API Hash
  validateApiHash(rawApiHash) {
    if (!rawApiHash) {
      console.error('❌ TELEGRAM_API_HASH não está definido no arquivo .env');
      return '';
    }
    
    const cleanApiHash = String(rawApiHash).trim();
    
    // Verificar formato básico do hash (deve ser uma string hexadecimal de 32 caracteres)
    if (!/^[a-fA-F0-9]{32}$/.test(cleanApiHash)) {
      console.warn(`⚠️ TELEGRAM_API_HASH pode ter formato inválido. Esperado: 32 caracteres hexadecimais. Recebido: "${cleanApiHash}"`);
    }
    
    console.log(`✅ TELEGRAM_API_HASH validado com sucesso (${cleanApiHash.length} caracteres)`);
    return cleanApiHash;
  }

  // NOVA FUNCIONALIDADE: Validação final da configuração
  validateConfiguration() {
    const errors = [];
    const isDevelopment = process.env.NODE_ENV === 'development';
    
    if (!this.apiId || this.apiId === 0) {
      errors.push('TELEGRAM_API_ID é obrigatório e deve ser um número válido');
    }
    
    if (!this.apiHash || this.apiHash === '') {
      errors.push('TELEGRAM_API_HASH é obrigatório');
    }
    
    if (!this.encryptionKey) {
      errors.push('SESSION_ENCRYPTION_KEY é obrigatório');
    }
    
    if (errors.length > 0) {
      if (isDevelopment) {
        console.warn('⚠️ AVISO DE CONFIGURAÇÃO DESENVOLVIMENTO:');
        errors.forEach(error => console.warn(`   - ${error}`));
        console.warn('⚠️ Funcionamento do Telegram será limitado até configurar corretamente');
        console.warn('⚠️ Sistema de autenticação funcionará normalmente');
        console.log('🔧 Modo desenvolvimento: continuando sem configuração completa do Telegram...');
      } else {
        console.error('❌ ERRO DE CONFIGURAÇÃO:');
        errors.forEach(error => console.error(`   - ${error}`));
        console.error('❌ Por favor, verifique seu arquivo .env');
        throw new Error('Configuração do Telegram inválida. Verifique o arquivo .env');
      }
    } else {
      console.log('✅ Configuração do TelegramService validada com sucesso');
    }
  }

  // NOVA FUNCIONALIDADE: Sistema de Health Check e Circuit Breaker
  initializeHealthChecks() {
    // Health check a cada 5 minutos (reduzido de 2 minutos)
    setInterval(async () => {
      try {
        await this.performHealthChecks();
      } catch (error) {
        console.error('❌ Erro no health check:', error);
      }
    }, 5 * 60 * 1000); // Aumentado para 5 minutos
    
    console.log('🔍 Sistema de health check inicializado (5 min)');
  }

  // NOVA FUNCIONALIDADE: Verificar saúde das conexões
  async performHealthChecks() {
    console.log(`🔍 Iniciando health check de ${this.activeMonitoring.size} monitoramentos ativos`);
    
    for (const [sessionKey, monitoring] of this.activeMonitoring.entries()) {
      try {
        const circuitBreaker = this.getCircuitBreaker(sessionKey);
        
        // Se circuit breaker está aberto, pular
        if (circuitBreaker.state === 'OPEN') {
          console.log(`🔒 Circuit breaker aberto para ${sessionKey}, pulando health check`);
          continue;
        }
        
        // Verificar se há atividade recente
        const lastActivity = monitoring.lastActivity || new Date(0);
        const timeSinceActivity = Date.now() - lastActivity.getTime();
        
        // Se sem atividade por mais de 20 minutos (aumentado de 10), verificar conexão
        if (timeSinceActivity > 20 * 60 * 1000) {
          console.log(`🔍 Verificando conexão inativa: ${sessionKey} (${Math.round(timeSinceActivity / 60000)} min sem atividade)`);
          await this.performConnectionHealthCheck(sessionKey, monitoring);
        } else {
          console.log(`✅ ${sessionKey} ativo (${Math.round(timeSinceActivity / 60000)} min atrás)`);
        }
      } catch (error) {
        console.warn(`⚠️ Health check falhou para ${sessionKey}:`, error.message);
        this.recordCircuitBreakerFailure(sessionKey, error);
      }
      
      // Pequeno delay entre checks para evitar sobrecarga
      await new Promise(resolve => setTimeout(resolve, 1000));
    }
    
    console.log(`🔍 Health check concluído`);
  }

  // NOVA FUNCIONALIDADE: Health check específico de conexão
  async performConnectionHealthCheck(sessionKey, monitoring) {
    try {
      const client = monitoring.client;
      if (!client || !client._sender) {
        throw new Error('Cliente não inicializado');
      }
      
      // VERIFICAÇÃO ADICIONAL: Cliente está realmente conectado
      if (!client.connected) {
        console.log(`⚠️ Cliente ${sessionKey} não está conectado, pulando health check`);
        return;
      }
      
      // OPERAÇÃO MAIS SIMPLES: Usar help.GetNearestDc ao invés de GetConfig
      // para evitar problemas com DCs
      const result = await Promise.race([
        client.invoke(new Api.help.GetNearestDc()),
        new Promise((_, reject) => 
          setTimeout(() => reject(new Error('Health check timeout')), 8000)
        )
      ]);
      
      // Atualizar última atividade se sucesso
      monitoring.lastActivity = new Date();
      this.recordCircuitBreakerSuccess(sessionKey);
      
      console.log(`✅ Health check OK para ${sessionKey} (DC: ${result?.nearestDc || 'unknown'})`);
    } catch (error) {
      // FILTRAR ERROS NÃO CRÍTICOS
      if (error.message === 'Health check timeout' ||
          error.message === 'TIMEOUT' ||
          error.message.includes('Connection timeout') ||
          error.message.includes('Cannot find the DC')) {
        
        console.log(`⏰ Health check timeout para ${sessionKey} (não crítico)`);
        // Não registrar como falha se for apenas timeout
        return;
      }
      
      console.warn(`❌ Health check falhou para ${sessionKey}:`, error.message);
      this.recordCircuitBreakerFailure(sessionKey, error);
      
      // Se falhou com erro crítico, tentar reconectar de forma controlada
      if (error.message.includes('AUTH_KEY_INVALID') ||
          error.message.includes('SESSION_EXPIRED') ||
          error.message.includes('CONNECTION_DEVICE_ERROR')) {
        await this.scheduleControlledReconnection(sessionKey, monitoring);
      }
    }
  }

  // NOVA FUNCIONALIDADE: Circuit Breaker por sessão
  getCircuitBreaker(sessionKey) {
    if (!this.circuitBreakers.has(sessionKey)) {
      this.circuitBreakers.set(sessionKey, {
        state: 'CLOSED', // CLOSED, OPEN, HALF_OPEN
        failures: 0,
        lastFailure: null,
        threshold: 5, // Máximo de falhas antes de abrir
        timeout: 5 * 60 * 1000, // 5 minutos para tentar novamente
        nextAttempt: null
      });
    }
    return this.circuitBreakers.get(sessionKey);
  }

  // NOVA FUNCIONALIDADE: Registrar falha no circuit breaker
  recordCircuitBreakerFailure(sessionKey, error) {
    const breaker = this.getCircuitBreaker(sessionKey);
    breaker.failures++;
    breaker.lastFailure = error;
    
    if (breaker.failures >= breaker.threshold && breaker.state === 'CLOSED') {
      breaker.state = 'OPEN';
      breaker.nextAttempt = Date.now() + breaker.timeout;
      console.warn(`🔒 Circuit breaker ABERTO para ${sessionKey} (${breaker.failures} falhas)`);
    }
  }

  // NOVA FUNCIONALIDADE: Registrar sucesso no circuit breaker
  recordCircuitBreakerSuccess(sessionKey) {
    const breaker = this.getCircuitBreaker(sessionKey);
    breaker.failures = 0;
    breaker.lastFailure = null;
    
    if (breaker.state === 'HALF_OPEN') {
      breaker.state = 'CLOSED';
      console.log(`✅ Circuit breaker FECHADO para ${sessionKey}`);
    }
  }

  // NOVA FUNCIONALIDADE: Reconexão controlada e sem spam
  async scheduleControlledReconnection(sessionKey, monitoring) {
    // Verificar se já há reconexão em andamento
    if (this.reconnectionQueue.has(sessionKey)) {
      console.log(`⏳ Reconexão já agendada para ${sessionKey}`);
      return;
    }
    
    const breaker = this.getCircuitBreaker(sessionKey);
    
    // Se circuit breaker está aberto, verificar se é hora de tentar
    if (breaker.state === 'OPEN') {
      if (Date.now() < breaker.nextAttempt) {
        console.log(`🔒 Circuit breaker ainda aberto para ${sessionKey}, aguardando...`);
        return;
      }
      breaker.state = 'HALF_OPEN';
      console.log(`🔄 Circuit breaker MEIO-ABERTO para ${sessionKey}, tentando reconectar...`);
    }
    
    // Agendar reconexão
    this.reconnectionQueue.set(sessionKey, {
      scheduled: Date.now(),
      attempts: 0,
      maxAttempts: 3
    });
    
    // Executar reconexão após delay exponencial
    const delay = Math.min(1000 * Math.pow(2, breaker.failures), 30000); // Max 30s
    setTimeout(async () => {
      await this.executeControlledReconnection(sessionKey, monitoring);
    }, delay);
  }

  // NOVA FUNCIONALIDADE: Executar reconexão de forma controlada
  async executeControlledReconnection(sessionKey, monitoring) {
    const queueItem = this.reconnectionQueue.get(sessionKey);
    if (!queueItem) return;
    
    try {
      console.log(`🔄 Iniciando reconexão controlada para ${sessionKey} (tentativa ${queueItem.attempts + 1})`);
      
      // Desconectar cliente atual de forma segura
      if (monitoring.client) {
        try {
          await monitoring.client.disconnect();
        } catch (e) {
          console.log('ℹ️ Erro ao desconectar cliente antigo (esperado)');
        }
      }
      
      // Criar novo cliente com configurações robustas
      const newClient = await this.createRobustMonitoringClient(monitoring.sessionData);
      monitoring.client = newClient;
      monitoring.lastActivity = new Date();
      
      // Reconfigurar handlers se necessário
      if (monitoring.originalHandlers) {
        for (const handler of monitoring.originalHandlers) {
          newClient.addEventHandler(handler.callback, handler.event);
        }
      }
      
      this.recordCircuitBreakerSuccess(sessionKey);
      console.log(`✅ Reconexão controlada bem-sucedida para ${sessionKey}`);
      
    } catch (error) {
      console.error(`❌ Falha na reconexão controlada para ${sessionKey}:`, error.message);
      this.recordCircuitBreakerFailure(sessionKey, error);
      
      queueItem.attempts++;
      if (queueItem.attempts < queueItem.maxAttempts) {
        // Reagendar com delay maior
        setTimeout(async () => {
          await this.executeControlledReconnection(sessionKey, monitoring);
        }, 5000 * queueItem.attempts);
      } else {
        console.error(`💀 Máximo de tentativas de reconexão atingido para ${sessionKey}`);
        // Parar monitoramento desta regra
        const ruleId = parseInt(sessionKey.split('_')[1]);
        if (ruleId) {
          await this.stopCloneMonitoring(ruleId);
        }
      }
    } finally {
      this.reconnectionQueue.delete(sessionKey);
    }
  }

  // Inicializar limpeza automática
  initializeCleanup() {
    // Limpar intervalo anterior se existir
    if (this.cleanupInterval) {
      clearInterval(this.cleanupInterval);
    }
    
    // Configurar limpeza a cada 5 minutos
    this.cleanupInterval = setInterval(async () => {
      try {
        await this.cleanOrphanedMonitoring();
      } catch (error) {
        console.error('❌ Erro na limpeza automática:', error);
      }
    }, 5 * 60 * 1000); // 5 minutos
    
    console.log('🧹 Limpeza automática de monitoramentos órfãos inicializada (5 min)');
  }

  // Utility function to safely convert to BigInt
  toBigInt(value) {
    if (typeof value === 'bigint') return value;
    if (typeof value === 'string') return BigInt(value);
    if (typeof value === 'number') return BigInt(value);
    if (value && typeof value.toString === 'function') return BigInt(value.toString());
    return BigInt(0);
  }

  // Encrypt session data
  encryptSessionData(sessionString) {
    try {
      // Criar uma chave de 32 bytes e um IV de 16 bytes
      const key = crypto.scryptSync(this.encryptionKey, 'salt', 32);
      const iv = crypto.randomBytes(16);
      
      // Criar cipher usando createCipheriv (método moderno)
      const cipher = crypto.createCipheriv('aes-256-cbc', key, iv);
      let encrypted = cipher.update(sessionString, 'utf8', 'hex');
      encrypted += cipher.final('hex');
      
      // Concatenar IV e texto cifrado para armazenar juntos
      return iv.toString('hex') + ':' + encrypted;
    } catch (error) {
      console.error('Encryption error:', error);
      throw new Error('Falha ao criptografar dados da sessão');
    }
  }

  // Decrypt session data
  decryptSessionData(encryptedData) {
    try {
      // Verificar se encryptedData é válido
      if (!encryptedData) {
        throw new Error('Dados de sessão não fornecidos');
      }

      // Se não for string, converter para string
      if (typeof encryptedData !== 'string') {
        console.warn('⚠️ sessionData não é string, tentando converter:', typeof encryptedData);
        
        // Se for um objeto, tentar extrair a string
        if (typeof encryptedData === 'object') {
          // Se for um Buffer, converter para string
          if (Buffer.isBuffer(encryptedData)) {
            encryptedData = encryptedData.toString('utf8');
          } else if (encryptedData.sessionString) {
            // Se for um objeto com sessionString
            encryptedData = encryptedData.sessionString;
          } else {
            // Tentar JSON.stringify como último recurso
            encryptedData = JSON.stringify(encryptedData);
          }
        } else {
          // Converter para string
          encryptedData = String(encryptedData);
        }
      }

      // Verificar se agora é uma string válida
      if (typeof encryptedData !== 'string' || encryptedData.length === 0) {
        throw new Error('Dados de sessão inválidos após conversão');
      }

      // Se a string não contém ':', pode ser dados não criptografados (sessionString direta)
      if (!encryptedData.includes(':')) {
        console.log('🔓 Dados da sessão parecem não estar criptografados, retornando diretamente');
        return encryptedData;
      }

      // Separar IV e texto cifrado
      const parts = encryptedData.split(':');
      if (parts.length !== 2) {
        // Se não estiver no formato esperado, tente o método antigo como fallback
        try {
          const decipher = crypto.createDecipher('aes-256-cbc', this.encryptionKey);
          let decrypted = decipher.update(encryptedData, 'hex', 'utf8');
          decrypted += decipher.final('utf8');
          return decrypted;
        } catch (oldError) {
          console.warn('⚠️ Falha no método antigo de descriptografia:', oldError.message);
          // Como último recurso, retornar os dados originais se parecerem uma sessionString válida
          if (encryptedData.length > 50 && encryptedData.match(/^[A-Za-z0-9+/=]+$/)) {
            console.log('🔓 Retornando dados como sessionString não criptografada');
            return encryptedData;
          }
          throw new Error('Formato de dados criptografados inválido');
        }
      }
      
      const iv = Buffer.from(parts[0], 'hex');
      const encrypted = parts[1];
      
      // Criar a mesma chave usada para criptografia
      const key = crypto.scryptSync(this.encryptionKey, 'salt', 32);
      
      // Criar decipher
      const decipher = crypto.createDecipheriv('aes-256-cbc', key, iv);
      let decrypted = decipher.update(encrypted, 'hex', 'utf8');
      decrypted += decipher.final('utf8');
      
      return decrypted;
    } catch (error) {
      console.error('Decryption error:', error);
      console.error('Tipo de encryptedData:', typeof encryptedData);
      console.error('Valor de encryptedData:', encryptedData);
      throw new Error('Falha ao descriptografar dados da sessão');
    }
  }

  // Start connection process
  async startConnection(phoneNumber, sessionId) {
    try {
      console.log(`Starting connection for ${phoneNumber}, session: ${sessionId}`);
      
      // Create session object
      const stringSession = new StringSession('');
      
      // Create Telegram client with improved settings for authentication
      const client = new TelegramClient(
        stringSession,
        this.apiId,
        this.apiHash,
        { 
          connectionRetries: 5, // Increased retries
          requestRetries: 3,
          retryDelay: 2000, // Longer delay between retries
          timeout: 20000, // Increased timeout
          autoReconnect: false, // Disable auto-reconnect for auth clients
          useWSS: false, // Use TCP for better stability during auth
          floodSleepThreshold: 60,
          deviceModel: 'Desktop',
          systemVersion: 'Windows 10',
          appVersion: '1.0.0',
          langCode: 'en',
          systemLangCode: 'en-US',
          testMode: false // Ensure we're not in test mode
        }
      );
      
      // Connect with retry logic for nonce hash errors
      let connected = false;
      let lastError = null;
      
      for (let attempt = 1; attempt <= 3; attempt++) {
        try {
          console.log(`Connection attempt ${attempt}/3`);
          await client.connect();
          connected = true;
          console.log('Connection successful');
          break;
        } catch (connectError) {
          console.log(`Connection attempt ${attempt} failed:`, connectError.message);
          lastError = connectError;
          
          // If it's a nonce hash error, wait longer before retry
          if (connectError.message.includes('invalid new nonce hash')) {
            console.log('Nonce hash error detected, waiting before retry...');
            await new Promise(resolve => setTimeout(resolve, 5000 * attempt));
          } else {
            await new Promise(resolve => setTimeout(resolve, 2000 * attempt));
          }
          
          // Disconnect before retry
          try {
            await client.disconnect();
          } catch (e) {
            // Ignore disconnect errors
          }
        }
      }
      
      if (!connected) {
        throw lastError || new Error('Failed to connect after all attempts');
      }
      
      // Send verification code using InvokeWithoutUpdates
      try {
        const result = await client.invoke(
          new Api.InvokeWithoutUpdates({
            query: new Api.auth.SendCode({
              phoneNumber: phoneNumber,
              apiId: this.apiId,
              apiHash: this.apiHash,
              settings: new Api.CodeSettings({
                allowFlashcall: false,
                currentNumber: true,
                allowAppHash: true,
              })
            })
          })
        );
        
        const phoneCodeHash = result.phoneCodeHash;
        console.log('Code sent successfully, hash:', phoneCodeHash);
        
        // Store the client temporarily
        this.clients.set(sessionId, {
          client,
          phoneNumber,
          phoneCodeHash
        });
        
        return {
          success: true,
          needsCode: true,
          phoneCodeHash
        };
      } catch (codeError) {
        console.error('Error sending Telegram code:', codeError);
        await client.disconnect();
        throw new Error(`Erro ao enviar código: ${codeError.message}`);
      }
    } catch (error) {
      console.error('Telegram connection error:', error);
      throw new Error(`Falha ao conectar ao Telegram: ${error.message}`);
    }
  }

  // Verify authentication code and handle 2FA
  async verifyCode(sessionId, code, password = null) {
    try {
      const session = this.clients.get(sessionId);
      
      if (!session) {
        throw new Error('Sessão não encontrada ou expirada');
      }
      
      const { client, phoneNumber, phoneCodeHash } = session;
      
      console.log(`Verifying code ${code} for ${phoneNumber}`);
      
      try {
        // Use InvokeWithoutUpdates for authentication
        await client.invoke(
          new Api.InvokeWithoutUpdates({
            query: new Api.auth.SignIn({
              phoneNumber: phoneNumber,
              phoneCodeHash: phoneCodeHash,
              phoneCode: code
            })
          })
        );
        
        console.log('Authentication successful');
        
        // Get user info
        const me = await client.invoke(
          new Api.InvokeWithoutUpdates({
            query: new Api.users.GetUsers({
              id: [new Api.InputUserSelf()]
            })
          })
        );
        
        const user = me[0];
        console.log('Got user info:', user);
        
        // Save session
        const sessionString = client.session.save();
        const encryptedSession = this.encryptSessionData(sessionString);
        
        // Disconnect auth client
        await client.disconnect();
        
        // Clean up temporary client
        this.clients.delete(sessionId);
        
        return {
          success: true,
          sessionData: encryptedSession,
          user: {
            id: user.id.toString(),
            firstName: user.firstName || '',
            lastName: user.lastName || '',
            username: user.username || ''
          }
        };
      } catch (error) {
        console.error('Authentication error:', error);
        
        // Check if 2FA is required - handle both className and errorMessage
        const needs2FA = error.className === 'SessionPasswordNeededError' || 
                        error.errorMessage === 'SESSION_PASSWORD_NEEDED' ||
                        (error.message && error.message.includes('SESSION_PASSWORD_NEEDED'));
        
        if (needs2FA) {
          if (!password) {
            return {
              success: false,
              needsPassword: true,
              error: 'Senha 2FA necessária'
            };
          }
          
          // Handle 2FA with GramJS native SRP implementation
          try {
            console.log('Processing 2FA authentication...');
            
            // Get password configuration from Telegram
            const passwordInfo = await client.invoke(
              new Api.InvokeWithoutUpdates({
                query: new Api.account.GetPassword()
              })
            );
            
            console.log('Got password info, using GramJS SRP implementation...');
            
            // Use GramJS's native password computation
            const { computeCheck } = require('telegram/Password');
            
            // Compute the password check using GramJS helper
            const passwordCheck = await computeCheck(passwordInfo, password);
            
            console.log('Password check computed successfully');
            
            // Check password using the computed SRP
            await client.invoke(
              new Api.InvokeWithoutUpdates({
                query: new Api.auth.CheckPassword({
                  password: passwordCheck
                })
              })
            );
            
            console.log('2FA authentication successful');
            
            // Get user info after 2FA
            const me = await client.invoke(
              new Api.InvokeWithoutUpdates({
                query: new Api.users.GetUsers({
                  id: [new Api.InputUserSelf()]
                })
              })
            );
            
            const user = me[0];
            
            // Save session
            const sessionString = client.session.save();
            const encryptedSession = this.encryptSessionData(sessionString);
            
            // Disconnect auth client
            await client.disconnect();
            
            // Clean up temporary client
            this.clients.delete(sessionId);
            
            return {
              success: true,
              sessionData: encryptedSession,
              user: {
                id: user.id.toString(),
                firstName: user.firstName || '',
                lastName: user.lastName || '',
                username: user.username || ''
              }
            };
          } catch (passwordError) {
            console.error('2FA error:', passwordError);
            
            // Check if password is incorrect
            if (passwordError.errorMessage === 'PASSWORD_HASH_INVALID') {
              return {
                success: false,
                needsPassword: true,
                error: 'Senha 2FA incorreta. Tente novamente.'
              };
            }
            
            return {
              success: false,
              needsPassword: true,
              error: `Erro na autenticação 2FA: ${passwordError.message}`
            };
          }
        }
        
        throw error;
      }
    } catch (error) {
      console.error('Code verification error:', error);
      
      // Check if 2FA is required at outer level too
      const needs2FA = error.className === 'SessionPasswordNeededError' || 
                      error.errorMessage === 'SESSION_PASSWORD_NEEDED' ||
                      (error.message && error.message.includes('SESSION_PASSWORD_NEEDED'));
      
      if (needs2FA) {
        return {
          success: false,
          needsPassword: true,
          error: 'Senha 2FA necessária'
        };
      }
      
      throw new Error(`Falha ao verificar código: ${error.message}`);
    }
  }

  // Get a connected client for operations (no updates)
  async getClient(sessionData) {
    try {
      const sessionString = this.decryptSessionData(sessionData);
      const stringSession = new StringSession(sessionString);
      
      const client = new TelegramClient(
        stringSession,
        this.apiId,
        this.apiHash,
        { 
          connectionRetries: 3,
          requestRetries: 3,
          retryDelay: 1000,
          timeout: 10000,
          autoReconnect: false, // Disable for one-time operations
          useWSS: false,
          floodSleepThreshold: 60
        }
      );
      
      await client.connect();
      return client;
    } catch (error) {
      console.error('Get client error:', error);
      throw new Error(`Falha ao conectar cliente: ${error.message}`);
    }
  }

  // Get a persistent monitoring client (with updates)
  async getMonitoringClient(sessionData) {
    try {
      const sessionString = this.decryptSessionData(sessionData);
      const stringSession = new StringSession(sessionString);
      
      const client = new TelegramClient(
        stringSession,
        this.apiId,
        this.apiHash,
        { 
          connectionRetries: 15, // Increased retries
          requestRetries: 8,
          retryDelay: 2000, // Reasonable delay between retries
          timeout: 60000, // Increased timeout to 60 seconds
          autoReconnect: true, // Enable for monitoring clients
          useWSS: false, // Use TCP for better stability - WSS can cause timeouts
          floodSleepThreshold: 60,
          maxConcurrentDownloads: 1, // Limit for monitoring
          deviceModel: 'EasyTelegram-Monitor',
          systemVersion: 'Windows 10',
          appVersion: '1.0.0',
          langCode: 'pt',
          systemLangCode: 'pt-BR',
          // CORREÇÃO CRÍTICA: Configurações anti-timeout
          updatesTimeout: 30, // Timeout para updates em segundos
          keepAliveTimeout: 300, // Keep alive a cada 5 minutos
          networkTimeout: 120, // Timeout de rede em segundos
          // Configurações de reconexão inteligente
          reconnectionRetries: 10,
          reconnectionDelay: 5000,
          pingInterval: 60000, // Ping a cada minuto
          // Configurações de performance para evitar timeouts
          downloadWorkers: 1,
          uploadWorkers: 1,
          takeoutWorkers: 1
        }
      );
      
      // CORREÇÃO CRÍTICA: Configurar handlers de erro antes de conectar
      client.setLogLevel('warn'); // Reduzir verbosidade dos logs
      
      // Handler específico para timeouts
      client.addEventHandler(async (event) => {
        if (event.className === 'UpdatesTooLong' || 
            (event.error && event.error.message === 'TIMEOUT')) {
          console.log('⏰ Timeout em updates detectado - resetando estado...');
          
          // Reseta o estado de updates sem desconectar
          try {
            await client.invoke(new Api.updates.GetState());
          } catch (stateError) {
            console.log('ℹ️ Falha ao resetar estado de updates (normal)');
          }
          
          return; // Não propagar o erro
        }
      });
      
      await client.connect();
      
      // CORREÇÃO CRÍTICA: Configurar o cliente para ignorar certos tipos de timeout
      if (client._sender) {
        const originalSendMethod = client._sender.send.bind(client._sender);
        client._sender.send = async function(request, ordered = false) {
          try {
            return await originalSendMethod(request, ordered);
          } catch (error) {
            if (error.message === 'TIMEOUT' && request.className === 'GetDifference') {
              console.log('⏰ Timeout em GetDifference ignorado (normal durante reconexão)');
              return null; // Retorna null em vez de propagar o erro
            }
            throw error;
          }
        };
      }
      
      return client;
    } catch (error) {
      console.error('Get monitoring client error:', error);
      throw new Error(`Falha ao conectar cliente de monitoramento: ${error.message}`);
    }
  }

  // Get groups/channels from session
  async getGroupsAndChannels(sessionData) {
    const client = await this.getClient(sessionData);
    
    try {
      const allResults = [];
      let offsetDate = 0;
      let offsetId = 0;
      let offsetPeer = new Api.InputPeerEmpty();
      let hasMore = true;
      
      // Buscar todos os grupos/canais através de paginação
      while (hasMore) {
        try {
          // Use InvokeWithoutUpdates for this operation
          const dialogs = await client.invoke(
            new Api.InvokeWithoutUpdates({
              query: new Api.messages.GetDialogs({
                offsetDate: offsetDate,
                offsetId: offsetId,
                offsetPeer: offsetPeer,
                limit: 100, // Aumentado para 100 por página para eficiência
                hash: this.toBigInt(0)
              })
            })
          );
          
          // Se não há chats, pare o loop
          if (!dialogs.chats || dialogs.chats.length === 0) {
            hasMore = false;
            break;
          }
          
          // Processar chats desta página
          for (const chat of dialogs.chats) {
            try {
              const isChannel = chat.className === 'Channel';
              const isGroup = isChannel && chat.megagroup;
              const isBasicGroup = chat.className === 'Chat';
              
              // Determinar tipo correto
              let chatType = 'chat';
              if (isChannel) {
                chatType = isGroup ? 'supergroup' : 'channel';
              } else if (isBasicGroup) {
                chatType = 'group';
              }
              
              // Verificar permissões - APENAS incluir se for admin ou criador
              const isCreator = chat.creator === true;
              
              // Verificar direitos de admin de forma mais detalhada
              let hasAdminRights = false;
              if (isChannel) {
                // Para canais e supergrupos
                hasAdminRights = chat.adminRights !== undefined && chat.adminRights !== null;
                
                // Verificar se tem pelo menos um direito de admin
                if (hasAdminRights && chat.adminRights) {
                  const adminRights = chat.adminRights;
                  hasAdminRights = adminRights.changeInfo || 
                                  adminRights.postMessages || 
                                  adminRights.editMessages || 
                                  adminRights.deleteMessages || 
                                  adminRights.banUsers || 
                                  adminRights.inviteUsers || 
                                  adminRights.addAdmins ||
                                  adminRights.manageCall ||
                                  adminRights.other;
                }
              } else if (isBasicGroup) {
                // Para grupos básicos, verifica se é criador ou admin
                hasAdminRights = isCreator || chat.admin === true;
              }
              
              const isAdmin = isCreator || hasAdminRights;
              const hasLeft = chat.left === true;
              
              // Log para debug de TODOS os grupos
              console.log(`📊 ${chat.title}: Creator=${isCreator}, AdminRights=${!!chat.adminRights}, Admin=${isAdmin}, Left=${hasLeft}, Type=${chatType}`);
              
              // FILTRO RESTRITO: Só incluir se for admin/criador E não tiver saído
              if (isAdmin && !hasLeft) {
                const result = {
                  id: chat.id.toString(),
                  title: chat.title || 'Sem título',
                  type: chatType,
                  membersCount: chat.participantsCount || 0,
                  creator: isCreator,
                  admin: isAdmin,
                  left: hasLeft,
                  adminRights: chat.adminRights || null,
                  username: chat.username || null
                };
                
                allResults.push(result);
                console.log(`✅ INCLUÍDO: ${result.title} (${result.type}) - Creator: ${isCreator}, Admin: ${isAdmin}`);
              } else {
                console.log(`❌ EXCLUÍDO: ${chat.title} - Motivo: Admin=${isAdmin}, Left=${hasLeft}`);
              }
            } catch (chatError) {
              console.warn(`⚠️ Erro ao processar chat ${chat.id}:`, chatError.message);
              continue;
            }
          }
          
          // Se retornou menos que o limite, não há mais páginas
          if (dialogs.chats.length < 100) {
            hasMore = false;
          } else {
            // Configurar offset para próxima página
            const lastDialog = dialogs.dialogs[dialogs.dialogs.length - 1];
            if (lastDialog) {
              offsetDate = lastDialog.topMessage;
              offsetId = lastDialog.topMessage;
              offsetPeer = lastDialog.peer;
            } else {
              hasMore = false;
            }
          }
        } catch (pageError) {
          console.warn('Erro ao buscar página de grupos:', pageError);
          hasMore = false; // Para evitar loop infinito em caso de erro
        }
      }
      
      console.log(`✅ Total de grupos/canais carregados: ${allResults.length}`);
      return allResults;
    } finally {
      await client.disconnect();
    }
  }

  // Get channel entity with proper access hash
  async getChannelEntity(client, channelId) {
    try {
      let offsetDate = 0;
      let offsetId = 0;
      let offsetPeer = new Api.InputPeerEmpty();
      let hasMore = true;
      
      // Buscar em todos os diálogos através de paginação
      while (hasMore) {
        try {
          const dialogs = await client.invoke(
            new Api.InvokeWithoutUpdates({
              query: new Api.messages.GetDialogs({
                offsetDate: offsetDate,
                offsetId: offsetId,
                offsetPeer: offsetPeer,
                limit: 100,
                hash: this.toBigInt(0)
              })
            })
          );

          // Se não há chats, pare o loop
          if (!dialogs.chats || dialogs.chats.length === 0) {
            hasMore = false;
            break;
          }

          // Find the channel in this page
          const channel = dialogs.chats.find(chat => 
            chat.id.toString() === channelId.toString()
          );

          if (channel && channel.accessHash) {
            return {
              channelId: this.toBigInt(channelId),
              accessHash: this.toBigInt(channel.accessHash)
            };
          }

          // Se retornou menos que o limite, não há mais páginas
          if (dialogs.chats.length < 100) {
            hasMore = false;
          } else {
            // Configurar offset para próxima página
            const lastDialog = dialogs.dialogs[dialogs.dialogs.length - 1];
            if (lastDialog) {
              offsetDate = lastDialog.topMessage;
              offsetId = lastDialog.topMessage;
              offsetPeer = lastDialog.peer;
            } else {
              hasMore = false;
            }
          }
        } catch (pageError) {
          console.warn('Erro ao buscar página na função getChannelEntity:', pageError);
          hasMore = false;
        }
      }

      // Se chegou aqui, o canal não foi encontrado
      throw new Error(`Canal ${channelId} não encontrado ou sem acesso`);
    } catch (error) {
      console.error('Error getting channel entity:', error);
      throw error;
    }
  }

  // Get last message from a group
  async getLastMessageFromGroup(sessionData, groupId) {
    const client = await this.getClient(sessionData);
    
    try {
      console.log(`Fetching last message from group: ${groupId}`);
      
      // Get channel entity with proper access hash
      const channelEntity = await this.getChannelEntity(client, groupId);
      
      // Get messages
      const messages = await client.invoke(
        new Api.InvokeWithoutUpdates({
          query: new Api.messages.GetHistory({
            peer: new Api.InputPeerChannel({
              channelId: channelEntity.channelId,
              accessHash: channelEntity.accessHash
            }),
            limit: 1,
            offsetId: 0,
            offsetDate: 0,
            addOffset: 0,
            maxId: 0,
            minId: 0,
            hash: this.toBigInt(0)
          })
        })
      );
      
      if (!messages.messages || messages.messages.length === 0) {
        console.log(`No messages found in group ${groupId}`);
        return null;
      }
      
      const messageText = messages.messages[0].message || '';
      console.log(`Last message found: ${messageText.substring(0, 50)}...`);
      return messageText;
    } finally {
      await client.disconnect();
    }
  }

  // Send message to a channel/group
  async sendMessage(sessionData, targetGroupId, message, media = null, sendOptions = {}) {
    if (!sessionData) {
      throw new Error('Session data é obrigatório');
    }

    // Create operational client for sending messages
    const client = await this.getClient(sessionData);

    try {
      // Get channel entity with proper BigInt handling
      const channelEntity = await this.getChannelEntity(client, targetGroupId);
      
      // Create peer input with BigInt values
      const peer = new Api.InputPeerChannel({
        channelId: channelEntity.channelId,
        accessHash: channelEntity.accessHash
      });

      // Generate random ID with proper BigInt conversion
      const randomId = this.toBigInt(Math.floor(Math.random() * 0x7FFFFFFF));

      // Send message using InvokeWithoutUpdates to avoid update loops
      const result = await client.invoke(
        new Api.InvokeWithoutUpdates({
          query: new Api.messages.SendMessage({
            peer: peer,
            message: message,
            randomId: randomId,
            noWebpage: false,
            silent: false,
            background: false,
            clearDraft: false
          })
        })
      );

      console.log('Mensagem enviada com sucesso!');
      
      // Extract message ID from result - handle different response formats
      let messageId = null;
      
      if (result.updates && result.updates.length > 0) {
        // Look for the message in updates
        for (const update of result.updates) {
          if (update.className === 'UpdateNewMessage' || update.className === 'UpdateNewChannelMessage') {
            messageId = update.message?.id;
            break;
          }
        }
      }
      
      // Fallback: look for message directly in result
      if (!messageId && result.id) {
        messageId = result.id;
      }
      
      // Fallback: look for message in result.message
      if (!messageId && result.message?.id) {
        messageId = result.message.id;
      }
      
      // Return result with extracted message ID
      return {
        ...result,
        messageId: messageId,
        success: true
      };

    } catch (error) {
      console.error('Error sending message:', error);
      throw error;
    }
    // Client connection will be managed by the monitoring system
    // No need to disconnect here to keep monitoring active
  }

  // Send direct message to a user (for campaigns)
  async sendDirectMessage(sessionData, userId, message, mediaPath = null) {
    if (!sessionData) {
      throw new Error('Session data é obrigatório');
    }

    if (!userId) {
      throw new Error('User ID é obrigatório');
    }

    // Create operational client for sending messages
    const client = await this.getClient(sessionData);

    try {
      console.log(`📤 Enviando mensagem direta para usuário ${userId}`);

      // Convert userId to proper BigInt if it's a string
      const userIdBigInt = this.toBigInt(userId);
      
      // Create user peer
      const peer = new Api.InputPeerUser({
        userId: userIdBigInt,
        accessHash: 0n // For users we often don't need access hash
      });

      // Generate random ID with proper BigInt conversion 
      const randomId = this.toBigInt(Math.floor(Math.random() * 0x7FFFFFFF));

      // Prepare message data
      const messageData = {
        peer: peer,
        message: message,
        randomId: randomId,
        noWebpage: false,
        silent: false,
        background: false,
        clearDraft: false
      };

      // If media is provided, handle it
      if (mediaPath) {
        try {
          const uploadedFile = await client.uploadFile({
            file: new CustomFile("media", fs.statSync(mediaPath).size, mediaPath),
            workers: 1,
          });

          messageData.media = new Api.InputMediaUploadedDocument({
            file: uploadedFile,
            mimeType: this.getMimeType(mediaPath),
            attributes: [
              new Api.DocumentAttributeFilename({ fileName: path.basename(mediaPath) })
            ]
          });
        } catch (mediaError) {
          console.warn(`⚠️ Erro no upload da mídia, enviando apenas texto:`, mediaError.message);
        }
      }

      // Send message using InvokeWithoutUpdates to avoid update loops
      const result = await client.invoke(
        new Api.InvokeWithoutUpdates({
          query: new Api.messages.SendMessage(messageData)
        })
      );

      console.log(`✅ Mensagem direta enviada com sucesso para usuário ${userId}`);
      
      // Extract message ID from result
      let messageId = null;
      
      if (result.updates && result.updates.length > 0) {
        for (const update of result.updates) {
          if (update.className === 'UpdateNewMessage') {
            messageId = update.message?.id;
            break;
          }
        }
      }
      
      if (!messageId && result.id) {
        messageId = result.id;
      }
      
      if (!messageId && result.message?.id) {
        messageId = result.message.id;
      }
      
      return {
        ...result,
        messageId: messageId,
        success: true,
        userId: userId
      };

    } catch (error) {
      console.error(`❌ Erro ao enviar mensagem direta para usuário ${userId}:`, error);
      
      // More specific error handling
      if (error.message.includes('USER_ID_INVALID')) {
        throw new Error(`ID de usuário inválido: ${userId}`);
      } else if (error.message.includes('PEER_ID_INVALID')) {
        throw new Error(`Não foi possível encontrar o usuário: ${userId}`);
      } else if (error.message.includes('USER_IS_BLOCKED')) {
        throw new Error(`Usuário ${userId} bloqueou mensagens`);
      } else if (error.message.includes('CHAT_WRITE_FORBIDDEN')) {
        throw new Error(`Não é possível enviar mensagens para o usuário ${userId}`);
      }
      
      throw error;
    }
  }

  // Helper method to get MIME type
  getMimeType(filePath) {
    const ext = path.extname(filePath).toLowerCase();
    const mimeTypes = {
      '.jpg': 'image/jpeg',
      '.jpeg': 'image/jpeg',
      '.png': 'image/png',
      '.gif': 'image/gif',
      '.mp4': 'video/mp4',
      '.avi': 'video/avi',
      '.mov': 'video/quicktime',
      '.pdf': 'application/pdf',
      '.doc': 'application/msword',
      '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      '.txt': 'text/plain'
    };
    return mimeTypes[ext] || 'application/octet-stream';
  }

  // Apply text substitutions with advanced features
  applySubstitutions(text, substitutions) {
    console.log(`\n🔧 ===== FUNÇÃO applySubstitutions INICIADA =====`);
    console.log(`📝 Texto de entrada: "${text}"`);
    console.log(`🔧 Substituições recebidas:`, substitutions);
    console.log(`🔧 Tipo de substituições:`, typeof substitutions);
    console.log(`🔧 É array?`, Array.isArray(substitutions));
    console.log(`🔧 Length:`, substitutions?.length);
    
    if (!substitutions || substitutions.length === 0) {
      console.log(`⚠️  Nenhuma substituição fornecida, retornando texto original`);
      console.log(`🔧 ===== FIM applySubstitutions =====\n`);
      return text;
    }

    let processedText = text;
    const now = new Date();
    
    // Add dynamic variables
    const variables = {
      '{{data}}': now.toLocaleDateString('pt-BR'),
      '{{hora}}': now.toLocaleTimeString('pt-BR'),
      '{{timestamp}}': now.getTime().toString(),
      '{{dia}}': now.getDate().toString().padStart(2, '0'),
      '{{mes}}': (now.getMonth() + 1).toString().padStart(2, '0'),
      '{{ano}}': now.getFullYear().toString()
    };

    console.log(`🕒 Aplicando variáveis dinâmicas:`, variables);
    
    // Apply dynamic variables first
    for (const [variable, value] of Object.entries(variables)) {
      const beforeReplace = processedText;
      const regex = new RegExp(variable.replace(/[{}]/g, '\\$&'), 'g');
      processedText = processedText.replace(regex, value);
      if (beforeReplace !== processedText) {
        console.log(`   ✅ ${variable} -> ${value}`);
      }
    }
    
    console.log(`📝 Texto após variáveis dinâmicas: "${processedText}"`);
    
    // Apply custom substitutions
    console.log(`🔄 Aplicando substituições customizadas...`);
    for (const [index, substitution] of substitutions.entries()) {
      console.log(`\n   --- Substituição ${index + 1} ---`);
      console.log(`   🔍 Find: "${substitution.find}"`);
      console.log(`   🔄 Replace: "${substitution.replace}"`);
      console.log(`   📝 useRegex: ${substitution.useRegex}`);
      console.log(`   📝 caseSensitive: ${substitution.caseSensitive}`);
      
      if (substitution.find && substitution.replace !== undefined) {
        try {
          const beforeSubstitution = processedText;
          
          if (substitution.useRegex) {
            // Para regex, usar as flags especificadas
            let flags = 'g';
            if (!substitution.caseSensitive) {
              flags += 'i';
            }
            console.log(`   🔧 Usando regex com flags: ${flags}`);
            const regex = new RegExp(substitution.find, flags);
            processedText = processedText.replace(regex, substitution.replace);
          } else {
            // Para texto simples, considerar case sensitivity
            let flags = 'g';
            if (!substitution.caseSensitive) {
              flags += 'i';
            }
            console.log(`   🔧 Usando texto simples com flags: ${flags}`);
            const searchPattern = substitution.find.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            console.log(`   🔧 Pattern escapado: "${searchPattern}"`);
            const regex = new RegExp(searchPattern, flags);
            processedText = processedText.replace(regex, substitution.replace);
          }
          
          if (beforeSubstitution !== processedText) {
            console.log(`   ✅ SUBSTITUIÇÕES APLICADAS COM SUCESSO!`);
            console.log(`   📝 Antes: "${beforeSubstitution}"`);
            console.log(`   📝 Depois: "${processedText}"`);
          } else {
            console.log(`   ⚠️  Nenhuma correspondência encontrada`);
          }
          
        } catch (error) {
          console.error(`   ❌ Erro na substituição ${index + 1}:`, error);
        }
      } else {
        console.log(`   ⚠️  Substituição inválida - find ou replace ausente`);
      }
    }

    console.log(`\n📝 Texto final da função: "${processedText}"`);
    console.log(`🔧 ===== FIM applySubstitutions =====\n`);
    return processedText;
  }

  // Check if message matches filters
  matchesFilters(message, filters) {
    console.log('\n🔬 ===== DEBUG DETALHADO DOS FILTROS =====');
    console.log('📋 Mensagem recebida:', {
      id: message.id,
      content: message.message || '[sem texto]',
      hasMedia: !!message.media,
      fromUserId: message.fromId?.userId
    });
    
    console.log('🔧 Filtros recebidos (tipo):', typeof filters);
    console.log('🔧 Filtros recebidos (valor):', filters);
    console.log('🔧 Filtros JSON:', JSON.stringify(filters, null, 2));
    
    if (!filters || Object.keys(filters).length === 0) {
      console.log('🔍 Nenhum filtro configurado, permitindo mensagem');
      console.log('🔬 ===== FIM DEBUG FILTROS =====\n');
      return true;
    }

    console.log('🔍 Aplicando filtros:', JSON.stringify(filters, null, 2));
    console.log('📋 Conteúdo da mensagem:', message.message || '[sem texto]');

    // Filter by media
    if (filters.requireMedia && !message.media) {
      console.log('❌ Filtro falhou: requireMedia = true, mas mensagem não tem mídia');
      console.log('🔬 ===== FIM DEBUG FILTROS =====\n');
      return false;
    }
    if (filters.requireText && !message.message) {
      console.log('❌ Filtro falhou: requireText = true, mas mensagem não tem texto');
      console.log('🔬 ===== FIM DEBUG FILTROS =====\n');
      return false;
    }
    if (filters.requireLinks && !(message.message && /https?:\/\//.test(message.message))) {
      console.log('❌ Filtro falhou: requireLinks = true, mas mensagem não tem links');
      console.log('🔬 ===== FIM DEBUG FILTROS =====\n');
      return false;
    }

    // Filter by keywords - DEBUG MUITO DETALHADO
    console.log('🔑 === VERIFICAÇÃO DE PALAVRAS-CHAVE OBRIGATÓRIAS ===');
    console.log('🔑 filters.keywords existe?', !!filters.keywords);
    console.log('🔑 filters.keywords tipo:', typeof filters.keywords);
    console.log('🔑 filters.keywords valor:', filters.keywords);
    console.log('🔑 filters.keywords é array?', Array.isArray(filters.keywords));
    console.log('🔑 filters.keywords length:', filters.keywords?.length);
    console.log('🔑 filters.keywordsMatchAny:', filters.keywordsMatchAny);
    
    if (filters.keywords && filters.keywords.length > 0) {
      const messageText = message.message || '';
      const isCaseSensitive = filters.keywordsCaseSensitive || false;
      const matchAny = filters.keywordsMatchAny || false;
      
      console.log('🔑 Verificando palavras-chave obrigatórias:');
      console.log('   - Palavras-chave:', filters.keywords);
      console.log('   - Case sensitive:', isCaseSensitive);
      console.log('   - Match ANY (qualquer uma):', matchAny);
      console.log('   - Texto da mensagem:', messageText);
      
      if (matchAny) {
        // Modo: capturar se contiver QUALQUER UMA das palavras-chave
        const hasAnyKeyword = filters.keywords.some(keyword => {
          if (isCaseSensitive) {
            const matches = messageText.includes(keyword);
            console.log(`   - "${keyword}" (case sensitive): ${matches ? '✅' : '❌'}`);
            return matches;
          } else {
            const matches = messageText.toLowerCase().includes(keyword.toLowerCase());
            console.log(`   - "${keyword}" (case insensitive): ${matches ? '✅' : '❌'}`);
            return matches;
          }
        });
        
        if (!hasAnyKeyword) {
          console.log('❌ Filtro falhou: nenhuma das palavras-chave foi encontrada (modo ANY)');
          console.log('🔬 ===== FIM DEBUG FILTROS =====\n');
          return false;
        } else {
          console.log('✅ Pelo menos uma palavra-chave encontrada (modo ANY)');
        }
      } else {
        // Modo: capturar apenas se contiver TODAS as palavras-chave
        const hasAllKeywords = filters.keywords.every(keyword => {
          if (isCaseSensitive) {
            const matches = messageText.includes(keyword);
            console.log(`   - "${keyword}" (case sensitive): ${matches ? '✅' : '❌'}`);
            return matches;
          } else {
            const matches = messageText.toLowerCase().includes(keyword.toLowerCase());
            console.log(`   - "${keyword}" (case insensitive): ${matches ? '✅' : '❌'}`);
            return matches;
          }
        });
        
        if (!hasAllKeywords) {
          console.log('❌ Filtro falhou: nem todas as palavras-chave foram encontradas (modo ALL)');
          console.log('🔬 ===== FIM DEBUG FILTROS =====\n');
          return false;
        } else {
          console.log('✅ Todas as palavras-chave encontradas (modo ALL)');
        }
      }
    } else {
      console.log('🔑 Nenhuma palavra-chave obrigatória configurada ou array vazio');
    }

    // Filter by blacklisted keywords
    if (filters.blacklistKeywords && filters.blacklistKeywords.length > 0) {
      const messageText = message.message || '';
      const isCaseSensitive = filters.blacklistCaseSensitive || false;
      
      console.log('🚫 Verificando palavras-chave bloqueadas:');
      console.log('   - Palavras bloqueadas:', filters.blacklistKeywords);
      console.log('   - Case sensitive:', isCaseSensitive);
      
      const hasBlacklistedKeyword = filters.blacklistKeywords.some(keyword => {
        if (isCaseSensitive) {
          const matches = messageText.includes(keyword);
          console.log(`   - "${keyword}" (case sensitive): ${matches ? '❌ BLOQUEADA' : '✅'}`);
          return matches;
        } else {
          const matches = messageText.toLowerCase().includes(keyword.toLowerCase());
          console.log(`   - "${keyword}" (case insensitive): ${matches ? '❌ BLOQUEADA' : '✅'}`);
          return matches;
        }
      });
      
      if (hasBlacklistedKeyword) {
        console.log('❌ Filtro falhou: palavra-chave bloqueada encontrada');
        console.log('🔬 ===== FIM DEBUG FILTROS =====\n');
        return false;
      } else {
        console.log('✅ Nenhuma palavra-chave bloqueada encontrada');
      }
    }

    // Filter by user
    if (filters.ignoredUsers && filters.ignoredUsers.length > 0) {
      const userId = message.fromId?.userId?.toString();
      console.log('👤 Verificando usuários ignorados:');
      console.log('   - Usuários ignorados:', filters.ignoredUsers);
      console.log('   - Usuário da mensagem:', userId);
      
      if (userId && filters.ignoredUsers.includes(userId)) {
        console.log('❌ Filtro falhou: usuário está na lista de ignorados');
        console.log('🔬 ===== FIM DEBUG FILTROS =====\n');
        return false;
      } else {
        console.log('✅ Usuário não está na lista de ignorados');
      }
    }

    // Filter by time range
    if (filters.activeHours && filters.activeHours.enabled) {
      const now = new Date();
      const currentHour = now.getHours();
      const { start, end } = filters.activeHours;
      
      console.log('⏰ Verificando horário ativo:');
      console.log(`   - Horário atual: ${currentHour}h`);
      console.log(`   - Horário permitido: ${start}h às ${end}h`);
      
      if (start <= end) {
        // Same day range (e.g., 8-22)
        if (currentHour < start || currentHour > end) {
          console.log('❌ Filtro falhou: fora do horário ativo');
          console.log('🔬 ===== FIM DEBUG FILTROS =====\n');
          return false;
        }
      } else {
        // Overnight range (e.g., 22-8)
        if (currentHour < start && currentHour > end) {
          console.log('❌ Filtro falhou: fora do horário ativo (período noturno)');
          console.log('🔬 ===== FIM DEBUG FILTROS =====\n');
          return false;
        }
      }
      console.log('✅ Dentro do horário ativo');
    }

    console.log('✅ Mensagem passou em todos os filtros');
    console.log('🔬 ===== FIM DEBUG FILTROS =====\n');
    return true;
  }

  // Get random delay based on configuration
  getRandomDelay(delayConfig) {
    if (!delayConfig) return 0;
    
    if (delayConfig.type === 'fixed') {
      return delayConfig.seconds * 1000;
    } else if (delayConfig.type === 'random') {
      const min = delayConfig.minSeconds || 0;
      const max = delayConfig.maxSeconds || 0;
      return (Math.random() * (max - min) + min) * 1000;
    }
    
    return 0;
  }

  // Start monitoring for clone rules using real-time events with full synchronization
  async startCloneMonitoring(cloneRule) {
    try {
      console.log(`Iniciando monitoramento COMPLETO para regra ${cloneRule.id} (${cloneRule.name})`);
      
      // CORREÇÃO 1: Parar monitoramento anterior se existir para evitar duplicação
      if (this.activeMonitoring.has(cloneRule.id)) {
        console.log(`🔄 Monitoramento já ativo para regra ${cloneRule.id}, parando o anterior...`);
        await this.stopCloneMonitoring(cloneRule.id);
        // Aguardar um momento para garantir que a limpeza foi concluída
        await new Promise(resolve => setTimeout(resolve, 1000));
      }
      
      // CORREÇÃO 2: Criar um identificador único para este handler
      const handlerKey = `${cloneRule.id}_${Date.now()}`;
      console.log(`🔑 Handler key gerado: ${handlerKey}`);
      
      // Get monitoring client (persistent with updates)
      const sourceClient = await this.getMonitoringClient(cloneRule.sourceSession.sessionData);
      
      // CORREÇÃO 3: Verificar se o cliente está conectado
      if (!sourceClient.connected) {
        console.log(`🔌 Cliente não conectado, tentando reconectar...`);
        await sourceClient.connect();
      }
      
      // Helper function to check if event is from monitored group
      const isFromMonitoredGroup = (event) => {
        const message = event.message || event.originalUpdate?.message;
        if (!message) return false;
        
        const chatId = message.peerId?.channelId?.toString() || 
                      message.peerId?.chatId?.toString() || 
                      message.peerId?.userId?.toString();
        return chatId === cloneRule.sourceGroupId;
      };

      // Helper function to get message mapping key
      const getMessageKey = (ruleId, messageId) => {
        const key = `${ruleId}:${this.safeToString(messageId)}`;
        console.log(`🔑 Chave de mapeamento: ${key}`);
        return key;
      };

      // CORREÇÃO 4: Criar um controle de mensagens processadas para evitar duplicação
      const processedMessages = new Set();
      
      // 1. NEW MESSAGE HANDLER
      const newMessageHandler = async (event) => {
        try {
          if (!isFromMonitoredGroup(event)) return;
          
          const message = event.message;
          const messageId = message.id.toString();
          
          // CORREÇÃO 5: Verificar se a mensagem já foi processada
          const messageKey = `${cloneRule.id}:${messageId}`;
          if (processedMessages.has(messageKey)) {
            console.log(`⚠️ Mensagem ${messageId} já foi processada, ignorando duplicata`);
            return;
          }
          
          // Marcar como processada
          processedMessages.add(messageKey);
          
          // Auto-limpar mensagens processadas antigas (manter apenas últimas 1000)
          if (processedMessages.size > 1000) {
            const messagesToDelete = Array.from(processedMessages).slice(0, 500);
            messagesToDelete.forEach(msg => processedMessages.delete(msg));
          }
          
          console.log(`\n🎯 ===== NOVA MENSAGEM DETECTADA =====`);
          console.log(`📨 Conteúdo: "${message.message?.substring(0, 100) || '[mídia]'}..."`);
          console.log(`🆔 ID da mensagem: ${message.id}`);
          console.log(`👤 Usuário: ${message.fromId?.userId || 'desconhecido'}`);
          console.log(`🔑 Handler: ${handlerKey}`);
          
          // Apply filters - DEBUG MUITO DETALHADO
          console.log(`\n🔧 ===== DEBUG RULE E FILTROS =====`);
          console.log(`🔧 Regra ID: ${cloneRule.id}`);
          console.log(`🔧 Regra Nome: "${cloneRule.name}"`);
          console.log(`🔧 cloneRule.filters (tipo):`, typeof cloneRule.filters);
          console.log(`🔧 cloneRule.filters (valor):`, cloneRule.filters);
          console.log(`🔧 cloneRule.filters (JSON):`, JSON.stringify(cloneRule.filters, null, 2));
          
          let filters = {};
          if (cloneRule.filters) {
            if (typeof cloneRule.filters === 'string') {
              console.log(`🔧 Fazendo parse de string para JSON...`);
              try {
                filters = JSON.parse(cloneRule.filters);
                console.log(`🔧 Parse realizado com sucesso:`, filters);
              } catch (parseError) {
                console.error(`❌ Erro no parse dos filtros:`, parseError);
                filters = {};
              }
            } else {
              console.log(`🔧 Filtros já são objeto, usando diretamente...`);
              filters = cloneRule.filters;
            }
          } else {
            console.log(`🔧 cloneRule.filters é nulo/undefined`);
          }
          
          console.log(`🔧 Filtros finais que serão passados para matchesFilters:`, filters);
          console.log(`🔧 ===== FIM DEBUG RULE E FILTROS =====\n`);
          
          console.log(`🔧 Regra: "${cloneRule.name}" (ID: ${cloneRule.id})`);
          
          if (!this.matchesFilters(message, filters)) {
            console.log('🚫 MENSAGEM BLOQUEADA: Não passou nos filtros configurados');
            console.log(`🎯 ===== FIM DA VERIFICAÇÃO =====\n`);
            
            // Log the filtering activity
            this.logCloneActivity(cloneRule.id, {
              status: 'filtered',
              sourceMessage: message.message?.substring(0, 100) || '[mídia]',
              filterReason: 'Não passou nos filtros de palavras-chave ou outros critérios',
              timestamp: new Date()
            });
            return;
          }
          
          console.log('✅ MENSAGEM APROVADA: Passou em todos os filtros');
          
          // Process message text
          let messageText = message.message || '';
          console.log(`\n🔄 ===== PROCESSAMENTO DE SUBSTITUIÇÕES =====`);
          console.log(`📝 Texto original da mensagem: "${messageText}"`);
          
          if (cloneRule.messagePrefix) {
            messageText = cloneRule.messagePrefix + messageText;
            console.log(`➕ Prefixo adicionado: "${cloneRule.messagePrefix}"`);
            console.log(`📝 Texto com prefixo: "${messageText}"`);
          }
          
          if (cloneRule.messageSuffix) {
            messageText = messageText + cloneRule.messageSuffix;
            console.log(`➕ Sufixo adicionado: "${cloneRule.messageSuffix}"`);
            console.log(`📝 Texto com sufixo: "${messageText}"`);
          }
          
          console.log(`🔧 cloneRule.substitutions existe?`, !!cloneRule.substitutions);
          console.log(`🔧 cloneRule.substitutions tipo:`, typeof cloneRule.substitutions);
          console.log(`🔧 cloneRule.substitutions valor:`, cloneRule.substitutions);
          
          if (messageText && cloneRule.substitutions) {
            let substitutions;
            try {
              substitutions = typeof cloneRule.substitutions === 'string' 
                ? JSON.parse(cloneRule.substitutions) 
                : cloneRule.substitutions;
              
              console.log(`🔧 Substituições parseadas:`, substitutions);
              console.log(`🔧 Substituições é array?`, Array.isArray(substitutions));
              console.log(`🔧 Quantidade de substituições:`, substitutions?.length || 0);
              
              if (Array.isArray(substitutions) && substitutions.length > 0) {
                console.log(`🔧 Detalhes das substituições:`);
                substitutions.forEach((sub, index) => {
                  console.log(`   ${index + 1}. Find: "${sub.find}" -> Replace: "${sub.replace}"`);
                  console.log(`      useRegex: ${sub.useRegex}, caseSensitive: ${sub.caseSensitive}`);
                });
                
                const originalText = messageText;
                messageText = this.applySubstitutions(messageText, substitutions);
                
                console.log(`🔄 Aplicando substituições...`);
                console.log(`   📝 Texto antes: "${originalText}"`);
                console.log(`   📝 Texto depois: "${messageText}"`);
                
                if (originalText !== messageText) {
                  console.log('✅ SUBSTITUIÇÕES APLICADAS COM SUCESSO!');
                } else {
                  console.log('⚠️  Nenhuma substituição foi aplicada (texto não mudou)');
                }
              } else {
                console.log(`⚠️  Array de substituições vazio ou inválido`);
              }
              
            } catch (parseError) {
              console.error('❌ Erro ao fazer parse das substituições:', parseError);
            }
          } else {
            console.log(`⚠️  Não aplicando substituições:`);
            console.log(`   - messageText existe? ${!!messageText}`);
            console.log(`   - cloneRule.substitutions existe? ${!!cloneRule.substitutions}`);
          }
          
          console.log(`📝 Texto final para envio: "${messageText}"`);
          console.log(`🔄 ===== FIM PROCESSAMENTO SUBSTITUIÇÕES =====\n`);
          
          // Apply delay
          let delayMs = 0;
          if (cloneRule.delayConfig) {
            const delayConfig = typeof cloneRule.delayConfig === 'string' 
              ? JSON.parse(cloneRule.delayConfig) 
              : cloneRule.delayConfig;
            delayMs = this.getRandomDelay(delayConfig);
          } else if (cloneRule.delaySeconds > 0) {
            delayMs = cloneRule.delaySeconds * 1000;
          }
          
          if (delayMs > 0) {
            console.log(`⏰ Aguardando delay de ${Math.round(delayMs / 1000)} segundos...`);
            await new Promise(resolve => setTimeout(resolve, delayMs));
          }
          
          // CORREÇÃO 6: Verificar se o monitoramento ainda está ativo antes de enviar
          if (!this.activeMonitoring.has(cloneRule.id)) {
            console.log(`⚠️ Monitoramento foi interrompido, cancelando envio da mensagem`);
            return;
          }
          
          // Send to destination
          try {
            console.log(`📤 Enviando mensagem para o grupo de destino: ${cloneRule.targetGroupId}`);
            const result = await this.sendMessage(
              cloneRule.targetSession.sessionData,
              cloneRule.targetGroupId,
              messageText,
              null, // media support can be added later
              {}
            );
            
            // Extract cloned message ID safely
            const clonedMessageId = result.messageId;
            
            if (!clonedMessageId) {
              console.error('❌ Não foi possível obter ID da mensagem clonada');
              this.logCloneActivity(cloneRule.id, {
                status: 'new_message_error',
                sourceMessage: message.message?.substring(0, 100),
                error: 'ID da mensagem clonada não encontrado',
                timestamp: new Date()
              });
              return;
            }
            
            // Store message mapping for future edits/deletes
            await this.saveMessageMapping(
              cloneRule.id,
              message.id,
              clonedMessageId,
              cloneRule.targetGroupId,
              cloneRule.targetSession.sessionData
            );
            
            console.log(`✅ MENSAGEM CLONADA COM SUCESSO!`);
            console.log(`   📍 Origem: ${message.id} -> Destino: ${clonedMessageId}`);
            console.log(`🎯 ===== FIM DA CLONAGEM =====\n`);
            
            this.logCloneActivity(cloneRule.id, {
              status: 'new_message_success',
              sourceMessage: message.message?.substring(0, 100),
              processedMessage: messageText.substring(0, 100),
              timestamp: new Date(),
              originalMessageId: message.id.toString(),
              clonedMessageId: clonedMessageId.toString()
            });
            
          } catch (sendError) {
            console.error('❌ Erro ao enviar mensagem clonada:', sendError);
            console.log(`🎯 ===== ERRO NA CLONAGEM =====\n`);
            this.logCloneActivity(cloneRule.id, {
              status: 'new_message_error',
              sourceMessage: message.message?.substring(0, 100),
              error: sendError.message,
              timestamp: new Date()
            });
          }
        } catch (error) {
          console.error('❌ Erro no handler de nova mensagem:', error);
          console.log(`🎯 ===== ERRO NO HANDLER =====\n`);
          this.logCloneActivity(cloneRule.id, {
            status: 'new_message_handler_error',
            error: error.message,
            timestamp: new Date()
          });
        }
      };

      // 2. RAW EVENT HANDLER (for reactions and other events)
      const rawEventHandler = async (event) => {
        try {
          // CORREÇÃO 7: Verificar se o monitoramento ainda está ativo
          if (!this.activeMonitoring.has(cloneRule.id)) {
            return;
          }
          
          const update = event.originalUpdate || event;
          
          // Handle message edits
          if (update.className === 'UpdateEditMessage' || update.className === 'UpdateEditChannelMessage') {
            const message = update.message;
            if (!message) return;
            
            const chatId = message.peerId?.channelId?.toString() || 
                          message.peerId?.chatId?.toString() || 
                          message.peerId?.userId?.toString();
            
            if (chatId === cloneRule.sourceGroupId) {
              console.log(`✏️ Edição de mensagem detectada: ${message.id}`);
              
              const originalMessageKey = getMessageKey(cloneRule.id, message.id);
              const mapping = this.messageMapping.get(originalMessageKey);
              
              if (mapping) {
                try {
                  // Process edited message text (apply substitutions if needed)
                  let messageText = message.message || '';
                  
                  if (cloneRule.messagePrefix) {
                    messageText = cloneRule.messagePrefix + messageText;
                  }
                  
                  if (cloneRule.messageSuffix) {
                    messageText = messageText + cloneRule.messageSuffix;
                  }
                  
                  if (messageText && cloneRule.substitutions) {
                    const substitutions = typeof cloneRule.substitutions === 'string' 
                      ? JSON.parse(cloneRule.substitutions) 
                      : cloneRule.substitutions;
                    messageText = this.applySubstitutions(messageText, substitutions);
                  }
                  
                  await this.editMessage(
                    mapping.targetSessionData,
                    mapping.targetGroupId,
                    mapping.clonedMessageId,
                    messageText
                  );
                  
                  console.log(`✅ Mensagem editada sincronizada: ${message.id} -> ${mapping.clonedMessageId}`);
                  
                  this.logCloneActivity(cloneRule.id, {
                    status: 'edit_message_success',
                    sourceMessage: message.message?.substring(0, 100),
                    processedMessage: messageText.substring(0, 100),
                    timestamp: new Date(),
                    originalMessageId: message.id.toString(),
                    clonedMessageId: mapping.clonedMessageId.toString()
                  });
                  
                } catch (editError) {
                  console.error('❌ Erro ao editar mensagem clonada:', editError);
                  this.logCloneActivity(cloneRule.id, {
                    status: 'edit_message_error',
                    error: editError.message,
                    timestamp: new Date(),
                    originalMessageId: message.id.toString()
                  });
                }
              }
            }
          }
          
          // Handle message deletions
          if (update.className === 'UpdateDeleteMessages' || update.className === 'UpdateDeleteChannelMessages') {
            const deletedIds = update.messages || [];
            const channelId = update.channelId?.toString();
            
            if (channelId === cloneRule.sourceGroupId || !channelId) {
              console.log(`🗑️ Mensagens deletadas detectadas: ${deletedIds.join(', ')}`);
              
              for (const deletedId of deletedIds) {
                const originalMessageKey = getMessageKey(cloneRule.id, deletedId);
                const mapping = this.messageMapping.get(originalMessageKey);
                
                if (mapping) {
                  try {
                    await this.deleteMessage(
                      mapping.targetSessionData,
                      mapping.targetGroupId,
                      mapping.clonedMessageId
                    );
                    
                    // Remove from mapping
                    this.messageMapping.delete(originalMessageKey);
                    
                    console.log(`✅ Mensagem deletada sincronizada: ${deletedId} -> ${mapping.clonedMessageId}`);
                    
                    this.logCloneActivity(cloneRule.id, {
                      status: 'delete_message_success',
                      timestamp: new Date(),
                      originalMessageId: deletedId.toString(),
                      clonedMessageId: mapping.clonedMessageId.toString()
                    });
                    
                  } catch (deleteError) {
                    console.error('❌ Erro ao deletar mensagem clonada:', deleteError);
                    this.logCloneActivity(cloneRule.id, {
                      status: 'delete_message_error',
                      error: deleteError.message,
                      timestamp: new Date(),
                      originalMessageId: deletedId.toString()
                    });
                  }
                }
              }
            }
          }
          
          // Handle reactions
          if (update.className === 'UpdateMessageReactions') {
            const messageId = update.msgId;
            const peerId = update.peer;
            
            // Check if it's from our monitored group
            const chatId = peerId?.channelId?.toString() || peerId?.chatId?.toString();
            if (chatId === cloneRule.sourceGroupId) {
              console.log(`🎭 Reação detectada na mensagem: ${messageId}`);
              
              // Find mapping and sync reaction if needed
              const originalMessageKey = getMessageKey(cloneRule.id, messageId);
              const mapping = this.messageMapping.get(originalMessageKey);
              
              if (mapping && cloneRule.syncReactions) {
                // Sync reactions (implementation can be added)
                console.log(`Sincronizando reações para mensagem ${mapping.clonedMessageId}`);
              }
            }
          }
        } catch (error) {
          console.error('Erro no handler de evento raw:', error);
        }
      };

      // CORREÇÃO 8: Adicionar tratamento de desconexão automática
      const connectionHandler = (update) => {
        if (update._ === 'updateConnectionState') {
          console.log(`🔗 Estado da conexão mudou: ${update.state}`);
          if (update.state === 'connectionStateReady') {
            console.log(`✅ Conexão restaurada para regra ${cloneRule.id}`);
          } else if (update.state === 'connectionStateBroken') {
            console.log(`⚠️ Conexão perdida para regra ${cloneRule.id}, tentando reconectar...`);
            this.handleConnectionError({ ruleId: cloneRule.id, client: sourceClient });
          }
        }
      };

      // Add event handlers with error handling
      try {
        sourceClient.addEventHandler(newMessageHandler, new NewMessage({}));
        sourceClient.addEventHandler(rawEventHandler, new Raw({}));
        
        console.log(`✅ Handlers adicionados com sucesso para regra ${cloneRule.id}`);
      } catch (handlerError) {
        console.error('❌ Erro ao adicionar handlers:', handlerError);
        throw new Error(`Falha ao adicionar handlers: ${handlerError.message}`);
      }
      
      // Store active monitoring with all handlers and metadata
      this.activeMonitoring.set(cloneRule.id, {
        client: sourceClient,
        handlers: {
          newMessage: newMessageHandler,
          rawEvent: rawEventHandler,
          connection: connectionHandler
        },
        handlerKey,
        processedMessages,
        started: new Date(),
        lastActivity: new Date()
      });
      
      console.log(`🚀 Monitoramento COMPLETO iniciado para regra ${cloneRule.id}`);
      console.log(`🔑 Handler key: ${handlerKey}`);
      
      return { success: true, handlerKey };
    } catch (error) {
      console.error('Erro de monitoramento de clone:', error);
      
      // CORREÇÃO 9: Limpeza em caso de erro
      if (this.activeMonitoring.has(cloneRule.id)) {
        await this.stopCloneMonitoring(cloneRule.id);
      }
      
      throw new Error(`Falha ao iniciar monitoramento de clone: ${error.message}`);
    }
  }

  // Log clone activity to database
  async logCloneActivity(ruleId, activity) {
    try {
      console.log(`[CLONE LOG] Rule ${ruleId}: ${activity.status}`, activity);
      
      // Ensure prisma is available
      if (!prisma || !prisma.cloneLog) {
        console.warn('Prisma client not available for logging');
        return;
      }
      
      // Se for um log de atividade de bot (sem regra específica), criar log genérico
      if (!ruleId && (activity.type === 'bot_deleted_externally' || activity.type === 'bot_deleted_botfather')) {
        console.log('📝 Criando log de atividade de bot sem regra específica');
        
        // Para logs de bot, salvar informações específicas no campo de erro/descrição
        const logData = {
          status: activity.type || 'bot_activity',
          sourceMessage: activity.description || null,
          errorMessage: JSON.stringify({
            type: activity.type,
            botUsername: activity.botUsername,
            userId: activity.userId,
            sessionId: activity.sessionId,
            reason: activity.reason,
            deletedFromBotFather: activity.deletedFromBotFather,
            deletedFromDatabase: activity.deletedFromDatabase
          }),
          timestamp: new Date()
        };
        
        // Criar log sem regra específica (cloneRuleId será null)
        await prisma.cloneLog.create({
          data: logData
        });
        
        console.log('✅ Log de atividade de bot salvo com sucesso');
        return;
      }
      
      // CORREÇÃO: Verificar se a regra existe antes de criar o log (apenas para logs com regra)
      if (ruleId) {
        try {
          const ruleExists = await prisma.cloneRule.findUnique({
            where: { id: ruleId },
            select: { id: true }
          });
          
          if (!ruleExists) {
            console.warn(`⚠️ Regra ${ruleId} não encontrada no banco - ignorando log`);
            return;
          }
        } catch (checkError) {
          console.warn(`⚠️ Erro ao verificar existência da regra ${ruleId}:`, checkError.message);
          return;
        }
      }
      
      // Save to database
      await prisma.cloneLog.create({
        data: {
          cloneRuleId: ruleId,
          status: activity.status,
          sourceMessage: activity.sourceMessage ? activity.sourceMessage.substring(0, 500) : null,
          processedMessage: activity.processedMessage ? activity.processedMessage.substring(0, 500) : null,
          errorMessage: activity.error ? activity.error.substring(0, 500) : null,
          messageId: activity.messageId ? activity.messageId.toString() : null,
          timestamp: activity.timestamp || new Date()
        }
      });
    } catch (error) {
      console.error('Error logging clone activity:', error);
      // Don't throw error to avoid breaking clone functionality
    }
  }

  // Stop monitoring for clone rules
  async stopCloneMonitoring(cloneRuleId) {
    try {
      console.log(`🛑 [TelegramService] Parando monitoramento para regra: ${cloneRuleId}`);
      
      const monitoring = this.activeMonitoring.get(cloneRuleId);
      if (!monitoring) {
        console.log(`ℹ️ [TelegramService] Nenhum monitoramento ativo para regra ${cloneRuleId}`);
        return { success: true };
      }
      
      console.log(`🔧 [TelegramService] Removendo handlers para regra ${cloneRuleId}...`);
      console.log(`🔑 [TelegramService] Handler key: ${monitoring.handlerKey || 'N/A'}`);
      
      // CORREÇÃO APRIMORADA: Forçar remoção completa de todos os handlers
      if (monitoring.client) {
        try {
          // Obter todos os handlers ativos do cliente
          const allHandlers = monitoring.client._eventBuilders || [];
          console.log(`📊 Total de handlers no cliente: ${allHandlers.length}`);
          
          // Remover handlers específicos se estiverem definidos
          if (monitoring.handlers) {
            if (monitoring.handlers.newMessage) {
              console.log(`🗑️ Removendo newMessage handler...`);
              try {
                monitoring.client.removeEventHandler(monitoring.handlers.newMessage);
                console.log(`✅ newMessage handler removido`);
              } catch (removeError) {
                console.warn(`⚠️ Erro ao remover newMessage handler:`, removeError.message);
              }
            }
            
            if (monitoring.handlers.rawEvent) {
              console.log(`🗑️ Removendo rawEvent handler...`);
              try {
                monitoring.client.removeEventHandler(monitoring.handlers.rawEvent);
                console.log(`✅ rawEvent handler removido`);
              } catch (removeError) {
                console.warn(`⚠️ Erro ao remover rawEvent handler:`, removeError.message);
              }
            }
            
            if (monitoring.handlers.connection) {
              console.log(`🗑️ Removendo connection handler...`);
              try {
                monitoring.client.removeEventHandler(monitoring.handlers.connection);
                console.log(`✅ connection handler removido`);
              } catch (removeError) {
                console.warn(`⚠️ Erro ao remover connection handler:`, removeError.message);
              }
            }
          }
          
          // CORREÇÃO CRÍTICA: Limpeza forçada de handlers residuais relacionados a esta regra
          console.log(`🧹 Limpeza forçada de handlers residuais...`);
          const handlersToRemove = [];
          
          if (monitoring.client._eventBuilders) {
            monitoring.client._eventBuilders.forEach((handler, index) => {
              // Verificar se o handler pertence a esta regra
              if (handler && handler.toString && handler.toString().includes(cloneRuleId)) {
                handlersToRemove.push(handler);
              }
            });
          }
          
          // Remover handlers residuais encontrados
          if (handlersToRemove.length > 0) {
            console.log(`🗑️ Removendo ${handlersToRemove.length} handlers residuais...`);
            handlersToRemove.forEach(handler => {
              try {
                monitoring.client.removeEventHandler(handler);
              } catch (err) {
                console.warn(`⚠️ Erro ao remover handler residual:`, err.message);
              }
            });
          }
          
          console.log(`✅ Todos os handlers removidos com sucesso`);
        } catch (handlerError) {
          console.error(`⚠️ Erro ao remover handlers (continuando limpeza):`, handlerError.message);
        }
      } else {
        console.warn(`⚠️ Cliente não encontrado para regra ${cloneRuleId}`);
      }
      
      // CORREÇÃO: Limpeza de mensagens processadas
      if (monitoring.processedMessages) {
        console.log(`🧹 Limpando ${monitoring.processedMessages.size} mensagens processadas...`);
        monitoring.processedMessages.clear();
      }
      
      // CORREÇÃO: Limpeza de mapeamentos relacionados a esta regra
      console.log(`🧹 Limpando mapeamentos de mensagens para regra ${cloneRuleId}...`);
      const mappingsToDelete = [];
      for (const [key, mapping] of this.messageMapping.entries()) {
        if (key.startsWith(`${cloneRuleId}:`)) {
          mappingsToDelete.push(key);
        }
      }
      
      mappingsToDelete.forEach(key => {
        this.messageMapping.delete(key);
      });
      
      if (mappingsToDelete.length > 0) {
        console.log(`🗑️ Removidos ${mappingsToDelete.length} mapeamentos de mensagens`);
      }
      
      // CORREÇÃO CRÍTICA: Remove from active monitoring IMEDIATAMENTE
      console.log(`🗑️ Removendo regra ${cloneRuleId} do monitoramento ativo...`);
      this.activeMonitoring.delete(cloneRuleId);
      
      // Verificar se foi realmente removido
      if (this.activeMonitoring.has(cloneRuleId)) {
        console.error(`❌ ERRO CRÍTICO: Regra ${cloneRuleId} ainda está no monitoramento ativo!`);
        // Forçar remoção novamente
        this.activeMonitoring.delete(cloneRuleId);
      } else {
        console.log(`✅ Regra ${cloneRuleId} removida do monitoramento ativo com sucesso`);
      }
      
      console.log(`✅ [TelegramService] Monitoramento parado com sucesso para regra ${cloneRuleId}`);
      console.log(`📊 [TelegramService] Monitoramentos ativos restantes: ${this.activeMonitoring.size}`);
      
      // CORREÇÃO: Aguardar um momento para garantir que a limpeza seja concluída
      await new Promise(resolve => setTimeout(resolve, 500));
      
      return { success: true };
    } catch (error) {
      console.error('❌ [TelegramService] Erro ao parar monitoramento:', error);
      
      // CORREÇÃO: Mesmo com erro, FORÇAR remoção da lista de monitoramento ativo
      try {
        console.log(`🚨 FORÇANDO remoção da regra ${cloneRuleId} do monitoramento ativo devido a erro...`);
        this.activeMonitoring.delete(cloneRuleId);
        
        if (!this.activeMonitoring.has(cloneRuleId)) {
          console.log(`✅ Remoção forçada bem-sucedida para regra ${cloneRuleId}`);
        }
      } catch (deleteError) {
        console.error('❌ Erro crítico ao remover da lista de monitoramento:', deleteError);
      }
      
      throw new Error(`Falha ao parar monitoramento: ${error.message}`);
    }
  }

  // Disconnect session
  async disconnectSession(sessionData) {
    const client = await this.getClient(sessionData);
    
    try {
      console.log('Disconnecting Telegram session');
      return { success: true };
    } finally {
      await client.disconnect();
    }
  }

  // Get group members
  async getGroupMembers(sessionData, groupId) {
    const client = await this.getClient(sessionData);
    
    try {
      console.log(`Getting members for group ${groupId}`);
      
      // Get channel entity with proper access hash
      const channelEntity = await this.getChannelEntity(client, groupId);
      
      if (!channelEntity) {
        throw new Error(`Não foi possível encontrar o grupo ${groupId}`);
      }
      
      // Get participants using InvokeWithoutUpdates
      const participants = await client.invoke(
        new Api.InvokeWithoutUpdates({
          query: new Api.channels.GetParticipants({
            channel: new Api.InputChannel({
              channelId: channelEntity.channelId,
              accessHash: channelEntity.accessHash
            }),
            filter: new Api.ChannelParticipantsRecent(),
            offset: 0,
            limit: 200,
            hash: this.toBigInt(0)
          })
        })
      );
      
      // Format results
      const members = participants.users.map(user => ({
        id: user.id.toString(),
        firstName: user.firstName || '',
        lastName: user.lastName || '',
        username: user.username || '',
        phoneNumber: user.phone || null
      }));
      
      console.log(`✅ Found ${members.length} members in group ${groupId}`);
      return members;
    } catch (error) {
      console.error(`Error getting group members for ${groupId}:`, error);
      throw new Error(`Falha ao obter membros do grupo: ${error.message}`);
    } finally {
      await client.disconnect();
    }
  }

  // Create monitoring client for listening to messages
  async createMonitoringClient(session) {
    console.log(`🔄 Criando cliente de monitoramento robusto para ${session.sessionName}...`);
    
    try {
      // Usar novo método robusto
      const client = await this.createRobustMonitoringClient(session.sessionData);
      
      // Registrar cliente no circuit breaker
      const sessionKey = `session_${session.sessionName}`;
      this.recordCircuitBreakerSuccess(sessionKey);
      
      console.log(`✅ Cliente de monitoramento robusto criado para ${session.sessionName}`);
      return client;
      
    } catch (error) {
      console.error(`❌ Falha ao criar cliente de monitoramento para ${session.sessionName}:`, error.message);
      
      // Registrar falha no circuit breaker
      const sessionKey = `session_${session.sessionName}`;
      this.recordCircuitBreakerFailure(sessionKey, error);
      
      throw error;
    }
  }

  // VERSÃO REFATORADA: Handler de erros inteligente e robusto
  async handleConnectionError(event) {
    // FILTRO 1: Eventos nulos ou vazios
    if (!event) {
      return;
    }
    
    // FILTRO 2: Timeouts são operações normais - NUNCA reconectar por timeout
    if (event.error && (
        event.error.message === 'TIMEOUT' ||
        event.error.message.includes('Connection timeout') ||
        event.error.message.includes('Request timeout') ||
        event.error.message.includes('Read timeout')
      )) {
      // Timeouts são completamente normais em operações do Telegram
      return;
    }
    
    // FILTRO 3: Updates longos são normais
    if (event.className === 'UpdatesTooLong' || 
        event._ === 'updatesTooLong') {
      return;
    }
    
    // FILTRO 4: Estados de conexão normais
    if (event._ === 'updateConnectionState') {
      const state = event.state;
      console.log(`🔗 Estado da conexão: ${state}`);
      
      // Apenas atualizar timestamps, sem reconectar
      if (state === 'connectionStateReady') {
        for (const monitoring of this.activeMonitoring.values()) {
          monitoring.lastActivity = new Date();
          this.recordCircuitBreakerSuccess(this.getMonitoringKey(monitoring));
        }
      }
      
      return; // Nunca reconectar por mudanças de estado
    }
    
    // FILTRO 5: Erros específicos que devem ser ignorados
    const ignoredErrors = [
      'FLOOD_WAIT_',
      'PEER_FLOOD',
      'MSG_WAIT_',
      'SLOWMODE_WAIT_',
      'CHANNEL_PRIVATE',
      'CHAT_WRITE_FORBIDDEN',
      'USER_BANNED_IN_CHANNEL'
    ];
    
    if (event.error && ignoredErrors.some(err => event.error.message.includes(err))) {
      console.log(`ℹ️ Erro ignorado: ${event.error.message}`);
      return;
    }
    
    // PROCESSAR APENAS ERROS CRÍTICOS DE AUTENTICAÇÃO
    if (event.error && (
        event.error.message.includes('AUTH_KEY_INVALID') ||
        event.error.message.includes('SESSION_EXPIRED') ||
        event.error.message.includes('SESSION_REVOKED') ||
        event.error.message.includes('AUTH_KEY_DUPLICATED')
      )) {
      
      console.error(`🚨 ERRO CRÍTICO DE SESSÃO: ${event.error.message}`);
      
      // Parar TODOS os monitoramentos relacionados a esta sessão
      if (event.sessionData) {
        await this.handleCriticalSessionError(event.sessionData, event.error);
      }
      
      return;
    }
    
    // PROCESSAR ERROS DE REDE CRÍTICOS (raramente deve acontecer)
    if (event.error && (
        event.error.message.includes('CONNECTION_DEVICE_ERROR') ||
        event.error.message.includes('NETWORK_ERROR') ||
        event.error.message.includes('CONNECTION_NOT_INITED')
      )) {
      
      console.warn(`⚠️ Erro de rede crítico: ${event.error.message}`);
      
      // Apenas logar, não reconectar automaticamente
      // O sistema de health check cuidará disso
      return;
    }
    
    // TODOS OS OUTROS EVENTOS: apenas logar
    console.log(`ℹ️ Evento não crítico ignorado:`, {
      className: event.className,
      type: event._,
      error: event.error?.message,
      timestamp: new Date().toISOString()
    });
  }

  // NOVA FUNCIONALIDADE: Tratar erros críticos de sessão
  async handleCriticalSessionError(sessionData, error) {
    console.error(`💀 Tratando erro crítico de sessão: ${error.message}`);
    
    // Encontrar todos os monitoramentos usando esta sessão
    const affectedMonitorings = [];
    for (const [ruleId, monitoring] of this.activeMonitoring.entries()) {
      if (monitoring.sessionData === sessionData) {
        affectedMonitorings.push({ ruleId, monitoring });
      }
    }
    
    console.error(`💀 ${affectedMonitorings.length} monitoramentos afetados`);
    
    // Parar todos os monitoramentos afetados
    for (const { ruleId, monitoring } of affectedMonitorings) {
      try {
        console.error(`🛑 Parando monitoramento da regra ${ruleId} devido à sessão inválida`);
        
        // Desconectar cliente
        if (monitoring.client) {
          try {
            await monitoring.client.disconnect();
          } catch (e) {
            // Ignorar erro de desconexão
          }
        }
        
        // Remover da memória
        this.activeMonitoring.delete(ruleId);
        
        // Marcar circuit breaker como crítico
        const sessionKey = this.getMonitoringKey(monitoring);
        const breaker = this.getCircuitBreaker(sessionKey);
        breaker.state = 'OPEN';
        breaker.failures = 999; // Máximo para não tentar reconectar
        breaker.nextAttempt = Date.now() + (24 * 60 * 60 * 1000); // 24 horas
        
        // Atualizar status no banco de dados
        try {
          await prisma.cloneRule.update({
            where: { id: parseInt(ruleId) },
            data: { 
              isActive: false,
              lastError: `Sessão inválida: ${error.message}`
            }
          });
        } catch (dbError) {
          console.error('Erro ao atualizar status no banco:', dbError);
        }
        
      } catch (stopError) {
        console.error(`Erro ao parar monitoramento ${ruleId}:`, stopError);
      }
    }
  }

  // NOVA FUNCIONALIDADE: Obter chave única para monitoramento
  getMonitoringKey(monitoring) {
    return `monitoring_${monitoring.ruleId || 'unknown'}_${Date.now()}`;
  }

  // Edit a message in the destination group
  async editMessage(sessionData, groupId, messageId, newText) {
    const client = await this.getClient(sessionData);
    
    try {
      // Validate messageId
      if (!messageId || messageId === 'undefined' || messageId === '0') {
        console.error(`❌ ID da mensagem inválido para edição: ${messageId}`);
        throw new Error(`ID da mensagem inválido: ${messageId}`);
      }
      
      console.log(`Editando mensagem ${messageId} no grupo ${groupId}`);
      
      // Get channel entity
      const channelEntity = await this.getChannelEntity(client, groupId);
      
      // Convert messageId to proper format for API
      let apiMessageId;
      try {
        // Convert to number for the API - GramJS expects number for message IDs
        apiMessageId = parseInt(messageId.toString());
        
        if (isNaN(apiMessageId) || apiMessageId <= 0) {
          throw new Error(`ID da mensagem não é um número válido: ${messageId}`);
        }
      } catch (conversionError) {
        console.error('❌ Erro na conversão do ID da mensagem:', conversionError);
        throw new Error(`Falha na conversão do ID da mensagem: ${messageId}`);
      }
      
      // Edit message using API
      const result = await client.invoke(
        new Api.InvokeWithoutUpdates({
          query: new Api.messages.EditMessage({
            peer: new Api.InputPeerChannel({
              channelId: channelEntity.channelId,
              accessHash: channelEntity.accessHash
            }),
            id: apiMessageId, // Use converted number
            message: newText,
            noWebpage: false
          })
        })
      );
      
      console.log('✅ Mensagem editada com sucesso!');
      return result;
    } catch (error) {
      console.error('❌ Erro ao editar mensagem:', error);
      throw error;
    } finally {
      await client.disconnect();
    }
  }

  // Delete a message in the destination group
  async deleteMessage(sessionData, groupId, messageId) {
    const client = await this.getClient(sessionData);
    
    try {
      // Validate messageId
      if (!messageId || messageId === 'undefined' || messageId === '0') {
        console.error(`❌ ID da mensagem inválido para deleção: ${messageId}`);
        throw new Error(`ID da mensagem inválido: ${messageId}`);
      }
      
      console.log(`Deletando mensagem ${messageId} no grupo ${groupId}`);
      
      // Get channel entity
      const channelEntity = await this.getChannelEntity(client, groupId);
      
      // Convert messageId to proper format for API
      let apiMessageId;
      try {
        // Convert to number for the API
        apiMessageId = parseInt(messageId.toString());
        
        if (isNaN(apiMessageId) || apiMessageId <= 0) {
          throw new Error(`ID da mensagem não é um número válido: ${messageId}`);
        }
      } catch (conversionError) {
        console.error('❌ Erro na conversão do ID da mensagem:', conversionError);
        throw new Error(`Falha na conversão do ID da mensagem: ${messageId}`);
      }
      
      // Delete message using API
      const result = await client.invoke(
        new Api.InvokeWithoutUpdates({
          query: new Api.channels.DeleteMessages({
            channel: new Api.InputChannel({
              channelId: channelEntity.channelId,
              accessHash: channelEntity.accessHash
            }),
            id: [apiMessageId] // Use converted number in array
          })
        })
      );
      
      console.log('✅ Mensagem deletada com sucesso!');
      return result;
    } catch (error) {
      console.error('❌ Erro ao deletar mensagem:', error);
      throw error;
    } finally {
      await client.disconnect();
    }
  }

  // Save message mapping to database for persistence
  async saveMessageMapping(ruleId, originalMessageId, clonedMessageId, targetGroupId, targetSessionData) {
    try {
      // Validate all required parameters
      if (!ruleId || !originalMessageId || !clonedMessageId || !targetGroupId) {
        console.warn('❌ Parâmetros obrigatórios ausentes para saveMessageMapping:', {
          ruleId: !!ruleId,
          originalMessageId: !!originalMessageId,
          clonedMessageId: !!clonedMessageId,
          targetGroupId: !!targetGroupId
        });
        return;
      }

      // Convert IDs to string safely
      const originalIdStr = this.safeToString(originalMessageId);
      const clonedIdStr = this.safeToString(clonedMessageId);
      const targetGroupIdStr = this.safeToString(targetGroupId);
      
      if (!originalIdStr || !clonedIdStr || !targetGroupIdStr) {
        console.warn('❌ Falha na conversão de IDs para string');
        return;
      }

      // Store mapping in memory
      const messageKey = `${ruleId}:${originalIdStr}`;
      this.messageMapping.set(messageKey, {
        clonedMessageId: clonedIdStr,
        ruleId,
        originalMessageId: originalIdStr,
        targetGroupId: targetGroupIdStr,
        targetSessionData
      });

      // Store in database if available
      if (prisma && prisma.messageMapping) {
        await prisma.messageMapping.create({
          data: {
            cloneRuleId: ruleId,
            originalMessageId: originalIdStr,
            clonedMessageId: clonedIdStr,
            targetGroupId: targetGroupIdStr,
            createdAt: new Date()
          }
        });
      }
      
      console.log(`💾 Mapeamento salvo: ${originalIdStr} -> ${clonedIdStr}`);
    } catch (error) {
      console.error('Error saving message mapping:', error);
      // Don't throw to avoid breaking clone functionality
    }
  }

  // Safely convert values to string
  safeToString(value) {
    if (value === null || value === undefined) {
      return null;
    }
    
    if (typeof value === 'string') {
      return value;
    }
    
    if (typeof value === 'bigint' || typeof value === 'number') {
      return value.toString();
    }
    
    if (typeof value.toString === 'function') {
      return value.toString();
    }
    
    return String(value);
  }

  // Load message mappings from database on startup
  async loadMessageMappings() {
    try {
      if (!prisma || !prisma.messageMapping) {
        console.log('Message mapping table not available');
        return;
      }

      const mappings = await prisma.messageMapping.findMany({
        where: {
          createdAt: {
            gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) // Last 7 days
          }
        },
        include: {
          cloneRule: {
            include: {
              targetSession: true
            }
          }
        }
      });

      for (const mapping of mappings) {
        const messageKey = `${mapping.cloneRuleId}:${mapping.originalMessageId}`;
        this.messageMapping.set(messageKey, {
          clonedMessageId: mapping.clonedMessageId,
          ruleId: mapping.cloneRuleId,
          originalMessageId: mapping.originalMessageId,
          targetGroupId: mapping.targetGroupId,
          targetSessionData: mapping.cloneRule.targetSession.sessionData
        });
      }

      console.log(`📊 Carregados ${mappings.length} mapeamentos de mensagens do banco de dados`);
    } catch (error) {
      console.error('Error loading message mappings:', error);
      // Don't throw to avoid breaking startup
    }
  }

  // Clean old message mappings (call periodically)
  async cleanOldMessageMappings() {
    try {
      if (!prisma || !prisma.messageMapping) return;

      const oldDate = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000); // 7 days ago
      
      const result = await prisma.messageMapping.deleteMany({
        where: {
          createdAt: {
            lt: oldDate
          }
        }
      });

      console.log(`🧹 Limpados ${result.count} mapeamentos antigos de mensagens`);
    } catch (error) {
      console.error('Error cleaning old message mappings:', error);
    }
  }

  // CORREÇÃO: Função para limpar monitoramentos órfãos
  async cleanOrphanedMonitoring() {
    try {
      console.log('🧹 Verificando monitoramentos órfãos...');
      
      const activeRuleIds = Array.from(this.activeMonitoring.keys());
      if (activeRuleIds.length === 0) {
        console.log('ℹ️ Nenhum monitoramento ativo para verificar');
        return;
      }
      
      // Verificar quais regras existem no banco
      const existingRules = await prisma.cloneRule.findMany({
        where: { 
          id: { in: activeRuleIds },
          isActive: true 
        },
        select: { id: true }
      });
      
      const existingRuleIds = new Set(existingRules.map(rule => rule.id));
      const orphanedRuleIds = activeRuleIds.filter(id => !existingRuleIds.has(id));
      
      if (orphanedRuleIds.length > 0) {
        console.log(`🗑️ Encontrados ${orphanedRuleIds.length} monitoramentos órfãos:`, orphanedRuleIds);
        
        for (const orphanedId of orphanedRuleIds) {
          console.log(`🛑 Removendo monitoramento órfão: ${orphanedId}`);
          await this.stopCloneMonitoring(orphanedId);
        }
        
        console.log(`✅ Limpeza de monitoramentos órfãos concluída`);
      } else {
        console.log('✅ Nenhum monitoramento órfão encontrado');
      }
    } catch (error) {
      console.error('❌ Erro ao limpar monitoramentos órfãos:', error);
    }
  }

  // NOVA FUNCIONALIDADE: Criar cliente robusto e otimizado
  async createRobustMonitoringClient(sessionData) {
    try {
      const sessionString = this.decryptSessionData(sessionData);
      const stringSession = new StringSession(sessionString);
      
      // VALIDAÇÃO ADICIONAL: Garantir que apiId é um número válido
      if (!this.apiId || typeof this.apiId !== 'number' || isNaN(this.apiId) || this.apiId <= 0) {
        throw new Error(`TELEGRAM_API_ID inválido: ${this.apiId}. Deve ser um número válido.`);
      }
      
      // VALIDAÇÃO ADICIONAL: Garantir que apiHash é uma string válida
      if (!this.apiHash || typeof this.apiHash !== 'string' || this.apiHash.trim() === '') {
        throw new Error(`TELEGRAM_API_HASH inválido: ${this.apiHash}. Deve ser uma string válida.`);
      }
      
      console.log(`🔧 Criando cliente robusto com API ID: ${this.apiId} (tipo: ${typeof this.apiId})`);
      
      const client = new TelegramClient(
        stringSession,
        this.apiId,
        this.apiHash,
        {
          // CONFIGURAÇÕES OTIMIZADAS PARA ESTABILIDADE
          connectionRetries: 3, // Reduzido para evitar loops
          requestRetries: 2,
          retryDelay: 3000, // Delay maior entre tentativas
          timeout: 30000, // Timeout mais conservador
          autoReconnect: false, // Desabilitado para controle manual
          useWSS: false, // TCP é mais estável
          floodSleepThreshold: 300, // Maior tolerância a flood
          
          // CONFIGURAÇÕES DE REDE OTIMIZADAS
          maxConcurrentDownloads: 1,
          downloadWorkers: 1,
          uploadWorkers: 1,
          takeoutWorkers: 1,
          
          // CONFIGURAÇÕES DE SISTEMA
          deviceModel: 'EasyTelegram-Stable',
          systemVersion: 'Server-1.0',
          appVersion: '2.0.0',
          langCode: 'pt',
          systemLangCode: 'pt-BR',
          
          // CONFIGURAÇÕES DE UPDATES OTIMIZADAS
          updatesTimeout: 0, // Desabilitar timeout de updates
          keepAliveTimeout: 0, // Desabilitar keep alive automático
          networkTimeout: 0, // Desabilitar timeout de rede
          pingInterval: 0, // Desabilitar ping automático
          
          // CONFIGURAÇÕES CUSTOMIZADAS
          baseLogger: {
            warn: () => {}, // Suprimir warnings
            error: (msg) => {
              // Só logar erros realmente críticos
              if (msg.includes('AUTH_KEY_INVALID') || 
                  msg.includes('SESSION_EXPIRED') ||
                  msg.includes('CONNECTION_DEVICE_ERROR') ||
                  msg.includes('Cannot find the DC')) {
                console.error('🚨 Erro crítico do cliente:', msg);
              }
            },
            info: () => {}, // Suprimir info
            debug: () => {} // Suprimir debug
          }
        }
      );
      
      // CONFIGURAR CLIENTE PARA MÁXIMA ESTABILIDADE
      await this.configureRobustClient(client);
      
      // CONECTAR COM RETRY INTELIGENTE
      await this.connectWithRetry(client, 3);
      
      console.log('✅ Cliente robusto criado e conectado com sucesso');
      return client;
      
    } catch (error) {
      console.error('❌ Falha ao criar cliente robusto:', error.message);
      
      // Se o erro for de configuração, não tentar reconectar
      if (error.message.includes('TELEGRAM_API_ID inválido') || 
          error.message.includes('TELEGRAM_API_HASH inválido')) {
        throw new Error(`Erro de configuração: ${error.message}. Verifique seu arquivo .env`);
      }
      
      throw error;
    }
  }

  // NOVA FUNCIONALIDADE: Configurar cliente para máxima estabilidade
  async configureRobustClient(client) {
    // PATCH 1: Interceptar e filtrar erros de timeout
    const originalInvoke = client.invoke.bind(client);
    client.invoke = async function(request, ordered = false) {
      try {
        return await originalInvoke(request, ordered);
      } catch (error) {
        // Filtrar erros que não são críticos
        if (error.message === 'TIMEOUT' || 
            error.message.includes('Connection timeout') ||
            error.message.includes('Request timeout')) {
          
          // Se for operação de updates, ignorar completamente
          if (request.className && (
              request.className.includes('GetDifference') ||
              request.className.includes('GetState') ||
              request.className.includes('GetChannelDifference')
            )) {
            console.log('⏰ Timeout em updates ignorado');
            return null;
          }
        }
        
        // Propagar apenas erros críticos
        throw error;
      }
    };
    
    // PATCH 2: Configurar sender para ignorar timeouts específicos
    const setupSenderPatch = () => {
      if (client._sender) {
        const originalSend = client._sender.send.bind(client._sender);
        client._sender.send = async function(request, ordered = false) {
          try {
            return await originalSend(request, ordered);
          } catch (error) {
            if (error.message === 'TIMEOUT' && 
                request.className && 
                request.className.includes('updates.')) {
              console.log('⏰ Timeout em sender de updates ignorado');
              return null;
            }
            throw error;
          }
        };
      }
    };
    
    // PATCH 3: Desabilitar update loop problemático
    client._updateLoop = async function() {
      console.log('📡 Update loop customizado iniciado (modo estável)');
      // Não fazer nada - deixar o cliente funcionar sem updates loop
      return new Promise(() => {}); // Promise infinita
    };
    
    // PATCH 4: Handler de eventos otimizado
    client.addEventHandler(async (event) => {
      // Ignorar eventos problemáticos
      if (event.className === 'UpdatesTooLong' ||
          (event.error && event.error.message === 'TIMEOUT')) {
        return; // Ignorar silenciosamente
      }
    });
    
    // PATCH 5: Configurar patches após conexão
    client.on('connected', () => {
      setupSenderPatch();
    });
  }

  // NOVA FUNCIONALIDADE: Conectar com retry inteligente
  async connectWithRetry(client, maxRetries = 3) {
    let lastError = null;
    
    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        console.log(`🔄 Tentativa de conexão ${attempt}/${maxRetries}`);
        
        // Desconectar primeiro se necessário
        if (client._sender && client._sender.isConnected()) {
          try {
            await client.disconnect();
          } catch (e) {
            // Ignorar erro de desconexão
          }
        }
        
        // Conectar com timeout
        await Promise.race([
          client.connect(),
          new Promise((_, reject) => 
            setTimeout(() => reject(new Error('Connection timeout')), 20000)
          )
        ]);
        
        console.log(`✅ Conexão estabelecida na tentativa ${attempt}`);
        return;
        
      } catch (error) {
        lastError = error;
        console.warn(`❌ Tentativa ${attempt} falhou:`, error.message);
        
        if (attempt < maxRetries) {
          // Delay exponencial com jitter
          const delay = Math.min(2000 * Math.pow(2, attempt - 1), 10000);
          const jitter = Math.random() * 1000;
          await new Promise(resolve => setTimeout(resolve, delay + jitter));
        }
      }
    }
    
    throw lastError || new Error('Falha ao conectar após todas as tentativas');
  }

  // NOVA FUNCIONALIDADE: Relatório de saúde do sistema
  getSystemHealthReport() {
    const report = {
      timestamp: new Date().toISOString(),
      activeMonitorings: this.activeMonitoring.size,
      circuitBreakers: {},
      reconnectionQueue: this.reconnectionQueue.size,
      memoryUsage: process.memoryUsage(),
      uptime: process.uptime(),
      recommendations: []
    };

    // Analisar circuit breakers
    for (const [sessionKey, breaker] of this.circuitBreakers.entries()) {
      report.circuitBreakers[sessionKey] = {
        state: breaker.state,
        failures: breaker.failures,
        lastFailure: breaker.lastFailure?.message,
        nextAttempt: breaker.nextAttempt ? new Date(breaker.nextAttempt).toISOString() : null
      };

      // Gerar recomendações
      if (breaker.state === 'OPEN' && breaker.failures > 10) {
        report.recommendations.push(`Sessão ${sessionKey} está com muitas falhas - considere verificar credenciais`);
      }
    }

    // Verificar uso de memória
    const memoryMB = report.memoryUsage.heapUsed / 1024 / 1024;
    if (memoryMB > 500) {
      report.recommendations.push(`Alto uso de memória (${memoryMB.toFixed(2)}MB) - considere reiniciar o serviço`);
    }

    // Verificar monitoramentos órfãos
    if (this.reconnectionQueue.size > 5) {
      report.recommendations.push(`Muitas reconexões pendentes (${this.reconnectionQueue.size}) - sistema pode estar instável`);
    }

    return report;
  }

  // NOVA FUNCIONALIDADE: Limpeza profunda do sistema
  async performDeepCleanup() {
    console.log('🧹 Iniciando limpeza profunda do sistema...');
    
    let cleaned = 0;
    
    // Limpar circuit breakers antigos
    const now = Date.now();
    const dayAgo = now - (24 * 60 * 60 * 1000);
    
    for (const [sessionKey, breaker] of this.circuitBreakers.entries()) {
      if (breaker.state === 'OPEN' && breaker.nextAttempt && breaker.nextAttempt < dayAgo) {
        this.circuitBreakers.delete(sessionKey);
        cleaned++;
      }
    }
    
    // Limpar reconexões órfãs
    for (const [sessionKey, reconnection] of this.reconnectionQueue.entries()) {
      const age = now - reconnection.scheduled;
      if (age > 30 * 60 * 1000) { // 30 minutos
        this.reconnectionQueue.delete(sessionKey);
        cleaned++;
      }
    }
    
    // Forçar garbage collection se disponível
    if (global.gc) {
      global.gc();
      console.log('🗑️ Garbage collection executado');
    }
    
    console.log(`🧹 Limpeza profunda concluída: ${cleaned} itens removidos`);
    return cleaned;
  }

  // Get contacts and bots from session
  async getContactsAndBots(sessionData, userId = null) {
    const client = await this.getClient(sessionData);
    
    try {
      console.log('🔍 Buscando contatos e bots da sessão...');
      
      // Buscar todos os diálogos (conversas) da conta
      const allResults = [];
      let offsetDate = 0;
      let offsetId = 0;
      let offsetPeer = new Api.InputPeerEmpty();
      let hasMore = true;
      let pageCount = 0;
      const maxPages = 10; // Limitar para evitar loops infinitos
      
      // Buscar bots próprios do banco de dados (se temos acesso ao userId)
      let ownBotUsernames = [];
      try {
        // Usar userId passado como parâmetro
        if (userId) {
          const ownBots = await this.getBotsFromDatabase(userId);
          ownBotUsernames = ownBots.map(bot => bot.username.toLowerCase());
          console.log(`📋 Bots próprios no banco: ${ownBotUsernames.join(', ')}`);
        }
      } catch (dbError) {
        console.warn('⚠️ Erro ao buscar bots próprios do banco:', dbError.message);
      }
      
      while (hasMore && pageCount < maxPages) {
        try {
          console.log(`📄 Buscando página ${pageCount + 1}...`);
          
          const dialogs = await client.invoke(
            new Api.InvokeWithoutUpdates({
              query: new Api.messages.GetDialogs({
                offsetDate: offsetDate,
                offsetId: offsetId,
                offsetPeer: offsetPeer,
                limit: 100,
                hash: this.toBigInt(0)
              })
            })
          );
          
          if (!dialogs.dialogs || dialogs.dialogs.length === 0) {
            console.log('📄 Nenhum diálogo encontrado, finalizando busca');
            hasMore = false;
            break;
          }
          
          console.log(`📄 Página ${pageCount + 1}: ${dialogs.dialogs.length} diálogos, ${dialogs.users?.length || 0} usuários`);
          
          // Processar usuários (incluindo bots) desta página
          if (dialogs.users && dialogs.users.length > 0) {
            for (const user of dialogs.users) {
              // Filtrar apenas bots (user.bot === true)
              if (user.bot) {
                // Verificar se é um bot próprio (do banco de dados)
                const isOwnBot = user.username && ownBotUsernames.includes(user.username.toLowerCase());
                
                // PULAR bots próprios - eles já estão na aba do BotFather
                if (isOwnBot) {
                  console.log(`⏭️ Bot próprio ignorado: @${user.username} (já está na aba BotFather)`);
                  continue;
                }
                
                // Buscar informações adicionais do bot de terceiros
                let botInfo = null;
                let botToken = null;
                let botLink = null;
                
                try {
                  // Tentar obter informações detalhadas do bot
                  if (user.username) {
                    // Gerar link do bot
                    botLink = `https://t.me/${user.username}`;
                  }
                  
                } catch (botInfoError) {
                  console.warn(`⚠️ Erro ao obter informações do bot ${user.username}:`, botInfoError.message);
                }
                
                const result = {
                  id: user.id.toString(),
                  firstName: user.firstName || '',
                  lastName: user.lastName || '',
                  username: user.username || '',
                  isBot: true,
                  type: 'bot',
                  isContact: user.contact || false,
                  isVerified: user.verified || false,
                  isPremium: user.premium || false,
                  phone: user.phone || '',
                  // Informações para bots de terceiros
                  isOwnBot: false, // Sempre false aqui pois filtramos os próprios
                  botToken: null, // Bots de terceiros não têm token
                  botLink: botLink,
                  botId: user.username ? user.username.replace('@', '') : null,
                  createdByUser: false, // Bot de terceiros
                  hasToken: false // Bots de terceiros não têm token disponível
                };
                
                // Evitar duplicatas
                const exists = allResults.find(r => r.id === result.id);
                if (!exists) {
                  allResults.push(result);
                  console.log(`🤖 Bot de terceiros: ${result.firstName} (@${result.username})`);
                }
              } else if (user.username) {
                // Usuários normais com username
                const result = {
                  id: user.id.toString(),
                  firstName: user.firstName || '',
                  lastName: user.lastName || '',
                  username: user.username || '',
                  isBot: false,
                  type: 'user',
                  isContact: user.contact || false,
                  isVerified: user.verified || false,
                  isPremium: user.premium || false,
                  phone: user.phone || ''
                };
                
                const exists = allResults.find(r => r.id === result.id);
                if (!exists) {
                  allResults.push(result);
                }
              }
            }
          }
          
          pageCount++;
          
          // Se retornou menos que o limite, não há mais páginas
          if (dialogs.dialogs.length < 100) {
            hasMore = false;
          } else {
            // Configurar offset para próxima página
            const lastDialog = dialogs.dialogs[dialogs.dialogs.length - 1];
            if (lastDialog && lastDialog.topMessage) {
              offsetDate = lastDialog.topMessage;
              offsetId = lastDialog.topMessage;
              offsetPeer = lastDialog.peer;
            } else {
              hasMore = false;
            }
          }
        } catch (pageError) {
          console.warn(`⚠️ Erro ao buscar página ${pageCount + 1}:`, pageError.message);
          hasMore = false;
        }
      }
      
      // Separar bots de usuários (agora só temos bots de terceiros)
      const allBots = allResults.filter(item => item.isBot);
      const thirdPartyBots = allBots; // Todos os bots aqui são de terceiros
      const users = allResults.filter(item => !item.isBot);
      
      console.log(`✅ Busca finalizada: ${thirdPartyBots.length} bots de terceiros e ${users.length} usuários`);
      
      return {
        bots: thirdPartyBots,
        users,
        total: allResults.length,
        stats: {
          totalBots: thirdPartyBots.length,
          totalUsers: users.length
        }
      };
    } catch (error) {
      console.error('❌ Erro ao buscar contatos e bots:', error);
      throw error;
    } finally {
      await client.disconnect();
    }
  }

  // Get bots directly from BotFather (otimizado)
  async getBotsFromBotFather(sessionData, userId = null, sessionId = null, forceRefresh = false) {
    console.log(`🤖 Conversando com @BotFather para obter lista de bots...`);
    
    const client = new TelegramClient(
      new StringSession(sessionData.sessionString || sessionData.session),
      parseInt(process.env.TELEGRAM_API_ID),
      process.env.TELEGRAM_API_HASH,
      { connectionRetries: 5 }
    );

    try {
      await client.connect();
      
      const botFatherEntity = await client.getEntity('BotFather');
      
      // Enviar comando /mybots para listar bots
      await client.sendMessage(botFatherEntity, { message: '/mybots' });
      await new Promise(resolve => setTimeout(resolve, 3000));
      
      const messages = await client.getMessages(botFatherEntity, { limit: 10 });
      let botList = [];
      let botFatherBotNames = []; // Lista de bots que realmente existem no @BotFather
      
      for (const message of messages) {
        if (message.message) {
          console.log(`🔍 Analisando mensagem: "${message.message.substring(0, 100)}..."`);
          
          // Procurar por lista de bots na mensagem
          if (message.message.includes('Choose a bot') || 
              message.message.includes('Select a bot') ||
              message.message.includes('Your bots') ||
              message.replyMarkup) {
            
            // Extrair nomes de bots da mensagem de texto
            const botMatches = message.message.match(/@(\w+)/g);
            if (botMatches) {
              botMatches.forEach(match => {
                const botName = match.replace('@', '');
                if (botName !== 'BotFather') {
                  botFatherBotNames.push(botName);
                }
              });
            }
            
            // Extrair bots dos botões inline
            if (message.replyMarkup && message.replyMarkup.rows) {
              for (const row of message.replyMarkup.rows) {
                for (const button of row.buttons) {
                  if (button.text && button.text.includes('@')) {
                    const botName = button.text.replace('@', '').trim();
                    if (botName !== 'BotFather' && !botFatherBotNames.includes(botName)) {
                      botFatherBotNames.push(botName);
                    }
                  }
                }
              }
            }
            break;
          }
          
          // Verificar se não há bots
          if (message.message.includes('You have no bots') || 
              message.message.includes('No bots found') ||
              message.message.includes('You don\'t have any bots')) {
            console.log('ℹ️ Usuário não possui bots no @BotFather');
            botFatherBotNames = [];
            break;
          }
        }
      }
      
      console.log(`📋 Bots encontrados no @BotFather: ${botFatherBotNames.length}`, botFatherBotNames);
      
      if (userId && sessionId) {
        // Buscar bots salvos no banco para comparação
        const { PrismaClient } = require('@prisma/client');
        const prisma = new PrismaClient();
        
        const savedBots = await prisma.bot.findMany({
          where: {
            userId: userId,
            sessionId: sessionId
          }
        });
        
        console.log(`📋 Bots salvos no banco: ${savedBots.length}`, savedBots.map(b => b.username));
        
        // Identificar bots que foram excluídos externamente
        const deletedExternally = savedBots.filter(savedBot => 
          !botFatherBotNames.includes(savedBot.username)
        );
        
        if (deletedExternally.length > 0) {
          console.log(`🗑️ Bots excluídos externamente detectados: ${deletedExternally.length}`);
          
          for (const deletedBot of deletedExternally) {
            console.log(`❌ Bot @${deletedBot.username} foi excluído externamente, removendo do banco...`);
            
            // Remover bot do banco de dados
            await prisma.bot.delete({
              where: { id: deletedBot.id }
            });
            
            // Log da atividade
            await this.logCloneActivity(null, {
              type: 'bot_deleted_externally',
              description: `Bot @${deletedBot.username} foi excluído externamente do @BotFather e removido do sistema`,
              userId: userId,
              sessionId: sessionId,
              botId: deletedBot.id,
              botUsername: deletedBot.username,
              deletedFromBotFather: true,
              deletedFromDatabase: true,
              reason: 'external_deletion'
            });
          }
        }
        
        // Construir lista atualizada de bots
        for (const botName of botFatherBotNames) {
          const existingBot = savedBots.find(b => b.username === botName);
          
          if (existingBot) {
            // Bot já existe no banco, apenas atualizar informações
            botList.push({
              id: existingBot.id,
              name: existingBot.name,
              username: existingBot.username,
              token: existingBot.token,
              hasToken: existingBot.hasToken,
              isActive: existingBot.isActive,
              status: existingBot.status,
              botLink: `https://t.me/${botName}`,
              source: 'BOTFATHER',
              description: existingBot.description,
              lastActivity: existingBot.lastActivity,
              messagesCount: existingBot.messagesCount || 0,
              createdAt: existingBot.createdAt,
              updatedAt: existingBot.updatedAt,
              existsInBotFather: true
            });
          } else {
            // Bot novo encontrado no @BotFather, criar entrada básica
            const newBot = await prisma.bot.create({
              data: {
                name: botName.replace('_bot', '').replace('bot', ''),
                username: botName,
                token: null,
                hasToken: false,
                isActive: false,
                status: 'OFFLINE',
                botLink: `https://t.me/${botName}`,
                source: 'BOTFATHER',
                description: `Bot detectado automaticamente no @BotFather`,
                userId: userId,
                sessionId: sessionId,
                messagesCount: 0
              }
            });
            
            console.log(`✅ Novo bot detectado e salvo: @${botName}`);
            
            botList.push({
              id: newBot.id,
              name: newBot.name,
              username: newBot.username,
              token: newBot.token,
              hasToken: newBot.hasToken,
              isActive: newBot.isActive,
              status: newBot.status,
              botLink: newBot.botLink,
              source: newBot.source,
              description: newBot.description,
              lastActivity: newBot.lastActivity,
              messagesCount: newBot.messagesCount,
              createdAt: newBot.createdAt,
              updatedAt: newBot.updatedAt,
              existsInBotFather: true
            });
          }
        }
        
        await prisma.$disconnect();
        
        return {
          bots: botList,
          total: botList.length,
          message: `${botList.length} bots sincronizados com @BotFather${deletedExternally.length > 0 ? ` (${deletedExternally.length} removidos)` : ''}`,
          syncInfo: {
            totalInBotFather: botFatherBotNames.length,
            totalInDatabase: botList.length,
            deletedExternally: deletedExternally.length,
            deletedBots: deletedExternally.map(b => b.username)
          }
        };
      } else {
        // Modo simples - apenas retornar lista básica
        botList = botFatherBotNames.map(botName => ({
          name: botName.replace('_bot', '').replace('bot', ''),
          username: botName,
          botLink: `https://t.me/${botName}`,
          source: 'BOTFATHER',
          hasToken: false,
          canGetToken: true,
          existsInBotFather: true
        }));
        
        return {
          bots: botList,
          total: botList.length,
          message: `${botList.length} bots encontrados no @BotFather`
        };
      }
      
    } catch (error) {
      console.error('❌ Erro ao buscar bots do @BotFather:', error);
      throw error;
    } finally {
      try {
        await client.disconnect();
      } catch (disconnectError) {
        console.warn('⚠️ Erro ao desconectar cliente:', disconnectError.message);
      }
    }
  }

  // Get specific bot token from BotFather
  async getBotTokenFromBotFather(sessionData, botName) {
    const client = await this.getClient(sessionData);
    
    try {
      console.log(`🔑 Obtendo token específico do bot: ${botName}`);
      
      // Encontrar o @BotFather
      const botFatherEntity = await client.getEntity('BotFather');
      
      // Passo 1: Enviar /mybots
      console.log('📤 Enviando comando /mybots...');
      await client.sendMessage(botFatherEntity, { message: '/mybots' });
      await new Promise(resolve => setTimeout(resolve, 4000));
      
      // Buscar mensagem com lista de bots
      let messages = await client.getMessages(botFatherEntity, { limit: 10 });
      
      let botListMessage = null;
      let targetBotButton = null;
      
      // Procurar mensagem com lista de bots
      for (const message of messages) {
        if (message.message && message.message.includes('Choose a bot')) {
          botListMessage = message;
          console.log('✅ Lista de bots encontrada');
          
          // Procurar o bot específico nos botões
          if (message.replyMarkup && message.replyMarkup.rows) {
            for (const row of message.replyMarkup.rows) {
              for (const button of row.buttons) {
                if (button.text && (
                  button.text.includes(botName) || 
                  button.text.includes(botName.replace('@', ''))
                )) {
                  targetBotButton = {
                    text: button.text,
                    data: button.data,
                    messageId: message.id
                  };
                  console.log(`✅ Bot ${botName} encontrado nos botões: ${button.text}`);
                  break;
                }
              }
              if (targetBotButton) break;
            }
          }
          break;
        }
      }
      
      if (!botListMessage || !targetBotButton) {
        throw new Error(`Bot ${botName} não encontrado na lista do @BotFather`);
      }
      
      // Passo 2: Clicar no bot específico via callback
      console.log(`📤 Enviando callback para selecionar bot: ${targetBotButton.text}`);
      
      const botCallbackResult = await client.invoke(
        new Api.messages.GetBotCallbackAnswer({
          peer: botFatherEntity,
          msgId: targetBotButton.messageId,
          data: targetBotButton.data
        })
      );
      
      console.log(`✅ Bot selecionado via callback:`, botCallbackResult);
      
      // Aguardar resposta com opções do bot
      await new Promise(resolve => setTimeout(resolve, 4000));
      
      // Passo 3: Buscar mensagem com opções do bot (incluindo "API Token")
      messages = await client.getMessages(botFatherEntity, { limit: 8 });
      
      let botOptionsMessage = null;
      let apiTokenButton = null;
      
      for (const message of messages) {
        console.log(`🔍 Analisando mensagem: "${message.message?.substring(0, 100)}..."`);
        
        if (message.message && (
          message.message.includes(targetBotButton.text) ||
          message.message.includes('What do you want to do') ||
          message.message.includes('Choose an action')
        )) {
          botOptionsMessage = message;
          console.log('✅ Mensagem com opções do bot encontrada');
          
          // Procurar botão "API Token"
          if (message.replyMarkup && message.replyMarkup.rows) {
            for (const row of message.replyMarkup.rows) {
              for (const button of row.buttons) {
                console.log(`🔘 Opção disponível: "${button.text}"`);
                
                if (button.text && (
                  button.text.includes('API Token') ||
                  button.text.includes('Token') ||
                  button.text.toLowerCase().includes('token')
                )) {
                  apiTokenButton = {
                    text: button.text,
                    data: button.data,
                    messageId: message.id
                  };
                  console.log(`✅ Botão "API Token" encontrado: ${button.text}`);
                  break;
                }
              }
              if (apiTokenButton) break;
            }
          }
          break;
        }
      }
      
      if (!botOptionsMessage || !apiTokenButton) {
        console.warn('⚠️ Botão "API Token" não encontrado, tentando buscar token na mensagem atual');
        
        // Tentar encontrar token nas mensagens existentes
        for (const msg of messages) {
          if (msg.message) {
            const tokenMatch = msg.message.match(/(\d+:[A-Za-z0-9_-]{35,})/);
            if (tokenMatch) {
              console.log(`✅ Token encontrado diretamente: ${tokenMatch[1].substring(0, 20)}...`);
              return {
                token: tokenMatch[1],
                botName: botName,
                success: true,
                message: 'Token obtido diretamente da mensagem'
              };
            }
          }
        }
        
        throw new Error('Botão "API Token" não encontrado e token não visível');
      }
      
      // Passo 4: Clicar no botão "API Token" via callback
      console.log(`📤 Enviando callback para "API Token": ${apiTokenButton.text}`);
      
      const tokenCallbackResult = await client.invoke(
        new Api.messages.GetBotCallbackAnswer({
          peer: botFatherEntity,
          msgId: apiTokenButton.messageId,
          data: apiTokenButton.data
        })
      );
      
      console.log(`✅ Callback "API Token" enviado:`, tokenCallbackResult);
      
      // Aguardar resposta com o token
      await new Promise(resolve => setTimeout(resolve, 4000));
      
      // Passo 5: Buscar mensagem com o token
      const tokenMessages = await client.getMessages(botFatherEntity, { limit: 5 });
      
      for (const msg of tokenMessages) {
        if (msg.message) {
          console.log(`🔍 Analisando mensagem de token: "${msg.message.substring(0, 100)}..."`);
          
          // Procurar por token na mensagem
          const tokenMatch = msg.message.match(/(\d+:[A-Za-z0-9_-]{35,})/);
          if (tokenMatch) {
            console.log(`✅ Token obtido para ${botName}: ${tokenMatch[1].substring(0, 20)}...`);
            return {
              token: tokenMatch[1],
              botName: botName,
              success: true,
              message: 'Token obtido via callback do @BotFather'
            };
          }
          
          // Se a mensagem menciona o token mas não o mostra
          if (msg.message.includes('Use this token') || msg.message.includes('API Token')) {
            console.log('📄 Mensagem sobre token encontrada, mas token não visível');
          }
        }
      }
      
      // Se chegou até aqui, não conseguiu obter o token
      console.log(`⚠️ Não foi possível obter o token para ${botName} via callbacks`);
      return {
        token: '',
        botName: botName,
        success: false,
        message: 'Token não encontrado após sequência de callbacks. Pode ser necessário tentar novamente ou obter manualmente.'
      };
      
    } catch (error) {
      console.error(`❌ Erro ao obter token do bot ${botName}:`, error);
      return {
        token: '',
        botName: botName,
        success: false,
        message: `Erro ao obter token via callback: ${error.message}`
      };
    } finally {
      try {
        await client.disconnect();
      } catch (disconnectError) {
        console.warn('⚠️ Erro ao desconectar cliente:', disconnectError.message);
      }
    }
  }

  // Save bots to database linked to session
  async saveBotToDatabase(userId, sessionId, botData) {
    try {
      const { PrismaClient } = require('@prisma/client');
      const prisma = new PrismaClient();
      
      // Verificar se o bot já existe
      const existingBot = await prisma.bot.findUnique({
        where: {
          userId_username: {
            userId: userId,
            username: botData.username
          }
        }
      });
      
      if (existingBot) {
        // Atualizar bot existente
        const updatedBot = await prisma.bot.update({
          where: { id: existingBot.id },
          data: {
            sessionId: sessionId,
            name: botData.name,
            token: botData.token || existingBot.token,
            firstName: botData.firstName || existingBot.firstName,
            description: botData.description || existingBot.description,
            botLink: botData.botLink,
            source: 'BOTFATHER',
            hasToken: !!botData.token,
            canGetToken: botData.canGetToken || false,
            callbackData: botData.callbackData,
            messageId: botData.messageId,
            lastActivity: new Date(),
            updatedAt: new Date()
          }
        });
        
        await prisma.$disconnect();
        console.log(`✅ Bot ${botData.username} atualizado no banco`);
        return updatedBot;
      } else {
        // Criar novo bot
        const newBot = await prisma.bot.create({
          data: {
            userId: userId,
            sessionId: sessionId,
            name: botData.name,
            token: botData.token,
            username: botData.username,
            firstName: botData.firstName,
            description: botData.description || 'Bot criado no @BotFather',
            botLink: botData.botLink,
            source: 'BOTFATHER',
            hasToken: !!botData.token,
            canGetToken: botData.canGetToken || false,
            callbackData: botData.callbackData,
            messageId: botData.messageId,
            lastActivity: new Date()
          }
        });
        
        await prisma.$disconnect();
        console.log(`✅ Bot ${botData.username} salvo no banco`);
        return newBot;
      }
      
    } catch (error) {
      console.error('❌ Erro ao salvar bot no banco:', error);
      throw error;
    }
  }

  // Get bots from database for a specific session
  async getBotsFromDatabase(userId, sessionId = null) {
    try {
      const { PrismaClient } = require('@prisma/client');
      const prisma = new PrismaClient();
      
      const whereClause = { userId };
      if (sessionId) {
        whereClause.sessionId = sessionId;
      }
      
      const bots = await prisma.bot.findMany({
        where: whereClause,
        include: {
          session: {
            select: {
              sessionName: true,
              phoneNumber: true,
              isConnected: true
            }
          }
        },
        orderBy: {
          createdAt: 'desc'
        }
      });
      
      await prisma.$disconnect();
      return bots;
      
    } catch (error) {
      console.error('❌ Erro ao buscar bots do banco:', error);
      throw error;
    }
  }

  // Delete bots when session is deleted
  async deleteBotsForSession(sessionId) {
    try {
      const { PrismaClient } = require('@prisma/client');
      const prisma = new PrismaClient();
      
      const deletedBots = await prisma.bot.deleteMany({
        where: {
          sessionId: sessionId
        }
      });
      
      await prisma.$disconnect();
      console.log(`✅ ${deletedBots.count} bots removidos para a sessão ${sessionId}`);
      return deletedBots;
      
    } catch (error) {
      console.error('❌ Erro ao deletar bots da sessão:', error);
      throw error;
    }
  }

  // Update bots list from BotFather (check for new, removed or changed bots)
  async updateBotsFromBotFather(sessionData, userId, sessionId) {
    console.log(`🔄 Atualizando lista de bots do @BotFather para usuário ${userId}...`);
    
    try {
      // Buscar bots atualizados do @BotFather (forçar refresh)
      const result = await this.getBotsFromBotFather(sessionData, userId, sessionId, true);
      
      console.log(`✅ Sincronização concluída: ${result.total} bots ativos`);
      
      if (result.syncInfo) {
        console.log(`📊 Estatísticas da sincronização:
          - Bots no @BotFather: ${result.syncInfo.totalInBotFather}
          - Bots no banco: ${result.syncInfo.totalInDatabase}
          - Removidos externamente: ${result.syncInfo.deletedExternally}
          ${result.syncInfo.deletedBots.length > 0 ? `- Bots removidos: ${result.syncInfo.deletedBots.join(', ')}` : ''}`);
      }
      
      return {
        bots: result.bots,
        message: result.message,
        stats: {
          total: result.total,
          added: 0, // Será calculado se necessário
          removed: result.syncInfo?.deletedExternally || 0,
          updated: result.total,
          deletedExternally: result.syncInfo?.deletedBots || []
        },
        syncInfo: result.syncInfo
      };
      
    } catch (error) {
      console.error('❌ Erro ao atualizar bots do @BotFather:', error);
      throw error;
    }
  }

  // Create new bot automatically via BotFather with callbacks
  async createBotWithBotFather(sessionData, userId, sessionId, botConfig) {
    console.log(`🤖 Criando bot automaticamente: ${botConfig.name} (@${botConfig.username})`);
    
    // Usar cliente existente em vez de criar novo para evitar AUTH_KEY_UNREGISTERED
    const client = await this.getClient(sessionData);
    
    try {
      const botFatherEntity = await client.getEntity('BotFather');
      console.log('✅ Conectado ao @BotFather');
      
      // Passo 1: Enviar comando /newbot
      console.log('📤 Enviando comando /newbot...');
      await client.sendMessage(botFatherEntity, { message: '/newbot' });
      await new Promise(resolve => setTimeout(resolve, 2000));
      
      // Passo 2: Enviar nome do bot
      console.log(`📤 Enviando nome do bot: ${botConfig.name}`);
      await client.sendMessage(botFatherEntity, { message: botConfig.name });
      await new Promise(resolve => setTimeout(resolve, 2000));
      
      // Passo 3: Enviar username do bot
      const username = botConfig.username.endsWith('bot') ? botConfig.username : `${botConfig.username}bot`;
      console.log(`📤 Enviando username: ${username}`);
      await client.sendMessage(botFatherEntity, { message: username });
      await new Promise(resolve => setTimeout(resolve, 4000));
      
      // Passo 4: Verificar se bot foi criado e obter token
      const responseMessages = await client.getMessages(botFatherEntity, { limit: 5 });
      
      let botToken = null;
      let creationConfirmed = false;
      
      for (const msg of responseMessages) {
        if (msg.message) {
          console.log(`🔍 Resposta: "${msg.message.substring(0, 100)}..."`);
          
          // Procurar por token (formato: números:letras)
          const tokenMatch = msg.message.match(/\b\d{8,10}:[A-Za-z0-9_-]{35}\b/);
          if (tokenMatch) {
            botToken = tokenMatch[0];
            creationConfirmed = true;
            console.log(`✅ Bot criado com sucesso! Token: ${botToken.substring(0, 20)}...`);
            break;
          }
          
          // Verificar erros comuns
          if (msg.message.includes('already taken') || 
              msg.message.includes('is taken') ||
              msg.message.includes('choose a different username')) {
            throw new Error(`Username @${username} já está em uso. Escolha outro nome.`);
          }
          
          if (msg.message.includes('invalid') || 
              msg.message.includes('must end in') ||
              msg.message.includes('minimum length')) {
            throw new Error(`Username @${username} é inválido. Deve terminar com 'bot' e ter pelo menos 5 caracteres.`);
          }
        }
      }
      
      if (!creationConfirmed || !botToken) {
        throw new Error('Bot não foi criado ou token não foi encontrado');
      }
      
      // Passo 5: Salvar bot no banco de dados
      console.log('💾 Salvando bot no banco de dados...');
      
      const botData = {
        name: botConfig.name,
        username: username,
        token: botToken,
        description: botConfig.description || `Bot criado automaticamente: ${botConfig.name}`,
        isActive: false
      };
      
      const savedBot = await this.saveBotToDatabase(userId, sessionId, botData);
      
      return {
        success: true,
        message: `Bot @${username} criado com sucesso!`,
        bot: savedBot,
        token: botToken,
        instructions: [
          `✅ Bot @${username} criado no @BotFather`,
          `🔑 Token gerado automaticamente`,
          `💾 Salvo no banco de dados`,
          `📝 Use o token para configurar seu bot`,
          `⚠️ Mantenha o token seguro - não compartilhe!`
        ]
      };
      
    } catch (error) {
      console.error(`❌ Erro ao criar bot ${botConfig.name}:`, error);
      
      // Tentar cancelar se algo deu errado
      try {
        const botFatherEntity = await client.getEntity('BotFather');
        await client.sendMessage(botFatherEntity, { message: '/cancel' });
      } catch (cancelError) {
        console.warn('⚠️ Não foi possível cancelar processo no BotFather:', cancelError.message);
      }
      
      return {
        success: false,
        message: error.message || `Erro ao criar bot ${botConfig.name}`,
        error: error.message
      };
    }
    // Não desconectar aqui pois estamos usando cliente gerenciado
  }

  // Delete bot automatically from BotFather with callbacks
  async deleteBotFromBotFather(sessionData, userId, sessionId, botUsername) {
    console.log(`🗑️ Iniciando exclusão do bot @${botUsername} via @BotFather...`);
    
    // Usar cliente existente em vez de criar novo para evitar AUTH_KEY_UNREGISTERED
    const client = await this.getClient(sessionData);
    
    try {
      const botFatherEntity = await client.getEntity('BotFather');
      console.log('✅ Conectado ao @BotFather');
      
      // Passo 1: Enviar comando /deletebot
      console.log('📤 Enviando comando /deletebot...');
      await client.sendMessage(botFatherEntity, { message: '/deletebot' });
      await new Promise(resolve => setTimeout(resolve, 2000));
      
      // Passo 2: Enviar @username do bot
      console.log(`📤 Enviando @${botUsername}...`);
      await client.sendMessage(botFatherEntity, { message: `@${botUsername}` });
      await new Promise(resolve => setTimeout(resolve, 3000));
      
      // Passo 3: Verificar se bot foi encontrado e confirmar exclusão
      const confirmMessages = await client.getMessages(botFatherEntity, { limit: 3 });
      
      let confirmationNeeded = false;
      for (const msg of confirmMessages) {
        if (msg.message) {
          console.log(`🔍 Resposta: "${msg.message.substring(0, 100)}..."`);
          
          if (msg.message.includes('Are you sure') || 
              msg.message.includes('selected @') ||
              msg.message.includes('Send \'Yes, I am totally sure.\'')) {
            confirmationNeeded = true;
            console.log('✅ Bot encontrado, confirmação necessária');
            break;
          }
          
          if (msg.message.includes('not found') || 
              msg.message.includes('No bot') ||
              msg.message.includes('doesn\'t exist')) {
            throw new Error(`Bot @${botUsername} não encontrado no @BotFather`);
          }
        }
      }
      
      if (!confirmationNeeded) {
        throw new Error('Resposta inesperada do @BotFather');
      }
      
      // Passo 4: Enviar confirmação final
      console.log('📤 Enviando confirmação: "Yes, I am totally sure."');
      await client.sendMessage(botFatherEntity, { message: 'Yes, I am totally sure.' });
      await new Promise(resolve => setTimeout(resolve, 4000));
      
      // Passo 5: Verificar se exclusão foi bem-sucedida
      const finalMessages = await client.getMessages(botFatherEntity, { limit: 3 });
      
      let deletionConfirmed = false;
      for (const msg of finalMessages) {
        if (msg.message) {
          console.log(`🔍 Resultado: "${msg.message.substring(0, 100)}..."`);
          
          if (msg.message.includes('deleted') || 
              msg.message.includes('Done!') ||
              msg.message.includes('Bot deleted')) {
            deletionConfirmed = true;
            console.log(`✅ Bot @${botUsername} excluído com sucesso do @BotFather`);
            break;
          }
        }
      }
      
      if (!deletionConfirmed) {
        throw new Error('Exclusão não foi confirmada pelo @BotFather');
      }
      
      // Passo 6: Remover bot do banco de dados
      console.log('💾 Removendo bot do banco de dados...');
      await prisma.bot.deleteMany({
        where: {
          username: botUsername,
          userId: userId,
          sessionId: sessionId
        }
      });
      
      // Log da atividade
      await this.logCloneActivity(null, {
        type: 'bot_deleted_botfather',
        description: `Bot @${botUsername} foi excluído do @BotFather e removido do sistema`,
        userId: userId,
        sessionId: sessionId,
        botUsername: botUsername,
        deletedFromBotFather: true,
        deletedFromDatabase: true,
        reason: 'user_requested_deletion'
      });
      
      return {
        success: true,
        message: `Bot @${botUsername} excluído com sucesso!`,
        deletedFromBotFather: true,
        deletedFromDatabase: true
      };
      
    } catch (error) {
      console.error(`❌ Erro ao excluir bot @${botUsername}:`, error);
      
      // Tentar cancelar se algo deu errado
      try {
        const botFatherEntity = await client.getEntity('BotFather');
        await client.sendMessage(botFatherEntity, { message: '/cancel' });
      } catch (cancelError) {
        console.warn('⚠️ Não foi possível cancelar processo no BotFather:', cancelError.message);
      }
      
      return {
        success: false,
        message: error.message || `Erro ao excluir bot @${botUsername}`,
        error: error.message
      };
    }
    // Não desconectar aqui pois estamos usando cliente gerenciado
  }

  // Função para obter token de bot usando comando direto /token
  async getBotTokenDirect(sessionData, botUsername) {
    console.log(`🔑 Obtendo token do bot @${botUsername} via comando /token...`);
    
    const client = new TelegramClient(
      new StringSession(sessionData.session),
      parseInt(process.env.TELEGRAM_API_ID),
      process.env.TELEGRAM_API_HASH,
      { connectionRetries: 5 }
    );
    
    try {
      await client.connect();
      
      const botFatherEntity = await client.getEntity('BotFather');
      console.log('✅ Conectado ao @BotFather');
      
      // Enviar comando /token
      console.log('📤 Enviando comando /token...');
      await client.sendMessage(botFatherEntity, { message: '/token' });
      await new Promise(resolve => setTimeout(resolve, 2000));
      
      // Enviar @username do bot
      console.log(`📤 Enviando @${botUsername}...`);
      await client.sendMessage(botFatherEntity, { message: `@${botUsername}` });
      await new Promise(resolve => setTimeout(resolve, 3000));
      
      // Buscar resposta com o token
      const tokenMessages = await client.getMessages(botFatherEntity, { limit: 3 });
      
      for (const msg of tokenMessages) {
        if (msg.message) {
          console.log(`🔍 Resposta: "${msg.message.substring(0, 50)}..."`);
          
          // Procurar por token (formato: números:letras)
          const tokenMatch = msg.message.match(/\b\d{8,10}:[A-Za-z0-9_-]{35}\b/);
          if (tokenMatch) {
            const token = tokenMatch[0];
            console.log(`✅ Token encontrado: ${token.substring(0, 20)}...`);
            return {
              success: true,
              token: token,
              botUsername: botUsername
            };
          }
          
          if (msg.message.includes('not found') || 
              msg.message.includes('No bot') ||
              msg.message.includes('doesn\'t exist')) {
            throw new Error(`Bot @${botUsername} não encontrado no @BotFather`);
          }
        }
      }
      
      throw new Error('Token não encontrado na resposta do @BotFather');
      
    } catch (error) {
      console.error(`❌ Erro ao obter token do bot @${botUsername}:`, error);
      return {
        success: false,
        message: error.message || `Erro ao obter token do bot @${botUsername}`,
        error: error.message,
        botUsername: botUsername
      };
    } finally {
      try {
        await client.disconnect();
      } catch (disconnectError) {
        console.warn('⚠️ Erro ao desconectar cliente:', disconnectError.message);
      }
    }
  }

  // Remove any admin (bot or user) from a group/channel with enhanced error handling
  async removeAdmin(sessionData, groupId, adminId, removeFromGroup = false) {
    console.log(`🗑️ ${removeFromGroup ? 'Removendo' : 'Despromovendo'} administrador ${adminId} do grupo/canal ${groupId}`);
    
    const client = await this.getClient(sessionData);
    
    try {
      // Get channel entity with proper access hash
      const channelEntity = await this.getChannelEntity(client, groupId);
      
      if (!channelEntity) {
        throw new Error(`Não foi possível encontrar o grupo/canal ${groupId}`);
      }

      // Try multiple strategies to find the user/bot entity
      let userEntity = null;
      let searchStrategies = [];
      
      if (adminId.toString().startsWith('@')) {
        // Username provided
        searchStrategies = [
          () => client.getEntity(adminId),
          () => client.getEntity(adminId.slice(1)), // Remove @ if present
        ];
      } else {
        // User ID provided - try multiple approaches
        const userId = this.toBigInt(adminId);
        searchStrategies = [
          // Try direct getEntity with BigInt ID
          () => client.getEntity(userId),
          // Try with PeerUser
          () => client.getEntity(new Api.PeerUser({ userId: userId })),
          // Try to find in current group admins first
          async () => {
            console.log('🔍 Procurando usuário na lista atual de administradores...');
            const admins = await client.invoke(
              new Api.channels.GetParticipants({
                channel: new Api.InputChannel({
                  channelId: channelEntity.channelId,
                  accessHash: channelEntity.accessHash
                }),
                filter: new Api.ChannelParticipantsAdmins(),
                offset: 0,
                limit: 100,
                hash: this.toBigInt(0)
              })
            );
            
            // Find user in admins list
            const foundUser = admins.users.find(user => 
              user.id.toString() === adminId.toString()
            );
            
            if (foundUser) {
              console.log(`✅ Usuário encontrado na lista de administradores: ${foundUser.firstName || foundUser.username || foundUser.id}`);
              return foundUser;
            }
            throw new Error('Usuário não encontrado na lista de administradores');
          },
          // Try to find in all participants
          async () => {
            console.log('🔍 Procurando usuário na lista de todos os participantes...');
            try {
              const participants = await client.invoke(
                new Api.channels.GetParticipants({
                  channel: new Api.InputChannel({
                    channelId: channelEntity.channelId,
                    accessHash: channelEntity.accessHash
                  }),
                  filter: new Api.ChannelParticipantsSearch({ q: '' }),
                  offset: 0,
                  limit: 200,
                  hash: this.toBigInt(0)
                })
              );
              
              // Find user in participants list
              const foundUser = participants.users.find(user => 
                user.id.toString() === adminId.toString()
              );
              
              if (foundUser) {
                console.log(`✅ Usuário encontrado na lista de participantes: ${foundUser.firstName || foundUser.username || foundUser.id}`);
                return foundUser;
              }
              throw new Error('Usuário não encontrado na lista de participantes');
            } catch (error) {
              console.log(`⚠️ Erro ao buscar na lista de participantes: ${error.message}`);
              throw error;
            }
          }
        ];
      }

      // Try each strategy until one succeeds
      let lastError = null;
      for (let i = 0; i < searchStrategies.length; i++) {
        try {
          console.log(`🔍 Tentativa ${i + 1} de ${searchStrategies.length} para encontrar usuário ${adminId}...`);
          userEntity = await searchStrategies[i]();
          if (userEntity) {
            console.log(`✅ Usuário encontrado com sucesso: ${userEntity.firstName || userEntity.username || userEntity.id}`);
            break;
          }
        } catch (error) {
          console.log(`⚠️ Tentativa ${i + 1} falhou: ${error.message}`);
          lastError = error;
          continue;
        }
      }

      if (!userEntity) {
        console.error(`❌ Não foi possível encontrar o usuário/bot ${adminId} após ${searchStrategies.length} tentativas`);
        
        // Verificar se o usuário ainda está na lista de administradores
        try {
          const currentAdmins = await this.getGroupAdmins(sessionData, groupId);
          const adminExists = currentAdmins.some(admin => admin.id.toString() === adminId.toString());
          
          if (!adminExists) {
            return {
              success: true,
              message: `O usuário ${adminId} não é mais administrador ou já foi removido do grupo`,
              action: 'already_removed'
            };
          }
        } catch (checkError) {
          console.error('❌ Erro ao verificar lista atual de administradores:', checkError);
        }
        
        throw new Error(`Usuário/bot ${adminId} não encontrado. Possíveis motivos: usuário saiu do grupo, conta foi deletada ou não tem acesso. Último erro: ${lastError?.message || 'Desconhecido'}`);
      }

      // Create input peer for the user
      const inputUser = new Api.InputPeerUser({
        userId: userEntity.id,
        accessHash: userEntity.accessHash || this.toBigInt(0)
      });

      if (removeFromGroup) {
        // Remove admin completely from group/channel using ban
        console.log('📤 Removendo administrador do grupo/canal...');
        
        const removeResult = await client.invoke(
          new Api.InvokeWithoutUpdates({
            query: new Api.channels.EditBanned({
              channel: new Api.InputChannel({
                channelId: channelEntity.channelId,
                accessHash: channelEntity.accessHash
              }),
              participant: inputUser,
              bannedRights: new Api.ChatBannedRights({
                viewMessages: true,
                sendMessages: true,
                sendMedia: true,
                sendStickers: true,
                sendGifs: true,
                sendGames: true,
                sendInline: true,
                embedLinks: true,
                untilDate: 0 // Permanent ban
              })
            })
          })
        );

        console.log('✅ Administrador removido do grupo/canal com sucesso');
        return {
          success: true,
          message: `Administrador ${userEntity.firstName || userEntity.username || adminId} removido do grupo/canal`,
          action: 'removed',
          result: removeResult
        };

      } else {
        // Just remove admin permissions (demote to regular member)
        console.log('📤 Removendo permissões de administrador...');
        
        const demoteResult = await client.invoke(
          new Api.InvokeWithoutUpdates({
            query: new Api.channels.EditAdmin({
              channel: new Api.InputChannel({
                channelId: channelEntity.channelId,
                accessHash: channelEntity.accessHash
              }),
              userId: inputUser,
              adminRights: new Api.ChatAdminRights({
                changeInfo: false,
                postMessages: false,
                editMessages: false,
                deleteMessages: false,
                banUsers: false,
                inviteUsers: false,
                pinMessages: false,
                addAdmins: false,
                anonymous: false,
                manageCall: false,
                other: false
              }),
              rank: ''
            })
          })
        );

        console.log('✅ Permissões de administrador removidas');
        return {
          success: true,
          message: `${userEntity.firstName || userEntity.username || adminId} despromovido a membro comum`,
          action: 'demoted',
          result: demoteResult
        };
      }

    } catch (error) {
      console.error(`❌ Erro ao gerenciar administrador no grupo ${groupId}:`, error);
      
      // Mensagens de erro mais específicas
      let errorMessage = 'Falha ao gerenciar administrador';
      
      if (error.message) {
        if (error.message.includes('CHAT_ADMIN_REQUIRED')) {
          errorMessage = 'Você precisa ser administrador do grupo/canal para remover outros administradores';
        } else if (error.message.includes('USER_NOT_PARTICIPANT')) {
          errorMessage = 'Este usuário não é mais membro do grupo/canal';
        } else if (error.message.includes('RIGHT_FORBIDDEN')) {
          errorMessage = 'Você não tem permissão para remover este administrador';
        } else if (error.message.includes('USER_CREATOR')) {
          errorMessage = 'Não é possível remover o criador do grupo/canal';
        } else if (error.message.includes('USER_ID_INVALID')) {
          errorMessage = 'ID do usuário inválido ou usuário não encontrado';
        } else if (error.message.includes('já foi removido') || error.message.includes('already_removed')) {
          return {
            success: true,
            message: error.message,
            action: 'already_removed'
          };
        } else {
          errorMessage = error.message;
        }
      }
      
      throw new Error(errorMessage);
    } finally {
      await client.disconnect();
    }
  }

  // Get group/channel administrators with enhanced filtering
  async getGroupAdmins(sessionData, groupId) {
    console.log(`👥 Obtendo administradores do grupo/canal ${groupId}`);
    
    const client = await this.getClient(sessionData);
    
    try {
      // Get channel entity with proper access hash
      const channelEntity = await this.getChannelEntity(client, groupId);
      
      if (!channelEntity) {
        throw new Error(`Não foi possível encontrar o grupo/canal ${groupId}`);
      }

      // Get administrators
      const admins = await client.invoke(
        new Api.channels.GetParticipants({
          channel: new Api.InputChannel({
            channelId: channelEntity.channelId,
            accessHash: channelEntity.accessHash
          }),
          filter: new Api.ChannelParticipantsAdmins(),
          offset: 0,
          limit: 100,
          hash: this.toBigInt(0)
        })
      );

      const adminList = [];
      const botList = [];
      const userList = [];

      for (const user of admins.users) {
        // Find participant info for this user
        const participant = admins.participants.find(p => 
          p.userId.toString() === user.id.toString()
        );

        const adminInfo = {
          id: user.id.toString(),
          firstName: user.firstName || '',
          lastName: user.lastName || '',
          username: user.username || null,
          isBot: user.bot || false,
          isCreator: participant?.className === 'ChannelParticipantCreator',
          isAdmin: participant?.className === 'ChannelParticipantAdmin' || participant?.className === 'ChannelParticipantCreator',
          adminRights: participant?.adminRights || null,
          customTitle: participant?.rank || null,
          canBeEdited: participant?.canEdit || false,
          invitedBy: participant?.inviterId || null
        };

        adminList.push(adminInfo);

        if (adminInfo.isBot) {
          botList.push(adminInfo);
        } else {
          userList.push(adminInfo);
        }
      }

      console.log(`✅ Encontrados ${adminList.length} administradores (${userList.length} usuários, ${botList.length} bots)`);

      return {
        admins: adminList,
        users: userList,
        bots: botList,
        total: adminList.length
      };

    } catch (error) {
      console.error(`❌ Erro ao obter administradores do grupo ${groupId}:`, error);
      
      let errorMessage = 'Falha ao obter administradores';
      if (error.message.includes('CHAT_ADMIN_REQUIRED')) {
        errorMessage = 'Você precisa ser administrador do grupo/canal para ver a lista de administradores';
      } else if (error.message.includes('CHANNEL_INVALID')) {
        errorMessage = 'Grupo/canal não encontrado ou sem acesso';
      } else if (error.message) {
        errorMessage = error.message;
      }
      
      throw new Error(errorMessage);
    } finally {
      await client.disconnect();
    }
  }

  // Get available bots for a specific user/session
  async getAvailableBotsForGroup(sessionData, userId) {
    console.log(`🤖 Obtendo bots disponíveis para o usuário ${userId}`);
    
    try {
      // Get bots from database first
      const dbBots = await this.getBotsFromDatabase(userId);
      
      if (!dbBots || dbBots.length === 0) {
        console.log('📝 Nenhum bot encontrado no banco, buscando do BotFather...');
        
        // Try to get bots from BotFather if none in database
        try {
          const botFatherBots = await this.getBotsFromBotFather(sessionData, userId);
          return {
            success: true,
            bots: botFatherBots || [],
            source: 'botfather',
            total: botFatherBots?.length || 0
          };
        } catch (botFatherError) {
          console.warn('⚠️ Erro ao buscar bots do BotFather:', botFatherError.message);
          return {
            success: true,
            bots: [],
            source: 'none',
            total: 0,
            message: 'Nenhum bot encontrado. Crie bots usando o @BotFather primeiro.'
          };
        }
      }

      // Mostrar todos os bots, mas marcar quais podem ser usados
      const availableBots = dbBots.filter(bot => 
        bot.username // Apenas exigir que tenha username
      ).map(bot => ({
        id: bot.id,
        username: bot.username,
        firstName: bot.firstName || bot.username,
        name: bot.firstName || bot.username,
        token: bot.token ? '●●●●●' : null, // Masked token for security
        hasToken: !!bot.token,
        canBeUsed: !!bot.token && bot.isActive !== false, // Pode ser usado se tem token E está ativo
        isActive: bot.isActive,
        createdAt: bot.createdAt
      }));

      console.log(`✅ Encontrados ${availableBots.length} bots disponíveis no banco de dados`);

      return {
        success: true,
        bots: availableBots,
        source: 'database',
        total: availableBots.length
      };

    } catch (error) {
      console.error('❌ Erro ao obter bots disponíveis:', error);
      
      throw new Error(`Erro ao buscar bots disponíveis: ${error.message}`);
    }
  }

  // Add bot as admin to group/channel
  async addBotAsAdmin(sessionData, groupId, botUsername, adminPermissions = null) {
    console.log(`🤖 Adicionando bot ${botUsername} como admin no grupo/canal ${groupId}`);
    
    const client = await this.getClient(sessionData);
    
    try {
      // Get channel entity with proper access hash
      const channelEntity = await this.getChannelEntity(client, groupId);
      
      if (!channelEntity) {
        throw new Error(`Não foi possível encontrar o grupo/canal ${groupId}`);
      }

      // Clean bot username (remove @ if present)
      const cleanBotUsername = botUsername.replace('@', '');

      // Try to resolve bot entity
      let botEntity;
      try {
        botEntity = await client.getEntity(cleanBotUsername);
      } catch (error) {
        console.error(`❌ Erro ao encontrar bot @${cleanBotUsername}:`, error);
        throw new Error(`Bot @${cleanBotUsername} não encontrado. Verifique se o username está correto.`);
      }

      // Check if it's actually a bot
      if (!botEntity.bot) {
        throw new Error(`@${cleanBotUsername} não é um bot válido`);
      }

      // Default admin permissions if none provided
      const permissions = adminPermissions || new Api.ChatAdminRights({
        changeInfo: true,
        postMessages: true,
        editMessages: true,
        deleteMessages: true,
        banUsers: true,
        inviteUsers: true,
        pinMessages: true,
        addAdmins: false, // Usually false for safety
        manageCall: true,
        other: true
      });

      // Add bot as admin
      const result = await client.invoke(
        new Api.channels.EditAdmin({
          channel: new Api.InputChannel({
            channelId: channelEntity.channelId,
            accessHash: channelEntity.accessHash
          }),
          userId: new Api.InputUser({
            userId: botEntity.id,
            accessHash: botEntity.accessHash
          }),
          adminRights: permissions,
          rank: '' // Empty rank/title
        })
      );

      console.log('✅ Bot adicionado como administrador com sucesso');

      return {
        success: true,
        message: `Bot @${cleanBotUsername} adicionado como administrador com sucesso`,
        botUsername: cleanBotUsername,
        botId: botEntity.id.toString(),
        result: result
      };

    } catch (error) {
      console.error(`❌ Erro ao adicionar bot ${botUsername} como admin:`, error);
      
      // Mensagens de erro mais específicas
      let errorMessage = 'Falha ao adicionar bot como administrador';
      
      if (error.message) {
        if (error.message.includes('CHAT_ADMIN_REQUIRED')) {
          errorMessage = 'Você precisa ser administrador do grupo/canal para adicionar outros administradores';
        } else if (error.message.includes('USER_ALREADY_PARTICIPANT')) {
          errorMessage = 'O bot já é membro/administrador do grupo/canal';
        } else if (error.message.includes('RIGHT_FORBIDDEN')) {
          errorMessage = 'Você não tem permissão para adicionar administradores neste grupo/canal';
        } else if (error.message.includes('BOT_GROUPS_BLOCKED')) {
          errorMessage = 'Este bot não pode ser adicionado a grupos/canais';
        } else if (error.message.includes('USER_NOT_MUTUAL_CONTACT')) {
          errorMessage = 'Primeiro você precisa iniciar uma conversa com o bot';
        } else if (error.message.includes('PEER_ID_INVALID')) {
          errorMessage = 'Bot não encontrado ou username inválido';
        } else if (error.message.includes('não encontrado') || error.message.includes('não é um bot')) {
          errorMessage = error.message;
        } else {
          errorMessage = error.message;
        }
      }
      
      throw new Error(errorMessage);
    } finally {
      await client.disconnect();
    }
  }

  // Remove bot admin or remove bot from group/channel
  async removeBotAdmin(sessionData, groupId, botUsername, removeFromGroup = false) {
    console.log(`🤖 ${removeFromGroup ? 'Removendo' : 'Despromovendo'} bot ${botUsername} do grupo/canal ${groupId}`);
    
    const client = await this.getClient(sessionData);
    
    try {
      // Get channel entity with proper access hash
      const channelEntity = await this.getChannelEntity(client, groupId);
      
      if (!channelEntity) {
        throw new Error(`Não foi possível encontrar o grupo/canal ${groupId}`);
      }

      // Clean bot username (remove @ if present)
      const cleanBotUsername = botUsername.replace('@', '');

      // Try to resolve bot entity
      let botEntity;
      try {
        botEntity = await client.getEntity(cleanBotUsername);
      } catch (error) {
        console.error(`❌ Erro ao encontrar bot @${cleanBotUsername}:`, error);
        throw new Error(`Bot @${cleanBotUsername} não encontrado`);
      }

      if (removeFromGroup) {
        // Remove bot from group/channel completely
        const kickResult = await client.invoke(
          new Api.channels.EditBanned({
            channel: new Api.InputChannel({
              channelId: channelEntity.channelId,
              accessHash: channelEntity.accessHash
            }),
            participant: new Api.InputPeerUser({
              userId: botEntity.id,
              accessHash: botEntity.accessHash
            }),
            bannedRights: new Api.ChatBannedRights({
              untilDate: 0, // Permanent
              viewMessages: true,
              sendMessages: true,
              sendMedia: true,
              sendStickers: true,
              sendGifs: true,
              sendGames: true,
              sendInline: true,
              embedLinks: true
            })
          })
        );

        console.log('✅ Bot removido do grupo/canal');
        return {
          success: true,
          message: `Bot @${cleanBotUsername} removido do grupo/canal`,
          action: 'removed',
          result: kickResult
        };
      } else {
        // Just remove admin rights (demote to regular member)
        const demoteResult = await client.invoke(
          new Api.channels.EditAdmin({
            channel: new Api.InputChannel({
              channelId: channelEntity.channelId,
              accessHash: channelEntity.accessHash
            }),
            userId: new Api.InputUser({
              userId: botEntity.id,
              accessHash: botEntity.accessHash
            }),
            adminRights: new Api.ChatAdminRights({
              changeInfo: false,
              postMessages: false,
              editMessages: false,
              deleteMessages: false,
              banUsers: false,
              inviteUsers: false,
              pinMessages: false,
              addAdmins: false,
              manageCall: false,
              other: false
            }),
            rank: ''
          })
        );

        console.log('✅ Permissões de administrador do bot removidas');
        return {
          success: true,
          message: `Bot @${cleanBotUsername} despromovido a membro comum`,
          action: 'demoted',
          result: demoteResult
        };
      }

    } catch (error) {
      console.error(`❌ Erro ao gerenciar bot ${botUsername}:`, error);
      
      // Mensagens de erro mais específicas
      let errorMessage = 'Falha ao gerenciar bot';
      
      if (error.message) {
        if (error.message.includes('CHAT_ADMIN_REQUIRED')) {
          errorMessage = 'Você precisa ser administrador do grupo/canal para gerenciar outros administradores';
        } else if (error.message.includes('USER_NOT_PARTICIPANT')) {
          errorMessage = 'Este bot não é membro do grupo/canal';
        } else if (error.message.includes('RIGHT_FORBIDDEN')) {
          errorMessage = 'Você não tem permissão para gerenciar este bot';
        } else if (error.message.includes('não encontrado')) {
          errorMessage = error.message;
        } else {
          errorMessage = error.message;
        }
      }
      
      throw new Error(errorMessage);
    } finally {
      await client.disconnect();
    }
  }
}

module.exports = new TelegramService();