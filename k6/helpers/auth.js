import { request, uniqueSuffix } from './http.js';

/** POST /auth/register — cadastra um usuário novo e devolve email, senha e dados públicos. */
export function register() {
  const user = { name: 'Usuário Performance', email: `perf.${uniqueSuffix()}@compras.com`, password: 'senha123' };
  const { ok, json } = request('POST /auth/register', { path: '/auth/register', body: user, expectedStatus: 201 });
  return ok ? { ...user, id: json && json.id } : null;
}

/** POST /auth/login — autentica e devolve o token JWT (ou null se falhar). */
export function login(email, password, { setup = false } = {}) {
  const { ok, json } = request('POST /auth/login', { path: '/auth/login', body: { email, password }, expectedStatus: 200, setup });
  return ok && json ? json.token : null;
}

/** GET /auth/me — dados do usuário autenticado. */
export function me(token) {
  return request('GET /auth/me', { path: '/auth/me', token, expectedStatus: 200 });
}
