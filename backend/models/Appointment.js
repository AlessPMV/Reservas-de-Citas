const mongoose = require("mongoose");

const appointmentSchema = new mongoose.Schema(
  {
    tenantId: { type: mongoose.Schema.Types.ObjectId, ref: "Tenant", required: true, index: true },
    clientId: { type: mongoose.Schema.Types.ObjectId, ref: "Client", required: true },
    employeeId: { type: mongoose.Schema.Types.ObjectId, ref: "Employee", required: true },
    serviceId: { type: mongoose.Schema.Types.ObjectId, ref: "Service", required: true },
    date: { type: String, required: true },
    startTime: { type: Date, required: true },
    endTime: { type: Date, required: true },
    status: {
      type: String,
      enum: ["programada", "confirmada", "completada", "cancelada", "no_asistio"],
      default: "programada",
    },
    priceSnapshot: { type: Number, required: true, min: 0 },
    cancellationReason: { type: String, trim: true },
    cancellationObservation: { type: String, trim: true },
    notes: { type: String, trim: true },
  },
  { timestamps: true }
);

appointmentSchema.index({ tenantId: 1, employeeId: 1, startTime: 1, endTime: 1 });
appointmentSchema.index({ tenantId: 1, clientId: 1, date: 1 });
appointmentSchema.index({ tenantId: 1, date: 1, status: 1 });

module.exports = mongoose.model("Appointment", appointmentSchema);
