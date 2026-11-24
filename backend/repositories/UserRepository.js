const BaseRepository = require("./BaseRepository");
const User = require("../models/User");

class UserRepository extends BaseRepository {
  constructor() { super(User); }
  async findByEmail(tenantId, email, options = {}) {
    return this.findOne(tenantId, { email: String(email).toLowerCase() }, options);
  }
  async findAuthById(id) {
    return this.model.findById(id);
  }
}

module.exports = new UserRepository();
