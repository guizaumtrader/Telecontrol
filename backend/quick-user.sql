-- Inserir usuário demo
INSERT INTO users (id, email, password, plano, createdAt, updatedAt)
VALUES (
  'demo_user_123',
  'demo@easy-telegram.com',
  '$2a$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/LewTuFJWiMyForBNi',
  'PLANO_3',
  datetime('now'),
  datetime('now')
); 