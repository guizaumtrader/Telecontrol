# 📤 **Envio em Massa para Leads - Guia Completo**

## 🎯 **Visão Geral**

Sistema completo de envio de mensagens em massa para leads capturados dos grupos do Telegram, com suporte a **envio como usuário** ou **bot**, incluindo texto, fotos, vídeos e outros arquivos.

---

## 🚀 **Como Usar**

### **1. Importar Leads**
- Vá para **Leads Capturados**
- Clique em **"Importar Leads"**
- Selecione uma sessão conectada
- Escolha um grupo/canal
- Aguarde a importação

### **2. Selecionar Leads**
- ✅ Marque os leads individualmente 
- ✅ Use **"Selecionar todos"** para marcar todos
- 📊 Barra azul aparece mostrando quantos estão selecionados

### **3. Enviar Mensagem**
- Clique **"Enviar Mensagem"** na barra azul
- Configure o tipo de envio (Usuário ou Bot)
- Digite sua mensagem
- 📎 Opcionalmente, anexe um arquivo
- ⏱️ Defina o delay entre mensagens
- 🚀 Clique **"Enviar Mensagens"**

---

## 🤖 **Usuário vs Bot - Qual Escolher?**

### **👤 ENVIO COMO USUÁRIO (Recomendado para poucos leads)**

**✅ Vantagens:**
- ✨ Mais natural e pessoal
- 🔒 Menor chance de ser detectado como spam
- 💬 Aparece como mensagem de usuário normal
- 🎭 Usa sua própria conta pessoal

**❌ Desvantagens:**
- ⏳ Mais lento (1 msg/segundo)
- 📊 Limite menor de mensagens por dia (~100-200)
- ⚠️ Risco de limitação temporária da conta
- 🔑 Precisa de sessão conectada

**🎯 Ideal para:**
- Contato personalizado com leads qualificados
- Mensagens de relacionamento e follow-up
- Campanhas pequenas (até 50 leads)

---

### **🤖 ENVIO COMO BOT (Recomendado para muitos leads)**

**✅ Vantagens:**
- ⚡ Muito mais rápido (30 msgs/segundo)
- 📈 Limites muito maiores (milhares por dia)
- 🛡️ Não afeta sua conta pessoal
- 🔧 Melhor para automação

**❌ Desvantagens:**
- 🤖 Menos pessoal (aparece como bot)
- ⚠️ Pode ser visto como "spam" pelos usuários
- 🔑 Precisa criar um bot no @BotFather
- 📵 Pode ter restrições em grupos privados

**🎯 Ideal para:**
- Campanhas de marketing em massa
- Notificações e comunicados
- Campanhas grandes (100+ leads)

---

## 🔧 **Como Configurar um Bot**

### **Passo 1: Criar Bot no Telegram**
1. Abra o Telegram e procure por **@BotFather**
2. Digite `/newbot`
3. Escolha um nome para seu bot
4. Escolha um username (deve terminar em "bot")
5. ✅ Copie o **token** gerado

### **Passo 2: Configurar Permissões**
1. Digite `/setprivacy` no @BotFather
2. Escolha seu bot
3. Selecione **Disable** para permitir que o bot inicie conversas

### **Passo 3: Usar no Sistema**
1. Cole o token no campo "Token do Bot"
2. ✅ O sistema vai usar a API do Telegram para enviar

---

## ⏱️ **Configuração de Delays**

### **Recomendações por Tipo:**

| Tipo | Delay | Descrição | Risco |
|------|-------|-----------|-------|
| **Bot** | 500ms | Muito Rápido | ⚠️ Alto |
| **Bot** | 1-2s | Rápido Normal | ✅ Baixo |
| **Usuário** | 2-5s | Conservador | ✅ Muito Baixo |
| **Usuário** | 10s | Ultra Seguro | ✅ Mínimo |

---

## 📁 **Tipos de Arquivo Suportados**

### **✅ Suportados:**
- 🖼️ **Imagens:** JPG, PNG, GIF, WebP
- 🎥 **Vídeos:** MP4, AVI, MOV, WebM
- 🎵 **Áudios:** MP3, WAV, OGG
- 📄 **Documentos:** PDF, ZIP

### **⚠️ Limitações:**
- 📏 **Tamanho máximo:** 50MB (limite do Telegram)
- 📤 **Bots:** Suporte completo para todos os tipos
- 👤 **Usuários:** Implementação básica (em desenvolvimento)

---

## 🚨 **Limitações e Rate Limits do Telegram**

### **👤 Conta de Usuário:**
- 📊 **Frequência:** Máximo 1 mensagem/segundo
- 📅 **Diário:** 100-300 contatos novos por dia
- ⏰ **Penalidades:** 1h-24h-permanente (progressivo)
- 🔍 **Detecção:** Sistema neural detecta padrões

### **🤖 Bot API:**
- 📊 **Frequência:** Até 30 mensagens/segundo
- 📅 **Diário:** Sem limite específico (milhares)
- ⏰ **Penalidades:** Rate limit temporário (retry após)
- 🔍 **Detecção:** Menos sensível a padrões

---

## 💡 **Melhores Práticas**

### **🎯 Para Maximizar Entrega:**
1. **Horários:** Evite madrugada e fins de semana
2. **Conteúdo:** Varie as mensagens, evite repetição
3. **Intervalos:** Use delays maiores para campanhas grandes
4. **Segmentação:** Divida leads em grupos menores
5. **Teste:** Comece com poucos leads para testar

### **🛡️ Para Evitar Restrições:**
1. **Aquecimento:** Comece com 10-20 mensagens/dia
2. **Crescimento:** Aumente gradualmente
3. **Diversificação:** Use múltiplas contas/bots
4. **Monitoramento:** Acompanhe taxas de entrega
5. **Backup:** Tenha contas de reserva

---

## 🔍 **Troubleshooting**

### **❌ Problemas Comuns:**

**"Sessão não encontrada"**
- ✅ Verifique se a sessão está conectada
- 🔄 Reconecte a sessão se necessário

**"Token do bot inválido"**
- ✅ Verifique se copiou o token completo
- 🤖 Confirme que o bot foi criado corretamente

**"Erro ao enviar para lead X"**
- 👤 Lead pode ter bloqueado bots/contatos
- 🔒 Lead pode ter configurações de privacidade restritivas

**"Rate limit atingido"**
- ⏱️ Aumente o delay entre mensagens
- 📊 Reduza o número de leads por envio

---

## 📊 **Monitoramento**

### **📈 Métricas Disponíveis:**
- ✅ **Sucessos:** Mensagens entregues com sucesso
- ❌ **Erros:** Falhas na entrega (com motivo)
- ⏱️ **Duração:** Tempo total do envio
- 📊 **Taxa:** Sucessos/Total em porcentagem

### **📝 Logs Detalhados:**
- Cada envio é registrado em **Atividades**
- Erros específicos são salvos para análise
- Metadata inclui tipo de envio e arquivos

---

## 🔮 **Próximas Atualizações**

### **🚧 Em Desenvolvimento:**
- 📤 Envio de mídia como usuário (MTProto)
- 📋 Templates de mensagem salvos
- ⏰ Agendamento de envios
- 📊 Dashboard de métricas avançado
- 🔄 Auto-retry para falhas
- 🎯 Segmentação avançada de leads

---

## ⚠️ **Responsabilidade Legal**

> **IMPORTANTE:** Use esta ferramenta de forma responsável e respeitando:
> - 📜 Termos de Uso do Telegram
> - 🌍 Leis locais de proteção de dados (LGPD/GDPR)
> - ✉️ Regulamentações anti-spam
> - 🤝 Consentimento dos destinatários

**O usuário é totalmente responsável pelo uso da ferramenta.** 