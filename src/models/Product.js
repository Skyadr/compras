/**
 * Model de produto.
 * price em reais (BRL) com 2 casas decimais; stock é a quantidade disponível.
 */
class Product {
  constructor({ id, name, description = '', price, stock, createdAt = new Date() }) {
    this.id = id;
    this.name = name;
    this.description = description;
    this.price = price;
    this.stock = stock;
    this.createdAt = createdAt;
  }

  static validate({ name, description, price, stock }) {
    const errors = [];
    if (!name || typeof name !== 'string' || name.trim().length < 2) {
      errors.push('name é obrigatório e deve ter ao menos 2 caracteres');
    }
    if (description !== undefined && typeof description !== 'string') {
      errors.push('description deve ser texto');
    }
    if (typeof price !== 'number' || !Number.isFinite(price) || price <= 0) {
      errors.push('price é obrigatório e deve ser um número maior que zero');
    }
    if (!Number.isInteger(stock) || stock < 0) {
      errors.push('stock é obrigatório e deve ser um inteiro maior ou igual a zero');
    }
    return errors;
  }

  hasStock(quantity) {
    return this.stock >= quantity;
  }
}

module.exports = Product;
