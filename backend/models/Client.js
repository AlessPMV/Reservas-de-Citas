const mongoose = require("mongoose");
const crypto = require("crypto");

const clientSchema = new mongoose.Schema(
  {
    tenantId: { type: mongoose.Schema.Types.ObjectId, ref: "Tenant", required: true, index: true, immutable: true },
    publicId: { type: String, default: () => crypto.randomUUID(), index: true },
    fullName: { type: String, required: true, trim: true },
    documentId: { type: String, trim: true },
    email: { type: String, required: true, trim: true, lowercase: true },
    phone: { type: String, required: true, trim: true },
    notes: { type: String, trim: true },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

clientSchema.index({ tenantId: 1, email: 1 }, { unique: true });

module.exports = mongoose.model("Client", clientSchema);
