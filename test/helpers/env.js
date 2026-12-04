const path = require('node:path');
const dotenv = require('dotenv');

/**
 * Carrega as variáveis de ambiente do arquivo .env na raiz do projeto.
 * Variáveis já definidas no sistema têm prioridade (útil em CI ou para apontar outra URL).
 */
const ROOT_DIR = path.resolve(__dirname, '..', '..');
dotenv.config({ path: path.join(ROOT_DIR, '.env'), quiet: true });

const REQUIRED = ['BASE_URL', 'SWAGGER_PATH', 'CUSTOMER_EMAIL', 'CUSTOMER_PASSWORD', 'ADMIN_EMAIL', 'ADMIN_PASSWORD'];
const missing = REQUIRED.filter((name) => !process.env[name]);
if (missing.length) {
  throw new Error(
    `Variáveis de ambiente ausentes: ${missing.join(', ')}. ` +
      'Crie o arquivo .env na raiz do projeto a partir do .env.example.',
  );
}

module.exports = {
  ROOT_DIR,
  BASE_URL: process.env.BASE_URL.replace(/\/+$/, ''),
  SWAGGER_PATH: path.resolve(ROOT_DIR, process.env.SWAGGER_PATH),
  TEST_TIMEOUT: Number(process.env.TEST_TIMEOUT) || 10000,
  CUSTOMER_EMAIL: process.env.CUSTOMER_EMAIL,
  CUSTOMER_PASSWORD: process.env.CUSTOMER_PASSWORD,
  ADMIN_EMAIL: process.env.ADMIN_EMAIL,
  ADMIN_PASSWORD: process.env.ADMIN_PASSWORD,
};
