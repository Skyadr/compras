const { expect } = require('chai');
const { send } = require('./api');
const env = require('./env');

/** Perfis de teste e suas credenciais (definidas no .env). */
const PROFILES = {
  customer: { email: env.CUSTOMER_EMAIL, password: env.CUSTOMER_PASSWORD },
  admin: { email: env.ADMIN_EMAIL, password: env.ADMIN_PASSWORD },
};

const tokenCache = new Map();

/** Faz login com email e senha e devolve a resposta completa da API. */
function login(email, password, ctx = null) {
  return send(ctx, { method: 'POST', path: '/auth/login', body: { email, password } });
}

/**
 * Devolve um token JWT válido para o perfil informado ('customer' ou 'admin').
 * O token é reaproveitado entre os testes para evitar logins repetidos.
 */
async function getToken(profile) {
  if (tokenCache.has(profile)) return tokenCache.get(profile);

  const credentials = PROFILES[profile];
  if (!credentials) throw new Error(`Perfil desconhecido: ${profile}. Use: ${Object.keys(PROFILES).join(', ')}`);

  const res = await login(credentials.email, credentials.password);
  expect(res.status, `Falha no login do perfil "${profile}": ${JSON.stringify(res.body)}`).to.equal(200);
  expect(res.body).to.have.property('token').that.is.a('string');

  tokenCache.set(profile, res.body.token);
  return res.body.token;
}

module.exports = { PROFILES, login, getToken };
