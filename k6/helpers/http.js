import http from 'k6/http';
import { check } from 'k6';
import { BASE_URL } from './config.js';

/**
 * Envia uma requisição JSON para a API e confere o status esperado.
 *
 * Toda requisição recebe a tag "name" com a operação (ex.: "GET /products/{id}"),
 * assim as métricas de URLs com IDs diferentes são agrupadas na mesma operação.
 *
 * @param {string} operation  verbo + endpoint como no Swagger, ex.: 'GET /products/{id}'
 * @param {object} options
 * @param {string} options.path    caminho real, ex.: '/products/3'
 * @param {object} [options.body]  corpo JSON
 * @param {string} [options.token] token JWT
 * @param {number} options.expectedStatus status 2xx esperado
 * @param {boolean} [options.setup] true para chamadas de preparação: recebem a tag "[setup] ..."
 *                                  e ficam fora das métricas por operação
 * @returns {{ res: object, ok: boolean, json: any }}
 */
export function request(operation, { path, body, token, expectedStatus, setup = false }) {
  const method = operation.split(' ')[0];
  const name = setup ? `[setup] ${operation}` : operation;
  const headers = { 'Content-Type': 'application/json', Accept: 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = http.request(method, `${BASE_URL}${path}`, body === undefined ? null : JSON.stringify(body), {
    headers,
    tags: { name },
  });

  const ok = check(res, { [`${name} → status ${expectedStatus}`]: (r) => r.status === expectedStatus }, { name });

  let json = null;
  if (ok) {
    try {
      json = res.json();
    } catch (err) {
      json = null;
    }
  }
  return { res, ok, json };
}

/** Gera um sufixo único por VU, iteração e instante, para emails e nomes que não podem se repetir. */
export function uniqueSuffix() {
  return `${__VU}-${__ITER}-${Date.now()}`;
}
