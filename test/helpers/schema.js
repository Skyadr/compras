const fs = require('node:fs');
const yaml = require('js-yaml');
const Ajv = require('ajv');
const addFormats = require('ajv-formats');
const chai = require('chai');
const addContext = require('mochawesome/addContext');
const env = require('./env');

const { expect } = chai;
// Mostra a lista completa de erros de schema nas mensagens de falha, sem abreviar
chai.config.truncateThreshold = 0;

/**
 * Validação das respostas contra o JSON Schema declarado no Swagger (SWAGGER_PATH no .env).
 * O Swagger é a fonte única dos schemas: se a documentação mudar, os testes acompanham.
 */
const swagger = yaml.load(fs.readFileSync(env.SWAGGER_PATH, 'utf8'));

const ajv = new Ajv({ strict: false, allErrors: true, validateSchema: false, logger: false });
addFormats(ajv);
ajv.addSchema(swagger, 'swagger');

const validators = new Map();

function getByPointer(ref) {
  return ref
    .slice(2)
    .split('/')
    .map((part) => part.replace(/~1/g, '/').replace(/~0/g, '~'))
    .reduce((node, key) => node?.[key], swagger);
}

/** Resolve $ref e remove chaves só de documentação, para exibir o schema no relatório. */
function expand(node, inProperties = false) {
  if (Array.isArray(node)) return node.map((n) => expand(n));
  if (!node || typeof node !== 'object') return node;
  if (node.$ref && !inProperties) return expand(getByPointer(node.$ref));
  return Object.fromEntries(
    Object.entries(node)
      .filter(([key]) => inProperties || !['example', 'description'].includes(key))
      .map(([key, value]) => [key, expand(value, !inProperties && key === 'properties')]),
  );
}

/** Aponta os $ref internos para o documento do Swagger registrado no Ajv. */
function linkRefs(node) {
  if (Array.isArray(node)) return node.map(linkRefs);
  if (!node || typeof node !== 'object') return node;
  return Object.fromEntries(
    Object.entries(node).map(([key, value]) => [key, key === '$ref' && value.startsWith('#') ? `swagger${value}` : linkRefs(value)]),
  );
}

/**
 * Devolve o JSON Schema documentado para uma operação e status.
 * @param {string} operation ex.: 'POST /purchases' ou 'GET /products/{id}' (caminho igual ao do Swagger)
 * @param {number} status    ex.: 201
 */
function getResponseSchema(operation, status) {
  const [method, path] = operation.split(' ');
  const op = swagger.paths[path]?.[method.toLowerCase()];
  if (!op) throw new Error(`Operação "${operation}" não encontrada no Swagger`);

  let response = op.responses[String(status)];
  if (!response) throw new Error(`Status ${status} não documentado no Swagger para "${operation}"`);
  if (response.$ref) response = getByPointer(response.$ref);

  const schema = response.content?.['application/json']?.schema;
  if (!schema) throw new Error(`Não há JSON Schema documentado para "${operation}" → ${status}`);
  return schema;
}

/**
 * Asserção: a resposta é JSON e o corpo está em conformidade com o JSON Schema
 * documentado no Swagger para a operação e o status recebido.
 *
 * @param {Mocha.Context|null} ctx `this` do teste, para anexar o schema ao relatório
 * @param {import('supertest').Response} res
 * @param {string} operation ex.: 'POST /purchases'
 */
function expectToMatchSchema(ctx, res, operation) {
  const schema = getResponseSchema(operation, res.status);
  if (ctx) addContext(ctx, { title: `JSON Schema esperado (${operation} → ${res.status})`, value: expand(schema) });

  const key = `${operation} ${res.status}`;
  if (!validators.has(key)) validators.set(key, ajv.compile(linkRefs(schema)));
  const validate = validators.get(key);
  const valid = validate(res.body);
  const errors = valid ? [] : validate.errors.map((e) => `${e.instancePath || '(raiz)'} ${e.message}`);

  expect(res.headers['content-type'], 'Content-Type da resposta').to.match(/application\/json/);
  expect(errors, `Corpo da resposta fora do JSON Schema de "${operation}" → ${res.status}`).to.be.empty;
}

module.exports = { getResponseSchema, expectToMatchSchema };
