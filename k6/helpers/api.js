import { request, uniqueSuffix } from './http.js';

/** GET /health */
export function health() {
  return request('GET /health', { path: '/health', expectedStatus: 200 });
}

/** GET /products */
export function listProducts() {
  return request('GET /products', { path: '/products', expectedStatus: 200 });
}

/** GET /products/{id} */
export function getProduct(id) {
  return request('GET /products/{id}', { path: `/products/${id}`, expectedStatus: 200 });
}

/** POST /products (perfil admin). Sem dados informados, cria um produto de nome único. */
export function createProduct(adminToken, data, { setup = false } = {}) {
  const body = data || { name: `Produto Performance ${uniqueSuffix()}`, description: 'Criado no teste de performance', price: 9.9, stock: 100 };
  return request('POST /products', { path: '/products', token: adminToken, body, expectedStatus: 201, setup });
}

/** POST /purchases */
export function createPurchase(token, items) {
  return request('POST /purchases', { path: '/purchases', token, body: { items }, expectedStatus: 201 });
}

/** GET /purchases */
export function listPurchases(token) {
  return request('GET /purchases', { path: '/purchases', token, expectedStatus: 200 });
}

/** GET /purchases/{id} */
export function getPurchase(token, id) {
  return request('GET /purchases/{id}', { path: `/purchases/${id}`, token, expectedStatus: 200 });
}
