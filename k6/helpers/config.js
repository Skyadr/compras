/**
 * Configuração dos testes de performance.
 *
 * Os valores vêm do arquivo .env na raiz do projeto (o mesmo dos testes automatizados).
 * Qualquer valor pode ser sobrescrito na linha de comando com -e, por exemplo:
 *   k6 run -e BASE_URL=http://localhost:4000 k6/compras-performance.test.js
 */

function parseDotEnv(text) {
  const vars = {};
  for (const line of text.split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
    if (!match) continue;
    vars[match[1]] = match[2].replace(/^["']|["']$/g, '');
  }
  return vars;
}

let dotEnv = {};
try {
  dotEnv = parseDotEnv(open('../../.env'));
} catch (err) {
  // Sem .env: usa apenas as variáveis passadas com -e e os padrões abaixo
}

const get = (name, fallback) => __ENV[name] || dotEnv[name] || fallback;

export const BASE_URL = get('BASE_URL', 'http://localhost:3000').replace(/\/+$/, '');

export const CREDENTIALS = {
  admin: { email: get('ADMIN_EMAIL'), password: get('ADMIN_PASSWORD') },
};

/** Critério de aprovação: P(95) do tempo de resposta abaixo deste valor, em ms. */
export const P95_THRESHOLD_MS = Number(get('PERF_P95_THRESHOLD_MS', 200));

/** Carga: rampa de subida, platô e rampa de descida. */
export const LOAD = {
  vus: Number(get('PERF_VUS', 50)),
  rampUp: get('PERF_RAMP_UP', '5s'),
  hold: get('PERF_HOLD', '10s'),
  rampDown: get('PERF_RAMP_DOWN', '5s'),
};

/** Pasta onde os relatórios são gravados (relativa à pasta em que o k6 é executado). */
export const REPORT_DIR = get('PERF_REPORT_DIR', 'k6/reports');

/**
 * Operações (verbo + endpoint) avaliadas, com o status 2xx esperado no fluxo principal.
 * O nome é usado como tag "name" das requisições e nos thresholds por operação.
 * "costNote" registra fatores de custo conhecidos da implementação, exibidos no relatório.
 */
export const OPERATIONS = [
  { name: 'GET /health', status: 200, costNote: 'Leitura simples: contagem das tabelas e uso de memória.' },
  { name: 'POST /auth/register', status: 201, costNote: 'Gera o hash da senha com bcrypt (custo 10), que consome CPU.' },
  { name: 'POST /auth/login', status: 200, costNote: 'Compara a senha com bcrypt, que consome CPU, e assina um JWT.' },
  { name: 'GET /auth/me', status: 200, costNote: 'Verifica o JWT e busca o usuário em lista.' },
  { name: 'GET /products', status: 200, costNote: 'Devolve todos os produtos; a lista cresce a cada POST /products.' },
  { name: 'GET /products/{id}', status: 200, costNote: 'Busca linear por id na lista de produtos.' },
  { name: 'POST /products', status: 201, costNote: 'Verifica nome duplicado percorrendo todos os produtos.' },
  { name: 'POST /purchases', status: 201, costNote: 'Valida itens e estoque, baixa o estoque e grava a compra.' },
  { name: 'GET /purchases', status: 200, costNote: 'Filtra as compras do usuário percorrendo todas as compras.' },
  { name: 'GET /purchases/{id}', status: 200, costNote: 'Busca linear por id e confere se a compra é do usuário.' },
];
