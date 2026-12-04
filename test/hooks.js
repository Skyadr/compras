const request = require('supertest');
const env = require('./helpers/env');

/**
 * Hooks globais do Mocha (carregados via .mocharc.js).
 * Antes de tudo, confere se a API está no ar para falhar cedo com uma mensagem clara.
 */
exports.mochaHooks = {
  async beforeAll() {
    try {
      await request(env.BASE_URL).get('/health').timeout(5000);
    } catch (err) {
      throw new Error(
        `A API não respondeu em ${env.BASE_URL}/health (${err.code || err.message}). ` +
          'Suba a API com "npm start" antes de rodar os testes ou ajuste BASE_URL no .env.',
      );
    }
  },
};
