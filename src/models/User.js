const ROLES = Object.freeze({ ADMIN: 'admin', CUSTOMER: 'customer' });

/**
 * Model de usuário.
 * O hash da senha nunca é exposto: use toJSON()/toPublic() para respostas.
 */
class User {
  constructor({ id, name, email, passwordHash, role = ROLES.CUSTOMER, createdAt = new Date() }) {
    this.id = id;
    this.name = name;
    this.email = email;
    this.passwordHash = passwordHash;
    this.role = role;
    this.createdAt = createdAt;
  }

  static validate({ name, email, password }) {
    const errors = [];
    if (!name || typeof name !== 'string' || name.trim().length < 2) {
      errors.push('name é obrigatório e deve ter ao menos 2 caracteres');
    }
    if (!email || typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      errors.push('email é obrigatório e deve ser válido');
    }
    if (!password || typeof password !== 'string' || password.length < 6) {
      errors.push('password é obrigatório e deve ter ao menos 6 caracteres');
    }
    return errors;
  }

  toPublic() {
    return {
      id: this.id,
      name: this.name,
      email: this.email,
      role: this.role,
      createdAt: this.createdAt,
    };
  }

  toJSON() {
    return this.toPublic();
  }
}

User.ROLES = ROLES;

module.exports = User;
