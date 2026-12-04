const AppError = require('../utils/AppError');
const { createLogger } = require('../utils/logger');

const logger = createLogger('Middleware:Error');

/** Rota não encontrada (registrado após todos os controllers). */
function notFound(req, res, next) {
  next(AppError.notFound(`Rota ${req.method} ${req.originalUrl} não encontrada`));
}

/**
 * Tratador central de erros: converte qualquer erro em resposta JSON padronizada.
 * Erros esperados (AppError) viram 4xx; erros inesperados viram 500 e são logados com stack.
 */
// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  // JSON mal formatado no corpo da requisição (gerado pelo express.json)
  if (err.type === 'entity.parse.failed') {
    logger.warn('Corpo da requisição com JSON inválido', { error: err.message });
    err = AppError.badRequest('JSON inválido no corpo da requisição');
  }

  if (err instanceof AppError) {
    logger.warn(`Erro tratado: ${err.message}`, { statusCode: err.statusCode, details: err.details });
    return res.status(err.statusCode).json({
      error: err.message,
      ...(err.details && { details: err.details }),
      requestId: req.id,
    });
  }

  logger.error('Erro inesperado', { error: err, method: req.method, path: req.originalUrl });
  return res.status(500).json({
    error: 'Erro interno do servidor',
    requestId: req.id,
  });
}

module.exports = { notFound, errorHandler };
