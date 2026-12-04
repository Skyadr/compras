const fs = require('node:fs');
const path = require('node:path');
const { AsyncLocalStorage } = require('node:async_hooks');
const config = require('../config');

/**
 * Logger estruturado por camada.
 *
 * - Cada camada cria seu próprio logger: createLogger('Service:Auth')
 * - Cada linha traz o requestId da requisição corrente (via AsyncLocalStorage),
 *   permitindo seguir uma requisição por todas as camadas.
 * - Saída legível no console e em JSON (uma linha por evento) em logs/app.log.
 * - Campos sensíveis (senha, token, authorization) são mascarados.
 */

const LEVELS = { debug: 10, info: 20, warn: 30, error: 40 };
const COLORS = { debug: '\x1b[90m', info: '\x1b[36m', warn: '\x1b[33m', error: '\x1b[31m' };
const RESET = '\x1b[0m';
const SENSITIVE_KEYS = /pass(word)?|senha|token|authorization|secret/i;

const minLevel = LEVELS[config.log.level] ?? LEVELS.debug;
const requestContext = new AsyncLocalStorage();

const LOG_DIR = path.resolve(__dirname, '..', '..', 'logs');
const LOG_FILE = path.join(LOG_DIR, 'app.log');
let fileStream = null;

if (config.log.toFile) {
  fs.mkdirSync(LOG_DIR, { recursive: true });
  fileStream = fs.createWriteStream(LOG_FILE, { flags: 'a' });
}

function serializeError(err) {
  return {
    name: err.name,
    message: err.message,
    ...(err.statusCode && { statusCode: err.statusCode }),
    stack: err.stack,
  };
}

function sanitize(value, depth = 0) {
  if (value instanceof Error) return serializeError(value);
  if (value === null || typeof value !== 'object' || depth > 5) return value;
  if (Array.isArray(value)) return value.map((item) => sanitize(item, depth + 1));

  const result = {};
  for (const [key, val] of Object.entries(value)) {
    result[key] = SENSITIVE_KEYS.test(key) ? '[REDACTED]' : sanitize(val, depth + 1);
  }
  return result;
}

function write(level, layer, message, meta) {
  if (LEVELS[level] < minLevel) return;

  const ctx = requestContext.getStore();
  const entry = {
    timestamp: new Date().toISOString(),
    level: level.toUpperCase(),
    layer,
    requestId: ctx?.requestId,
    message,
    ...(meta !== undefined && { meta: sanitize(meta) }),
  };

  if (fileStream) fileStream.write(`${JSON.stringify(entry)}\n`);

  const reqTag = entry.requestId ? ` (${entry.requestId})` : '';
  const metaStr = entry.meta !== undefined ? ` ${JSON.stringify(entry.meta)}` : '';
  const line = `${entry.timestamp} ${COLORS[level]}${entry.level.padEnd(5)}${RESET} [${layer}]${reqTag} ${message}${metaStr}`;
  (level === 'error' ? console.error : console.log)(line);
}

function createLogger(layer) {
  return {
    debug: (message, meta) => write('debug', layer, message, meta),
    info: (message, meta) => write('info', layer, message, meta),
    warn: (message, meta) => write('warn', layer, message, meta),
    error: (message, meta) => write('error', layer, message, meta),
  };
}

module.exports = { createLogger, requestContext, LOG_FILE };
