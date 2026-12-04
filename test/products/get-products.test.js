const { expect } = require('chai');
const { send } = require('../helpers/api');
const { expectToMatchSchema } = require('../helpers/schema');
const fixtures = require('../helpers/fixtures').load('products');

describe('Products', () => {
  describe('GET /products', () => {
    const { success } = fixtures.list;

    it(success.description, async function () {
      const res = await send(this, { method: 'GET', path: '/products' });

      expect(res.status, JSON.stringify(res.body)).to.equal(success.expectedStatus);
      expectToMatchSchema(this, res, 'GET /products');
    });
  });
});
