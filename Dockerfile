# Imagem base otimizada para produção
FROM node:18-alpine AS base

# Instalar dependências do sistema necessárias
RUN apk add --no-cache \
    python3 \
    make \
    g++ \
    bash \
    curl \
    dumb-init

# Criar usuário não-root para segurança
RUN addgroup -g 1001 -S nodejs && \
    adduser -S nodejs -u 1001

# ================================
# STAGE 1: Dependencies
# ================================
FROM base AS deps

WORKDIR /app

# Copiar arquivos de dependências
COPY package*.json ./
COPY backend/package*.json ./backend/
COPY frontend/package*.json ./frontend/

# Instalar dependências
RUN npm ci --only=production && npm cache clean --force

# ================================
# STAGE 2: Build
# ================================
FROM base AS builder

WORKDIR /app

# Copiar dependências
COPY --from=deps /app/node_modules ./node_modules
COPY --from=deps /app/backend/node_modules ./backend/node_modules
COPY --from=deps /app/frontend/node_modules ./frontend/node_modules

# Copiar código fonte
COPY . .

# Build do frontend
RUN cd frontend && npm run build

# Gerar cliente Prisma
RUN cd backend && npx prisma generate

# ================================
# STAGE 3: Production
# ================================
FROM base AS production

# Definir variáveis de ambiente
ENV NODE_ENV=production
ENV PORT=3000
ENV NPM_CONFIG_LOGLEVEL=warn

WORKDIR /app

# Copiar dependências de produção
COPY --from=deps /app/node_modules ./node_modules
COPY --from=deps /app/backend/node_modules ./backend/node_modules

# Copiar aplicação construída
COPY --from=builder /app/backend ./backend
COPY --from=builder /app/frontend/dist ./frontend/dist
COPY --from=builder /app/package*.json ./
COPY --from=builder /app/ecosystem.config.js ./

# Criar diretórios necessários
RUN mkdir -p /app/logs /app/uploads && \
    chown -R nodejs:nodejs /app

# Mudar para usuário não-root
USER nodejs

# Expor porta
EXPOSE 3000

# Health check
HEALTHCHECK --interval=30s --timeout=10s --start-period=5s --retries=3 \
    CMD curl -f http://localhost:3000/api/health || exit 1

# Comando de inicialização com dumb-init para gerenciamento de sinais
ENTRYPOINT ["dumb-init", "--"]
CMD ["node", "backend/src/app.js"]

# ================================
# STAGE 4: Development (opcional)
# ================================
FROM base AS development

ENV NODE_ENV=development

WORKDIR /app

# Instalar todas as dependências (incluindo dev)
COPY package*.json ./
COPY backend/package*.json ./backend/
COPY frontend/package*.json ./frontend/

RUN npm install && \
    cd backend && npm install && \
    cd ../frontend && npm install

# Copiar código fonte
COPY . .

# Gerar cliente Prisma
RUN cd backend && npx prisma generate

# Criar diretórios
RUN mkdir -p logs uploads

# Health check para desenvolvimento
HEALTHCHECK --interval=30s --timeout=10s --start-period=5s --retries=3 \
    CMD curl -f http://localhost:3000/api/health || exit 1

EXPOSE 3000
EXPOSE 5173

CMD ["npm", "run", "dev"] 