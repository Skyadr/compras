const { expect } = require('chai');
const { send } = require('../helpers/api');
const { expectToMatchSchema } = require('../helpers/schema');
const fixtures = require('../helpers/fixtures').load('products');

describe('Products', () => {
  describe('GET /products/{id}', () => {
    for (const data of Object.values(fixtures.getById)) {
      it(data.description, async function () {
        const res = await send(this, { method: 'GET', path: `/products/${data.id}` });

        expect(res.status, JSON.stringify(res.body)).to.equal(data.expectedStatus);
        expectToMatchSchema(this, res, 'GET /products/{id}');
      });
    }
  });
});
