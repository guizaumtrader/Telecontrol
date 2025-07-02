const { body, validationResult } = require('express-validator');

class AuthDTO {
  static loginValidation() {
    return [
      body('email')
        .isEmail()
        .normalizeEmail()
        .withMessage('Email inválido'),
      body('password')
        .isLength({ min: 6 })
        .withMessage('Senha deve ter pelo menos 6 caracteres'),
    ];
  }

  static registerValidation() {
    return [
      body('email')
        .isEmail()
        .normalizeEmail()
        .withMessage('Email inválido'),
      body('password')
        .isLength({ min: 6 })
        .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/)
        .withMessage('Senha deve ter pelo menos 6 caracteres, uma letra maiúscula, uma minúscula e um número'),
      body('confirmPassword')
        .custom((value, { req }) => {
          if (value !== req.body.password) {
            throw new Error('Confirmação de senha não confere');
          }
          return true;
        }),
      body('plano')
        .optional()
        .isIn(['PLANO_1', 'PLANO_2', 'PLANO_3'])
        .withMessage('Plano inválido'),
    ];
  }

  static changePasswordValidation() {
    return [
      body('currentPassword')
        .notEmpty()
        .withMessage('Senha atual é obrigatória'),
      body('newPassword')
        .isLength({ min: 6 })
        .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/)
        .withMessage('Nova senha deve ter pelo menos 6 caracteres, uma letra maiúscula, uma minúscula e um número'),
      body('confirmNewPassword')
        .custom((value, { req }) => {
          if (value !== req.body.newPassword) {
            throw new Error('Confirmação de nova senha não confere');
          }
          return true;
        }),
    ];
  }

  static validateResult(req, res, next) {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Dados inválidos',
        errors: errors.array().map(error => ({
          field: error.path,
          message: error.msg,
          value: error.value,
        })),
      });
    }
    next();
  }

  static formatLoginRequest(body) {
    return {
      email: body.email?.toLowerCase().trim(),
      password: body.password,
    };
  }

  static formatRegisterRequest(body) {
    return {
      email: body.email?.toLowerCase().trim(),
      password: body.password,
      plano: body.plano || 'PLANO_1',
    };
  }

  static formatAuthResponse(user, token, refreshToken = null) {
    return {
      success: true,
      message: 'Autenticação realizada com sucesso',
      data: {
        user: {
          id: user.id,
          email: user.email,
          plano: user.plano,
          createdAt: user.createdAt,
        },
        token,
        ...(refreshToken && { refreshToken }),
      },
    };
  }
}

module.exports = AuthDTO; 