const { createLogger } = require('../utils/logger');

const logger = createLogger('Database');

/**
 * Banco de dados em memória.
 * Cada "tabela" é um array e possui um contador de IDs auto-incremental.
 * Os dados são perdidos ao reiniciar a aplicação (e recriados pelo seed).
 */
const tables = {
  users: [],
  products: [],
  purchases: [],
};

const sequences = {
  users: 0,
  products: 0,
  purchases: 0,
};

function nextId(table) {
  sequences[table] += 1;
  return sequences[table];
}

function reset() {
  for (const name of Object.keys(tables)) {
    tables[name].length = 0;
    sequences[name] = 0;
  }
  logger.warn('Banco em memória reiniciado');
}

function stats() {
  return Object.fromEntries(Object.entries(tables).map(([name, rows]) => [name, rows.length]));
}

logger.info('Banco em memória inicializado', { tables: Object.keys(tables) });

module.exports = { tables, nextId, reset, stats };
