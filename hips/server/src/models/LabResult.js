const mongoose = require("mongoose");
const { LAB_STATUS } = require("../utils/labWorkflow");

const LabItemSchema = new mongoose.Schema(
  {
    testCode: { type: String, default: "" },
    testName: { type: String, default: "" },
    value: { type: mongoose.Schema.Types.Mixed, default: "" },
    unit: { type: String, default: "" },
    refRange: { type: String, default: "" },
    flag: { type: String, default: "" },
  },
  { _id: false }
);

const LabStatusHistorySchema = new mongoose.Schema(
  {
    fromStatus: { type: String, default: null },
    toStatus: { type: String, required: true },
    action: { type: String, required: true },
    actorStaffId: { type: mongoose.Schema.Types.ObjectId, ref: "StaffProfile", default: null },
    at: { type: Date, default: Date.now },
    note: { type: String, default: "" },
  },
  { _id: false }
);

const LabResultSchema = new mongoose.Schema(
  {
    tenantId: { type: mongoose.Schema.Types.ObjectId, ref: "Tenant", required: true, index: true },
    encounterId: { type: mongoose.Schema.Types.ObjectId, ref: "Encounter", default: null, index: true },
    appointmentId: { type: mongoose.Schema.Types.ObjectId, ref: "Appointment", default: null, index: true },
    departmentId: { type: mongoose.Schema.Types.ObjectId, ref: "Department", default: null, index: true },
    patientId: { type: mongoose.Schema.Types.ObjectId, ref: "PatientProfile", required: true, index: true },

    orderedByStaffId: { type: mongoose.Schema.Types.ObjectId, ref: "StaffProfile", default: null },
    collectedByStaffId: { type: mongoose.Schema.Types.ObjectId, ref: "StaffProfile", default: null },
    processingByStaffId: { type: mongoose.Schema.Types.ObjectId, ref: "StaffProfile", default: null },
    resultEnteredByStaffId: { type: mongoose.Schema.Types.ObjectId, ref: "StaffProfile", default: null },
    finalizedByStaffId: { type: mongoose.Schema.Types.ObjectId, ref: "StaffProfile", default: null },
    verifiedByStaffId: { type: mongoose.Schema.Types.ObjectId, ref: "StaffProfile", default: null },

    orderedAt: { type: Date, default: null, index: true },
    collectedAt: { type: Date, default: null },
    processingAt: { type: Date, default: null },
    resultEnteredAt: { type: Date, default: null },
    finalizedAt: { type: Date, default: null },
    verifiedAt: { type: Date, default: null, index: true },

    status: {
      type: String,
      enum: Object.values(LAB_STATUS),
      default: LAB_STATUS.ORDERED,
      index: true,
    },

    testCatalog: { type: mongoose.Schema.Types.Mixed, default: null },
    testGroup: { type: String, default: "" },
    orderName: { type: String, default: "" },
    indication: { type: String, default: "" },
    clinicalNote: { type: String, default: "" },

    items: { type: [LabItemSchema], default: [] },
    note: { type: String, default: "" },
    summary: { type: String, default: "" },
    isAbnormal: { type: Boolean, default: false },

    resultAt: { type: Date, default: null, index: true },
    statusHistory: { type: [LabStatusHistorySchema], default: [] },
  },
  { timestamps: true, collection: "labResults" }
);

LabResultSchema.index({ tenantId: 1, patientId: 1, resultAt: -1, _id: -1 });
LabResultSchema.index({ tenantId: 1, encounterId: 1, orderedAt: -1, _id: -1 });
LabResultSchema.index({ tenantId: 1, appointmentId: 1, orderedAt: -1, _id: -1 });
LabResultSchema.index({ tenantId: 1, departmentId: 1, status: 1, orderedAt: -1, _id: -1 });

const LabResult = mongoose.model("LabResult", LabResultSchema);

module.exports = { LabResult };
