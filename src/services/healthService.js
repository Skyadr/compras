const db = require('../database/inMemoryDb');
const { createLogger } = require('../utils/logger');

const logger = createLogger('Service:Health');
const startedAt = new Date();

function check() {
  const checks = {};

  try {
    checks.database = { status: 'UP', tables: db.stats() };
  } catch (err) {
    logger.error('Health check: falha ao acessar o banco em memória', err);
    checks.database = { status: 'DOWN', error: err.message };
  }

  const memory = process.memoryUsage();
  checks.memory = {
    status: 'UP',
    rssMB: Math.round(memory.rss / 1024 / 1024),
    heapUsedMB: Math.round(memory.heapUsed / 1024 / 1024),
  };

  const healthy = Object.values(checks).every((c) => c.status === 'UP');
  const result = {
    status: healthy ? 'UP' : 'DOWN',
    timestamp: new Date().toISOString(),
    startedAt: startedAt.toISOString(),
    uptimeSeconds: Math.round(process.uptime()),
    version: require('../../package.json').version,
    checks,
  };

  if (healthy) logger.debug('Health check OK');
  else logger.error('Health check com falha', result);

  return result;
}

module.exports = { check };
