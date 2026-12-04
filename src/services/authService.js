const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const config = require('../config');
const User = require('../models/User');
const userRepository = require('../repositories/userRepository');
const AppError = require('../utils/AppError');
const { createLogger } = require('../utils/logger');

const logger = createLogger('Service:Auth');

function generateToken(user) {
  return jwt.sign({ sub: user.id, email: user.email, role: user.role }, config.jwt.secret, {
    expiresIn: config.jwt.expiresIn,
  });
}

async function register({ name, email, password }) {
  logger.debug('Validando dados de cadastro', { email });
  const errors = User.validate({ name, email, password });
  if (errors.length) {
    logger.warn('Cadastro rejeitado: dados inválidos', { email, errors });
    throw AppError.badRequest('Dados de cadastro inválidos', errors);
  }

  if (userRepository.findByEmail(email)) {
    logger.warn('Cadastro rejeitado: email já cadastrado', { email });
    throw AppError.conflict('Já existe um usuário com este email');
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const user = userRepository.create({ name, email, passwordHash, role: User.ROLES.CUSTOMER });
  logger.info('Usuário cadastrado com sucesso', { userId: user.id });
  return user.toPublic();
}

async function login({ email, password }) {
  if (!email || !password) {
    logger.warn('Login rejeitado: email ou senha ausentes');
    throw AppError.badRequest('email e password são obrigatórios');
  }

  const user = userRepository.findByEmail(email);
  // Mesma mensagem para usuário inexistente e senha errada, para não revelar quais emails existem
  if (!user) {
    logger.warn('Login falhou: usuário não encontrado', { email });
    throw AppError.unauthorized('Email ou senha inválidos');
  }

  const passwordMatches = await bcrypt.compare(password, user.passwordHash);
  if (!passwordMatches) {
    logger.warn('Login falhou: senha incorreta', { userId: user.id });
    throw AppError.unauthorized('Email ou senha inválidos');
  }

  const token = generateToken(user);
  logger.info('Login realizado com sucesso', { userId: user.id });
  return { token, tokenType: 'Bearer', expiresIn: config.jwt.expiresIn, user: user.toPublic() };
}

function verifyToken(token) {
  try {
    const payload = jwt.verify(token, config.jwt.secret);
    const user = userRepository.findById(payload.sub);
    if (!user) {
      logger.warn('Token válido, mas usuário não existe mais', { userId: payload.sub });
      throw AppError.unauthorized('Usuário do token não encontrado');
    }
    return user;
  } catch (err) {
    if (err instanceof AppError) throw err;
    const reason = err.name === 'TokenExpiredError' ? 'Token expirado' : 'Token inválido';
    logger.warn(`Falha na verificação do token: ${reason}`, { error: err.message });
    throw AppError.unauthorized(reason);
  }
}

module.exports = { register, login, verifyToken, generateToken };
