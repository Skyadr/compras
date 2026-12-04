const request = require('supertest');
const addContext = require('mochawesome/addContext');
const env = require('./env');

/**
 * Envia uma requisição para a API e anexa a requisição e a resposta ao relatório do Mochawesome.
 *
 * @param {Mocha.Context|null} ctx  `this` do teste (use `function () {}` no `it`), ou null para não anexar ao relatório
 * @param {object} options
 * @param {string} options.method   GET, POST, PUT, PATCH ou DELETE
 * @param {string} options.path     caminho a partir da BASE_URL, ex.: /products/1
 * @param {string} [options.token]  token JWT, enviado como "Authorization: Bearer <token>"
 * @param {object} [options.headers] cabeçalhos extras
 * @param {object} [options.body]   corpo JSON
 */
async function send(ctx, { method, path, token, headers = {}, body }) {
  let req = request(env.BASE_URL)[method.toLowerCase()](path).set('Accept', 'application/json');

  const shownHeaders = { ...headers };
  for (const [name, value] of Object.entries(headers)) req = req.set(name, value);
  if (token) {
    req = req.set('Authorization', `Bearer ${token}`);
    shownHeaders.Authorization = 'Bearer <token>';
  }
  if (body !== undefined) req = req.send(body);

  const res = await req;

  if (ctx) {
    addContext(ctx, {
      title: 'Requisição enviada',
      value: { method: method.toUpperCase(), url: `${env.BASE_URL}${path}`, headers: shownHeaders, ...(body !== undefined && { body }) },
    });
    addContext(ctx, {
      title: `Resposta recebida (status ${res.status})`,
      value: res.body !== undefined && Object.keys(res.body || {}).length ? res.body : res.text,
    });
  }
  return res;
}

module.exports = { send };
