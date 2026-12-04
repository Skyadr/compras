const { expect } = require('chai');
const { login } = require('../helpers/auth');
const { expectToMatchSchema } = require('../helpers/schema');
const fixtures = require('../helpers/fixtures').load('auth');

describe('Auth', () => {
  describe('POST /auth/login', () => {
    for (const data of Object.values(fixtures.login)) {
      it(data.description, async function () {
        const res = await login(data.body.email, data.body.password, this);

        expect(res.status, JSON.stringify(res.body)).to.equal(data.expectedStatus);
        expectToMatchSchema(this, res, 'POST /auth/login');
      });
    }
  });
});
