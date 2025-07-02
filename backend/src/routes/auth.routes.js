const express = require('express');
const AuthController = require('../controllers/auth.controller');
const AuthDTO = require('../dtos/auth.dto');
const authMiddleware = require('../middleware/auth.middleware');
const SecurityMiddleware = require('../middleware/security.middleware');

const router = express.Router();
const authController = new AuthController();

// Aplicar rate limiting específico para autenticação
router.use(SecurityMiddleware.authRateLimit());

// Rotas públicas (sem autenticação)
router.post('/login', 
  AuthDTO.loginValidation(),
  AuthDTO.validateResult,
  authController.login.bind(authController)
);

router.post('/register',
  AuthDTO.registerValidation(),
  AuthDTO.validateResult,
  authController.register.bind(authController)
);

router.post('/refresh-token',
  authMiddleware.requireRefreshToken(),
  authController.refreshToken.bind(authController)
);

// Rotas protegidas (requerem autenticação)
router.use(authMiddleware.authenticate());

router.post('/logout',
  authController.logout.bind(authController)
);

router.get('/profile',
  authController.getProfile.bind(authController)
);

router.post('/change-password',
  AuthDTO.changePasswordValidation(),
  AuthDTO.validateResult,
  authController.changePassword.bind(authController)
);

router.get('/validate-token',
  authController.validateToken.bind(authController)
);

module.exports = router; 