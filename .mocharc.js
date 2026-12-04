const env = require('./test/helpers/env');

/**
 * Configuração do Mocha.
 * Os arquivos de teste são informados pelos scripts "test*" do package.json.
 */
module.exports = {
  require: ['test/hooks.js'],
  timeout: env.TEST_TIMEOUT,
  reporter: 'mochawesome',
  'reporter-option': [
    'reportDir=reports',
    'reportFilename=relatorio-testes-api',
    'reportTitle=Compras API - Testes automatizados',
    'reportPageTitle=Compras API - Testes automatizados',
    'charts=true',
    'json=false',
  ],
};
