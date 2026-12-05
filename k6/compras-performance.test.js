/**
 * Teste de performance da Compras API (k6).
 *
 * Carga: rampa de 0 a 50 VUs em 5s, 50 VUs por 10s, rampa de 50 a 0 VUs em 5s.
 * Fluxo de cada iteração (somente respostas 2xx), cobrindo as 10 operações:
 *   GET /health → GET /products → GET /products/{id}
 *   → POST /auth/register → POST /auth/login → GET /auth/me
 *   → POST /products (admin) → POST /purchases → GET /purchases → GET /purchases/{id}
 * Critério de aprovação: P(95) < 200 ms no geral e em cada operação.
 *
 * Execução (na raiz do projeto, com a API no ar):
 *   npm run test:performance
 */
import { sleep } from 'k6';
import { CREDENTIALS, LOAD, OPERATIONS, P95_THRESHOLD_MS } from './helpers/config.js';
import { login, me, register } from './helpers/auth.js';
import { createProduct, createPurchase, getProduct, getPurchase, health, listProducts, listPurchases } from './helpers/api.js';
import { buildSummary } from './helpers/report.js';

const p95 = [`p(95)<${P95_THRESHOLD_MS}`];

export const options = {
  stages: [
    { duration: LOAD.rampUp, target: LOAD.vus },
    { duration: LOAD.hold, target: LOAD.vus },
    { duration: LOAD.rampDown, target: 0 },
  ],
  thresholds: Object.assign(
    { http_req_duration: p95 },
    // P(95) por operação (critério de aprovação)
    ...OPERATIONS.map((op) => ({ [`http_req_duration{name:${op.name}}`]: p95 })),
    // Taxa de erro por operação (sempre aprovada: serve só para aparecer no relatório)
    ...OPERATIONS.map((op) => ({ [`http_req_failed{name:${op.name}}`]: ['rate>=0'] })),
  ),
  summaryTrendStats: ['count', 'avg', 'min', 'med', 'p(90)', 'p(95)', 'p(99)', 'max'],
};

// IDs dos produtos do seed com estoque (o 7 está zerado)
const SEED_PRODUCT_IDS = [1, 2, 3, 4, 5, 6];

/**
 * Preparação (fora das métricas por operação): login do admin e criação de um produto
 * com estoque alto, para que as compras não esgotem o estoque do seed durante o teste.
 */
export function setup() {
  const adminToken = login(CREDENTIALS.admin.email, CREDENTIALS.admin.password, { setup: true });
  if (!adminToken) throw new Error('Não foi possível autenticar o admin. Confira ADMIN_EMAIL/ADMIN_PASSWORD no .env e se a API está no ar.');

  const product = createProduct(
    adminToken,
    { name: `Produto Estoque Performance ${Date.now()}`, description: 'Usado nas compras do teste de performance', price: 4.5, stock: 10000000 },
    { setup: true },
  );
  if (!product.ok) throw new Error(`Não foi possível criar o produto de apoio (status ${product.res.status}).`);

  return { adminToken, purchaseProductId: product.json.id };
}

export default function (data) {
  // Navegação pública
  health();
  listProducts();
  getProduct(SEED_PRODUCT_IDS[Math.floor(Math.random() * SEED_PRODUCT_IDS.length)]);

  // Cadastro e autenticação de um cliente novo
  const user = register();
  if (!user) return sleep(1);
  const token = login(user.email, user.password);
  if (!token) return sleep(1);
  me(token);

  // Admin cadastra um produto
  createProduct(data.adminToken);

  // Compra e consulta das compras do cliente
  const purchase = createPurchase(token, [{ productId: data.purchaseProductId, quantity: 1 }]);
  listPurchases(token);
  if (purchase.ok && purchase.json) getPurchase(token, purchase.json.id);

  // Tempo de "pensamento" do usuário entre iterações
  sleep(1);
}

export function handleSummary(data) {
  return buildSummary(data);
}
