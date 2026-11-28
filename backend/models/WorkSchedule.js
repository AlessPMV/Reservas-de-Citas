const mongoose = require("mongoose");
const crypto = require("crypto");

const workScheduleSchema = new mongoose.Schema(
  {
    tenantId: { type: mongoose.Schema.Types.ObjectId, ref: "Tenant", required: true, index: true, immutable: true },
    publicId: { type: String, default: () => crypto.randomUUID(), index: true },
    employeeId: { type: mongoose.Schema.Types.ObjectId, ref: "Employee", required: true },
    dayOfWeek: { type: Number, required: true, min: 0, max: 6 },
    startTime: { type: String, required: true },
    endTime: { type: String, required: true },
    breakStart: { type: String },
    breakEnd: { type: String },
    isWorkingDay: { type: Boolean, default: true },
  },
  { timestamps: true }
);

workScheduleSchema.index({ tenantId: 1, employeeId: 1, dayOfWeek: 1 }, { unique: true });

module.exports = mongoose.model("WorkSchedule", workScheduleSchema);
