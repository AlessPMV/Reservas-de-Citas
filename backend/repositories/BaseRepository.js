const mongoose = require("mongoose");
const AppError = require("../src/utils/AppError");

class BaseRepository {
  constructor(model) {
    this.model = model;
  }

  ensureTenantId(tenantId) {
    if (!tenantId) {
      throw new AppError("tenantId is required for repository operation", 500);
    }
    return tenantId;
  }

  castTenantId(tenantId) {
    const id = this.ensureTenantId(tenantId);
    if (mongoose.Types.ObjectId.isValid(id)) return new mongoose.Types.ObjectId(id);
    return id;
  }

  resolveIdFilter(id) {
    if (mongoose.isObjectIdOrHexString(id)) return { _id: id };
    return { publicId: String(id) };
  }

  withTenant(tenantId, filter = {}) {
    return { ...filter, tenantId: this.castTenantId(tenantId) };
  }

  async find(tenantId, filter = {}, options = {}) {
    let q = this.model.find(this.withTenant(tenantId, filter));
    if (options.select) q = q.select(options.select);
    if (options.sort) q = q.sort(options.sort);
    if (options.limit) q = q.limit(options.limit);
    if (options.skip) q = q.skip(options.skip);
    if (options.lean) q = q.lean();
    if (options.populate) q = q.populate(options.populate);
    if (options.session) q = q.session(options.session);
    return q;
  }

  async findOne(tenantId, filter = {}, options = {}) {
    let q = this.model.findOne(this.withTenant(tenantId, filter));
    if (options.select) q = q.select(options.select);
    if (options.lean) q = q.lean();
    if (options.populate) q = q.populate(options.populate);
    if (options.session) q = q.session(options.session);
    return q;
  }

  async findById(tenantId, id, options = {}) {
    return this.findOne(tenantId, this.resolveIdFilter(id), options);
  }

  async create(tenantId, data, options = {}) {
    const doc = { ...data, tenantId: this.ensureTenantId(tenantId) };
    if (options.session) {
      const [created] = await this.model.create([doc], { session: options.session });
      return created;
    }
    return this.model.create(doc);
  }

  async updateById(tenantId, id, update, options = { new: true, runValidators: true }) {
    const safeUpdate = { ...update };
    delete safeUpdate.tenantId;
    delete safeUpdate._id;
    delete safeUpdate.publicId;
    if (safeUpdate.$set) {
      safeUpdate.$set = { ...safeUpdate.$set };
      delete safeUpdate.$set.tenantId;
      delete safeUpdate.$set._id;
      delete safeUpdate.$set.publicId;
    }
    return this.model.findOneAndUpdate(this.withTenant(tenantId, this.resolveIdFilter(id)), safeUpdate, options);
  }

  async deleteById(tenantId, id) {
    return this.model.findOneAndDelete(this.withTenant(tenantId, this.resolveIdFilter(id)));
  }

  async count(tenantId, filter = {}) {
    return this.model.countDocuments(this.withTenant(tenantId, filter));
  }

  async aggregate(tenantId, pipeline = []) {
    const scopedTenantId = this.castTenantId(tenantId);
    const [first, ...rest] = pipeline;
    if (first && first.$match) {
      return this.model.aggregate([{ $match: { ...first.$match, tenantId: scopedTenantId } }, ...rest]);
    }
    return this.model.aggregate([{ $match: { tenantId: scopedTenantId } }, ...pipeline]);
  }
}

module.exports = BaseRepository;
