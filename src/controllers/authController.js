const { Router } = require('express');
const authService = require('../services/authService');
const { authenticate } = require('../middlewares/authMiddleware');
const { createLogger } = require('../utils/logger');

const logger = createLogger('Controller:Auth');
const router = Router();

/** POST /auth/register - cadastro de usuário */
router.post('/register', async (req, res) => {
  logger.info('Requisição de cadastro recebida', { email: req.body?.email });
  const user = await authService.register(req.body || {});
  res.status(201).json(user);
});

/** POST /auth/login - login e emissão do token JWT */
router.post('/login', async (req, res) => {
  logger.info('Requisição de login recebida', { email: req.body?.email });
  const result = await authService.login(req.body || {});
  res.status(200).json(result);
});

/** GET /auth/me - dados do usuário autenticado */
router.get('/me', authenticate, (req, res) => {
  logger.debug('Consulta do usuário autenticado', { userId: req.user.id });
  res.status(200).json(req.user.toPublic());
});

module.exports = { basePath: '/auth', router };
