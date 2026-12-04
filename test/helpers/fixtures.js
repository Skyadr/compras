const fs = require('node:fs');
const path = require('node:path');
const env = require('./env');

const FIXTURES_DIR = path.resolve(__dirname, '..', 'fixtures');

/**
 * Carrega um arquivo de dados de teste (test/fixtures/<nome>.json) e resolve os marcadores:
 *   {{timestamp}}  → número único por carregamento (para emails e nomes que não podem se repetir)
 *   {{env.NOME}}   → valor da variável NOME do .env (ex.: {{env.CUSTOMER_EMAIL}})
 */
function load(name) {
  const file = path.join(FIXTURES_DIR, `${name}.json`);
  const raw = JSON.parse(fs.readFileSync(file, 'utf8'));
  const timestamp = Date.now();

  const resolve = (value) => {
    if (typeof value === 'string') {
      return value.replace(/\{\{\s*(timestamp|env\.(\w+))\s*\}\}/g, (match, key, envName) => {
        if (key === 'timestamp') return String(timestamp);
        if (!(envName in env)) throw new Error(`Variável ${envName} usada em ${name}.json não existe no .env`);
        return env[envName];
      });
    }
    if (Array.isArray(value)) return value.map(resolve);
    if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, resolve(v)]));
    return value;
  };

  return resolve(raw);
}

module.exports = { load };
