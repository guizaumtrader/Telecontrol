module.exports = {
  apps: [
    {
      name: 'easy-telegram-api',
      script: './backend/src/app.js',
      cwd: './',
      instances: process.env.NODE_ENV === 'production' ? 'max' : 1,
      exec_mode: process.env.NODE_ENV === 'production' ? 'cluster' : 'fork',
      
      // Configurações de ambiente
      env: {
        NODE_ENV: 'development',
        PORT: 3000,
        LOG_LEVEL: 'debug'
      },
      env_staging: {
        NODE_ENV: 'staging',
        PORT: 3000,
        LOG_LEVEL: 'info'
      },
      env_production: {
        NODE_ENV: 'production',
        PORT: 3000,
        LOG_LEVEL: 'warn'
      },
      
      // Configurações de monitoramento
      min_uptime: '10s',
      max_restarts: 10,
      max_memory_restart: '500M',
      
      // Configurações de logs
      log_file: './logs/pm2-combined.log',
      out_file: './logs/pm2-out.log',
      error_file: './logs/pm2-error.log',
      log_date_format: 'YYYY-MM-DD HH:mm:ss Z',
      merge_logs: true,
      log_type: 'json',
      
      // Configurações de reload
      watch: false,
      ignore_watch: [
        'node_modules',
        'logs',
        'uploads',
        '.git'
      ],
      
      // Health check
      health_check_grace_period: 5000,
      health_check_timeout: 10000,
      
      // Configurações de cluster
      instance_var: 'INSTANCE_ID',
      
      // Configurações avançadas
      kill_timeout: 5000,
      wait_ready: true,
      listen_timeout: 10000,
      
      // Autorestart
      autorestart: true,
      
      // Configurações específicas do Node.js
      node_args: [
        '--max-old-space-size=1024',
        '--trace-warnings'
      ],
      
      // Variáveis de ambiente específicas
      env_file: '.env',
      
      // Script de início personalizado
      script_args: [],
      
      // Configurações de deploy (opcional)
      post_update: ['npm install', 'npm run db:generate'],
      
      // Configurações de monitoramento avançado
      pmx: true,
      automation: false,
      
      // Configurações de segurança
      uid: process.getuid ? process.getuid() : undefined,
      gid: process.getgid ? process.getgid() : undefined,
      
      // Configurações de rede
      listen_timeout: 8000,
      kill_timeout: 5000
    }
  ],
  
  // Configurações globais
  deploy: {
    production: {
      user: 'node',
      host: 'production-server.com',
      ref: 'origin/main',
      repo: 'git@github.com:username/easy-telegram.git',
      path: '/var/www/easy-telegram',
      'pre-deploy-local': '',
      'post-deploy': 'npm install && npm run db:generate && pm2 reload ecosystem.config.js --env production',
      'pre-setup': ''
    },
    staging: {
      user: 'node',
      host: 'staging-server.com',
      ref: 'origin/develop',
      repo: 'git@github.com:username/easy-telegram.git',
      path: '/var/www/easy-telegram-staging',
      'post-deploy': 'npm install && npm run db:generate && pm2 reload ecosystem.config.js --env staging'
    }
  }
}; 