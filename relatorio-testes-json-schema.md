# Relatório de verificação de JSON Schema — Compras API

- **Executado em:** 02/12/2026, 21:37:58 (horário de Brasília)
- **API testada:** `http://localhost:3000`
- **Fonte dos schemas:** `http://localhost:3000/api-docs/swagger.json` (conteúdo de `src/docs/swagger.yaml`)
- **Validador:** Ajv (JSON Schema) com ajv-formats (`date-time`, `email`)

## Escopo

Para cada operação (verbo + endpoint) documentada no Swagger, foi enviada uma requisição para cada status code documentado. O corpo da resposta foi validado contra o JSON Schema que o Swagger declara para aquele status. Nenhuma outra técnica de teste foi aplicada.

Cada verificação confere três coisas:

1. o status recebido é o status visado pela requisição;
2. a resposta é `application/json`;
3. o corpo é válido contra o schema documentado para aquele status.

## Resumo

| Item | Quantidade |
|---|---:|
| Operações | 10 |
| Verificações (operação × status) | 29 |
| Executadas | 28 |
| Passaram | 28 |
| Falharam | 0 |
| Não executadas | 1 |

| ID | Operação | Status esperado | Status recebido | Resultado |
|---|---|:-:|:-:|---|
| [CT01](#ct01) | `GET /health` | 200 | 200 | ✅ Passou |
| [CT02](#ct02) | `GET /health` | 503 | — | ⚪ Não executado |
| [CT03](#ct03) | `POST /auth/register` | 201 | 201 | ✅ Passou |
| [CT04](#ct04) | `POST /auth/register` | 400 | 400 | ✅ Passou |
| [CT05](#ct05) | `POST /auth/register` | 409 | 409 | ✅ Passou |
| [CT06](#ct06) | `POST /auth/login` | 200 | 200 | ✅ Passou |
| [CT07](#ct07) | `POST /auth/login` | 400 | 400 | ✅ Passou |
| [CT08](#ct08) | `POST /auth/login` | 401 | 401 | ✅ Passou |
| [CT09](#ct09) | `GET /auth/me` | 200 | 200 | ✅ Passou |
| [CT10](#ct10) | `GET /auth/me` | 401 | 401 | ✅ Passou |
| [CT11](#ct11) | `GET /products` | 200 | 200 | ✅ Passou |
| [CT12](#ct12) | `POST /products` | 201 | 201 | ✅ Passou |
| [CT13](#ct13) | `POST /products` | 400 | 400 | ✅ Passou |
| [CT14](#ct14) | `POST /products` | 401 | 401 | ✅ Passou |
| [CT15](#ct15) | `POST /products` | 403 | 403 | ✅ Passou |
| [CT16](#ct16) | `POST /products` | 409 | 409 | ✅ Passou |
| [CT17](#ct17) | `GET /products/{id}` | 200 | 200 | ✅ Passou |
| [CT18](#ct18) | `GET /products/{id}` | 400 | 400 | ✅ Passou |
| [CT19](#ct19) | `GET /products/{id}` | 404 | 404 | ✅ Passou |
| [CT20](#ct20) | `POST /purchases` | 201 | 201 | ✅ Passou |
| [CT21](#ct21) | `POST /purchases` | 400 | 400 | ✅ Passou |
| [CT22](#ct22) | `POST /purchases` | 401 | 401 | ✅ Passou |
| [CT23](#ct23) | `POST /purchases` | 422 | 422 | ✅ Passou |
| [CT24](#ct24) | `GET /purchases` | 200 | 200 | ✅ Passou |
| [CT25](#ct25) | `GET /purchases` | 401 | 401 | ✅ Passou |
| [CT26](#ct26) | `GET /purchases/{id}` | 200 | 200 | ✅ Passou |
| [CT27](#ct27) | `GET /purchases/{id}` | 400 | 400 | ✅ Passou |
| [CT28](#ct28) | `GET /purchases/{id}` | 401 | 401 | ✅ Passou |
| [CT29](#ct29) | `GET /purchases/{id}` | 404 | 404 | ✅ Passou |

## Possíveis erros identificados

Nenhuma resposta violou o schema documentado. Mesmo assim, há problemas **no próprio Swagger** que reduzem o valor dessa verificação:

### 1. Os schemas de resposta não declaram campos obrigatórios (`required`)

Só os schemas de **requisição** (`RegisterRequest`, `LoginRequest`, `ProductRequest`, `PurchaseRequest`) declaram `required`. Nenhum schema de **resposta** declara: `User`, `Product`, `Purchase`, `PurchaseItem`, `LoginResponse`, `Health` e `Error`.

Na prática, o schema só confere **o tipo dos campos que vierem**. Um campo que sumir da resposta não é detectado. Comprovei isso validando corpos fabricados contra os schemas:

| Corpo validado | Schema | Resultado |
|---|---|---|
| `{}` | `Purchase` | Aceito |
| `{}` | `User` | Aceito |
| `{}` | `Error` | Aceito |
| `{"foo": 1}` | `LoginResponse` | Aceito (nem `token` é exigido) |
| `{"total": "99"}` | `Purchase` | Rejeitado (`total` deve ser number) |
| `{"role": "superuser"}` | `User` | Rejeitado (fora do enum) |
| `{"price": "abc"}` | `Product` | Rejeitado (`price` deve ser number) |

Ou seja, as 28 aprovações garantem tipos e enums corretos, mas **não garantem que os campos documentados estão presentes**.

**Sugestão:** declarar `required` nos schemas de resposta. Por exemplo, `Error: [error, requestId]`, `LoginResponse: [token, tokenType, expiresIn, user]` e `Purchase: [id, userId, items, total, status, createdAt]`. Também vale avaliar `additionalProperties: false`.

### 2. Campos não documentados nas respostas

Os schemas não proíbem campos extras, então uma segunda checagem tratou cada objeto como fechado (`additionalProperties: false`) para encontrar campos fora da documentação.

Nenhuma resposta trouxe campos fora do documentado.

### 3. Variação não verificável: `GET /health` → `503`

**CT02:** Não reproduzível sem derrubar o banco em memória ou alterar a aplicação; a API está saudável.

### 4. Divergência no local do Swagger

O pedido cita `src/docs/swagger.json`, mas esse arquivo não existe no projeto. A especificação está em `src/docs/swagger.yaml`, e a API serve o mesmo conteúdo em JSON em `/api-docs/swagger.json`, que foi a fonte usada.

## Efeitos colaterais na base

O banco é em memória. A bateria de testes foi executada **duas vezes**: a primeira rodada serviu para corrigir um erro do script de exibição, e os resultados de conformidade foram idênticos nas duas. Por isso os efeitos abaixo aconteceram duas vezes:

- **CT03:** cadastrou um usuário `schema.<timestamp>@compras.com` (última execução: id 6).
- **CT12:** cadastrou um produto `Produto Schema <timestamp>` (última execução: id 9).
- **CT20:** realizou uma compra de 1× "Feijão Carioca 1kg" para o João, baixando o estoque em 1 a cada execução (última execução: compra id 5).

Reiniciar a API restaura os dados de teste originais.

## Casos de teste

Nas requisições, os tokens JWT aparecem como `<token de usuário>`. Os tokens reais foram obtidos por `POST /auth/login` com `joao@compras.com` e `admin@compras.com` (credenciais do README). Os schemas aparecem com os `$ref` já resolvidos e sem os campos `example`/`description`.

### CT01

**Operação:** `GET /health` · **Status esperado:** `200` (API saudável) · **Resultado:** ✅ Passou

**1) Requisição enviada**

```http
GET http://localhost:3000/health
```

**2) JSON Schema esperado**

```json
{
  "type": "object",
  "properties": {
    "status": {
      "type": "string",
      "enum": [
        "UP",
        "DOWN"
      ]
    },
    "timestamp": {
      "type": "string",
      "format": "date-time"
    },
    "startedAt": {
      "type": "string",
      "format": "date-time"
    },
    "uptimeSeconds": {
      "type": "integer"
    },
    "version": {
      "type": "string"
    },
    "checks": {
      "type": "object",
      "properties": {
        "database": {
          "type": "object",
          "properties": {
            "status": {
              "type": "string",
              "enum": [
                "UP",
                "DOWN"
              ]
            },
            "tables": {
              "type": "object",
              "additionalProperties": {
                "type": "integer"
              }
            }
          }
        },
        "memory": {
          "type": "object",
          "properties": {
            "status": {
              "type": "string",
              "enum": [
                "UP",
                "DOWN"
              ]
            },
            "rssMB": {
              "type": "integer"
            },
            "heapUsedMB": {
              "type": "integer"
            }
          }
        }
      }
    }
  }
}
```

**3) JSON recebido no corpo da resposta** (status `200`)

```json
{
  "status": "UP",
  "timestamp": "2026-12-03T00:37:58.181Z",
  "startedAt": "2026-12-02T23:13:56.255Z",
  "uptimeSeconds": 5042,
  "version": "1.0.0",
  "checks": {
    "database": {
      "status": "UP",
      "tables": {
        "users": 5,
        "products": 8,
        "purchases": 4
      }
    },
    "memory": {
      "status": "UP",
      "rssMB": 36,
      "heapUsedMB": 11
    }
  }
}
```

**4) Possíveis erros identificados**

- Nenhum: o corpo está em conformidade com o schema documentado.

---

### CT02

**Operação:** `GET /health` · **Status esperado:** `503` (API com problemas) · **Resultado:** ⚪ Não executado

**1) Requisição enviada**

```http
GET http://localhost:3000/health
```

**2) JSON Schema esperado**

```json
{
  "type": "object",
  "properties": {
    "status": {
      "type": "string",
      "enum": [
        "UP",
        "DOWN"
      ]
    },
    "timestamp": {
      "type": "string",
      "format": "date-time"
    },
    "startedAt": {
      "type": "string",
      "format": "date-time"
    },
    "uptimeSeconds": {
      "type": "integer"
    },
    "version": {
      "type": "string"
    },
    "checks": {
      "type": "object",
      "properties": {
        "database": {
          "type": "object",
          "properties": {
            "status": {
              "type": "string",
              "enum": [
                "UP",
                "DOWN"
              ]
            },
            "tables": {
              "type": "object",
              "additionalProperties": {
                "type": "integer"
              }
            }
          }
        },
        "memory": {
          "type": "object",
          "properties": {
            "status": {
              "type": "string",
              "enum": [
                "UP",
                "DOWN"
              ]
            },
            "rssMB": {
              "type": "integer"
            },
            "heapUsedMB": {
              "type": "integer"
            }
          }
        }
      }
    }
  }
}
```

**3) JSON recebido no corpo da resposta**

_Requisição não enviada._

**4) Possíveis erros identificados**

Não executado: Não reproduzível sem derrubar o banco em memória ou alterar a aplicação; a API está saudável.

---

### CT03

**Operação:** `POST /auth/register` · **Status esperado:** `201` (Usuário cadastrado) · **Resultado:** ✅ Passou

**1) Requisição enviada**

```http
POST http://localhost:3000/auth/register
Content-Type: application/json

{
  "name": "Teste Schema",
  "email": "schema.1796258278178@compras.com",
  "password": "senha123"
}
```

**2) JSON Schema esperado**

```json
{
  "type": "object",
  "properties": {
    "id": {
      "type": "integer"
    },
    "name": {
      "type": "string"
    },
    "email": {
      "type": "string"
    },
    "role": {
      "type": "string",
      "enum": [
        "admin",
        "customer"
      ]
    },
    "createdAt": {
      "type": "string",
      "format": "date-time"
    }
  }
}
```

**3) JSON recebido no corpo da resposta** (status `201`)

```json
{
  "id": 6,
  "name": "Teste Schema",
  "email": "schema.1796258278178@compras.com",
  "role": "customer",
  "createdAt": "2026-12-03T00:37:58.368Z"
}
```

**4) Possíveis erros identificados**

- Nenhum: o corpo está em conformidade com o schema documentado.

---

### CT04

**Operação:** `POST /auth/register` · **Status esperado:** `400` (Requisição inválida) · **Resultado:** ✅ Passou

**1) Requisição enviada**

```http
POST http://localhost:3000/auth/register
Content-Type: application/json

{}
```

**2) JSON Schema esperado**

```json
{
  "type": "object",
  "properties": {
    "error": {
      "type": "string"
    },
    "details": {
      "type": "array",
      "items": {
        "type": "string"
      }
    },
    "requestId": {
      "type": "string"
    }
  }
}
```

**3) JSON recebido no corpo da resposta** (status `400`)

```json
{
  "error": "Dados de cadastro inválidos",
  "details": [
    "name é obrigatório e deve ter ao menos 2 caracteres",
    "email é obrigatório e deve ser válido",
    "password é obrigatório e deve ter ao menos 6 caracteres"
  ],
  "requestId": "b8a527ef-6316-47a6-acd4-94b8711ac9b3"
}
```

**4) Possíveis erros identificados**

- Nenhum: o corpo está em conformidade com o schema documentado.

---

### CT05

**Operação:** `POST /auth/register` · **Status esperado:** `409` (Email já cadastrado) · **Resultado:** ✅ Passou

**1) Requisição enviada**

```http
POST http://localhost:3000/auth/register
Content-Type: application/json

{
  "name": "João Silva",
  "email": "joao@compras.com",
  "password": "123456"
}
```

**2) JSON Schema esperado**

```json
{
  "type": "object",
  "properties": {
    "error": {
      "type": "string"
    },
    "details": {
      "type": "array",
      "items": {
        "type": "string"
      }
    },
    "requestId": {
      "type": "string"
    }
  }
}
```

**3) JSON recebido no corpo da resposta** (status `409`)

```json
{
  "error": "Já existe um usuário com este email",
  "requestId": "66df96de-d015-45cb-a580-1202b64c9223"
}
```

**4) Possíveis erros identificados**

- Nenhum: o corpo está em conformidade com o schema documentado.

---

### CT06

**Operação:** `POST /auth/login` · **Status esperado:** `200` (Login realizado) · **Resultado:** ✅ Passou

**1) Requisição enviada**

```http
POST http://localhost:3000/auth/login
Content-Type: application/json

{
  "email": "joao@compras.com",
  "password": "123456"
}
```

**2) JSON Schema esperado**

```json
{
  "type": "object",
  "properties": {
    "token": {
      "type": "string"
    },
    "tokenType": {
      "type": "string"
    },
    "expiresIn": {
      "type": "string"
    },
    "user": {
      "type": "object",
      "properties": {
        "id": {
          "type": "integer"
        },
        "name": {
          "type": "string"
        },
        "email": {
          "type": "string"
        },
        "role": {
          "type": "string",
          "enum": [
            "admin",
            "customer"
          ]
        },
        "createdAt": {
          "type": "string",
          "format": "date-time"
        }
      }
    }
  }
}
```

**3) JSON recebido no corpo da resposta** (status `200`)

```json
{
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOjIsImVtYWlsIjoiam9hb0Bjb21wcmFzLmNvbSIsInJvbGUiOiJjdXN0b21lciIsImlhdCI6MTc5NjI1ODI3OCwiZXhwIjoxNzk2MjYxODc4fQ.svyWkw1h_gaxPCgFANlDAsHOuebAOsH0fjTEtL0_na0",
  "tokenType": "Bearer",
  "expiresIn": "1h",
  "user": {
    "id": 2,
    "name": "João Silva",
    "email": "joao@compras.com",
    "role": "customer",
    "createdAt": "2026-12-02T23:13:56.522Z"
  }
}
```

**4) Possíveis erros identificados**

- Nenhum: o corpo está em conformidade com o schema documentado.

---

### CT07

**Operação:** `POST /auth/login` · **Status esperado:** `400` (Requisição inválida) · **Resultado:** ✅ Passou

**1) Requisição enviada**

```http
POST http://localhost:3000/auth/login
Content-Type: application/json

{}
```

**2) JSON Schema esperado**

```json
{
  "type": "object",
  "properties": {
    "error": {
      "type": "string"
    },
    "details": {
      "type": "array",
      "items": {
        "type": "string"
      }
    },
    "requestId": {
      "type": "string"
    }
  }
}
```

**3) JSON recebido no corpo da resposta** (status `400`)

```json
{
  "error": "email e password são obrigatórios",
  "requestId": "64227d80-a213-4282-9378-a92e8bfce4af"
}
```

**4) Possíveis erros identificados**

- Nenhum: o corpo está em conformidade com o schema documentado.

---

### CT08

**Operação:** `POST /auth/login` · **Status esperado:** `401` (Token ausente, inválido ou expirado / credenciais inválidas) · **Resultado:** ✅ Passou

**1) Requisição enviada**

```http
POST http://localhost:3000/auth/login
Content-Type: application/json

{
  "email": "joao@compras.com",
  "password": "senhaerrada"
}
```

**2) JSON Schema esperado**

```json
{
  "type": "object",
  "properties": {
    "error": {
      "type": "string"
    },
    "details": {
      "type": "array",
      "items": {
        "type": "string"
      }
    },
    "requestId": {
      "type": "string"
    }
  }
}
```

**3) JSON recebido no corpo da resposta** (status `401`)

```json
{
  "error": "Email ou senha inválidos",
  "requestId": "a7aaaa28-d7aa-4652-a965-5bd29b4b05ea"
}
```

**4) Possíveis erros identificados**

- Nenhum: o corpo está em conformidade com o schema documentado.

---

### CT09

**Operação:** `GET /auth/me` · **Status esperado:** `200` (Usuário autenticado) · **Resultado:** ✅ Passou

**1) Requisição enviada**

```http
GET http://localhost:3000/auth/me
Authorization: Bearer <token de joao>
```

**2) JSON Schema esperado**

```json
{
  "type": "object",
  "properties": {
    "id": {
      "type": "integer"
    },
    "name": {
      "type": "string"
    },
    "email": {
      "type": "string"
    },
    "role": {
      "type": "string",
      "enum": [
        "admin",
        "customer"
      ]
    },
    "createdAt": {
      "type": "string",
      "format": "date-time"
    }
  }
}
```

**3) JSON recebido no corpo da resposta** (status `200`)

```json
{
  "id": 2,
  "name": "João Silva",
  "email": "joao@compras.com",
  "role": "customer",
  "createdAt": "2026-12-02T23:13:56.522Z"
}
```

**4) Possíveis erros identificados**

- Nenhum: o corpo está em conformidade com o schema documentado.

---

### CT10

**Operação:** `GET /auth/me` · **Status esperado:** `401` (Token ausente, inválido ou expirado / credenciais inválidas) · **Resultado:** ✅ Passou

**1) Requisição enviada**

```http
GET http://localhost:3000/auth/me
```

**2) JSON Schema esperado**

```json
{
  "type": "object",
  "properties": {
    "error": {
      "type": "string"
    },
    "details": {
      "type": "array",
      "items": {
        "type": "string"
      }
    },
    "requestId": {
      "type": "string"
    }
  }
}
```

**3) JSON recebido no corpo da resposta** (status `401`)

```json
{
  "error": "Token não informado",
  "requestId": "5bbf0bc8-03ec-4c8e-b76a-4acade64e1ec"
}
```

**4) Possíveis erros identificados**

- Nenhum: o corpo está em conformidade com o schema documentado.

---

### CT11

**Operação:** `GET /products` · **Status esperado:** `200` (Lista de produtos) · **Resultado:** ✅ Passou

**1) Requisição enviada**

```http
GET http://localhost:3000/products
```

**2) JSON Schema esperado**

```json
{
  "type": "array",
  "items": {
    "type": "object",
    "properties": {
      "id": {
        "type": "integer"
      },
      "name": {
        "type": "string"
      },
      "description": {
        "type": "string"
      },
      "price": {
        "type": "number"
      },
      "stock": {
        "type": "integer"
      },
      "createdAt": {
        "type": "string",
        "format": "date-time"
      }
    }
  }
}
```

**3) JSON recebido no corpo da resposta** (status `200`)

```json
[
  {
    "id": 1,
    "name": "Arroz Tipo 1 5kg",
    "description": "Pacote de arroz branco tipo 1",
    "price": 27.9,
    "stock": 50,
    "createdAt": "2026-12-02T23:13:56.543Z"
  },
  {
    "id": 2,
    "name": "Feijão Carioca 1kg",
    "description": "Feijão carioca selecionado",
    "price": 8.49,
    "stock": 79,
    "createdAt": "2026-12-02T23:13:56.543Z"
  },
  {
    "id": 3,
    "name": "Café Torrado 500g",
    "description": "Café torrado e moído tradicional",
    "price": 18.75,
    "stock": 40,
    "createdAt": "2026-12-02T23:13:56.544Z"
  },
  {
    "id": 4,
    "name": "Leite Integral 1L",
    "description": "Leite UHT integral",
    "price": 5.29,
    "stock": 120,
    "createdAt": "2026-12-02T23:13:56.544Z"
  },
  {
    "id": 5,
    "name": "Azeite Extra Virgem 500ml",
    "description": "Azeite de oliva extra virgem",
    "price": 39.9,
    "stock": 25,
    "createdAt": "2026-12-02T23:13:56.544Z"
  },
  {
    "id": 6,
    "name": "Sabão em Pó 1,6kg",
    "description": "Sabão em pó para roupas",
    "price": 22.5,
    "stock": 30,
    "createdAt": "2026-12-02T23:13:56.544Z"
  },
  {
    "id": 7,
    "name": "Papel Higiênico 12 rolos",
    "description": "Folha dupla, 30m cada rolo",
    "price": 19.99,
    "stock": 0,
    "createdAt": "2026-12-02T23:13:56.544Z"
  },
  {
    "id": 8,
    "name": "Produto Schema 1796258263270",
    "description": "Criado no teste de schema",
    "price": 9.99,
    "stock": 10,
    "createdAt": "2026-12-03T00:37:43.644Z"
  }
]
```

**4) Possíveis erros identificados**

- Nenhum: o corpo está em conformidade com o schema documentado.

---

### CT12

**Operação:** `POST /products` · **Status esperado:** `201` (Produto cadastrado) · **Resultado:** ✅ Passou

**1) Requisição enviada**

```http
POST http://localhost:3000/products
Content-Type: application/json
Authorization: Bearer <token de admin>

{
  "name": "Produto Schema 1796258278178",
  "description": "Criado no teste de schema",
  "price": 9.99,
  "stock": 10
}
```

**2) JSON Schema esperado**

```json
{
  "type": "object",
  "properties": {
    "id": {
      "type": "integer"
    },
    "name": {
      "type": "string"
    },
    "description": {
      "type": "string"
    },
    "price": {
      "type": "number"
    },
    "stock": {
      "type": "integer"
    },
    "createdAt": {
      "type": "string",
      "format": "date-time"
    }
  }
}
```

**3) JSON recebido no corpo da resposta** (status `201`)

```json
{
  "id": 9,
  "name": "Produto Schema 1796258278178",
  "description": "Criado no teste de schema",
  "price": 9.99,
  "stock": 10,
  "createdAt": "2026-12-03T00:37:58.529Z"
}
```

**4) Possíveis erros identificados**

- Nenhum: o corpo está em conformidade com o schema documentado.

---

### CT13

**Operação:** `POST /products` · **Status esperado:** `400` (Requisição inválida) · **Resultado:** ✅ Passou

**1) Requisição enviada**

```http
POST http://localhost:3000/products
Content-Type: application/json
Authorization: Bearer <token de admin>

{}
```

**2) JSON Schema esperado**

```json
{
  "type": "object",
  "properties": {
    "error": {
      "type": "string"
    },
    "details": {
      "type": "array",
      "items": {
        "type": "string"
      }
    },
    "requestId": {
      "type": "string"
    }
  }
}
```

**3) JSON recebido no corpo da resposta** (status `400`)

```json
{
  "error": "Dados do produto inválidos",
  "details": [
    "name é obrigatório e deve ter ao menos 2 caracteres",
    "price é obrigatório e deve ser um número maior que zero",
    "stock é obrigatório e deve ser um inteiro maior ou igual a zero"
  ],
  "requestId": "58bc4688-ae10-43d9-a330-0c4524f118af"
}
```

**4) Possíveis erros identificados**

- Nenhum: o corpo está em conformidade com o schema documentado.

---

### CT14

**Operação:** `POST /products` · **Status esperado:** `401` (Token ausente, inválido ou expirado / credenciais inválidas) · **Resultado:** ✅ Passou

**1) Requisição enviada**

```http
POST http://localhost:3000/products
Content-Type: application/json

{
  "name": "Sem token",
  "price": 1,
  "stock": 1
}
```

**2) JSON Schema esperado**

```json
{
  "type": "object",
  "properties": {
    "error": {
      "type": "string"
    },
    "details": {
      "type": "array",
      "items": {
        "type": "string"
      }
    },
    "requestId": {
      "type": "string"
    }
  }
}
```

**3) JSON recebido no corpo da resposta** (status `401`)

```json
{
  "error": "Token não informado",
  "requestId": "3c4a1df5-abfd-497c-abe0-b9ac137e5fd2"
}
```

**4) Possíveis erros identificados**

- Nenhum: o corpo está em conformidade com o schema documentado.

---

### CT15

**Operação:** `POST /products` · **Status esperado:** `403` (Usuário sem permissão) · **Resultado:** ✅ Passou

**1) Requisição enviada**

```http
POST http://localhost:3000/products
Content-Type: application/json
Authorization: Bearer <token de joao>

{
  "name": "Cliente tentando",
  "price": 1,
  "stock": 1
}
```

**2) JSON Schema esperado**

```json
{
  "type": "object",
  "properties": {
    "error": {
      "type": "string"
    },
    "details": {
      "type": "array",
      "items": {
        "type": "string"
      }
    },
    "requestId": {
      "type": "string"
    }
  }
}
```

**3) JSON recebido no corpo da resposta** (status `403`)

```json
{
  "error": "Você não tem permissão para acessar este recurso",
  "requestId": "3133f338-97e4-482f-96db-2e90c747da54"
}
```

**4) Possíveis erros identificados**

- Nenhum: o corpo está em conformidade com o schema documentado.

---

### CT16

**Operação:** `POST /products` · **Status esperado:** `409` (Já existe um produto com este nome) · **Resultado:** ✅ Passou

**1) Requisição enviada**

```http
POST http://localhost:3000/products
Content-Type: application/json
Authorization: Bearer <token de admin>

{
  "name": "Arroz Tipo 1 5kg",
  "price": 27.9,
  "stock": 1
}
```

**2) JSON Schema esperado**

```json
{
  "type": "object",
  "properties": {
    "error": {
      "type": "string"
    },
    "details": {
      "type": "array",
      "items": {
        "type": "string"
      }
    },
    "requestId": {
      "type": "string"
    }
  }
}
```

**3) JSON recebido no corpo da resposta** (status `409`)

```json
{
  "error": "Já existe um produto com este nome",
  "requestId": "47f827f9-8984-4b27-8d6e-b85aebbd0371"
}
```

**4) Possíveis erros identificados**

- Nenhum: o corpo está em conformidade com o schema documentado.

---

### CT17

**Operação:** `GET /products/{id}` · **Status esperado:** `200` (Produto encontrado) · **Resultado:** ✅ Passou

**1) Requisição enviada**

```http
GET http://localhost:3000/products/1
```

**2) JSON Schema esperado**

```json
{
  "type": "object",
  "properties": {
    "id": {
      "type": "integer"
    },
    "name": {
      "type": "string"
    },
    "description": {
      "type": "string"
    },
    "price": {
      "type": "number"
    },
    "stock": {
      "type": "integer"
    },
    "createdAt": {
      "type": "string",
      "format": "date-time"
    }
  }
}
```

**3) JSON recebido no corpo da resposta** (status `200`)

```json
{
  "id": 1,
  "name": "Arroz Tipo 1 5kg",
  "description": "Pacote de arroz branco tipo 1",
  "price": 27.9,
  "stock": 50,
  "createdAt": "2026-12-02T23:13:56.543Z"
}
```

**4) Possíveis erros identificados**

- Nenhum: o corpo está em conformidade com o schema documentado.

---

### CT18

**Operação:** `GET /products/{id}` · **Status esperado:** `400` (Requisição inválida) · **Resultado:** ✅ Passou

**1) Requisição enviada**

```http
GET http://localhost:3000/products/abc
```

**2) JSON Schema esperado**

```json
{
  "type": "object",
  "properties": {
    "error": {
      "type": "string"
    },
    "details": {
      "type": "array",
      "items": {
        "type": "string"
      }
    },
    "requestId": {
      "type": "string"
    }
  }
}
```

**3) JSON recebido no corpo da resposta** (status `400`)

```json
{
  "error": "O id deve ser um inteiro positivo",
  "requestId": "ebab3231-caaf-4746-acaf-77979ce4951a"
}
```

**4) Possíveis erros identificados**

- Nenhum: o corpo está em conformidade com o schema documentado.

---

### CT19

**Operação:** `GET /products/{id}` · **Status esperado:** `404` (Recurso não encontrado) · **Resultado:** ✅ Passou

**1) Requisição enviada**

```http
GET http://localhost:3000/products/99999
```

**2) JSON Schema esperado**

```json
{
  "type": "object",
  "properties": {
    "error": {
      "type": "string"
    },
    "details": {
      "type": "array",
      "items": {
        "type": "string"
      }
    },
    "requestId": {
      "type": "string"
    }
  }
}
```

**3) JSON recebido no corpo da resposta** (status `404`)

```json
{
  "error": "Produto não encontrado",
  "requestId": "ece6e325-5312-49a9-8975-7de0b53e4c06"
}
```

**4) Possíveis erros identificados**

- Nenhum: o corpo está em conformidade com o schema documentado.

---

### CT20

**Operação:** `POST /purchases` · **Status esperado:** `201` (Compra realizada) · **Resultado:** ✅ Passou

**1) Requisição enviada**

```http
POST http://localhost:3000/purchases
Content-Type: application/json
Authorization: Bearer <token de joao>

{
  "items": [
    {
      "productId": 2,
      "quantity": 1
    }
  ]
}
```

**2) JSON Schema esperado**

```json
{
  "type": "object",
  "properties": {
    "id": {
      "type": "integer"
    },
    "userId": {
      "type": "integer"
    },
    "items": {
      "type": "array",
      "items": {
        "type": "object",
        "properties": {
          "productId": {
            "type": "integer"
          },
          "productName": {
            "type": "string"
          },
          "unitPrice": {
            "type": "number"
          },
          "quantity": {
            "type": "integer"
          },
          "subtotal": {
            "type": "number"
          }
        }
      }
    },
    "total": {
      "type": "number"
    },
    "status": {
      "type": "string",
      "enum": [
        "COMPLETED"
      ]
    },
    "createdAt": {
      "type": "string",
      "format": "date-time"
    }
  }
}
```

**3) JSON recebido no corpo da resposta** (status `201`)

```json
{
  "id": 5,
  "userId": 2,
  "items": [
    {
      "productId": 2,
      "productName": "Feijão Carioca 1kg",
      "unitPrice": 8.49,
      "quantity": 1,
      "subtotal": 8.49
    }
  ],
  "total": 8.49,
  "status": "COMPLETED",
  "createdAt": "2026-12-03T00:37:58.588Z"
}
```

**4) Possíveis erros identificados**

- Nenhum: o corpo está em conformidade com o schema documentado.

---

### CT21

**Operação:** `POST /purchases` · **Status esperado:** `400` (Requisição inválida) · **Resultado:** ✅ Passou

**1) Requisição enviada**

```http
POST http://localhost:3000/purchases
Content-Type: application/json
Authorization: Bearer <token de joao>

{
  "items": []
}
```

**2) JSON Schema esperado**

```json
{
  "type": "object",
  "properties": {
    "error": {
      "type": "string"
    },
    "details": {
      "type": "array",
      "items": {
        "type": "string"
      }
    },
    "requestId": {
      "type": "string"
    }
  }
}
```

**3) JSON recebido no corpo da resposta** (status `400`)

```json
{
  "error": "Dados da compra inválidos",
  "details": [
    "items é obrigatório e deve ser uma lista com ao menos 1 item"
  ],
  "requestId": "98fa177a-9bbb-4cb8-901e-6add86043cb7"
}
```

**4) Possíveis erros identificados**

- Nenhum: o corpo está em conformidade com o schema documentado.

---

### CT22

**Operação:** `POST /purchases` · **Status esperado:** `401` (Token ausente, inválido ou expirado / credenciais inválidas) · **Resultado:** ✅ Passou

**1) Requisição enviada**

```http
POST http://localhost:3000/purchases
Content-Type: application/json

{
  "items": [
    {
      "productId": 2,
      "quantity": 1
    }
  ]
}
```

**2) JSON Schema esperado**

```json
{
  "type": "object",
  "properties": {
    "error": {
      "type": "string"
    },
    "details": {
      "type": "array",
      "items": {
        "type": "string"
      }
    },
    "requestId": {
      "type": "string"
    }
  }
}
```

**3) JSON recebido no corpo da resposta** (status `401`)

```json
{
  "error": "Token não informado",
  "requestId": "23d99072-cf3f-408f-97f9-47d4695b3f98"
}
```

**4) Possíveis erros identificados**

- Nenhum: o corpo está em conformidade com o schema documentado.

---

### CT23

**Operação:** `POST /purchases` · **Status esperado:** `422` (Produto inexistente ou estoque insuficiente) · **Resultado:** ✅ Passou

**1) Requisição enviada**

```http
POST http://localhost:3000/purchases
Content-Type: application/json
Authorization: Bearer <token de joao>

{
  "items": [
    {
      "productId": 1,
      "quantity": 999999
    }
  ]
}
```

**2) JSON Schema esperado**

```json
{
  "type": "object",
  "properties": {
    "error": {
      "type": "string"
    },
    "details": {
      "type": "array",
      "items": {
        "type": "string"
      }
    },
    "requestId": {
      "type": "string"
    }
  }
}
```

**3) JSON recebido no corpo da resposta** (status `422`)

```json
{
  "error": "Não foi possível realizar a compra",
  "details": [
    "Estoque insuficiente para \"Arroz Tipo 1 5kg\" (solicitado: 999999, disponível: 50)"
  ],
  "requestId": "8584614b-c054-4746-bafe-edd925a5c237"
}
```

**4) Possíveis erros identificados**

- Nenhum: o corpo está em conformidade com o schema documentado.

---

### CT24

**Operação:** `GET /purchases` · **Status esperado:** `200` (Lista de compras) · **Resultado:** ✅ Passou

**1) Requisição enviada**

```http
GET http://localhost:3000/purchases
Authorization: Bearer <token de joao>
```

**2) JSON Schema esperado**

```json
{
  "type": "array",
  "items": {
    "type": "object",
    "properties": {
      "id": {
        "type": "integer"
      },
      "userId": {
        "type": "integer"
      },
      "items": {
        "type": "array",
        "items": {
          "type": "object",
          "properties": {
            "productId": {
              "type": "integer"
            },
            "productName": {
              "type": "string"
            },
            "unitPrice": {
              "type": "number"
            },
            "quantity": {
              "type": "integer"
            },
            "subtotal": {
              "type": "number"
            }
          }
        }
      },
      "total": {
        "type": "number"
      },
      "status": {
        "type": "string",
        "enum": [
          "COMPLETED"
        ]
      },
      "createdAt": {
        "type": "string",
        "format": "date-time"
      }
    }
  }
}
```

**3) JSON recebido no corpo da resposta** (status `200`)

```json
[
  {
    "id": 1,
    "userId": 2,
    "items": [
      {
        "productId": 1,
        "productName": "Arroz Tipo 1 5kg",
        "unitPrice": 27.9,
        "quantity": 1,
        "subtotal": 27.9
      },
      {
        "productId": 2,
        "productName": "Feijão Carioca 1kg",
        "unitPrice": 8.49,
        "quantity": 2,
        "subtotal": 16.98
      }
    ],
    "total": 44.88,
    "status": "COMPLETED",
    "createdAt": "2026-11-25T23:13:56.545Z"
  },
  {
    "id": 2,
    "userId": 2,
    "items": [
      {
        "productId": 3,
        "productName": "Café Torrado 500g",
        "unitPrice": 18.75,
        "quantity": 1,
        "subtotal": 18.75
      },
      {
        "productId": 4,
        "productName": "Leite Integral 1L",
        "unitPrice": 5.29,
        "quantity": 6,
        "subtotal": 31.74
      }
    ],
    "total": 50.49,
    "status": "COMPLETED",
    "createdAt": "2026-11-30T23:13:56.546Z"
  },
  {
    "id": 4,
    "userId": 2,
    "items": [
      {
        "productId": 2,
        "productName": "Feijão Carioca 1kg",
        "unitPrice": 8.49,
        "quantity": 1,
        "subtotal": 8.49
      }
    ],
    "total": 8.49,
    "status": "COMPLETED",
    "createdAt": "2026-12-03T00:37:43.741Z"
  },
  {
    "id": 5,
    "userId": 2,
    "items": [
      {
        "productId": 2,
        "productName": "Feijão Carioca 1kg",
        "unitPrice": 8.49,
        "quantity": 1,
        "subtotal": 8.49
      }
    ],
    "total": 8.49,
    "status": "COMPLETED",
    "createdAt": "2026-12-03T00:37:58.588Z"
  }
]
```

**4) Possíveis erros identificados**

- Nenhum: o corpo está em conformidade com o schema documentado.

---

### CT25

**Operação:** `GET /purchases` · **Status esperado:** `401` (Token ausente, inválido ou expirado / credenciais inválidas) · **Resultado:** ✅ Passou

**1) Requisição enviada**

```http
GET http://localhost:3000/purchases
```

**2) JSON Schema esperado**

```json
{
  "type": "object",
  "properties": {
    "error": {
      "type": "string"
    },
    "details": {
      "type": "array",
      "items": {
        "type": "string"
      }
    },
    "requestId": {
      "type": "string"
    }
  }
}
```

**3) JSON recebido no corpo da resposta** (status `401`)

```json
{
  "error": "Token não informado",
  "requestId": "b27e4c7e-f63e-4381-80a2-289bb0defa47"
}
```

**4) Possíveis erros identificados**

- Nenhum: o corpo está em conformidade com o schema documentado.

---

### CT26

**Operação:** `GET /purchases/{id}` · **Status esperado:** `200` (Compra encontrada) · **Resultado:** ✅ Passou

**1) Requisição enviada**

```http
GET http://localhost:3000/purchases/1
Authorization: Bearer <token de joao>
```

**2) JSON Schema esperado**

```json
{
  "type": "object",
  "properties": {
    "id": {
      "type": "integer"
    },
    "userId": {
      "type": "integer"
    },
    "items": {
      "type": "array",
      "items": {
        "type": "object",
        "properties": {
          "productId": {
            "type": "integer"
          },
          "productName": {
            "type": "string"
          },
          "unitPrice": {
            "type": "number"
          },
          "quantity": {
            "type": "integer"
          },
          "subtotal": {
            "type": "number"
          }
        }
      }
    },
    "total": {
      "type": "number"
    },
    "status": {
      "type": "string",
      "enum": [
        "COMPLETED"
      ]
    },
    "createdAt": {
      "type": "string",
      "format": "date-time"
    }
  }
}
```

**3) JSON recebido no corpo da resposta** (status `200`)

```json
{
  "id": 1,
  "userId": 2,
  "items": [
    {
      "productId": 1,
      "productName": "Arroz Tipo 1 5kg",
      "unitPrice": 27.9,
      "quantity": 1,
      "subtotal": 27.9
    },
    {
      "productId": 2,
      "productName": "Feijão Carioca 1kg",
      "unitPrice": 8.49,
      "quantity": 2,
      "subtotal": 16.98
    }
  ],
  "total": 44.88,
  "status": "COMPLETED",
  "createdAt": "2026-11-25T23:13:56.545Z"
}
```

**4) Possíveis erros identificados**

- Nenhum: o corpo está em conformidade com o schema documentado.

---

### CT27

**Operação:** `GET /purchases/{id}` · **Status esperado:** `400` (Requisição inválida) · **Resultado:** ✅ Passou

**1) Requisição enviada**

```http
GET http://localhost:3000/purchases/abc
Authorization: Bearer <token de joao>
```

**2) JSON Schema esperado**

```json
{
  "type": "object",
  "properties": {
    "error": {
      "type": "string"
    },
    "details": {
      "type": "array",
      "items": {
        "type": "string"
      }
    },
    "requestId": {
      "type": "string"
    }
  }
}
```

**3) JSON recebido no corpo da resposta** (status `400`)

```json
{
  "error": "O id deve ser um inteiro positivo",
  "requestId": "58c32c27-f21c-4624-8da6-7383517338ef"
}
```

**4) Possíveis erros identificados**

- Nenhum: o corpo está em conformidade com o schema documentado.

---

### CT28

**Operação:** `GET /purchases/{id}` · **Status esperado:** `401` (Token ausente, inválido ou expirado / credenciais inválidas) · **Resultado:** ✅ Passou

**1) Requisição enviada**

```http
GET http://localhost:3000/purchases/1
```

**2) JSON Schema esperado**

```json
{
  "type": "object",
  "properties": {
    "error": {
      "type": "string"
    },
    "details": {
      "type": "array",
      "items": {
        "type": "string"
      }
    },
    "requestId": {
      "type": "string"
    }
  }
}
```

**3) JSON recebido no corpo da resposta** (status `401`)

```json
{
  "error": "Token não informado",
  "requestId": "158fe1cc-1432-4d7f-9e9a-6c06fa968fe1"
}
```

**4) Possíveis erros identificados**

- Nenhum: o corpo está em conformidade com o schema documentado.

---

### CT29

**Operação:** `GET /purchases/{id}` · **Status esperado:** `404` (Recurso não encontrado) · **Resultado:** ✅ Passou

**1) Requisição enviada**

```http
GET http://localhost:3000/purchases/99999
Authorization: Bearer <token de joao>
```

**2) JSON Schema esperado**

```json
{
  "type": "object",
  "properties": {
    "error": {
      "type": "string"
    },
    "details": {
      "type": "array",
      "items": {
        "type": "string"
      }
    },
    "requestId": {
      "type": "string"
    }
  }
}
```

**3) JSON recebido no corpo da resposta** (status `404`)

```json
{
  "error": "Compra não encontrada",
  "requestId": "f80dcb1f-6d49-4905-990b-3a83ff31ca93"
}
```

**4) Possíveis erros identificados**

- Nenhum: o corpo está em conformidade com o schema documentado.

---

