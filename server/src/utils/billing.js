const { Payment } = require("../models/Payment");

const BILLING_DEFAULTS = {
  currency: "VND",
  consultationFee: 200000,
  bookingDeposit: 50000,
  rescheduleFee: 25000,
  labTest: 120000,
  medicationUnit: 15000,
};

function roundMoney(value) {
  return Math.max(0, Math.round(Number(value) || 0));
}

function makeInvoiceNumber() {
  const date = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  const random = Math.random().toString(36).slice(2, 8).toUpperCase();
  return `INV-${date}-${random}`;
}

function makeProviderRef(prefix = "TXN") {
  const random = Math.random().toString(36).slice(2, 10).toUpperCase();
  return `${prefix}-${random}`;
}

function getActiveBillingItems(invoice) {
  return (invoice.billingItems || []).filter((item) => item.status !== "VOID");
}

function getCompletedTransactions(invoice, kind) {
  return (invoice.transactions || []).filter((item) => item.kind === kind && item.status === "COMPLETED");
}

function getTransactionStageTotal(invoice, kind, stage) {
  return getCompletedTransactions(invoice, kind)
    .filter((item) => !stage || item.stage === stage)
    .reduce((sum, item) => sum + roundMoney(item.amount), 0);
}

function hydrateLegacyInvoiceDocument(invoice) {
  if (!invoice) return invoice;

  if (!invoice.invoiceNumber) {
    invoice.invoiceNumber = makeInvoiceNumber();
  }
  if (!invoice.currency) {
    invoice.currency = BILLING_DEFAULTS.currency;
  }
  if (!Array.isArray(invoice.billingItems)) {
    invoice.billingItems = [];
  }
  if (!Array.isArray(invoice.transactions)) {
    invoice.transactions = [];
  }

  if ((invoice.billingItems || []).length === 0 && roundMoney(invoice.amount) > 0) {
    invoice.billingItems.push({
      itemType: "ADJUSTMENT",
      title: "Legacy payment",
      description: "Du lieu thanh toan cu chua tach item",
      quantity: 1,
      unitPrice: roundMoney(invoice.amount),
      amount: roundMoney(invoice.amount),
      settlementStage: "FINAL",
      status: "BILLED",
      sourceModel: "",
      sourceId: "",
      sourceKey: `legacy:${invoice._id || makeProviderRef("LEG")}`,
      note: "",
      metadata: null,
    });
  }

  if ((invoice.transactions || []).length === 0 && String(invoice.status || "").toUpperCase() === "PAID" && roundMoney(invoice.amount) > 0) {
    invoice.transactions.push({
      kind: "PAYMENT",
      stage: "FINAL",
      amount: roundMoney(invoice.amount),
      currency: invoice.currency || BILLING_DEFAULTS.currency,
      method: invoice.method || "MOCK",
      status: "COMPLETED",
      providerRef: invoice.providerRef || makeProviderRef("LEG"),
      note: "Migrated from legacy payment shape",
      createdAt: invoice.paidAt || invoice.createdAt || new Date(),
      paidAt: invoice.paidAt || invoice.createdAt || new Date(),
      metadata: null,
    });
  }

  return invoice;
}

function recalculateInvoice(invoice) {
  const activeItems = getActiveBillingItems(invoice);
  const depositItems = activeItems.filter((item) => item.settlementStage === "DEPOSIT");
  const finalItems = activeItems.filter((item) => item.settlementStage === "FINAL");
  const payments = getCompletedTransactions(invoice, "PAYMENT");
  const refunds = getCompletedTransactions(invoice, "REFUND");

  const totalAmount = activeItems.reduce((sum, item) => sum + roundMoney(item.amount), 0);
  const depositAmount = depositItems.reduce((sum, item) => sum + roundMoney(item.amount), 0);
  const finalAmount = finalItems.reduce((sum, item) => sum + roundMoney(item.amount), 0);
  const amountPaid = payments.reduce((sum, item) => sum + roundMoney(item.amount), 0);
  const amountRefunded = refunds.reduce((sum, item) => sum + roundMoney(item.amount), 0);
  const depositPaid = payments
    .filter((item) => item.stage === "DEPOSIT")
    .reduce((sum, item) => sum + roundMoney(item.amount), 0);

  const depositDue = Math.max(depositAmount - depositPaid, 0);
  const balanceDue = Math.max(totalAmount - amountPaid, 0);
  const amountOutstanding = balanceDue;

  let status = "UNPAID";
  if (totalAmount === 0 && amountPaid === 0) {
    status = "VOID";
  } else if (amountRefunded > 0 && amountRefunded >= amountPaid && amountPaid > 0) {
    status = "REFUNDED";
  } else if (amountRefunded > 0) {
    status = "PARTIALLY_REFUNDED";
  } else if (balanceDue === 0 && totalAmount > 0) {
    status = "PAID";
  } else if (amountPaid > 0) {
    status = "PARTIALLY_PAID";
  }

  let settlementStatus = "DEPOSIT_DUE";
  if (status === "VOID") {
    settlementStatus = "VOID";
  } else if (status === "REFUNDED") {
    settlementStatus = "REFUNDED";
  } else if (amountRefunded > 0) {
    settlementStatus = "REFUND_PENDING";
  } else if (depositDue > 0) {
    settlementStatus = "DEPOSIT_DUE";
  } else if (balanceDue > 0) {
    settlementStatus = depositAmount > 0 ? "BALANCE_DUE" : "DEPOSIT_PAID";
  } else {
    settlementStatus = "SETTLED";
  }

  const lastPayment = payments.sort((left, right) => new Date(right.paidAt || 0) - new Date(left.paidAt || 0))[0] || null;
  const lastRefund = refunds.sort((left, right) => new Date(right.paidAt || 0) - new Date(left.paidAt || 0))[0] || null;

  invoice.totalAmount = totalAmount;
  invoice.depositAmount = depositAmount;
  invoice.finalAmount = finalAmount;
  invoice.amountPaid = amountPaid;
  invoice.amountRefunded = amountRefunded;
  invoice.depositPaid = depositPaid;
  invoice.depositDue = depositDue;
  invoice.balanceDue = balanceDue;
  invoice.amountOutstanding = amountOutstanding;
  invoice.status = status;
  invoice.settlementStatus = settlementStatus;
  invoice.amount = totalAmount;
  invoice.method = lastPayment?.method || invoice.method || "MOCK";
  invoice.providerRef = lastPayment?.providerRef || invoice.providerRef || "";
  invoice.paidAt = lastPayment?.paidAt || null;
  invoice.lastPaymentAt = lastPayment?.paidAt || null;
  invoice.refundedAt = lastRefund?.paidAt || null;
  return invoice;
}

function buildInvoiceSummary(invoice) {
  const activeItems = getActiveBillingItems(invoice);
  const examAmount = activeItems
    .filter((item) => item.itemType === "EXAM")
    .reduce((sum, item) => sum + roundMoney(item.amount), 0);
  const labAmount = activeItems
    .filter((item) => item.itemType === "LAB")
    .reduce((sum, item) => sum + roundMoney(item.amount), 0);
  const medicationAmount = activeItems
    .filter((item) => item.itemType === "MEDICATION")
    .reduce((sum, item) => sum + roundMoney(item.amount), 0);
  const otherAmount = activeItems
    .filter((item) => item.itemType === "ADJUSTMENT" && item.settlementStage === "FINAL")
    .reduce((sum, item) => sum + roundMoney(item.amount), 0);
  const depositAmount = activeItems
    .filter((item) => item.settlementStage === "DEPOSIT")
    .reduce((sum, item) => sum + roundMoney(item.amount), 0);
  const depositPaid = getTransactionStageTotal(invoice, "PAYMENT", "DEPOSIT");
  const finalPaid = getTransactionStageTotal(invoice, "PAYMENT", "FINAL");
  const refunded = getCompletedTransactions(invoice, "REFUND")
    .reduce((sum, item) => sum + roundMoney(item.amount), 0);
  const cashierAdjustments = activeItems.filter((item) => item.sourceModel === "CashierAdjustment");

  return {
    chargeSummary: {
      examAmount,
      labAmount,
      medicationAmount,
      otherAmount,
      depositAmount,
      finalChargeAmount: Math.max(roundMoney(invoice.totalAmount) - depositAmount, 0),
      totalAmount: roundMoney(invoice.totalAmount),
    },
    paymentSummary: {
      depositPaid,
      finalPaid,
      totalPaid: roundMoney(invoice.amountPaid),
      refunded,
      depositDue: roundMoney(invoice.depositDue),
      balanceDue: roundMoney(invoice.balanceDue),
      amountOutstanding: roundMoney(invoice.amountOutstanding),
      isSettled: roundMoney(invoice.amountOutstanding) === 0,
    },
    cashierAdjustments,
  };
}

async function saveInvoice(invoice) {
  hydrateLegacyInvoiceDocument(invoice);
  recalculateInvoice(invoice);
  invoice.markModified("billingItems");
  invoice.markModified("transactions");
  await invoice.save();
  return invoice;
}

async function ensureInvoiceForAppointment({
  tenantId,
  patientId,
  appointmentId,
  encounterId = null,
  currency = BILLING_DEFAULTS.currency,
}) {
  let invoice = await Payment.findOne({ tenantId, patientId, appointmentId });

  if (!invoice) {
    invoice = new Payment({
      tenantId,
      patientId,
      appointmentId,
      encounterId,
      currency,
      invoiceNumber: makeInvoiceNumber(),
      status: "UNPAID",
      settlementStatus: "DEPOSIT_DUE",
      billingItems: [],
      transactions: [],
    });
  }

  hydrateLegacyInvoiceDocument(invoice);
  if (encounterId && !invoice.encounterId) {
    invoice.encounterId = encounterId;
  }
  if (!invoice.invoiceNumber) {
    invoice.invoiceNumber = makeInvoiceNumber();
  }
  return invoice;
}

function upsertBillingItem(invoice, itemInput = {}) {
  const sourceKey = String(itemInput.sourceKey || "").trim();
  const nextItem = {
    itemType: itemInput.itemType || "ADJUSTMENT",
    title: String(itemInput.title || "").trim(),
    description: String(itemInput.description || "").trim(),
    quantity: Number(itemInput.quantity || 1),
    unitPrice: roundMoney(itemInput.unitPrice),
    amount: roundMoney(itemInput.amount),
    settlementStage: itemInput.settlementStage || "FINAL",
    status: itemInput.status || "BILLED",
    sourceModel: String(itemInput.sourceModel || "").trim(),
    sourceId: String(itemInput.sourceId || "").trim(),
    sourceKey,
    note: String(itemInput.note || "").trim(),
    metadata: itemInput.metadata ?? null,
  };

  const itemIndex = sourceKey
    ? (invoice.billingItems || []).findIndex((item) => item.sourceKey === sourceKey)
    : -1;

  if (itemIndex >= 0) {
    invoice.billingItems[itemIndex] = nextItem;
  } else {
    invoice.billingItems.push(nextItem);
  }

  return invoice;
}

function voidBillingItems(invoice, predicate, note = "Voided") {
  let changed = false;
  invoice.billingItems = (invoice.billingItems || []).map((item) => {
    if (!predicate(item)) return item;
    changed = true;
    return {
      ...item,
      status: "VOID",
      note: note || item.note || "",
    };
  });
  return changed;
}

async function syncAppointmentBilling({
  tenantId,
  patientId,
  appointmentId,
  encounterId = null,
  appointmentLabel = "Phí khám",
  rescheduleFeeCount = 0,
}) {
  const invoice = await ensureInvoiceForAppointment({ tenantId, patientId, appointmentId, encounterId });
  upsertBillingItem(invoice, {
    itemType: "DEPOSIT",
    title: "Đặt cọc giữ chỗ",
    description: `Đặt cọc lịch hẹn ${appointmentLabel}`.trim(),
    quantity: 1,
    unitPrice: BILLING_DEFAULTS.bookingDeposit,
    amount: BILLING_DEFAULTS.bookingDeposit,
    settlementStage: "DEPOSIT",
    sourceModel: "Appointment",
    sourceId: String(appointmentId || ""),
    sourceKey: `appointment:${appointmentId}:deposit`,
  });
  upsertBillingItem(invoice, {
    itemType: "EXAM",
    title: "Tiền khám dự kiến",
    description: `Tiền khám cho lịch hẹn ${appointmentLabel}`.trim(),
    quantity: 1,
    unitPrice: BILLING_DEFAULTS.consultationFee,
    amount: BILLING_DEFAULTS.consultationFee,
    settlementStage: "FINAL",
    sourceModel: "Appointment",
    sourceId: String(appointmentId || ""),
    sourceKey: `appointment:${appointmentId}:consultation`,
  });

  for (let index = 1; index <= Number(rescheduleFeeCount || 0); index += 1) {
    upsertBillingItem(invoice, {
      itemType: "DEPOSIT",
      title: `Phí đổi lịch lần ${index}`,
      description: `Phí đổi lịch cho ${appointmentLabel}`.trim(),
      quantity: 1,
      unitPrice: BILLING_DEFAULTS.rescheduleFee,
      amount: BILLING_DEFAULTS.rescheduleFee,
      settlementStage: "DEPOSIT",
      sourceModel: "Appointment",
      sourceId: String(appointmentId || ""),
      sourceKey: `appointment:${appointmentId}:reschedule-fee:${index}`,
      metadata: {
        feeType: "RESCHEDULE",
        occurrence: index,
      },
    });
  }

  return saveInvoice(invoice);
}

function getLabChargeAmount(lab = {}) {
  const catalogItems = Array.isArray(lab.testCatalog) ? lab.testCatalog.length : 0;
  const resultItems = Array.isArray(lab.items) ? lab.items.length : 0;
  const quantity = Math.max(catalogItems, resultItems, 1);
  return {
    quantity,
    unitPrice: BILLING_DEFAULTS.labTest,
    amount: roundMoney(quantity * BILLING_DEFAULTS.labTest),
  };
}

async function syncLabBilling({ tenantId, patientId, appointmentId, encounterId = null, lab }) {
  if (!appointmentId || !lab?._id) return null;
  const invoice = await ensureInvoiceForAppointment({ tenantId, patientId, appointmentId, encounterId });
  const pricing = getLabChargeAmount(lab);
  upsertBillingItem(invoice, {
    itemType: "LAB",
    title: lab.orderName || lab.testGroup || "Xét nghiệm",
    description: lab.indication || lab.note || "Chi phí xét nghiệm",
    quantity: pricing.quantity,
    unitPrice: pricing.unitPrice,
    amount: pricing.amount,
    settlementStage: "FINAL",
    status: String(lab.status || "").toUpperCase() === "CANCELLED" ? "VOID" : "BILLED",
    sourceModel: "LabResult",
    sourceId: String(lab._id),
    sourceKey: `lab:${lab._id}`,
    metadata: {
      status: lab.status || "",
      testGroup: lab.testGroup || "",
    },
  });
  return saveInvoice(invoice);
}

function makeMedicationSourceKey(prescriptionId, index) {
  return `prescription:${prescriptionId}:med:${index}`;
}

function getMedicationCharge(medication = {}) {
  const quantity = Math.max(
    Number(medication.dispensedQty || medication.quotedQty || medication.quantity || 1),
    1
  );
  const unitPrice = Number(
    medication.dispensedUnitPriceSnapshot ??
    medication.quotedUnitPrice ??
    BILLING_DEFAULTS.medicationUnit
  );
  return {
    quantity,
    unitPrice,
    amount: roundMoney(quantity * unitPrice),
  };
}

async function syncPrescriptionBilling({ tenantId, patientId, appointmentId, encounterId = null, prescription }) {
  if (!appointmentId || !prescription?._id) return null;

  const invoice = await ensureInvoiceForAppointment({ tenantId, patientId, appointmentId, encounterId });
  const medications = Array.isArray(prescription.medications) ? prescription.medications : [];
  const normalizedStatus = String(prescription.status || "").toUpperCase();
  const normalizedDispensingStatus = String(
    prescription.pharmacyFulfillmentStatus || prescription.dispensingStatus || ""
  ).toUpperCase();
  const allowedStatuses = ["APPROVED", "DISPENSED", "PARTIALLY_DISPENSED", "NOT_DISPENSED", "ISSUED", "DRAFT"];
  const canBill =
    allowedStatuses.includes(normalizedStatus) &&
    !["NOT_PURCHASED", "VOIDED_BY_PHARMACY", "CANCELLED"].includes(normalizedDispensingStatus);

  medications.forEach((medication, index) => {
    const pricing = getMedicationCharge(medication);
    upsertBillingItem(invoice, {
      itemType: "MEDICATION",
      title: medication.drugName || medication.drugCode || `Thuốc ${index + 1}`,
      description: [medication.frequency, medication.note].filter(Boolean).join(" - "),
      quantity: pricing.quantity,
      unitPrice: pricing.unitPrice,
      amount: pricing.amount,
      settlementStage: "FINAL",
      status: canBill ? "BILLED" : "VOID",
      sourceModel: "Prescription",
      sourceId: String(prescription._id),
      sourceKey: makeMedicationSourceKey(prescription._id, index),
      metadata: {
        quantityPrescribed: medication.quantity ?? null,
        quantityQuoted: medication.quotedQty ?? null,
        dispensedQty: medication.dispensedQty ?? 0,
        dispensingStatus: prescription.pharmacyFulfillmentStatus || prescription.dispensingStatus || "",
      },
    });
  });

  voidBillingItems(
    invoice,
    (item) =>
      item.sourceModel === "Prescription" &&
      item.sourceId === String(prescription._id) &&
      !medications.some((_, index) => item.sourceKey === makeMedicationSourceKey(prescription._id, index)),
    "Prescription updated"
  );

  return saveInvoice(invoice);
}

async function syncCashierAdjustmentBilling({
  tenantId,
  patientId,
  appointmentId,
  encounterId = null,
  adjustments = [],
}) {
  if (!appointmentId) return null;

  const invoice = await ensureInvoiceForAppointment({ tenantId, patientId, appointmentId, encounterId });
  const normalizedKeys = [];

  adjustments.forEach((adjustment, index) => {
    const amount = roundMoney(adjustment.amount);
    if (amount <= 0) return;

    const title = String(adjustment.title || "").trim() || `Chi phí phát sinh ${index + 1}`;
    const description = String(adjustment.description || "").trim();
    const sourceKey =
      String(adjustment.sourceKey || "").trim() ||
      `cashier:${appointmentId}:adjustment:${index}`;

    normalizedKeys.push(sourceKey);
    upsertBillingItem(invoice, {
      itemType: "ADJUSTMENT",
      title,
      description,
      quantity: 1,
      unitPrice: amount,
      amount,
      settlementStage: "FINAL",
      sourceModel: "CashierAdjustment",
      sourceId: String(appointmentId),
      sourceKey,
      note: String(adjustment.note || "").trim(),
      metadata: {
        category: String(adjustment.category || "OTHER").trim().toUpperCase() || "OTHER",
        managedBy: "CASHIER",
      },
    });
  });

  voidBillingItems(
    invoice,
    (item) => item.sourceModel === "CashierAdjustment" && !normalizedKeys.includes(item.sourceKey),
    "Cashier adjustment updated"
  );

  return saveInvoice(invoice);
}

async function recordPayment(invoice, { amount, stage = "FINAL", method = "MOCK", note = "" }) {
  const roundedAmount = roundMoney(amount);
  if (roundedAmount <= 0) return invoice;

  invoice.transactions.push({
    kind: "PAYMENT",
    stage,
    amount: roundedAmount,
    currency: invoice.currency || BILLING_DEFAULTS.currency,
    method,
    status: "COMPLETED",
    providerRef: makeProviderRef("PAY"),
    note,
    createdAt: new Date(),
    paidAt: new Date(),
  });

  return saveInvoice(invoice);
}

async function recordRefund(invoice, { amount, note = "" }) {
  const roundedAmount = roundMoney(amount);
  if (roundedAmount <= 0) return invoice;

  invoice.transactions.push({
    kind: "REFUND",
    stage: "REFUND",
    amount: roundedAmount,
    currency: invoice.currency || BILLING_DEFAULTS.currency,
    method: "MOCK_REFUND",
    status: "COMPLETED",
    providerRef: makeProviderRef("RFD"),
    note,
    createdAt: new Date(),
    paidAt: new Date(),
  });

  return saveInvoice(invoice);
}

async function cancelAppointmentInvoice({ tenantId, appointmentId, reason = "Appointment cancelled" }) {
  const invoice = await Payment.findOne({ tenantId, appointmentId });
  if (!invoice) return null;

  invoice.cancelledAt = new Date();
  voidBillingItems(
    invoice,
    (item) => item.status !== "VOID",
    reason
  );

  const refundable = Math.max(roundMoney(invoice.amountPaid) - roundMoney(invoice.amountRefunded), 0);
  await saveInvoice(invoice);

  if (refundable > 0) {
    await recordRefund(invoice, {
      amount: refundable,
      note: reason,
    });
  }

  return invoice;
}

function normalizeLegacyInvoice(invoice = {}) {
  if ((invoice.billingItems || []).length || (invoice.transactions || []).length) {
    return invoice;
  }

  const amount = roundMoney(invoice.amount);
  const status = String(invoice.status || "UNPAID").toUpperCase();
  const paidAt = invoice.paidAt || null;
  const providerRef = invoice.providerRef || "";
  const method = invoice.method || "MOCK";

  const billingItems = amount
    ? [
        {
          itemType: "ADJUSTMENT",
          title: "Legacy payment",
          description: "Du lieu thanh toan cu chua tach item",
          quantity: 1,
          unitPrice: amount,
          amount,
          settlementStage: "FINAL",
          status: "BILLED",
          sourceModel: "",
          sourceId: "",
          sourceKey: "",
          note: "",
          metadata: null,
        },
      ]
    : [];

  const transactions = status === "PAID" && amount
    ? [
        {
          kind: "PAYMENT",
          stage: "FINAL",
          amount,
          currency: invoice.currency || BILLING_DEFAULTS.currency,
          method,
          status: "COMPLETED",
          providerRef,
          note: "Migrated from legacy payment shape",
          createdAt: paidAt || invoice.createdAt || new Date(),
          paidAt: paidAt || invoice.createdAt || new Date(),
          metadata: null,
        },
      ]
    : [];

  return {
    ...invoice,
    invoiceNumber: invoice.invoiceNumber || makeInvoiceNumber(),
    currency: invoice.currency || BILLING_DEFAULTS.currency,
    billingItems,
    transactions,
    totalAmount: amount,
    amountPaid: status === "PAID" ? amount : 0,
    amountRefunded: 0,
    depositAmount: 0,
    finalAmount: amount,
    depositPaid: 0,
    depositDue: 0,
    balanceDue: status === "PAID" ? 0 : amount,
    amountOutstanding: status === "PAID" ? 0 : amount,
    settlementStatus: status === "PAID" ? "SETTLED" : "BALANCE_DUE",
  };
}

function serializeInvoice(invoiceDoc, options = {}) {
  const invoice = normalizeLegacyInvoice(
    typeof invoiceDoc?.toObject === "function" ? invoiceDoc.toObject() : invoiceDoc || {}
  );
  const decorated = recalculateInvoice(invoice);
  const summary = buildInvoiceSummary(decorated);
  const includeDepositAction = options.includeDepositAction ?? true;
  const includeBalanceAction = options.includeBalanceAction ?? true;

  let nextAction = null;
  if (decorated.depositDue > 0 && includeDepositAction) {
    nextAction = {
      type: "PAY_DEPOSIT",
      amount: decorated.depositDue,
    };
  } else if (decorated.balanceDue > 0 && includeBalanceAction) {
    nextAction = {
      type: "PAY_BALANCE",
      amount: decorated.balanceDue,
    };
  }

  return {
    ...decorated,
    ...summary,
    billingItems: (decorated.billingItems || []).filter((item) => item.status !== "VOID"),
    transactions: decorated.transactions || [],
    nextAction,
  };
}

module.exports = {
  BILLING_DEFAULTS,
  cancelAppointmentInvoice,
  ensureInvoiceForAppointment,
  recordPayment,
  recordRefund,
  recalculateInvoice,
  serializeInvoice,
  syncCashierAdjustmentBilling,
  syncAppointmentBilling,
  syncLabBilling,
  syncPrescriptionBilling,
};
