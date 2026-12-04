const STATUS = Object.freeze({ COMPLETED: 'COMPLETED' });

const roundMoney = (value) => Math.round(value * 100) / 100;

/**
 * Model de compra.
 * Cada item guarda um "retrato" do produto (nome e preço unitário) no momento da compra,
 * assim alterações futuras no produto não mudam compras já realizadas.
 */
class Purchase {
  constructor({ id, userId, items, status = STATUS.COMPLETED, createdAt = new Date() }) {
    this.id = id;
    this.userId = userId;
    this.items = items.map((item) => ({
      productId: item.productId,
      productName: item.productName,
      unitPrice: item.unitPrice,
      quantity: item.quantity,
      subtotal: roundMoney(item.unitPrice * item.quantity),
    }));
    this.total = roundMoney(this.items.reduce((sum, item) => sum + item.subtotal, 0));
    this.status = status;
    this.createdAt = createdAt;
  }

  static validate({ items }) {
    const errors = [];
    if (!Array.isArray(items) || items.length === 0) {
      errors.push('items é obrigatório e deve ser uma lista com ao menos 1 item');
      return errors;
    }
    items.forEach((item, index) => {
      if (!item || typeof item !== 'object') {
        errors.push(`items[${index}] deve ser um objeto`);
        return;
      }
      if (!Number.isInteger(item.productId) || item.productId <= 0) {
        errors.push(`items[${index}].productId deve ser um inteiro positivo`);
      }
      if (!Number.isInteger(item.quantity) || item.quantity <= 0) {
        errors.push(`items[${index}].quantity deve ser um inteiro positivo`);
      }
    });
    return errors;
  }
}

Purchase.STATUS = STATUS;
Purchase.roundMoney = roundMoney;

module.exports = Purchase;
