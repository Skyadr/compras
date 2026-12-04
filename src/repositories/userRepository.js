const db = require('../database/inMemoryDb');
const User = require('../models/User');
const { createLogger } = require('../utils/logger');

const logger = createLogger('Repository:User');

function findAll() {
  logger.debug('Listando usuários', { total: db.tables.users.length });
  return [...db.tables.users];
}

function findById(id) {
  const user = db.tables.users.find((u) => u.id === id) || null;
  logger.debug('Busca de usuário por id', { id, found: Boolean(user) });
  return user;
}

function findByEmail(email) {
  const normalized = String(email).trim().toLowerCase();
  const user = db.tables.users.find((u) => u.email === normalized) || null;
  logger.debug('Busca de usuário por email', { email: normalized, found: Boolean(user) });
  return user;
}

function create({ name, email, passwordHash, role }) {
  const user = new User({
    id: db.nextId('users'),
    name: name.trim(),
    email: email.trim().toLowerCase(),
    passwordHash,
    role,
  });
  db.tables.users.push(user);
  logger.info('Usuário inserido', { id: user.id, email: user.email, role: user.role });
  return user;
}

module.exports = { findAll, findById, findByEmail, create };
