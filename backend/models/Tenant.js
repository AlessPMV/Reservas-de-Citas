const mongoose = require("mongoose");
const crypto = require("crypto");

const tenantSchema = new mongoose.Schema(
  {
    publicId: { type: String, default: () => crypto.randomUUID(), index: true },
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    businessType: { type: String, trim: true },
    email: { type: String, trim: true, lowercase: true },
    phone: { type: String, trim: true },
    minCancellationHours: { type: Number, default: 2, min: 0 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Tenant", tenantSchema);
