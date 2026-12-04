const { expect } = require('chai');
const { send } = require('../helpers/api');
const { expectToMatchSchema } = require('../helpers/schema');
const fixtures = require('../helpers/fixtures').load('auth');

describe('Auth', () => {
  describe('POST /auth/register', () => {
    for (const data of Object.values(fixtures.register)) {
      it(data.description, async function () {
        const res = await send(this, { method: 'POST', path: '/auth/register', body: data.body });

        expect(res.status, JSON.stringify(res.body)).to.equal(data.expectedStatus);
        expectToMatchSchema(this, res, 'POST /auth/register');
      });
    }
  });
});
