const mongoose = require("mongoose");

const { User } = require("../models/User");
const { PatientProfile } = require("../models/PatientProfile");
const { StaffProfile } = require("../models/StaffProfile");
const { Schedule } = require("../models/Schedule");
const { Appointment } = require("../models/Appointment");
const { Encounter } = require("../models/Encounter");
const { MedicalRecord } = require("../models/MedicalRecord");
const { LabResult } = require("../models/LabResult");
const { Prescription } = require("../models/Prescription");
const { Payment } = require("../models/Payment");
const { Notification } = require("../models/Notification");
const { AuditLog } = require("../models/AuditLog");
const { ExternalIdMap } = require("../models/ExternalIdMap");
const { SyncLog } = require("../models/SyncLog");
const { MedicationStock } = require("../models/MedicationStock");
const { ReportSnapshot } = require("../models/ReportSnapshot");
const { HttpError } = require("../utils/httpError");

function toIdString(value) {
  if (!value) return "";
  if (typeof value === "string") return value;
  if (typeof value?.toHexString === "function") return value.toHexString();
  if (typeof value?.$oid === "string") return value.$oid;
  if (typeof value === "object" && value._id) {
    return toIdString(value._id);
  }
  return String(value);
}

function uniqueIdStrings(values = []) {
  return Array.from(
    new Set(
      values
        .map((value) => toIdString(value).trim())
        .filter(Boolean)
    )
  );
}

function toMixedIdCandidates(values = []) {
  const ids = uniqueIdStrings(values);
  const objectIds = ids
    .filter((value) => mongoose.Types.ObjectId.isValid(value))
    .map((value) => new mongoose.Types.ObjectId(value));

  return [...objectIds, ...ids];
}

function withSession(query, session) {
  return session ? query.session(session) : query;
}

async function collectIds(Model, filter, session) {
  const items = await withSession(Model.find(filter).select("_id").lean(), session);
  return uniqueIdStrings(items.map((item) => item?._id));
}

async function deleteMany(Model, filter, session) {
  const result = await withSession(Model.deleteMany(filter), session);
  return Number(result?.deletedCount || 0);
}

async function updateMany(Model, filter, update, session, options = {}) {
  const result = await withSession(Model.updateMany(filter, update, options), session);
  return Number(result?.modifiedCount || 0);
}

function pushInClause(clauses, field, ids = []) {
  if (!ids.length) return;
  clauses.push({ [field]: { $in: ids } });
}

function buildOrFilter(clauses = []) {
  return clauses.length ? { $or: clauses } : null;
}

async function collectPatientCascadeIds({ tenantId, patientProfileId, session = null }) {
  const appointmentClauses = [{ patientId: patientProfileId }];
  const appointmentIds = await collectIds(Appointment, { tenantId, $or: appointmentClauses }, session);

  const encounterClauses = [{ patientId: patientProfileId }];
  pushInClause(encounterClauses, "appointmentId", appointmentIds);
  const encounterIds = await collectIds(Encounter, { tenantId, $or: encounterClauses }, session);

  const labClauses = [{ patientId: patientProfileId }];
  pushInClause(labClauses, "appointmentId", appointmentIds);
  pushInClause(labClauses, "encounterId", encounterIds);
  const labIds = await collectIds(LabResult, { tenantId, $or: labClauses }, session);

  const prescriptionClauses = [{ patientId: patientProfileId }];
  pushInClause(prescriptionClauses, "encounterId", encounterIds);
  const prescriptionIds = await collectIds(Prescription, { tenantId, $or: prescriptionClauses }, session);

  const paymentClauses = [{ patientId: patientProfileId }];
  pushInClause(paymentClauses, "appointmentId", appointmentIds);
  pushInClause(paymentClauses, "encounterId", encounterIds);
  const paymentIds = await collectIds(Payment, { tenantId, $or: paymentClauses }, session);

  const notificationClauses = [{ patientId: patientProfileId }];
  pushInClause(notificationClauses, "appointmentId", appointmentIds);
  pushInClause(notificationClauses, "labResultId", labIds);
  pushInClause(notificationClauses, "prescriptionId", prescriptionIds);
  const notificationIds = await collectIds(Notification, { tenantId, $or: notificationClauses }, session);

  return {
    appointmentIds,
    encounterIds,
    labIds,
    prescriptionIds,
    paymentIds,
    notificationIds,
  };
}

async function collectStaffCascadeIds({ tenantId, staffProfileId, session = null }) {
  const scheduleIds = await collectIds(Schedule, { tenantId, staffId: staffProfileId }, session);

  const appointmentClauses = [{ staffId: staffProfileId }];
  pushInClause(appointmentClauses, "scheduleId", scheduleIds);
  const appointmentIds = await collectIds(Appointment, { tenantId, $or: appointmentClauses }, session);

  const encounterClauses = [{ staffId: staffProfileId }];
  pushInClause(encounterClauses, "appointmentId", appointmentIds);
  const encounterIds = await collectIds(Encounter, { tenantId, $or: encounterClauses }, session);

  const labClauses = [];
  pushInClause(labClauses, "appointmentId", appointmentIds);
  pushInClause(labClauses, "encounterId", encounterIds);
  const labIds = labClauses.length ? await collectIds(LabResult, { tenantId, $or: labClauses }, session) : [];

  const prescriptionClauses = [];
  pushInClause(prescriptionClauses, "encounterId", encounterIds);
  const prescriptionIds = prescriptionClauses.length
    ? await collectIds(Prescription, { tenantId, $or: prescriptionClauses }, session)
    : [];

  const paymentClauses = [];
  pushInClause(paymentClauses, "appointmentId", appointmentIds);
  pushInClause(paymentClauses, "encounterId", encounterIds);
  const paymentIds = paymentClauses.length ? await collectIds(Payment, { tenantId, $or: paymentClauses }, session) : [];

  const notificationClauses = [];
  pushInClause(notificationClauses, "appointmentId", appointmentIds);
  pushInClause(notificationClauses, "labResultId", labIds);
  pushInClause(notificationClauses, "prescriptionId", prescriptionIds);
  const notificationIds = notificationClauses.length
    ? await collectIds(Notification, { tenantId, $or: notificationClauses }, session)
    : [];

  return {
    scheduleIds,
    appointmentIds,
    encounterIds,
    labIds,
    prescriptionIds,
    paymentIds,
    notificationIds,
  };
}

async function deleteArtifactsForDeletedEntities({
  tenantId,
  userId = "",
  staffProfileId = "",
  patientProfileIds = [],
  appointmentIds = [],
  encounterIds = [],
  labIds = [],
  prescriptionIds = [],
  medicalRecordIds = [],
  scheduleIds = [],
  reportSnapshotIds = [],
  session = null,
}) {
  const patientCandidates = toMixedIdCandidates(patientProfileIds);
  const appointmentCandidates = toMixedIdCandidates(appointmentIds);
  const encounterCandidates = toMixedIdCandidates(encounterIds);
  const entityCandidates = toMixedIdCandidates([
    ...patientProfileIds,
    ...appointmentIds,
    ...encounterIds,
    ...labIds,
    ...prescriptionIds,
    ...medicalRecordIds,
    ...scheduleIds,
    ...reportSnapshotIds,
  ]);

  const auditClauses = [];
  if (userId) {
    auditClauses.push({ actorUserId: userId }, { "actor.userId": userId });
  }
  if (staffProfileId) {
    auditClauses.push({ "actor.staffProfileId": staffProfileId });
  }
  pushInClause(auditClauses, "patientId", patientCandidates);
  pushInClause(auditClauses, "appointmentId", appointmentCandidates);
  pushInClause(auditClauses, "encounterId", encounterCandidates);
  pushInClause(auditClauses, "entityId", entityCandidates);

  const auditFilter = buildOrFilter(auditClauses);
  const syncFilter = entityCandidates.length ? { entityId: { $in: entityCandidates } } : null;
  const externalMapFilter = entityCandidates.length ? { localId: { $in: entityCandidates } } : null;

  const deleted = {
    auditLogs: 0,
    syncLogs: 0,
    externalIdMaps: 0,
  };

  if (auditFilter) {
    deleted.auditLogs = await deleteMany(AuditLog, { tenantId, ...auditFilter }, session);
  }

  if (syncFilter) {
    deleted.syncLogs = await deleteMany(SyncLog, { tenantId, ...syncFilter }, session);
  }

  if (externalMapFilter) {
    deleted.externalIdMaps = await deleteMany(ExternalIdMap, { tenantId, ...externalMapFilter }, session);
  }

  return deleted;
}

async function scrubCommonUserReferences({ tenantId, userId = "", session = null }) {
  if (!userId) {
    return {
      medicalRecordsCreatedBy: 0,
      medicalRecordsUpdatedBy: 0,
      patientProfilesDeletedBy: 0,
      staffProfilesDeletedBy: 0,
      schedulesDeletedBy: 0,
    };
  }

  const [medicalRecordsCreatedBy, medicalRecordsUpdatedBy, patientProfilesDeletedBy, staffProfilesDeletedBy, schedulesDeletedBy] =
    await Promise.all([
      updateMany(MedicalRecord, { tenantId, createdBy: userId }, { $set: { createdBy: null } }, session),
      updateMany(MedicalRecord, { tenantId, updatedBy: userId }, { $set: { updatedBy: null } }, session),
      updateMany(PatientProfile, { tenantId, deletedBy: userId }, { $set: { deletedBy: null } }, session),
      updateMany(StaffProfile, { tenantId, deletedBy: userId }, { $set: { deletedBy: null } }, session),
      updateMany(Schedule, { tenantId, deletedBy: userId }, { $set: { deletedBy: null } }, session),
    ]);

  return {
    medicalRecordsCreatedBy,
    medicalRecordsUpdatedBy,
    patientProfilesDeletedBy,
    staffProfilesDeletedBy,
    schedulesDeletedBy,
  };
}

async function scrubStaffReferences({ tenantId, staffProfileId = "", session = null }) {
  if (!staffProfileId) {
    return {
      medicationStocksUpdatedBy: 0,
      prescriptionRefs: 0,
      labRefs: 0,
      labStatusHistoryRefs: 0,
    };
  }

  const prescriptionFilter = {
    tenantId,
    $or: [
      { prescribedByStaffId: staffProfileId },
      { reviewedByStaffId: staffProfileId },
      { dispensedByStaffId: staffProfileId },
      { instructionConfirmedByStaffId: staffProfileId },
    ],
  };

  const labFilter = {
    tenantId,
    $or: [
      { orderedByStaffId: staffProfileId },
      { collectedByStaffId: staffProfileId },
      { processingByStaffId: staffProfileId },
      { resultEnteredByStaffId: staffProfileId },
      { finalizedByStaffId: staffProfileId },
      { verifiedByStaffId: staffProfileId },
    ],
  };

  const [medicationStocksUpdatedBy, prescriptionRefs, labRefs, labStatusHistoryRefs] = await Promise.all([
    updateMany(MedicationStock, { tenantId, updatedByStaffId: staffProfileId }, { $set: { updatedByStaffId: null } }, session),
    updateMany(
      Prescription,
      prescriptionFilter,
      {
        $set: {
          prescribedByStaffId: null,
          reviewedByStaffId: null,
          dispensedByStaffId: null,
          instructionConfirmedByStaffId: null,
        },
      },
      session
    ),
    updateMany(
      LabResult,
      labFilter,
      {
        $set: {
          orderedByStaffId: null,
          collectedByStaffId: null,
          processingByStaffId: null,
          resultEnteredByStaffId: null,
          finalizedByStaffId: null,
          verifiedByStaffId: null,
        },
      },
      session
    ),
    updateMany(
      LabResult,
      { tenantId, "statusHistory.actorStaffId": staffProfileId },
      { $set: { "statusHistory.$[item].actorStaffId": null } },
      session,
      { arrayFilters: [{ "item.actorStaffId": staffProfileId }] }
    ),
  ]);

  return {
    medicationStocksUpdatedBy,
    prescriptionRefs,
    labRefs,
    labStatusHistoryRefs,
  };
}

async function purgePatientAccount({ tenantId, user, session = null }) {
  const summary = {
    role: "PATIENT",
    users: 0,
    patientProfiles: 0,
    appointments: 0,
    encounters: 0,
    medicalRecords: 0,
    labResults: 0,
    prescriptions: 0,
    payments: 0,
    notifications: 0,
    reportSnapshots: 0,
    auditLogs: 0,
    syncLogs: 0,
    externalIdMaps: 0,
  };

  const profile = await withSession(
    PatientProfile.findOne({ tenantId, userId: user._id, isDeleted: { $ne: true } }).lean(),
    session
  );

  if (profile) {
    const profileId = toIdString(profile._id);
    const cascadeIds = await collectPatientCascadeIds({
      tenantId,
      patientProfileId: profileId,
      session,
    });

    summary.notifications = await deleteMany(
      Notification,
      { tenantId, _id: { $in: cascadeIds.notificationIds } },
      session
    );
    summary.payments = await deleteMany(Payment, { tenantId, _id: { $in: cascadeIds.paymentIds } }, session);
    summary.prescriptions = await deleteMany(
      Prescription,
      { tenantId, _id: { $in: cascadeIds.prescriptionIds } },
      session
    );
    summary.labResults = await deleteMany(LabResult, { tenantId, _id: { $in: cascadeIds.labIds } }, session);
    summary.medicalRecords = await deleteMany(
      MedicalRecord,
      {
        tenantId,
        $or: [
          { patientId: profileId },
          ...(cascadeIds.encounterIds.length ? [{ encounterId: { $in: cascadeIds.encounterIds } }] : []),
        ],
      },
      session
    );
    summary.encounters = await deleteMany(Encounter, { tenantId, _id: { $in: cascadeIds.encounterIds } }, session);
    summary.appointments = await deleteMany(
      Appointment,
      { tenantId, _id: { $in: cascadeIds.appointmentIds } },
      session
    );
    summary.patientProfiles = await deleteMany(PatientProfile, { tenantId, _id: profileId }, session);

    const artifactSummary = await deleteArtifactsForDeletedEntities({
      tenantId,
      userId: toIdString(user._id),
      patientProfileIds: [profileId],
      appointmentIds: cascadeIds.appointmentIds,
      encounterIds: cascadeIds.encounterIds,
      labIds: cascadeIds.labIds,
      prescriptionIds: cascadeIds.prescriptionIds,
      session,
    });

    Object.assign(summary, {
      auditLogs: artifactSummary.auditLogs,
      syncLogs: artifactSummary.syncLogs,
      externalIdMaps: artifactSummary.externalIdMaps,
    });
  } else {
    const artifactSummary = await deleteArtifactsForDeletedEntities({
      tenantId,
      userId: toIdString(user._id),
      session,
    });

    Object.assign(summary, {
      auditLogs: artifactSummary.auditLogs,
      syncLogs: artifactSummary.syncLogs,
      externalIdMaps: artifactSummary.externalIdMaps,
    });
  }

  await scrubCommonUserReferences({ tenantId, userId: toIdString(user._id), session });
  summary.reportSnapshots = await deleteMany(ReportSnapshot, { tenantId, generatedBy: user._id }, session);
  summary.users = await deleteMany(User, { tenantId, _id: user._id }, session);

  return summary;
}

async function purgeGovAccount({ tenantId, user, session = null }) {
  const summary = {
    role: "GOV",
    users: 0,
    reportSnapshots: 0,
    auditLogs: 0,
    syncLogs: 0,
    externalIdMaps: 0,
  };

  const reportSnapshotIds = await collectIds(ReportSnapshot, { tenantId, generatedBy: user._id }, session);
  summary.reportSnapshots = await deleteMany(ReportSnapshot, { tenantId, _id: { $in: reportSnapshotIds } }, session);

  const artifactSummary = await deleteArtifactsForDeletedEntities({
    tenantId,
    userId: toIdString(user._id),
    reportSnapshotIds,
    session,
  });

  Object.assign(summary, {
    auditLogs: artifactSummary.auditLogs,
    syncLogs: artifactSummary.syncLogs,
    externalIdMaps: artifactSummary.externalIdMaps,
  });

  await scrubCommonUserReferences({ tenantId, userId: toIdString(user._id), session });
  summary.users = await deleteMany(User, { tenantId, _id: user._id }, session);

  return summary;
}

async function purgeStaffPayload({ tenantId, staffProfile, user = null, session = null }) {
  const profileId = toIdString(staffProfile?._id);
  const userId = toIdString(user?._id || staffProfile?.userId);

  const summary = {
    role: "STAFF",
    users: 0,
    staffProfiles: 0,
    schedules: 0,
    appointments: 0,
    encounters: 0,
    medicalRecords: 0,
    labResults: 0,
    prescriptions: 0,
    payments: 0,
    notifications: 0,
    reportSnapshots: 0,
    auditLogs: 0,
    syncLogs: 0,
    externalIdMaps: 0,
    scrubbedMedicalRecordUsers: 0,
    scrubbedMedicationStocks: 0,
    scrubbedPrescriptionStaffRefs: 0,
    scrubbedLabStaffRefs: 0,
    scrubbedLabStatusHistoryRefs: 0,
  };

  const cascadeIds = await collectStaffCascadeIds({
    tenantId,
    staffProfileId: profileId,
    session,
  });

  const medicalRecordClauses = [
    ...(cascadeIds.encounterIds.length ? [{ encounterId: { $in: cascadeIds.encounterIds } }] : []),
    ...(userId ? [{ createdBy: userId }, { updatedBy: userId }] : []),
  ];
  const medicalRecordIds = medicalRecordClauses.length
    ? await collectIds(MedicalRecord, { tenantId, $or: medicalRecordClauses }, session)
    : [];

  summary.notifications = await deleteMany(
    Notification,
    { tenantId, _id: { $in: cascadeIds.notificationIds } },
    session
  );
  summary.payments = await deleteMany(Payment, { tenantId, _id: { $in: cascadeIds.paymentIds } }, session);
  summary.prescriptions = await deleteMany(
    Prescription,
    { tenantId, _id: { $in: cascadeIds.prescriptionIds } },
    session
  );
  summary.labResults = await deleteMany(LabResult, { tenantId, _id: { $in: cascadeIds.labIds } }, session);
  summary.medicalRecords = await deleteMany(MedicalRecord, { tenantId, _id: { $in: medicalRecordIds } }, session);
  summary.encounters = await deleteMany(Encounter, { tenantId, _id: { $in: cascadeIds.encounterIds } }, session);
  summary.appointments = await deleteMany(
    Appointment,
    { tenantId, _id: { $in: cascadeIds.appointmentIds } },
    session
  );
  summary.schedules = await deleteMany(Schedule, { tenantId, _id: { $in: cascadeIds.scheduleIds } }, session);
  summary.staffProfiles = await deleteMany(StaffProfile, { tenantId, _id: profileId }, session);

  const artifactSummary = await deleteArtifactsForDeletedEntities({
    tenantId,
    userId,
    staffProfileId: profileId,
    appointmentIds: cascadeIds.appointmentIds,
    encounterIds: cascadeIds.encounterIds,
    labIds: cascadeIds.labIds,
    prescriptionIds: cascadeIds.prescriptionIds,
    medicalRecordIds,
    scheduleIds: cascadeIds.scheduleIds,
    session,
  });

  Object.assign(summary, {
    auditLogs: artifactSummary.auditLogs,
    syncLogs: artifactSummary.syncLogs,
    externalIdMaps: artifactSummary.externalIdMaps,
  });

  const scrubbedUserSummary = await scrubCommonUserReferences({ tenantId, userId, session });
  const scrubbedStaffSummary = await scrubStaffReferences({ tenantId, staffProfileId: profileId, session });

  summary.scrubbedMedicalRecordUsers =
    Number(scrubbedUserSummary.medicalRecordsCreatedBy || 0) +
    Number(scrubbedUserSummary.medicalRecordsUpdatedBy || 0);
  summary.scrubbedMedicationStocks = Number(scrubbedStaffSummary.medicationStocksUpdatedBy || 0);
  summary.scrubbedPrescriptionStaffRefs = Number(scrubbedStaffSummary.prescriptionRefs || 0);
  summary.scrubbedLabStaffRefs = Number(scrubbedStaffSummary.labRefs || 0);
  summary.scrubbedLabStatusHistoryRefs = Number(scrubbedStaffSummary.labStatusHistoryRefs || 0);
  summary.reportSnapshots = userId
    ? await deleteMany(ReportSnapshot, { tenantId, generatedBy: userId }, session)
    : 0;

  if (userId) {
    summary.users = await deleteMany(User, { tenantId, _id: userId }, session);
  }

  return summary;
}

async function purgeUserById({ tenantId, userId, session = null }) {
  const user = await withSession(User.findOne({ tenantId, _id: userId }), session);
  if (!user) {
    throw new HttpError(404, "User not found");
  }

  if (String(user.role || "").toUpperCase() === "ADMIN") {
    throw new HttpError(400, "Không thể xóa tài khoản ADMIN tại màn hình này");
  }

  if (String(user.role || "").toUpperCase() === "PATIENT") {
    return purgePatientAccount({ tenantId, user, session });
  }

  if (String(user.role || "").toUpperCase() === "STAFF") {
    const staffProfile = await withSession(
      StaffProfile.findOne({ tenantId, userId: user._id, isDeleted: { $ne: true } }).lean(),
      session
    );

    if (!staffProfile) {
      const reportSnapshots = await deleteMany(ReportSnapshot, { tenantId, generatedBy: user._id }, session);
      const artifactSummary = await deleteArtifactsForDeletedEntities({
        tenantId,
        userId: toIdString(user._id),
        session,
      });
      await scrubCommonUserReferences({ tenantId, userId: toIdString(user._id), session });
      const users = await deleteMany(User, { tenantId, _id: user._id }, session);

      return {
        role: "STAFF",
        users,
        staffProfiles: 0,
        schedules: 0,
        appointments: 0,
        encounters: 0,
        medicalRecords: 0,
        labResults: 0,
        prescriptions: 0,
        payments: 0,
        notifications: 0,
        reportSnapshots,
        auditLogs: artifactSummary.auditLogs,
        syncLogs: artifactSummary.syncLogs,
        externalIdMaps: artifactSummary.externalIdMaps,
        scrubbedMedicalRecordUsers: 0,
        scrubbedMedicationStocks: 0,
        scrubbedPrescriptionStaffRefs: 0,
        scrubbedLabStaffRefs: 0,
        scrubbedLabStatusHistoryRefs: 0,
      };
    }

    return purgeStaffPayload({
      tenantId,
      staffProfile,
      user,
      session,
    });
  }

  return purgeGovAccount({ tenantId, user, session });
}

async function purgeStaffByProfileId({ tenantId, staffProfileId, session = null }) {
  const staffProfile = await withSession(
    StaffProfile.findOne({ tenantId, _id: staffProfileId, isDeleted: { $ne: true } }).lean(),
    session
  );

  if (!staffProfile) {
    throw new HttpError(404, "Staff profile not found");
  }

  const user = staffProfile.userId
    ? await withSession(User.findOne({ tenantId, _id: staffProfile.userId }), session)
    : null;

  if (user && String(user.role || "").toUpperCase() === "ADMIN") {
    throw new HttpError(400, "Không thể xóa tài khoản ADMIN tại màn hình này");
  }

  return purgeStaffPayload({
    tenantId,
    staffProfile,
    user,
    session,
  });
}

module.exports = {
  purgeStaffByProfileId,
  purgeUserById,
};
