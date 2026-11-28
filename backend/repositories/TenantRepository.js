const BaseRepository = require("./BaseRepository");
const Tenant = require("../models/Tenant");

class TenantRepository extends BaseRepository {
  constructor() { super(Tenant); }
  async findBySlug(slug) { return this.model.findOne({ slug }); }
  async findActiveById(id) { return this.model.findOne({ _id: id, isActive: true }); }
  async findSummaryById(id) { return this.model.findOne({ _id: id }).select("publicId name slug businessType isActive"); }
  async findActivePublic() { return this.model.find({ isActive: true }).select("publicId name slug businessType").sort({ name: 1 }); }
}

module.exports = new TenantRepository();
