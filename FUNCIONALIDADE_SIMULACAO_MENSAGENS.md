# Funcionalidade: Simulação de Mensagens do Usuário

## 🎯 Visão Geral

Esta funcionalidade permite que botões com ação "mensagem" simulem mensagens enviadas pelo usuário, ativando fluxos baseados em palavras-chave automaticamente.

## 🔧 Como Funciona

### 1. Configuração do Botão
- No editor de fluxos, adicione um botão a qualquer nó
- Selecione a ação: **"💬 Simular Mensagem do Usuário"**
- Configure o texto que será simulado como mensagem do usuário

### 2. Comportamento
Quando o usuário clica no botão:
1. ✅ O texto configurado é enviado como se fosse o usuário digitando
2. ✅ A mensagem **NÃO** aparece como enviada pelo bot
3. ✅ Pode ativar gatilhos baseados em palavras-chave
4. ✅ Segue automaticamente o fluxo configurado

## 📝 Exemplos Práticos

### Exemplo 1: Suporte Técnico
```
Botão: "🛠️ Preciso de Suporte"
Texto simulado: "suporte"
Gatilho configurado: "contém: suporte"
Resultado: Ativa fluxo de suporte automaticamente
```

### Exemplo 2: Vendas
```
Botão: "💰 Quero Comprar"
Texto simulado: "comprar"
Gatilho configurado: "contém: comprar"
Resultado: Ativa fluxo de vendas
```

### Exemplo 3: Informações
```
Botão: "ℹ️ Mais Informações"
Texto simulado: "informações"
Gatilho configurado: "contém: informações"
Resultado: Ativa fluxo informativo
```

## 🎨 Interface Visual

### Cores dos Botões
- **🔗 URL**: Amarelo (bg-yellow-500)
- **🎯 Ir para Nó**: Verde (bg-green-500)  
- **💬 Simular Mensagem**: Roxo (bg-purple-500)

### Indicadores Visuais
- Botões de mensagem mostram uma prévia do texto simulado
- Tooltip com explicação completa da funcionalidade
- Exemplo prático na interface de configuração

## 🔄 Fluxo de Execução

1. **Usuário clica no botão**
2. **Backend processa o callback**
3. **Cria mensagem simulada** com:
   - `message_type: 'simulated_user_message'`
   - `text`: Texto configurado no botão
   - `from`: Dados do usuário
   - `message_id`: ID único
4. **Processa como mensagem normal**
5. **Verifica gatilhos** de todos os fluxos ativos
6. **Executa fluxo correspondente** se encontrado
7. **Logs detalhados** para debugging

## 📊 Logs do Sistema

### Logs de Simulação
```
💬 Usuário clicou no botão de mensagem: "suporte"
🎭 Simulando mensagem do usuário como se ele tivesse digitado...
✅ Mensagem simulada criada: { userId: 123, text: "suporte" }
🔍 Verificando gatilhos da mensagem: "suporte" (SIMULADA)
🎯 Fluxo executado com sucesso para mensagem simulada
```

## ⚠️ Considerações Importantes

### Validações
- ✅ Mensagem simulada não aparece no chat
- ✅ Pode ativar múltiplos gatilhos
- ✅ Segue fluxo normal de processamento
- ✅ Logs diferenciados para debugging

### Limitações
- ❌ Não funciona com comandos especiais do Telegram
- ❌ Não pode simular mídia (fotos, vídeos, etc.)
- ❌ Apenas texto simples

## 🛠️ Implementação Técnica

### Frontend (React)
- Interface de configuração intuitiva
- Validação em tempo real
- Feedback visual claro
- Exemplos práticos

### Backend (Node.js)
- Processamento de callbacks
- Simulação de mensagens
- Integração com sistema de fluxos
- Logs detalhados

### Banco de Dados
- Armazenamento da configuração dos botões
- Estrutura compatível com sistema existente

## 🚀 Benefícios

1. **Automação Inteligente**: Fluxos se ativam automaticamente
2. **UX Melhorada**: Usuário não precisa digitar
3. **Flexibilidade**: Qualquer texto pode ser simulado
4. **Integração**: Funciona com sistema de gatilhos existente
5. **Debugging**: Logs detalhados para troubleshooting

## 📈 Casos de Uso

- **E-commerce**: Botões para categorias de produtos
- **Suporte**: Botões para diferentes tipos de ajuda
- **Educação**: Botões para diferentes tópicos
- **Serviços**: Botões para diferentes serviços
- **FAQ**: Botões para perguntas frequentes

---

*Esta funcionalidade torna o sistema mais inteligente e automatizado, permitindo que os usuários naveguem pelos fluxos de forma mais intuitiva e eficiente.* 