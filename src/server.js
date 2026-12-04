const express = require('express');
const config = require('./config');
const seed = require('./database/seed');
const requestLogger = require('./middlewares/requestLogger');
const { notFound, errorHandler } = require('./middlewares/errorHandler');
const { createLogger, LOG_FILE } = require('./utils/logger');

const healthController = require('./controllers/healthController');
const authController = require('./controllers/authController');
const productController = require('./controllers/productController');
const purchaseController = require('./controllers/purchaseController');
const docsController = require('./controllers/docsController');

const logger = createLogger('Server');

// Cada controller registra suas próprias rotas/verbos e informa seu caminho base
const controllers = [healthController, authController, productController, purchaseController, docsController];

function createApp() {
  const app = express();

  app.disable('x-powered-by');
  app.use(requestLogger);
  app.use(express.json());

  app.get('/', (req, res) => {
    res.json({ name: 'Compras API', docs: '/api-docs', health: '/health' });
  });

  for (const { basePath, router } of controllers) {
    app.use(basePath, router);
    logger.debug('Controller registrado', { basePath });
  }

  app.use(notFound);
  app.use(errorHandler);

  return app;
}

function start() {
  seed();
  const app = createApp();

  const server = app.listen(config.port, () => {
    logger.info(`Compras API rodando em http://localhost:${config.port}`);
    logger.info(`Swagger disponível em http://localhost:${config.port}/api-docs`);
    logger.info(`Logs gravados em ${LOG_FILE}`);
  });

  server.on('error', (err) => {
    logger.error('Falha ao iniciar o servidor', err);
    process.exit(1);
  });

  const shutdown = (signal) => {
    logger.info(`Sinal ${signal} recebido, encerrando o servidor`);
    server.close(() => process.exit(0));
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);

  return server;
}

process.on('unhandledRejection', (reason) => logger.error('Promise rejeitada sem tratamento', { error: reason }));
process.on('uncaughtException', (err) => {
  logger.error('Exceção não capturada, encerrando', err);
  process.exit(1);
});

if (require.main === module) start();

module.exports = { createApp, start };
