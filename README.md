# Compras API

API REST em JavaScript (Node.js + Express) para controlar compras. Uma compra é uma lista de produtos e suas quantidades que o usuário quer pagar para levar para casa.

A API tem:

- cadastro e login de usuários com **autenticação JWT**;
- catálogo de **produtos** com controle de estoque;
- **realização de compras**, com validação de estoque e cálculo de total;
- **banco de dados em memória**, sem nada para instalar;
- **logs por camada**, com um identificador por requisição;
- endpoint **/health** e documentação **Swagger**.

## Arquitetura

O código é organizado em camadas, e cada requisição percorre:

```
Server → Middlewares → Controllers → Services → Repositories → Banco em memória
                                         ↘ Models (entidades e validação)
```

```
src/
├── server.js              # Server: cria o app Express, registra middlewares e controllers, sobe o servidor
├── config/                # Configurações (porta, JWT, logs) via variáveis de ambiente
├── controllers/           # Controllers: cada um registra suas próprias rotas e verbos (express.Router)
│   ├── authController.js       → /auth
│   ├── productController.js    → /products
│   ├── purchaseController.js   → /purchases
│   ├── healthController.js     → /health
│   └── docsController.js       → /api-docs
├── middlewares/           # Middlewares: requestId e log de requisição, autenticação JWT e perfil, tratamento de erros
├── services/              # Services: regras de negócio
├── models/                # Models: entidades User, Product e Purchase, com validação
├── repositories/          # Repositories: acesso aos dados
├── database/              # Banco em memória e carga de dados de teste (seed)
├── docs/swagger.yaml      # Especificação OpenAPI 3
└── utils/                 # Logger e AppError
```

Cada controller exporta `{ basePath, router }`, e o `server.js` só faz `app.use(basePath, router)`. As rotas e os verbos ficam declarados no próprio controller.

## Como instalar e executar

Pré-requisito: **Node.js 20.19+** (a API roda a partir do 18, mas os testes automatizados usam o Chai 6, que exige 20.19+).

```powershell
npm install
```

```powershell
npm start
```

Para desenvolvimento, com reinício automático ao salvar:

```powershell
npm run dev
```

A API sobe em `http://localhost:3000`.

### Variáveis de ambiente (opcionais)

| Variável         | Padrão                                     | Descrição                                     |
|------------------|--------------------------------------------|-----------------------------------------------|
| `PORT`           | `3000`                                     | Porta HTTP                                    |
| `JWT_SECRET`     | `compras-api-segredo-de-desenvolvimento`   | Segredo de assinatura do JWT                  |
| `JWT_EXPIRES_IN` | `1h`                                       | Validade do token                             |
| `LOG_LEVEL`      | `debug`                                    | `debug`, `info`, `warn` ou `error`            |
| `LOG_TO_FILE`    | `true`                                     | Use `false` para não gravar em `logs/app.log` |

Exemplo no PowerShell:

```powershell
$env:PORT = "4000"; $env:LOG_LEVEL = "info"; npm start
```

## Endpoints

| Método | Rota                | Autenticação | Descrição                                                    |
|--------|---------------------|--------------|--------------------------------------------------------------|
| GET    | `/health`           | —            | Indica se a API está de pé e saudável (banco, memória, uptime) |
| POST   | `/auth/register`    | —            | Cadastra um usuário (perfil `customer`)                      |
| POST   | `/auth/login`       | —            | Autentica e retorna o token JWT                              |
| GET    | `/auth/me`          | JWT          | Dados do usuário autenticado                                 |
| GET    | `/products`         | —            | Lista produtos (`?inStock=true` mostra só os que têm estoque) |
| GET    | `/products/:id`     | —            | Detalha um produto                                           |
| POST   | `/products`         | JWT (admin)  | Cadastra um produto                                          |
| POST   | `/purchases`        | JWT          | Realiza uma compra                                           |
| GET    | `/purchases`        | JWT          | Lista compras (cliente vê as próprias; admin vê todas)       |
| GET    | `/purchases/:id`    | JWT          | Detalha uma compra                                           |
| GET    | `/api-docs`         | —            | Swagger UI                                                   |
| GET    | `/api-docs/swagger.json` | —       | Especificação OpenAPI em JSON                                |

Nas rotas protegidas, envie o header `Authorization: Bearer <token>`.

### Fluxo de exemplo

1. Faça login:

```http
POST /auth/login
Content-Type: application/json

{ "email": "joao@compras.com", "password": "123456" }
```

2. Faça uma compra com o `token` recebido:

```http
POST /purchases
Authorization: Bearer <token>
Content-Type: application/json

{
  "items": [
    { "productId": 1, "quantity": 2 },
    { "productId": 4, "quantity": 3 }
  ]
}
```

Resposta `201`:

```json
{
  "id": 4,
  "userId": 2,
  "items": [
    { "productId": 1, "productName": "Arroz Tipo 1 5kg", "unitPrice": 27.9, "quantity": 2, "subtotal": 55.8 },
    { "productId": 4, "productName": "Leite Integral 1L", "unitPrice": 5.29, "quantity": 3, "subtotal": 15.87 }
  ],
  "total": 71.67,
  "status": "COMPLETED",
  "createdAt": "2026-12-01T20:00:00.000Z"
}
```

### Regras da compra

- Todos os itens são validados antes de qualquer alteração. Se um produto não existir ou não tiver estoque suficiente, **nada** é comprado e a API responde `422` com os motivos em `details`.
- Itens repetidos do mesmo produto são somados.
- O estoque é baixado quando a compra é concluída.
- Cada item guarda o nome e o preço do produto no momento da compra.

### Formato de erro

Todos os erros seguem o mesmo formato. O `requestId` permite localizar a requisição nos logs:

```json
{
  "error": "Não foi possível realizar a compra",
  "details": ["Estoque insuficiente para \"Papel Higiênico 12 rolos\" (solicitado: 1, disponível: 0)"],
  "requestId": "880d6fb3-7f8b-4430-8eb3-a8be8a4e0900"
}
```

| Status | Quando                                                  |
|--------|---------------------------------------------------------|
| 400    | Dados inválidos ou JSON mal formatado                   |
| 401    | Token ausente, inválido ou expirado; login incorreto    |
| 403    | Usuário sem o perfil necessário                         |
| 404    | Recurso ou rota não encontrada                          |
| 409    | Email ou nome de produto já cadastrado                  |
| 422    | Produto inexistente ou estoque insuficiente na compra   |
| 500    | Erro inesperado (detalhes completos só no log)          |

## Dados de teste

Os dados abaixo são carregados sempre que a API inicia. Como o banco é em memória, tudo volta a este estado ao reiniciar.

### Usuários

| Nome          | Email               | Senha      | Perfil     |
|---------------|---------------------|------------|------------|
| Administrador | `admin@compras.com` | `admin123` | `admin`    |
| João Silva    | `joao@compras.com`  | `123456`   | `customer` |
| Maria Souza   | `maria@compras.com` | `123456`   | `customer` |

### Produtos

| ID | Nome                      | Preço (R$) | Estoque |
|----|---------------------------|-----------:|--------:|
| 1  | Arroz Tipo 1 5kg          | 27,90      | 50      |
| 2  | Feijão Carioca 1kg        | 8,49       | 80      |
| 3  | Café Torrado 500g         | 18,75      | 40      |
| 4  | Leite Integral 1L         | 5,29       | 120     |
| 5  | Azeite Extra Virgem 500ml | 39,90      | 25      |
| 6  | Sabão em Pó 1,6kg         | 22,50      | 30      |
| 7  | Papel Higiênico 12 rolos  | 19,99      | **0** (útil para testar estoque insuficiente) |

### Compras

| ID | Usuário | Itens                                   | Total (R$) |
|----|---------|-----------------------------------------|-----------:|
| 1  | João    | 1× Arroz, 2× Feijão                     | 44,88      |
| 2  | João    | 1× Café, 6× Leite                       | 50,49      |
| 3  | Maria   | 1× Azeite, 1× Sabão em Pó               | 62,40      |

As compras de teste são histórico e não baixaram o estoque inicial dos produtos.

## Logs

Cada camada tem seu próprio logger (`Server`, `Middleware:*`, `Controller:*`, `Service:*`, `Repository:*`, `Database`). Os eventos saem em dois lugares:

- **Console**: formato legível e colorido.
- **`logs/app.log`**: uma linha JSON por evento, fácil de filtrar.

```json
{"timestamp":"2026-12-02T01:22:23.205Z","level":"DEBUG","layer":"Service:Auth","requestId":"d31b7cb4-...","message":"Validando dados de cadastro","meta":{"email":"ana@x.com"}}
```

- Todo evento ligado a uma requisição carrega o mesmo `requestId`. Ele também volta no header `X-Request-Id` e no corpo das respostas de erro. Se o cliente enviar `X-Request-Id`, esse valor é usado.
- Campos sensíveis (`password`, `token`, `authorization`, `secret`) aparecem como `[REDACTED]`.
- Erros inesperados são registrados com stack trace.

Para ver tudo o que aconteceu numa requisição:

```powershell
Select-String -Path logs/app.log -Pattern "<requestId>"
```

## Testes automatizados

Os testes de API ficam em `test/` e usam:
- **Mocha** para escrever e executar os testes;
- **Chai** para as asserções;
- **Supertest** para enviar as requisições;
- **Mochawesome** para o relatório HTML.

Para cada operação (verbo + endpoint) e cada status code documentado no Swagger, um teste confere duas coisas:
1. o status recebido é o esperado;
2. o corpo da resposta é JSON e segue o JSON Schema documentado para aquele status.

Os schemas são lidos direto do Swagger (`src/docs/swagger.yaml`), então os testes acompanham a documentação.

### Como executar

Os testes chamam a API pela rede, então ela precisa estar no ar. Em um terminal, suba a API:

```powershell
npm start
```

Em outro terminal, rode todos os testes:

```powershell
npm test
```

Ou só os de um módulo:

| Comando                   | Módulo                                   |
|---------------------------|------------------------------------------|
| `npm run test:health`     | `GET /health`                            |
| `npm run test:auth`       | Cadastro, login e `/auth/me`             |
| `npm run test:products`   | Listagem, detalhe e cadastro de produtos |
| `npm run test:purchases`  | Realização, listagem e detalhe de compras |

Se a API não estiver no ar, os testes param logo no início com uma mensagem dizendo isso.

O relatório HTML fica em `reports/relatorio-testes-api.html`. Para cada teste, ele mostra o código, a requisição enviada (com o token mascarado), a resposta recebida e o JSON Schema esperado. Cada execução sobrescreve o relatório anterior.

### Configuração (.env)

Os dados de ambiente e as credenciais ficam no arquivo `.env` na raiz do projeto. Ele não deve ir para o controle de versão: use o `.env.example` como modelo.

| Variável            | Descrição                                          |
|---------------------|----------------------------------------------------|
| `BASE_URL`          | URL da API testada (padrão: `http://localhost:3000`) |
| `SWAGGER_PATH`      | Swagger usado para validar os schemas              |
| `TEST_TIMEOUT`      | Tempo máximo de cada teste, em ms                  |
| `CUSTOMER_EMAIL` / `CUSTOMER_PASSWORD` | Usuário de teste com perfil `customer` |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD`       | Usuário de teste com perfil `admin`    |

Uma variável definida no sistema tem prioridade sobre o `.env`. Por exemplo, para testar outra instância:

```powershell
$env:BASE_URL = "http://localhost:4000"; npm test
```

### Estrutura

```
.mocharc.js                  # Configuração do Mocha e do Mochawesome
.env / .env.example          # Ambiente e credenciais
test/
├── hooks.js                 # Confere se a API está no ar antes de tudo
├── helpers/                 # Funções reutilizáveis
│   ├── env.js               #   Carrega e valida o .env
│   ├── api.js               #   send(): envia a requisição e anexa os dados ao relatório
│   ├── auth.js              #   login() e getToken('customer' | 'admin'), com cache do token
│   ├── fixtures.js          #   load('<módulo>'): lê os dados de teste em JSON
│   └── schema.js            #   expectToMatchSchema(): asserção de JSON Schema via Swagger
├── fixtures/                # Dados de teste (JSON), um arquivo por módulo
│   ├── health.json  auth.json  products.json  purchases.json
├── health/                  # Um arquivo de teste por operação
├── auth/                    #   register, login, me
├── products/                #   get-products, get-product-by-id, create-product
└── purchases/               #   create-purchase, get-purchases, get-purchase-by-id
```

Nos arquivos de dados (`test/fixtures/*.json`), dois marcadores são trocados na hora da execução:
- `{{timestamp}}` vira um número único, para emails e nomes que não podem se repetir;
- `{{env.NOME}}` vira o valor da variável `NOME` do `.env`, para usar credenciais sem gravá-las nos arquivos de dados.

### Cobertura e efeitos na base

| Situação | Quantidade |
|---|---:|
| Combinações operação × status no Swagger | 29 |
| Testes ativos | 28 |
| Pendentes | 1 |

O teste pendente é `GET /health` → `503`, que só acontece com a aplicação fora do ar.

Cada execução cria um usuário (`automacao.<timestamp>@compras.com`), um produto (`Produto Automação <timestamp>`) e uma compra de 1 unidade do produto 2 para o João. Reiniciar a API restaura os dados originais.

## Testes de performance (k6)

Os testes de performance ficam em `k6/` e medem o tempo de resposta do fluxo principal de cada operação, ou seja, das 10 operações com resposta 2xx.

- **Carga:** a subida vai de 0 a 50 usuários virtuais (VUs) em 5 s. Os 50 VUs se mantêm por 10 s, e a descida até 0 leva mais 5 s.
- **Fluxo de cada iteração:**
  1. `GET /health`, `GET /products` e `GET /products/{id}`;
  2. `POST /auth/register` (cliente novo), `POST /auth/login` e `GET /auth/me`;
  3. `POST /products` (como admin);
  4. `POST /purchases`, `GET /purchases` e `GET /purchases/{id}`;
  5. 1 s de pausa.
- **Critério de aprovação:** P(95) abaixo de 200 ms, no geral e em cada operação. Ele é configurado como thresholds do k6.
- **Preparação (`setup`):** o admin faz login e cria um produto com estoque alto, para as compras não esgotarem o estoque do seed. Essas chamadas ficam fora das métricas por operação.

Com a API no ar e o [k6](https://grafana.com/docs/k6/latest/set-up/install-k6/) instalado:

```powershell
npm run test:performance
```

Ao final, o k6 mostra um resumo no terminal e grava:
- `k6/reports/relatorio-performance.html`: o relatório com veredito, análises automáticas (saturação, capacidade, variabilidade, onde o tempo foi gasto, erros), gráfico de P(95) por operação, tabela completa de percentis e perfil de carga;
- `k6/reports/resumo-performance.json`: os dados brutos do k6.

Os valores vêm do `.env` (`BASE_URL`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`). Também dá para ajustar a carga pela linha de comando:

```powershell
k6 run -e PERF_VUS=20 -e PERF_HOLD=30s -e PERF_P95_THRESHOLD_MS=300 k6/compras-performance.test.js
```

| Variável                 | Padrão       | Descrição                         |
|--------------------------|--------------|-----------------------------------|
| `PERF_VUS`               | `50`         | Usuários virtuais no platô        |
| `PERF_RAMP_UP`           | `5s`         | Duração da subida                 |
| `PERF_HOLD`              | `10s`        | Duração do platô                  |
| `PERF_RAMP_DOWN`         | `5s`         | Duração da descida                |
| `PERF_P95_THRESHOLD_MS`  | `200`        | Limite do P(95), em ms            |
| `PERF_REPORT_DIR`        | `k6/reports` | Pasta dos relatórios (precisa existir) |

```
k6/
├── compras-performance.test.js   # Cenário: carga, thresholds, setup e fluxo
└── helpers/
    ├── config.js                 # Lê o .env, define a carga e as operações
    ├── http.js                   # request(): chamada com tag da operação e check do status
    ├── auth.js                   # register(), login(), me()
    ├── api.js                    # Chamadas de produtos, compras e health
    └── report.js                 # handleSummary: análises, resumo no terminal e HTML
```

Cada execução cria na base cerca de um usuário, um produto e uma compra por iteração. Reiniciar a API restaura os dados originais.

## URLs importantes

| URL                                          | Descrição               |
|----------------------------------------------|-------------------------|
| http://localhost:3000                        | Raiz da API             |
| http://localhost:3000/health                 | Health check            |
| http://localhost:3000/api-docs               | Swagger UI              |
| http://localhost:3000/api-docs/swagger.json  | Especificação OpenAPI   |

## Notas finais

- **Banco em memória:** os dados existem só enquanto o processo roda. Ao reiniciar, a carga de teste é refeita.
- **Segurança:** o `JWT_SECRET` padrão serve apenas para desenvolvimento. Defina outro valor em qualquer ambiente compartilhado. As senhas são guardadas com hash bcrypt.
- **Testes:** veja a seção [Testes automatizados](#testes-automatizados). Os testes atuais rodam contra a API no ar. Se um dia for preciso rodá-los sem subir o servidor, o `src/server.js` exporta `createApp()`, e `src/database/inMemoryDb.js` expõe `reset()` para limpar o banco entre testes.
- **Perfis:** novos cadastros recebem o perfil `customer`. Só o `admin` cadastra produtos.
