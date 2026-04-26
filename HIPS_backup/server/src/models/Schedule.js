const mongoose = require("mongoose");

const SlotSchema = new mongoose.Schema(
  {
    startTime: { type: String, required: true },
    endTime: { type: String, required: true },
    capacity: { type: Number, default: 0 },
    bookedCount: { type: Number, default: 0 },
  },
  { _id: false }
);

const ScheduleSchema = new mongoose.Schema(
  {
    tenantId: { type: mongoose.Schema.Types.ObjectId, ref: "Tenant", required: true, index: true },
    staffId: { type: mongoose.Schema.Types.ObjectId, ref: "StaffProfile", required: true, index: true },
    departmentId: { type: mongoose.Schema.Types.ObjectId, ref: "Department", required: true, index: true },

    date: { type: String, required: true, index: true }, // YYYY-MM-DD
    slots: { type: [SlotSchema], default: [] },
    status: { type: String, enum: ["OPEN", "CLOSED"], default: "OPEN", index: true },

    isDeleted: { type: Boolean, default: false, index: true },
    deletedAt: { type: Date, default: null },
    deletedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  },
  { timestamps: true, collection: "schedules" }
);

ScheduleSchema.index({ tenantId: 1, staffId: 1, date: 1 }, { unique: true });

const Schedule = mongoose.model("Schedule", ScheduleSchema);

module.exports = { Schedule };
