const { Router } = require('express');
const productService = require('../services/productService');
const { authenticate, authorize } = require('../middlewares/authMiddleware');
const User = require('../models/User');
const AppError = require('../utils/AppError');
const { createLogger } = require('../utils/logger');

const logger = createLogger('Controller:Product');
const router = Router();

function parseId(value) {
  const id = Number(value);
  if (!Number.isInteger(id) || id <= 0) throw AppError.badRequest('O id deve ser um inteiro positivo');
  return id;
}

/** GET /products - lista produtos (público). ?inStock=true filtra apenas os com estoque */
router.get('/', (req, res) => {
  const inStock = req.query.inStock === 'true';
  logger.info('Listagem de produtos solicitada', { inStock });
  res.status(200).json(productService.list({ inStock }));
});

/** GET /products/:id - detalhe de um produto (público) */
router.get('/:id', (req, res) => {
  const id = parseId(req.params.id);
  logger.info('Detalhe de produto solicitado', { id });
  res.status(200).json(productService.getById(id));
});

/** POST /products - cadastra produto (somente admin) */
router.post('/', authenticate, authorize(User.ROLES.ADMIN), (req, res) => {
  logger.info('Cadastro de produto solicitado', { userId: req.user.id, name: req.body?.name });
  const product = productService.create(req.body || {});
  res.status(201).json(product);
});

module.exports = { basePath: '/products', router };
