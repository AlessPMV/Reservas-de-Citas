const BaseRepository = require("./BaseRepository");
const Tenant = require("../models/Tenant");

class TenantRepository extends BaseRepository {
  constructor() { super(Tenant); }
  async findBySlug(slug) { return this.model.findOne({ slug }); }
  async findActiveById(id) { return this.model.findOne({ _id: id, isActive: true }); }
}

module.exports = new TenantRepository();
