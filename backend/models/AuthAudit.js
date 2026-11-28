const mongoose = require("mongoose");

const authAuditSchema = new mongoose.Schema(
  {
    tenantId: { type: mongoose.Schema.Types.ObjectId, ref: "Tenant", index: true, immutable: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", index: true },
    email: { type: String, trim: true, lowercase: true },
    action: { type: String, required: true, trim: true },
    success: { type: Boolean, required: true, default: false },
    ip: { type: String, trim: true },
    userAgent: { type: String, trim: true },
    reason: { type: String, trim: true },
    metadata: { type: mongoose.Schema.Types.Mixed },
  },
  { timestamps: true }
);

authAuditSchema.index({ tenantId: 1, createdAt: -1 });
authAuditSchema.index({ email: 1, createdAt: -1 });

module.exports = mongoose.model("AuthAudit", authAuditSchema);
