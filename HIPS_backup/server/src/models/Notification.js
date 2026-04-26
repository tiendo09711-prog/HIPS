const mongoose = require("mongoose");

const NotificationDeliverySchema = new mongoose.Schema(
  {
    channel: {
      type: String,
      enum: ["IN_APP", "SMS", "EMAIL"],
      required: true,
    },
    target: { type: String, default: "" },
    status: {
      type: String,
      enum: ["PENDING", "SENT", "SKIPPED", "CANCELLED"],
      default: "PENDING",
    },
    attemptedAt: { type: Date, default: null },
    deliveredAt: { type: Date, default: null },
    note: { type: String, default: "" },
  },
  { _id: false }
);

const NotificationSchema = new mongoose.Schema(
  {
    tenantId: { type: mongoose.Schema.Types.ObjectId, ref: "Tenant", required: true, index: true },
    patientId: { type: mongoose.Schema.Types.ObjectId, ref: "PatientProfile", required: true, index: true },
    appointmentId: { type: mongoose.Schema.Types.ObjectId, ref: "Appointment", default: null, index: true },
    labResultId: { type: mongoose.Schema.Types.ObjectId, ref: "LabResult", default: null, index: true },
    prescriptionId: { type: mongoose.Schema.Types.ObjectId, ref: "Prescription", default: null, index: true },

    type: { type: String, required: true, index: true },
    title: { type: String, default: "" },
    message: { type: String, default: "" },
    eventKey: { type: String, required: true },
    scheduledFor: { type: Date, default: Date.now, index: true },
    status: {
      type: String,
      enum: ["PENDING", "SENT", "PARTIAL", "SKIPPED", "CANCELLED"],
      default: "PENDING",
      index: true,
    },
    deliveries: { type: [NotificationDeliverySchema], default: [] },
    metadata: { type: mongoose.Schema.Types.Mixed, default: null },

    isRead: { type: Boolean, default: false, index: true },
    readAt: { type: Date, default: null },
    deliveredAt: { type: Date, default: null },
    createdAt: { type: Date, default: Date.now, index: true },
    updatedAt: { type: Date, default: Date.now },
  },
  { collection: "notifications" }
);

NotificationSchema.index({ tenantId: 1, patientId: 1, createdAt: -1, _id: -1 });
NotificationSchema.index({ tenantId: 1, eventKey: 1 }, { unique: true });

const Notification = mongoose.model("Notification", NotificationSchema);

module.exports = { Notification };
