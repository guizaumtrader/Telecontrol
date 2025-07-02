const { body, param, query, validationResult } = require('express-validator');

class TelegramDTO {
  static createSessionValidation() {
    return [
      body('sessionName')
        .trim()
        .isLength({ min: 3, max: 50 })
        .matches(/^[a-zA-Z0-9_-]+$/)
        .withMessage('Nome da sessão deve ter 3-50 caracteres e conter apenas letras, números, _ e -'),
      body('phoneNumber')
        .matches(/^\+?[1-9]\d{1,14}$/)
        .withMessage('Número de telefone inválido (formato internacional)'),
    ];
  }

  static connectSessionValidation() {
    return [
      param('sessionId')
        .isUUID()
        .withMessage('ID da sessão inválido'),
      body('phoneCode')
        .optional()
        .isNumeric()
        .isLength({ min: 5, max: 6 })
        .withMessage('Código do telefone deve ter 5-6 dígitos'),
      body('password')
        .optional()
        .isLength({ min: 1 })
        .withMessage('Senha é obrigatória quando solicitada'),
    ];
  }

  static createCloneRuleValidation() {
    return [
      body('name')
        .trim()
        .isLength({ min: 3, max: 100 })
        .withMessage('Nome da regra deve ter 3-100 caracteres'),
      body('sourceSessionId')
        .isUUID()
        .withMessage('Sessão de origem inválida'),
      body('targetSessionId')
        .isUUID()
        .withMessage('Sessão de destino inválida'),
      body('sourceGroupId')
        .trim()
        .isLength({ min: 1 })
        .withMessage('ID do grupo de origem é obrigatório'),
      body('targetGroupId')
        .trim()
        .isLength({ min: 1 })
        .withMessage('ID do grupo de destino é obrigatório'),
      body('cloneMedia')
        .optional()
        .isBoolean()
        .withMessage('Clone de mídia deve ser boolean'),
      body('delaySeconds')
        .optional()
        .isInt({ min: 0, max: 3600 })
        .withMessage('Delay deve ser entre 0 e 3600 segundos'),
      body('substitutions')
        .optional()
        .isArray()
        .withMessage('Substituições devem ser um array'),
      body('substitutions.*.from')
        .if(body('substitutions').exists())
        .trim()
        .isLength({ min: 1 })
        .withMessage('Texto origem da substituição é obrigatório'),
      body('substitutions.*.to')
        .if(body('substitutions').exists())
        .trim()
        .withMessage('Texto destino da substituição é obrigatório'),
    ];
  }

  static updateCloneRuleValidation() {
    return [
      param('ruleId')
        .isUUID()
        .withMessage('ID da regra inválido'),
      ...this.createCloneRuleValidation().slice(1), // Remove name validation for updates
    ];
  }

  static createCampaignValidation() {
    return [
      body('title')
        .trim()
        .isLength({ min: 3, max: 100 })
        .withMessage('Título deve ter 3-100 caracteres'),
      body('content')
        .trim()
        .isLength({ min: 1, max: 4096 })
        .withMessage('Conteúdo deve ter 1-4096 caracteres'),
      body('targetGroups')
        .isArray({ min: 1 })
        .withMessage('Deve ter pelo menos um grupo de destino'),
      body('targetGroups.*')
        .trim()
        .isLength({ min: 1 })
        .withMessage('ID do grupo não pode estar vazio'),
      body('sessionIds')
        .isArray({ min: 1 })
        .withMessage('Deve ter pelo menos uma sessão'),
      body('sessionIds.*')
        .isUUID()
        .withMessage('ID de sessão inválido'),
      body('scheduledFor')
        .optional()
        .isISO8601()
        .custom((value) => {
          const date = new Date(value);
          if (date <= new Date()) {
            throw new Error('Data de agendamento deve ser futura');
          }
          return true;
        }),
    ];
  }

  static paginationValidation() {
    return [
      query('page')
        .optional()
        .isInt({ min: 1 })
        .withMessage('Página deve ser um número positivo'),
      query('limit')
        .optional()
        .isInt({ min: 1, max: 100 })
        .withMessage('Limite deve ser entre 1 e 100'),
      query('search')
        .optional()
        .trim()
        .isLength({ max: 100 })
        .withMessage('Busca deve ter no máximo 100 caracteres'),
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

  static formatSessionResponse(session) {
    return {
      id: session.id,
      sessionName: session.sessionName,
      phoneNumber: session.phoneNumber,
      isConnected: session.isConnected,
      lastActivity: session.lastActivity,
      createdAt: session.createdAt,
    };
  }

  static formatCloneRuleResponse(rule) {
    return {
      id: rule.id,
      name: rule.name,
      sourceSessionId: rule.sourceSessionId,
      targetSessionId: rule.targetSessionId,
      sourceGroupId: rule.sourceGroupId,
      targetGroupId: rule.targetGroupId,
      isActive: rule.isActive,
      cloneMedia: rule.cloneMedia,
      delaySeconds: rule.delaySeconds,
      substitutions: rule.substitutions ? JSON.parse(rule.substitutions) : [],
      messagesCloned: rule.messagesCloned,
      lastExecuted: rule.lastExecuted,
      createdAt: rule.createdAt,
    };
  }

  static formatCampaignResponse(campaign) {
    return {
      id: campaign.id,
      title: campaign.title,
      content: campaign.content,
      targetGroups: JSON.parse(campaign.targetGroups || '[]'),
      status: campaign.status,
      scheduledFor: campaign.scheduledFor,
      sentCount: campaign.sentCount,
      createdAt: campaign.createdAt,
      sessions: campaign.sessions?.map(s => this.formatSessionResponse(s.session)) || [],
    };
  }
}

module.exports = TelegramDTO; 