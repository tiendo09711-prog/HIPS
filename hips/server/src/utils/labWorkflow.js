const { HttpError } = require("./httpError");

const LAB_STATUS = Object.freeze({
  ORDERED: "ORDERED",
  COLLECTED: "COLLECTED",
  PROCESSING: "PROCESSING",
  RESULT_ENTERED: "RESULT_ENTERED",
  FINAL: "FINAL",
  VERIFIED: "VERIFIED",
  CANCELLED: "CANCELLED",
});

const LAB_ACTION = Object.freeze({
  ORDER: "order",
  COLLECT: "collect",
  START_PROCESSING: "start-processing",
  ENTER_RESULTS: "enter-results",
  FINALIZE: "finalize",
  VERIFY: "verify",
  CANCEL: "cancel",
});

const LAB_TRANSITIONS = Object.freeze({
  [LAB_STATUS.ORDERED]: [LAB_ACTION.COLLECT, LAB_ACTION.CANCEL],
  [LAB_STATUS.COLLECTED]: [LAB_ACTION.START_PROCESSING, LAB_ACTION.CANCEL],
  [LAB_STATUS.PROCESSING]: [LAB_ACTION.ENTER_RESULTS, LAB_ACTION.CANCEL],
  [LAB_STATUS.RESULT_ENTERED]: [LAB_ACTION.ENTER_RESULTS, LAB_ACTION.FINALIZE, LAB_ACTION.CANCEL],
  [LAB_STATUS.FINAL]: [LAB_ACTION.VERIFY],
  [LAB_STATUS.VERIFIED]: [],
  [LAB_STATUS.CANCELLED]: [],
});

const LAB_TIMELINE_STEPS = Object.freeze([
  { key: "ordered", label: "Chỉ định xét nghiệm", status: LAB_STATUS.ORDERED, atField: "orderedAt", actorField: "orderedByStaffId" },
  { key: "collected", label: "Thu mẫu", status: LAB_STATUS.COLLECTED, atField: "collectedAt", actorField: "collectedByStaffId" },
  { key: "processing", label: "Bắt đầu xử lý", status: LAB_STATUS.PROCESSING, atField: "processingAt", actorField: "processingByStaffId" },
  {
    key: "resultEntered",
    label: "Nhập kết quả",
    status: LAB_STATUS.RESULT_ENTERED,
    atField: "resultEnteredAt",
    actorField: "resultEnteredByStaffId",
  },
  { key: "finalized", label: "Chốt kết quả", status: LAB_STATUS.FINAL, atField: "finalizedAt", actorField: "finalizedByStaffId" },
  { key: "verified", label: "Phát hành kết quả", status: LAB_STATUS.VERIFIED, atField: "verifiedAt", actorField: "verifiedByStaffId" },
]);

function normalizeString(value) {
  return typeof value === "string" ? value.trim() : "";
}

function normalizeBoolean(value, fallback = false) {
  if (value === undefined || value === null || value === "") return fallback;
  if (typeof value === "boolean") return value;
  if (typeof value === "string") {
    const normalized = value.trim().toLowerCase();
    if (["true", "1", "yes", "y"].includes(normalized)) return true;
    if (["false", "0", "no", "n"].includes(normalized)) return false;
  }
  return Boolean(value);
}

function getActorName(actor) {
  if (!actor) return "";
  if (typeof actor === "object" && actor.fullName) return actor.fullName;
  return "";
}

function inferLegacyLabStatus(lab = {}) {
  if (lab.verifiedAt) return LAB_STATUS.VERIFIED;
  if (lab.finalizedAt || lab.resultAt) return LAB_STATUS.FINAL;
  if (lab.resultEnteredAt || Array.isArray(lab.items) && lab.items.length) return LAB_STATUS.RESULT_ENTERED;
  if (lab.processingAt) return LAB_STATUS.PROCESSING;
  if (lab.collectedAt) return LAB_STATUS.COLLECTED;
  return LAB_STATUS.ORDERED;
}

function normalizeLabStatus(status, lab = {}) {
  const normalized = String(status || "").trim().toUpperCase();
  if (Object.values(LAB_STATUS).includes(normalized)) {
    return normalized;
  }
  if (normalized === "PENDING") {
    return Array.isArray(lab.items) && lab.items.length ? LAB_STATUS.RESULT_ENTERED : LAB_STATUS.ORDERED;
  }
  return inferLegacyLabStatus(lab);
}

function normalizeLabItem(item = {}) {
  return {
    testCode: normalizeString(item.testCode),
    testName: normalizeString(item.testName),
    value: item.value ?? "",
    unit: normalizeString(item.unit),
    refRange: normalizeString(item.refRange),
    flag: normalizeString(item.flag),
  };
}

function normalizeLabItems(items, options = {}) {
  if (items === undefined || items === null) {
    if (options.requireArray) {
      throw new HttpError(400, "items must be an array");
    }
    return [];
  }

  if (!Array.isArray(items)) {
    throw new HttpError(400, "items must be an array");
  }

  const normalized = items
    .map(normalizeLabItem)
    .filter((item) => item.testCode || item.testName || item.value !== "" || item.unit || item.refRange || item.flag);

  if (options.requireAtLeastOne && !normalized.length) {
    throw new HttpError(400, "Lab results must contain at least one item");
  }

  const invalidItem = options.enforceTestName ? normalized.find((item) => !item.testName) : null;
  if (invalidItem) {
    throw new HttpError(400, "Each lab item must include testName");
  }

  return normalized;
}

function inferIsAbnormal(items = []) {
  return items.some((item) => {
    const flag = String(item.flag || "").trim().toUpperCase();
    return flag && !["NORMAL", "N", "NEGATIVE"].includes(flag);
  });
}

function getAllowedLabActions(status) {
  return LAB_TRANSITIONS[normalizeLabStatus(status)] || [];
}

function assertLabTransition(currentStatus, action) {
  const normalizedStatus = normalizeLabStatus(currentStatus);
  const allowedActions = getAllowedLabActions(normalizedStatus);
  if (!allowedActions.includes(action)) {
    throw new HttpError(409, `Cannot ${action} when lab status is ${normalizedStatus}`);
  }
  return normalizedStatus;
}

function appendStatusHistory(lab, entry) {
  const history = Array.isArray(lab.statusHistory) ? [...lab.statusHistory] : [];
  history.push(entry);
  lab.statusHistory = history;
}

function setOptionalString(lab, field, payload = {}) {
  if (Object.prototype.hasOwnProperty.call(payload, field)) {
    lab[field] = normalizeString(payload[field]);
  }
}

function transitionLabStatus(lab, action, actor, payload = {}) {
  const now = new Date();
  const actorId = actor?._id || actor || null;
  const fromStatus = normalizeLabStatus(lab.status, lab);

  if (action !== LAB_ACTION.ORDER) {
    assertLabTransition(fromStatus, action);
  }

  if (action === LAB_ACTION.ORDER) {
    lab.status = LAB_STATUS.ORDERED;
    lab.orderedByStaffId = actorId;
    lab.orderedAt = now;
    appendStatusHistory(lab, {
      fromStatus: null,
      toStatus: LAB_STATUS.ORDERED,
      action,
      actorStaffId: actorId,
      at: now,
      note: normalizeString(payload.note),
    });
    return lab;
  }

  if (action === LAB_ACTION.COLLECT) {
    lab.status = LAB_STATUS.COLLECTED;
    lab.collectedByStaffId = actorId;
    lab.collectedAt = now;
  }

  if (action === LAB_ACTION.START_PROCESSING) {
    lab.status = LAB_STATUS.PROCESSING;
    lab.processingByStaffId = actorId;
    lab.processingAt = now;
  }

  if (action === LAB_ACTION.ENTER_RESULTS) {
    const items = normalizeLabItems(payload.items, {
      requireArray: true,
      requireAtLeastOne: true,
      enforceTestName: true,
    });
    lab.items = items;
    lab.status = LAB_STATUS.RESULT_ENTERED;
    lab.resultEnteredByStaffId = actorId;
    lab.resultEnteredAt = now;
    lab.isAbnormal = Object.prototype.hasOwnProperty.call(payload, "isAbnormal")
      ? normalizeBoolean(payload.isAbnormal)
      : inferIsAbnormal(items);
    setOptionalString(lab, "note", payload);
    setOptionalString(lab, "summary", payload);
  }

  if (action === LAB_ACTION.FINALIZE) {
    const items = normalizeLabItems(lab.items || []);
    if (!items.length) {
      throw new HttpError(400, "Cannot finalize lab without result items");
    }
    lab.items = items;
    lab.status = LAB_STATUS.FINAL;
    lab.finalizedByStaffId = actorId;
    lab.finalizedAt = now;
    lab.resultAt = now;
    if (!Object.prototype.hasOwnProperty.call(payload, "isAbnormal")) {
      lab.isAbnormal = inferIsAbnormal(items);
    }
    setOptionalString(lab, "note", payload);
    setOptionalString(lab, "summary", payload);
  }

  if (action === LAB_ACTION.VERIFY) {
    lab.status = LAB_STATUS.VERIFIED;
    lab.verifiedByStaffId = actorId;
    lab.verifiedAt = now;
    if (!lab.resultAt) {
      lab.resultAt = lab.finalizedAt || now;
    }
  }

  if (action === LAB_ACTION.CANCEL) {
    lab.status = LAB_STATUS.CANCELLED;
    setOptionalString(lab, "note", payload);
  }

  appendStatusHistory(lab, {
    fromStatus,
    toStatus: lab.status,
    action,
    actorStaffId: actorId,
    at: now,
    note: normalizeString(payload.note),
  });

  return lab;
}

function buildLabTimeline(lab = {}) {
  const status = normalizeLabStatus(lab.status, lab);
  const timeline = LAB_TIMELINE_STEPS.map((step) => {
    const actor = lab[step.actorField] || null;
    let at = lab[step.atField] || null;
    if (!at && step.status === LAB_STATUS.ORDERED) {
      at = lab.createdAt || lab.resultAt || null;
    }
    if (!at && step.status === LAB_STATUS.FINAL) {
      at = lab.resultAt || null;
    }
    return {
      key: step.key,
      label: step.label,
      status: step.status,
      done: Boolean(at),
      at,
      actor,
      actorName: getActorName(actor),
      isCurrent: status === step.status,
    };
  });

  if (status === LAB_STATUS.CANCELLED) {
    const cancelEntry = [...(lab.statusHistory || [])]
      .reverse()
      .find((entry) => normalizeLabStatus(entry?.toStatus) === LAB_STATUS.CANCELLED);
    timeline.push({
      key: "cancelled",
      label: "Hủy phiếu",
      status: LAB_STATUS.CANCELLED,
      done: true,
      at: cancelEntry?.at || null,
      actor: cancelEntry?.actorStaffId || null,
      actorName: getActorName(cancelEntry?.actorStaffId),
      isCurrent: true,
    });
  }

  return timeline;
}

function getLabSortDate(lab = {}) {
  return (
    lab.verifiedAt ||
    lab.finalizedAt ||
    lab.resultEnteredAt ||
    lab.processingAt ||
    lab.collectedAt ||
    lab.orderedAt ||
    lab.resultAt ||
    lab.updatedAt ||
    lab.createdAt ||
    null
  );
}

function canPatientViewLab(lab = {}) {
  const status = normalizeLabStatus(lab.status, lab);
  return status === LAB_STATUS.FINAL || status === LAB_STATUS.VERIFIED;
}

function decorateLabResult(lab = {}) {
  const plain = typeof lab.toObject === "function" ? lab.toObject() : { ...lab };
  const status = normalizeLabStatus(plain.status, plain);
  const items = normalizeLabItems(plain.items || []);
  const allowedActions = getAllowedLabActions(status);

  return {
    ...plain,
    status,
    items,
    isAbnormal: plain.isAbnormal ?? inferIsAbnormal(items),
    timeline: buildLabTimeline({ ...plain, status, items }),
    allowedActions,
    canPatientView: canPatientViewLab({ ...plain, status }),
    isLocked: status === LAB_STATUS.VERIFIED || status === LAB_STATUS.CANCELLED,
    sortAt: getLabSortDate({ ...plain, status }),
  };
}

module.exports = {
  LAB_ACTION,
  LAB_STATUS,
  LAB_TRANSITIONS,
  assertLabTransition,
  buildLabTimeline,
  canPatientViewLab,
  decorateLabResult,
  getAllowedLabActions,
  getLabSortDate,
  normalizeLabItems,
  normalizeLabStatus,
  transitionLabStatus,
};
