const { Router } = require('express');
const healthService = require('../services/healthService');
const { createLogger } = require('../utils/logger');

const logger = createLogger('Controller:Health');
const router = Router();

/** GET /health - verifica se a API está de pé e saudável */
router.get('/', (req, res) => {
  logger.debug('Health check solicitado');
  const health = healthService.check();
  res.status(health.status === 'UP' ? 200 : 503).json(health);
});

module.exports = { basePath: '/health', router };
