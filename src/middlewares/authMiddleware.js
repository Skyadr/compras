const authService = require('../services/authService');
const AppError = require('../utils/AppError');
const { createLogger } = require('../utils/logger');

const logger = createLogger('Middleware:Auth');

/**
 * Exige um token JWT válido no header Authorization: Bearer <token>.
 * Em caso de sucesso, disponibiliza o usuário autenticado em req.user.
 */
function authenticate(req, res, next) {
  const header = req.get('Authorization');

  if (!header) {
    logger.warn('Requisição sem header Authorization', { path: req.originalUrl });
    return next(AppError.unauthorized('Token não informado'));
  }

  const [scheme, token] = header.split(' ');
  if (scheme !== 'Bearer' || !token) {
    logger.warn('Header Authorization mal formatado', { path: req.originalUrl });
    return next(AppError.unauthorized('Formato do token inválido. Use: Bearer <token>'));
  }

  try {
    req.user = authService.verifyToken(token);
    logger.debug('Usuário autenticado', { userId: req.user.id, role: req.user.role });
    return next();
  } catch (err) {
    return next(err);
  }
}

/** Restringe o acesso aos perfis informados. Use sempre depois de authenticate. */
function authorize(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      logger.warn('Acesso negado por perfil', { userId: req.user?.id, role: req.user?.role, required: roles });
      return next(AppError.forbidden('Você não tem permissão para acessar este recurso'));
    }
    return next();
  };
}

module.exports = { authenticate, authorize };
