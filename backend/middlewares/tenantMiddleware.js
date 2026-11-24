const mongoose = require("mongoose");
const AppError = require("../src/utils/AppError");
const Tenant = require("../models/Tenant");

const tenantMiddleware = async (req, res, next) => {
  try {
    const tenantId = req.tenantId || req.user?.tenantId;
    if (!tenantId) {
      return next(new AppError("Tenant context is required", 403));
    }
    if (!mongoose.Types.ObjectId.isValid(tenantId)) {
      return next(new AppError("Invalid tenant context", 403));
    }

    const tenant = await Tenant.findOne({ _id: tenantId, isActive: true }).select("_id slug name");
    if (!tenant) {
      return next(new AppError("Tenant not found or inactive", 403));
    }

    req.tenantId = String(tenant._id);
    req.tenant = { id: String(tenant._id), slug: tenant.slug, name: tenant.name };
    next();
  } catch (err) {
    return next(new AppError("Tenant validation failed", 403));
  }
};

module.exports = tenantMiddleware;
