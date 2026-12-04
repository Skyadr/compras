const Purchase = require('../models/Purchase');
const User = require('../models/User');
const purchaseRepository = require('../repositories/purchaseRepository');
const productRepository = require('../repositories/productRepository');
const AppError = require('../utils/AppError');
const { createLogger } = require('../utils/logger');

const logger = createLogger('Service:Purchase');

/** Junta itens repetidos do mesmo produto somando as quantidades. */
function mergeItems(items) {
  const merged = new Map();
  for (const { productId, quantity } of items) {
    merged.set(productId, (merged.get(productId) || 0) + quantity);
  }
  return [...merged.entries()].map(([productId, quantity]) => ({ productId, quantity }));
}

/**
 * Realiza uma compra.
 * Valida todos os itens (existência e estoque) antes de alterar qualquer coisa,
 * para que uma compra inválida não baixe estoque parcialmente.
 */
function create(user, { items } = {}) {
  logger.info('Iniciando realização de compra', { userId: user.id, items: Array.isArray(items) ? items.length : 0 });

  const errors = Purchase.validate({ items });
  if (errors.length) {
    logger.warn('Compra rejeitada: dados inválidos', { userId: user.id, errors });
    throw AppError.badRequest('Dados da compra inválidos', errors);
  }

  const requested = mergeItems(items);
  const problems = [];
  const resolved = [];

  for (const { productId, quantity } of requested) {
    const product = productRepository.findById(productId);
    if (!product) {
      problems.push(`Produto ${productId} não encontrado`);
      continue;
    }
    if (!product.hasStock(quantity)) {
      problems.push(`Estoque insuficiente para "${product.name}" (solicitado: ${quantity}, disponível: ${product.stock})`);
      continue;
    }
    resolved.push({ product, quantity });
  }

  if (problems.length) {
    logger.warn('Compra rejeitada: itens indisponíveis', { userId: user.id, problems });
    throw AppError.unprocessable('Não foi possível realizar a compra', problems);
  }

  for (const { product, quantity } of resolved) {
    productRepository.updateStock(product.id, product.stock - quantity);
  }

  const purchase = purchaseRepository.create({
    userId: user.id,
    items: resolved.map(({ product, quantity }) => ({
      productId: product.id,
      productName: product.name,
      unitPrice: product.price,
      quantity,
    })),
  });

  logger.info('Compra realizada com sucesso', { purchaseId: purchase.id, userId: user.id, total: purchase.total });
  return purchase;
}

/** Administradores veem todas as compras; clientes apenas as próprias. */
function list(user) {
  const purchases =
    user.role === User.ROLES.ADMIN ? purchaseRepository.findAll() : purchaseRepository.findByUserId(user.id);
  logger.debug('Compras listadas', { userId: user.id, role: user.role, total: purchases.length });
  return purchases;
}

function getById(user, id) {
  const purchase = purchaseRepository.findById(id);
  if (!purchase) {
    logger.warn('Compra não encontrada', { id, userId: user.id });
    throw AppError.notFound('Compra não encontrada');
  }
  if (user.role !== User.ROLES.ADMIN && purchase.userId !== user.id) {
    // Responde 404 para não revelar a existência de compras de outros usuários
    logger.warn('Acesso negado a compra de outro usuário', { id, userId: user.id, ownerId: purchase.userId });
    throw AppError.notFound('Compra não encontrada');
  }
  return purchase;
}

module.exports = { create, list, getById };
