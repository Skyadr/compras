const fs = require('node:fs');
const path = require('node:path');
const { Router } = require('express');
const yaml = require('js-yaml');
const swaggerUi = require('swagger-ui-express');
const { createLogger } = require('../utils/logger');

const logger = createLogger('Controller:Docs');
const router = Router();

const SWAGGER_FILE = path.resolve(__dirname, '..', 'docs', 'swagger.yaml');
const swaggerDocument = yaml.load(fs.readFileSync(SWAGGER_FILE, 'utf8'));
logger.info('Documento Swagger carregado', { file: SWAGGER_FILE, paths: Object.keys(swaggerDocument.paths).length });

/** GET /api-docs/swagger.json - especificação OpenAPI em JSON */
router.get('/swagger.json', (req, res) => {
  res.status(200).json(swaggerDocument);
});

/** GET /api-docs - interface do Swagger UI */
router.use('/', swaggerUi.serve);
router.get('/', swaggerUi.setup(swaggerDocument, { customSiteTitle: 'Compras API - Documentação' }));

module.exports = { basePath: '/api-docs', router };
