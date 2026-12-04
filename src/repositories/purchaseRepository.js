const db = require('../database/inMemoryDb');
const Purchase = require('../models/Purchase');
const { createLogger } = require('../utils/logger');

const logger = createLogger('Repository:Purchase');

function findAll() {
  logger.debug('Listando todas as compras', { total: db.tables.purchases.length });
  return [...db.tables.purchases];
}

function findByUserId(userId) {
  const purchases = db.tables.purchases.filter((p) => p.userId === userId);
  logger.debug('Listando compras do usuário', { userId, total: purchases.length });
  return purchases;
}

function findById(id) {
  const purchase = db.tables.purchases.find((p) => p.id === id) || null;
  logger.debug('Busca de compra por id', { id, found: Boolean(purchase) });
  return purchase;
}

function create({ userId, items, createdAt }) {
  const purchase = new Purchase({ id: db.nextId('purchases'), userId, items, createdAt });
  db.tables.purchases.push(purchase);
  logger.info('Compra inserida', {
    id: purchase.id,
    userId,
    items: purchase.items.length,
    total: purchase.total,
  });
  return purchase;
}

module.exports = { findAll, findByUserId, findById, create };
