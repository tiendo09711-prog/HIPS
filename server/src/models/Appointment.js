const mongoose = require("mongoose");

const AppointmentSchema = new mongoose.Schema(
  {
    tenantId: { type: mongoose.Schema.Types.ObjectId, ref: "Tenant", required: true, index: true },
    patientId: { type: mongoose.Schema.Types.ObjectId, ref: "PatientProfile", required: true, index: true },

    departmentId: { type: mongoose.Schema.Types.ObjectId, ref: "Department", required: true, index: true },
    staffId: { type: mongoose.Schema.Types.ObjectId, ref: "StaffProfile", default: null, index: true },

    scheduleId: { type: mongoose.Schema.Types.ObjectId, ref: "Schedule", default: null, index: true },
    slot: {
      startTime: { type: String, required: true }, // "09:00"
      endTime: { type: String, required: true },   // "09:30"
    },

    reason: { type: String, default: "" },
    status: {
      type: String,
      enum: ["PENDING", "CONFIRMED", "CHECKED_IN", "CANCELLED", "NO_SHOW", "DONE"],
      default: "PENDING",
      index: true,
    },
    cancelReason: { type: String, default: "" },
    cancelledAt: { type: Date, default: null },
    cancelledByRole: { type: String, default: "" },
    rescheduledAt: { type: Date, default: null },
    rescheduleCount: { type: Number, default: 0 },
    noShowReportedAt: { type: Date, default: null },
    noShowReportedByRole: { type: String, default: "" },

    // Public Portal: mã đặt lịch để tra cứu nhanh (không bắt buộc để không phá dữ liệu seed cũ)
    bookingCode: { type: String, default: "", index: true },

    createdAt: { type: Date, default: Date.now, index: true },
  },
  { collection: "appointments" }
);

AppointmentSchema.index({ tenantId: 1, patientId: 1, createdAt: -1 });
AppointmentSchema.index(
  { tenantId: 1, bookingCode: 1 },
  { unique: true, partialFilterExpression: { bookingCode: { $type: "string", $ne: "" } } }
);

const Appointment = mongoose.model("Appointment", AppointmentSchema);

module.exports = { Appointment };
