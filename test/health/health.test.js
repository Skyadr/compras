const { expect } = require('chai');
const { send } = require('../helpers/api');
const { expectToMatchSchema } = require('../helpers/schema');
const fixtures = require('../helpers/fixtures').load('health');

describe('Health', () => {
  describe('GET /health', () => {
    const { healthy, unhealthy } = fixtures.check;

    it(healthy.description, async function () {
      const res = await send(this, { method: 'GET', path: '/health' });

      expect(res.status).to.equal(healthy.expectedStatus);
      expectToMatchSchema(this, res, 'GET /health');
    });

    // Pendente: provocar o 503 exigiria derrubar ou alterar a aplicação.
    it.skip(`${unhealthy.description} (${unhealthy.skipReason})`);
  });
});
