const mongoose = require("mongoose");

const employeeSchema = new mongoose.Schema(
  {
    tenantId: { type: mongoose.Schema.Types.ObjectId, ref: "Tenant", required: true, index: true },
    fullName: { type: String, required: true, trim: true },
    specialty: { type: String, required: true, trim: true },
    email: { type: String, trim: true, lowercase: true },
    phone: { type: String, trim: true },
    serviceIds: [{ type: mongoose.Schema.Types.ObjectId, ref: "Service" }],
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

employeeSchema.index({ tenantId: 1, email: 1 });

module.exports = mongoose.model("Employee", employeeSchema);
