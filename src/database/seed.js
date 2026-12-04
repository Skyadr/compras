const bcrypt = require('bcryptjs');
const userRepository = require('../repositories/userRepository');
const productRepository = require('../repositories/productRepository');
const purchaseRepository = require('../repositories/purchaseRepository');
const User = require('../models/User');
const { createLogger } = require('../utils/logger');

const logger = createLogger('Database:Seed');

const users = [
  { name: 'Administrador', email: 'admin@compras.com', password: 'admin123', role: User.ROLES.ADMIN },
  { name: 'João Silva', email: 'joao@compras.com', password: '123456', role: User.ROLES.CUSTOMER },
  { name: 'Maria Souza', email: 'maria@compras.com', password: '123456', role: User.ROLES.CUSTOMER },
];

const products = [
  { name: 'Arroz Tipo 1 5kg', description: 'Pacote de arroz branco tipo 1', price: 27.9, stock: 50 },
  { name: 'Feijão Carioca 1kg', description: 'Feijão carioca selecionado', price: 8.49, stock: 80 },
  { name: 'Café Torrado 500g', description: 'Café torrado e moído tradicional', price: 18.75, stock: 40 },
  { name: 'Leite Integral 1L', description: 'Leite UHT integral', price: 5.29, stock: 120 },
  { name: 'Azeite Extra Virgem 500ml', description: 'Azeite de oliva extra virgem', price: 39.9, stock: 25 },
  { name: 'Sabão em Pó 1,6kg', description: 'Sabão em pó para roupas', price: 22.5, stock: 30 },
  { name: 'Papel Higiênico 12 rolos', description: 'Folha dupla, 30m cada rolo', price: 19.99, stock: 0 },
];

// Compras históricas (produto referenciado pela posição na lista acima, começando em 1)
const purchases = [
  { userEmail: 'joao@compras.com', daysAgo: 7, items: [{ productId: 1, quantity: 1 }, { productId: 2, quantity: 2 }] },
  { userEmail: 'joao@compras.com', daysAgo: 2, items: [{ productId: 3, quantity: 1 }, { productId: 4, quantity: 6 }] },
  { userEmail: 'maria@compras.com', daysAgo: 1, items: [{ productId: 5, quantity: 1 }, { productId: 6, quantity: 1 }] },
];

function seed() {
  logger.info('Iniciando carga de dados de teste');

  for (const { password, ...data } of users) {
    userRepository.create({ ...data, passwordHash: bcrypt.hashSync(password, 8) });
  }

  for (const product of products) {
    productRepository.create(product);
  }

  for (const { userEmail, daysAgo, items } of purchases) {
    const user = userRepository.findByEmail(userEmail);
    const purchaseItems = items.map(({ productId, quantity }) => {
      const product = productRepository.findById(productId);
      return { productId, productName: product.name, unitPrice: product.price, quantity };
    });
    const createdAt = new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000);
    purchaseRepository.create({ userId: user.id, items: purchaseItems, createdAt });
  }

  logger.info('Carga de dados de teste concluída', {
    users: users.length,
    products: products.length,
    purchases: purchases.length,
  });
}

module.exports = seed;
