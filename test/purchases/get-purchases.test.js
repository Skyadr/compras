const { expect } = require('chai');
const { send } = require('../helpers/api');
const { getToken } = require('../helpers/auth');
const { expectToMatchSchema } = require('../helpers/schema');
const fixtures = require('../helpers/fixtures').load('purchases');

describe('Purchases', () => {
  describe('GET /purchases', () => {
    for (const data of Object.values(fixtures.list)) {
      it(data.description, async function () {
        const token = data.profile ? await getToken(data.profile) : undefined;
        const res = await send(this, { method: 'GET', path: '/purchases', token });

        expect(res.status, JSON.stringify(res.body)).to.equal(data.expectedStatus);
        expectToMatchSchema(this, res, 'GET /purchases');
      });
    }
  });
});
