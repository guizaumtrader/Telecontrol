# Easy-Telegram

Sistema SaaS para gerenciar múltiplas contas Telegram, automatizar envio de mensagens, clonar conteúdo entre grupos e capturar leads.

![Easy-Telegram Dashboard](https://i.imgur.com/YOUR_IMAGE_ID.png)

## Características

- 🔑 Autenticação de usuários com JWT
- 📱 Conexão e gerenciamento de múltiplas contas Telegram
- 🔄 Clonagem de mensagens entre grupos (com substituições customizadas)
- 👥 Captura de leads de grupos Telegram
- 📢 Campanhas de envio em massa
- 📊 Dashboard com métricas e estatísticas
- 🔐 Sistema de planos com limitação de sessões

## Tecnologias

### Backend
- Node.js e Express
- PostgreSQL
- Prisma ORM
- JWT Authentication
- GramJS (simulado) para API Telegram

### Frontend
- React
- TailwindCSS
- Axios
- React Router
- Lucide Icons

## Pré-requisitos

- Node.js v14+
- PostgreSQL
- NPM ou Yarn

## Instalação

1. Clone o repositório
```bash
git clone https://github.com/seu-usuario/easy-telegram.git
cd easy-telegram
```

2. Instale as dependências
```bash
npm run install:all
```

3. Configure as variáveis de ambiente
```bash
cp backend/.env.example backend/.env
```

4. Edite o arquivo `backend/.env` com suas credenciais de banco de dados e API Telegram

5. Configure o banco de dados
```bash
cd backend
npx prisma db push
```

6. Popule o banco com dados demo
```bash
node src/utils/seedDemo.js
```

## Execução

Inicie o projeto em modo desenvolvimento:
```bash
npm run dev
```

Acesse o frontend: http://localhost:5173
API Backend: http://localhost:3000

## Usuário Demo

- Email: demo@easy-telegram.com
- Senha: 123456

## Estrutura do Projeto

```
easy-telegram/
├── backend/             # Servidor Node.js/Express
│   ├── prisma/          # Schema e migrações Prisma
│   └── src/
│       ├── middleware/  # Middlewares Express
│       ├── routes/      # Rotas da API
│       ├── services/    # Serviços (Telegram, etc)
│       └── utils/       # Utilitários
├── frontend/            # Cliente React
│   ├── public/          # Arquivos estáticos
│   └── src/
│       ├── components/  # Componentes React
│       ├── contexts/    # Contextos React (Auth)
│       └── pages/       # Páginas da aplicação
└── package.json         # Scripts do projeto raiz
```

## API Telegram

Esta implementação simula a conexão com o Telegram. Para uma implementação real, você precisa:

1. Obter credenciais API em https://my.telegram.org/apps
2. Implementar a integração real usando GramJS ou biblioteca similar
3. Gerenciar sessões e lidar com limitações da API Telegram

## Licença

MIT