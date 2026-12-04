const { expect } = require('chai');
const { send } = require('../helpers/api');
const { getToken } = require('../helpers/auth');
const { expectToMatchSchema } = require('../helpers/schema');
const fixtures = require('../helpers/fixtures').load('auth');

describe('Auth', () => {
  describe('GET /auth/me', () => {
    const { authenticated, invalidToken } = fixtures.me;

    it(authenticated.description, async function () {
      const token = await getToken('customer');
      const res = await send(this, { method: 'GET', path: '/auth/me', token });

      expect(res.status, JSON.stringify(res.body)).to.equal(authenticated.expectedStatus);
      expectToMatchSchema(this, res, 'GET /auth/me');
    });

    it(invalidToken.description, async function () {
      const res = await send(this, { method: 'GET', path: '/auth/me', headers: invalidToken.headers });

      expect(res.status, JSON.stringify(res.body)).to.equal(invalidToken.expectedStatus);
      expectToMatchSchema(this, res, 'GET /auth/me');
    });
  });
});
