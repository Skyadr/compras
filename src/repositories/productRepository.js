const db = require('../database/inMemoryDb');
const Product = require('../models/Product');
const { createLogger } = require('../utils/logger');

const logger = createLogger('Repository:Product');

function findAll() {
  logger.debug('Listando produtos', { total: db.tables.products.length });
  return [...db.tables.products];
}

function findById(id) {
  const product = db.tables.products.find((p) => p.id === id) || null;
  logger.debug('Busca de produto por id', { id, found: Boolean(product) });
  return product;
}

function findByName(name) {
  const normalized = String(name).trim().toLowerCase();
  return db.tables.products.find((p) => p.name.toLowerCase() === normalized) || null;
}

function create({ name, description, price, stock }) {
  const product = new Product({
    id: db.nextId('products'),
    name: name.trim(),
    description: description ? description.trim() : '',
    price: Math.round(price * 100) / 100,
    stock,
  });
  db.tables.products.push(product);
  logger.info('Produto inserido', { id: product.id, name: product.name, price: product.price, stock: product.stock });
  return product;
}

function updateStock(id, newStock) {
  const product = db.tables.products.find((p) => p.id === id);
  if (!product) {
    logger.error('Tentativa de atualizar estoque de produto inexistente', { id });
    return null;
  }
  const previous = product.stock;
  product.stock = newStock;
  logger.info('Estoque atualizado', { id, previous, current: newStock });
  return product;
}

module.exports = { findAll, findById, findByName, create, updateStock };
