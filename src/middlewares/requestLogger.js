const { randomUUID } = require('node:crypto');
const { createLogger, requestContext } = require('../utils/logger');

const logger = createLogger('Middleware:Request');

/**
 * Gera (ou reaproveita, via header X-Request-Id) um identificador para a requisição
 * e o disponibiliza para todos os logs das camadas seguintes.
 * Registra a entrada e a saída de cada requisição com status e duração.
 */
function requestLogger(req, res, next) {
  const requestId = req.get('X-Request-Id') || randomUUID();
  const start = process.hrtime.bigint();

  req.id = requestId;
  res.setHeader('X-Request-Id', requestId);

  requestContext.run({ requestId }, () => {
    logger.info(`--> ${req.method} ${req.originalUrl}`, { ip: req.ip, userAgent: req.get('User-Agent') });

    res.on('finish', () => {
      const durationMs = Number(process.hrtime.bigint() - start) / 1e6;
      const meta = { status: res.statusCode, durationMs: Math.round(durationMs * 100) / 100 };
      const message = `<-- ${req.method} ${req.originalUrl} ${res.statusCode}`;
      if (res.statusCode >= 500) logger.error(message, meta);
      else if (res.statusCode >= 400) logger.warn(message, meta);
      else logger.info(message, meta);
    });

    next();
  });
}

module.exports = requestLogger;
