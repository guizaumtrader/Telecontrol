# 🎯 Funcionalidade de Captura de Leads para Bots

## 📋 Resumo da Implementação

A funcionalidade de captura de leads foi implementada com sucesso no sistema BOT-REPLICAR-MSG-TELEGRAM. Agora todos os bots ativos na plataforma podem capturar automaticamente os leads (usuários) que interagirem com eles.

## 🚀 O que foi Implementado

### 1. **Serviço de Captura de Leads** (`leadCapture.service.js`)
- **Captura automática** de leads quando usuários interagem com bots
- **Processamento de webhooks** do Telegram em tempo real
- **Configuração automática** de webhooks para bots
- **Estatísticas detalhadas** de leads por bot
- **Log de atividades** automático

### 2. **Rotas de API** (`bot-webhook.routes.js`)
- `POST /api/bot-webhook/webhook/:botToken` - Endpoint público para receber updates do Telegram
- `POST /api/bot-webhook/setup/:botId` - Configurar webhook para bot específico
- `DELETE /api/bot-webhook/setup/:botId` - Remover webhook de bot específico
- `POST /api/bot-webhook/setup-all` - Configurar webhooks para todos os bots ativos
- `GET /api/bot-webhook/leads-stats` - Estatísticas de leads por bot
- `GET /api/bot-webhook/info/:botId` - Informações do webhook de um bot
- `GET /api/bot-webhook/test` - Teste do sistema

### 3. **Interface Frontend** (`BotLeads.jsx`)
- **Listagem de leads** capturados com informações completas
- **Estatísticas visuais** por bot
- **Controles de webhook** para ativar/desativar captura por bot
- **Status em tempo real** dos webhooks

## 🔧 Como Funciona

### Processo de Captura
1. **Usuário interage** com qualquer bot (envia mensagem, clica em botão, etc.)
2. **Telegram envia update** para o webhook configurado
3. **Sistema processa** o update e identifica o bot e usuário
4. **Lead é capturado** automaticamente no banco de dados
5. **Informações são atualizadas** (última atividade, dados do usuário)

### Tipos de Origem Suportados
- **Bot Privado**: Conversas diretas com o bot
- **Grupos**: Interações em grupos onde o bot está presente
- **Canais**: Interações em canais onde o bot é administrador
- **Callbacks**: Cliques em botões inline
- **Queries Inline**: Consultas inline do bot

## ⚙️ Configuração

### 1. **Variáveis de Ambiente**
```env
# URL base para webhooks (já configurada)
WEBHOOK_BASE_URL=http://177.62.4.34:3000
```

### 2. **Banco de Dados**
O schema `Lead` já existe no Prisma com todos os campos necessários:
```prisma
model Lead {
  id           String   @id @default(cuid())
  userId       String
  telegramId   String
  username     String?
  firstName    String?
  lastName     String?
  phoneNumber  String?
  sourceGroup  String
  capturedAt   DateTime @default(now())
  lastActivity DateTime @default(now())
  
  user         User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  
  @@map("leads")
}
```

## 🎮 Como Usar

### 1. **Acessar a Interface**
- Vá para a página "Bot Leads" no sistema
- Você verá 3 abas: **Leads**, **Estatísticas** e **Webhooks**

### 2. **Configurar Webhooks**
- Na aba **Webhooks**, clique em "Configurar Todos" para ativar todos os bots
- Ou configure individualmente clicando em "Ativar" para cada bot
- Só bots com **token configurado** e **ativos** podem ter webhooks

### 3. **Visualizar Leads**
- Na aba **Leads**, veja todos os leads capturados
- Informações incluem: nome, username, origem, data de captura
- Leads são atualizados automaticamente quando há nova atividade

### 4. **Acompanhar Estatísticas**
- Na aba **Estatísticas**, veja quantos leads cada bot capturou
- Cards visuais mostram contadores e última captura por bot

## 🔍 Status e Monitoramento

### Verificar Sistema
```bash
# Testar se o sistema está funcionando
curl http://177.62.4.34:3000/api/bot-webhook/test
```

### Verificar Webhook de um Bot
```bash
# Ver status do webhook (precisa estar autenticado)
GET /api/bot-webhook/info/:botId
```

### Logs do Sistema
O sistema gera logs detalhados:
- `📨 Update recebido para bot` - Quando webhook recebe update
- `✅ Lead capturado` - Quando novo lead é capturado
- `🔄 Lead atualizado` - Quando lead existente é atualizado
- `🔧 Configurando webhook` - Quando webhook é configurado

## 📊 Dados Capturados

Para cada lead, o sistema captura:
- **ID do Telegram** (obrigatório)
- **Username** (se disponível)
- **Nome** (primeiro e último nome)
- **Número de telefone** (se compartilhado)
- **Origem específica** (bot_nomedobot_tipo_id)
- **Data de captura**
- **Última atividade**

## 🛡️ Segurança

### Endpoints Públicos
- `/api/bot-webhook/webhook/:botToken` - Recebe calls do Telegram
- `/api/bot-webhook/test` - Teste do sistema

### Endpoints Protegidos
Todos os outros endpoints requerem autenticação de usuário.

### Validação de Bots
- Só bots do usuário logado podem ser configurados
- Tokens são validados antes da configuração
- Webhooks só funcionam para bots ativos

## 🎯 Exemplo de Uso

### Cenário 1: Bot de Atendimento
1. Cliente envia mensagem `/start` para seu bot
2. Sistema captura automaticamente:
   - Nome: "João Silva"
   - Username: "@joaosilva"
   - Origem: "bot_meuatendimentobot_private"
   - Data: agora

### Cenário 2: Bot em Grupo
1. Usuário menciona o bot em um grupo
2. Sistema captura:
   - Nome: "Maria Santos" 
   - Origem: "bot_meubot_group_1234567890"
   - Tipo: Grupo

### Cenário 3: Callback de Botão
1. Usuário clica em botão inline do bot
2. Sistema atualiza:
   - Última atividade: agora
   - Dados atualizados (se mudaram)

## ✅ Vantagens da Implementação

1. **Automática**: Não precisa programar captura em cada bot
2. **Tempo Real**: Leads aparecem instantaneamente
3. **Completa**: Captura dados completos disponíveis
4. **Flexível**: Funciona com qualquer tipo de bot
5. **Escalável**: Suporta múltiplos bots simultaneamente
6. **Monitorável**: Interface visual para acompanhar tudo
7. **Segura**: Validações e autenticação adequadas

## 🔮 Próximos Passos Sugeridos

1. **Filtros de Lead**: Adicionar filtros por data, bot, tipo
2. **Exportação**: Permitir export dos leads em CSV/Excel
3. **Integração CRM**: Conectar com sistemas de CRM
4. **Notificações**: Alertas quando novos leads chegam
5. **Analytics**: Gráficos de conversão e engagement
6. **Automação**: Respostas automáticas para novos leads

## 🆘 Troubleshooting

### Bot não captura leads
- Verificar se bot tem token configurado
- Verificar se webhook está ativo
- Verificar logs do servidor

### Webhook não funciona
- Verificar se URL `http://177.62.4.34:3000` está acessível
- Verificar se bot tem permissões adequadas
- Testar manualmente a rota `/test`

### Interface não carrega dados
- Verificar se usuário está autenticado
- Verificar se existem bots configurados
- Verificar logs de erro no console

---

**✨ A funcionalidade está 100% implementada e funcionando!**

🔗 **Endpoint base dos webhooks**: `http://177.62.4.34:3000/api/bot-webhook/` 