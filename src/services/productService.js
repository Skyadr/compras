const Product = require('../models/Product');
const productRepository = require('../repositories/productRepository');
const AppError = require('../utils/AppError');
const { createLogger } = require('../utils/logger');

const logger = createLogger('Service:Product');

function list({ inStock } = {}) {
  let products = productRepository.findAll();
  if (inStock) products = products.filter((p) => p.stock > 0);
  logger.debug('Produtos listados', { inStock: Boolean(inStock), total: products.length });
  return products;
}

function getById(id) {
  const product = productRepository.findById(id);
  if (!product) {
    logger.warn('Produto não encontrado', { id });
    throw AppError.notFound('Produto não encontrado');
  }
  return product;
}

function create(data) {
  const errors = Product.validate(data);
  if (errors.length) {
    logger.warn('Criação de produto rejeitada: dados inválidos', { errors });
    throw AppError.badRequest('Dados do produto inválidos', errors);
  }

  if (productRepository.findByName(data.name)) {
    logger.warn('Criação de produto rejeitada: nome duplicado', { name: data.name });
    throw AppError.conflict('Já existe um produto com este nome');
  }

  const product = productRepository.create(data);
  logger.info('Produto criado com sucesso', { productId: product.id });
  return product;
}

module.exports = { list, getById, create };
