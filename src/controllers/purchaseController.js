const { Router } = require('express');
const purchaseService = require('../services/purchaseService');
const { authenticate } = require('../middlewares/authMiddleware');
const AppError = require('../utils/AppError');
const { createLogger } = require('../utils/logger');

const logger = createLogger('Controller:Purchase');
const router = Router();

function parseId(value) {
  const id = Number(value);
  if (!Number.isInteger(id) || id <= 0) throw AppError.badRequest('O id deve ser um inteiro positivo');
  return id;
}

// Todas as rotas de compras exigem autenticação
router.use(authenticate);

/** POST /purchases - realiza uma compra */
router.post('/', (req, res) => {
  logger.info('Realização de compra solicitada', { userId: req.user.id });
  const purchase = purchaseService.create(req.user, req.body || {});
  res.status(201).json(purchase);
});

/** GET /purchases - lista compras (cliente: as próprias; admin: todas) */
router.get('/', (req, res) => {
  logger.info('Listagem de compras solicitada', { userId: req.user.id });
  res.status(200).json(purchaseService.list(req.user));
});

/** GET /purchases/:id - detalhe de uma compra */
router.get('/:id', (req, res) => {
  const id = parseId(req.params.id);
  logger.info('Detalhe de compra solicitado', { id, userId: req.user.id });
  res.status(200).json(purchaseService.getById(req.user, id));
});

module.exports = { basePath: '/purchases', router };
