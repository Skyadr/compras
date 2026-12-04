/**
 * Configurações centrais da aplicação.
 * Todos os valores podem ser sobrescritos por variáveis de ambiente.
 */
module.exports = {
  port: Number(process.env.PORT) || 3000,
  jwt: {
    secret: process.env.JWT_SECRET || 'compras-api-segredo-de-desenvolvimento',
    expiresIn: process.env.JWT_EXPIRES_IN || '1h',
  },
  log: {
    // debug | info | warn | error
    level: process.env.LOG_LEVEL || 'debug',
    // Desative a gravação em arquivo com LOG_TO_FILE=false
    toFile: process.env.LOG_TO_FILE !== 'false',
  },
};
