const { Notification } = require("../models/Notification");

const NOTIFICATION_CHANNEL = {
  IN_APP: "IN_APP",
  SMS: "SMS",
  EMAIL: "EMAIL",
};

const NOTIFICATION_TYPE = {
  APPOINTMENT_BOOKED: "APPOINTMENT_BOOKED",
  APPOINTMENT_REMINDER: "APPOINTMENT_REMINDER",
  APPOINTMENT_CANCELLED: "APPOINTMENT_CANCELLED",
  APPOINTMENT_CHANGED: "APPOINTMENT_CHANGED",
  LAB_RESULT_READY: "LAB_RESULT_READY",
  PRESCRIPTION_READY: "PRESCRIPTION_READY",
  PRESCRIPTION_NOT_PURCHASED: "PRESCRIPTION_NOT_PURCHASED",
  PRESCRIPTION_VOIDED: "PRESCRIPTION_VOIDED",
  PAYMENT_COLLECTED: "PAYMENT_COLLECTED",
};

function trimText(value) {
  return String(value || "").trim();
}

function formatMoney(value, currency = "VND") {
  try {
    return new Intl.NumberFormat("vi-VN", {
      style: "currency",
      currency,
      maximumFractionDigits: 0,
    }).format(Number(value || 0));
  } catch {
    return `${Number(value || 0)} ${currency}`;
  }
}

function summarizeBillingItems(items = [], currency = "VND") {
  return (items || [])
    .filter((item) => String(item?.status || "").toUpperCase() !== "VOID")
    .map((item) => `${trimText(item.title) || "Chi phí"}: ${formatMoney(item.amount, currency)}`)
    .join(" | ");
}

function normalizePatientContact(patient = {}) {
  return {
    _id: patient?._id || patient?.id || patient,
    fullName: trimText(patient?.fullName) || "Bệnh nhân",
    phone: trimText(patient?.phone),
    email: trimText(patient?.email).toLowerCase(),
  };
}

function getScheduleDate(schedule, appointment = {}) {
  return trimText(schedule?.date || appointment?.date);
}

function formatAppointmentWindow(schedule, appointment = {}) {
  const dateText = getScheduleDate(schedule, appointment);
  const startTime = trimText(appointment?.slot?.startTime);
  const endTime = trimText(appointment?.slot?.endTime);
  return [dateText, startTime && endTime ? `${startTime}-${endTime}` : ""].filter(Boolean).join(" ");
}

function formatAppointmentLocation({ appointment = {}, department = null, staff = null } = {}) {
  const parts = [];
  if (department?.name) parts.push(department.name);
  if (staff?.fullName) parts.push(`BS ${staff.fullName}`);
  if (appointment?.bookingCode) parts.push(`mã ${appointment.bookingCode}`);
  return parts.join(" | ");
}

function buildReminderSchedule(dateOnly) {
  if (!dateOnly) return null;
  const reminderAt = new Date(`${dateOnly}T08:00:00`);
  if (Number.isNaN(reminderAt.getTime())) return null;
  reminderAt.setDate(reminderAt.getDate() - 1);
  return reminderAt;
}

function getAppointmentReminderKey(appointment, schedule) {
  const dateText = getScheduleDate(schedule, appointment);
  return [
    "appointment-reminder",
    String(appointment?._id || ""),
    dateText,
    trimText(appointment?.slot?.startTime),
    trimText(appointment?.slot?.endTime),
  ].join(":");
}

function buildDeliveries(patient, channels) {
  const contact = normalizePatientContact(patient);
  return channels.map((channel) => {
    if (channel === NOTIFICATION_CHANNEL.IN_APP) {
      return {
        channel,
        target: "patient-portal",
        status: "PENDING",
      };
    }

    if (channel === NOTIFICATION_CHANNEL.SMS) {
      return {
        channel,
        target: contact.phone,
        status: "PENDING",
      };
    }

    return {
      channel,
      target: contact.email,
      status: "PENDING",
    };
  });
}

function recalculateNotificationStatus(notification, now = new Date()) {
  const scheduledAt = notification.scheduledFor ? new Date(notification.scheduledFor) : now;

  if (notification.status === "CANCELLED") {
    notification.deliveredAt = null;
    notification.updatedAt = now;
    return notification;
  }

  let hasPending = false;
  let sentCount = 0;
  let skippedCount = 0;

  notification.deliveries = (notification.deliveries || []).map((delivery) => {
    if (delivery.status === "CANCELLED") return delivery;
    if (delivery.status === "SENT") {
      sentCount += 1;
      return delivery;
    }
    if (delivery.status === "SKIPPED") {
      skippedCount += 1;
      return delivery;
    }

    if (scheduledAt.getTime() > now.getTime()) {
      hasPending = true;
      return delivery;
    }

    delivery.attemptedAt = now;
    if (delivery.channel === NOTIFICATION_CHANNEL.IN_APP) {
      delivery.status = "SENT";
      delivery.deliveredAt = now;
      delivery.note = "Visible in patient portal";
      sentCount += 1;
      return delivery;
    }

    if (!delivery.target) {
      delivery.status = "SKIPPED";
      delivery.deliveredAt = null;
      delivery.note = delivery.channel === NOTIFICATION_CHANNEL.SMS ? "Missing phone number" : "Missing email";
      skippedCount += 1;
      return delivery;
    }

    delivery.status = "SENT";
    delivery.deliveredAt = now;
    delivery.note = "Mock delivery completed";
    sentCount += 1;
    return delivery;
  });

  notification.updatedAt = now;
  if (hasPending) {
    notification.status = "PENDING";
    notification.deliveredAt = null;
    return notification;
  }

  if (sentCount > 0 && skippedCount > 0) {
    notification.status = "PARTIAL";
    notification.deliveredAt = now;
    return notification;
  }

  if (sentCount > 0) {
    notification.status = "SENT";
    notification.deliveredAt = now;
    return notification;
  }

  notification.status = "SKIPPED";
  notification.deliveredAt = null;
  return notification;
}

async function createNotificationOnce({
  tenantId,
  patient,
  type,
  title,
  message,
  eventKey,
  scheduledFor = new Date(),
  appointmentId = null,
  labResultId = null,
  prescriptionId = null,
  metadata = null,
  channels = [NOTIFICATION_CHANNEL.IN_APP, NOTIFICATION_CHANNEL.SMS, NOTIFICATION_CHANNEL.EMAIL],
}) {
  const contact = normalizePatientContact(patient);
  const existing = await Notification.findOne({ tenantId, eventKey });
  if (existing) return existing;

  const item = new Notification({
    tenantId,
    patientId: contact._id,
    appointmentId,
    labResultId,
    prescriptionId,
    type,
    title,
    message,
    eventKey,
    scheduledFor,
    deliveries: buildDeliveries(contact, channels),
    metadata,
  });

  recalculateNotificationStatus(item);

  try {
    await item.save();
    return item;
  } catch (error) {
    if (error?.code === 11000) {
      return Notification.findOne({ tenantId, eventKey });
    }
    throw error;
  }
}

async function cancelPendingAppointmentReminders({ tenantId, appointmentId, note = "Appointment updated" }) {
  const items = await Notification.find({
    tenantId,
    appointmentId,
    type: NOTIFICATION_TYPE.APPOINTMENT_REMINDER,
    status: "PENDING",
  });

  if (!items.length) return;

  const now = new Date();
  for (const item of items) {
    item.status = "CANCELLED";
    item.updatedAt = now;
    item.deliveredAt = null;
    item.deliveries = (item.deliveries || []).map((delivery) => ({
      ...delivery,
      status: delivery.status === "SENT" ? "SENT" : "CANCELLED",
      deliveredAt: delivery.status === "SENT" ? delivery.deliveredAt : null,
      attemptedAt: delivery.status === "SENT" ? delivery.attemptedAt : now,
      note,
    }));
    await item.save();
  }
}

async function ensureAppointmentReminder({ tenantId, patient, appointment, schedule, department, staff }) {
  const scheduleDate = getScheduleDate(schedule, appointment);
  const reminderAt = buildReminderSchedule(scheduleDate);
  if (!reminderAt) return null;

  return createNotificationOnce({
    tenantId,
    patient,
    appointmentId: appointment._id,
    type: NOTIFICATION_TYPE.APPOINTMENT_REMINDER,
    title: "Nhắc lịch khám",
    message: [
      `Bạn có lịch hẹn vào ${formatAppointmentWindow(schedule, appointment)}.`,
      formatAppointmentLocation({ appointment, department, staff }),
    ]
      .filter(Boolean)
      .join(" "),
    eventKey: getAppointmentReminderKey(appointment, schedule),
    scheduledFor: reminderAt,
    metadata: {
      bookingCode: appointment?.bookingCode || "",
      scheduleDate,
      slot: appointment?.slot || null,
    },
  });
}

async function createAppointmentBookedNotifications({
  tenantId,
  patient,
  appointment,
  schedule,
  department = null,
  staff = null,
}) {
  await createNotificationOnce({
    tenantId,
    patient,
    appointmentId: appointment._id,
    type: NOTIFICATION_TYPE.APPOINTMENT_BOOKED,
    title: "Xác nhận đặt lịch",
    message: [
      `Lịch hẹn đã được tiếp nhận cho ${formatAppointmentWindow(schedule, appointment)}.`,
      formatAppointmentLocation({ appointment, department, staff }),
    ]
      .filter(Boolean)
      .join(" "),
    eventKey: `appointment-booked:${appointment._id}`,
    metadata: {
      bookingCode: appointment?.bookingCode || "",
      scheduleDate: getScheduleDate(schedule, appointment),
      slot: appointment?.slot || null,
    },
  });

  await ensureAppointmentReminder({
    tenantId,
    patient,
    appointment,
    schedule,
    department,
    staff,
  });
}

async function createAppointmentCancelledNotification({
  tenantId,
  patient,
  appointment,
  schedule,
  department = null,
  staff = null,
  actorLabel = "Hệ thống",
}) {
  await cancelPendingAppointmentReminders({
    tenantId,
    appointmentId: appointment._id,
    note: "Appointment cancelled",
  });

  return createNotificationOnce({
    tenantId,
    patient,
    appointmentId: appointment._id,
    type: NOTIFICATION_TYPE.APPOINTMENT_CANCELLED,
    title: "Lịch hẹn đã bị hủy",
    message: [
      `Lịch hẹn ${appointment?.bookingCode ? `mã ${appointment.bookingCode} ` : ""}đã bị hủy.`,
      `Người thực hiện: ${actorLabel}.`,
      formatAppointmentWindow(schedule, appointment) ? `Khung hẹn: ${formatAppointmentWindow(schedule, appointment)}.` : "",
      formatAppointmentLocation({ appointment, department, staff }),
    ]
      .filter(Boolean)
      .join(" "),
    eventKey: `appointment-cancelled:${appointment._id}`,
    metadata: {
      bookingCode: appointment?.bookingCode || "",
      scheduleDate: getScheduleDate(schedule, appointment),
      slot: appointment?.slot || null,
      actorLabel,
    },
  });
}

async function createAppointmentScheduleChangedNotifications({
  tenantId,
  appointments = [],
  beforeSchedule = null,
  afterSchedule = null,
}) {
  const affectedAppointments = Array.isArray(appointments) ? appointments : [];
  if (!affectedAppointments.length) return;

  for (const appointment of affectedAppointments) {
    const patient = appointment?.patientId;
    if (!patient?._id) continue;

    await cancelPendingAppointmentReminders({
      tenantId,
      appointmentId: appointment._id,
      note: "Reminder replaced by updated appointment schedule",
    });

    const oldWindow = formatAppointmentWindow(beforeSchedule, appointment);
    const newWindow = formatAppointmentWindow(afterSchedule, appointment);

    await createNotificationOnce({
      tenantId,
      patient,
      appointmentId: appointment._id,
      type: NOTIFICATION_TYPE.APPOINTMENT_CHANGED,
      title: "Lịch hẹn đã thay đổi",
      message: [
        oldWindow ? `Lịch cũ: ${oldWindow}.` : "",
        newWindow ? `Lịch mới: ${newWindow}.` : "",
        appointment?.bookingCode ? `Mã đặt lịch: ${appointment.bookingCode}.` : "",
      ]
        .filter(Boolean)
        .join(" "),
      eventKey: [
        "appointment-changed",
        String(appointment._id || ""),
        trimText(afterSchedule?.date),
        trimText(appointment?.slot?.startTime),
        trimText(appointment?.slot?.endTime),
      ].join(":"),
      metadata: {
        bookingCode: appointment?.bookingCode || "",
        previousDate: trimText(beforeSchedule?.date),
        nextDate: trimText(afterSchedule?.date),
        slot: appointment?.slot || null,
      },
    });

    await ensureAppointmentReminder({
      tenantId,
      patient,
      appointment,
      schedule: afterSchedule,
      department: appointment?.departmentId || null,
      staff: appointment?.staffId || null,
    });
  }
}

async function createLabResultReadyNotification({
  tenantId,
  patient,
  lab,
  appointment = null,
  schedule = null,
}) {
  return createNotificationOnce({
    tenantId,
    patient,
    appointmentId: appointment?._id || lab?.appointmentId || null,
    labResultId: lab?._id || null,
    type: NOTIFICATION_TYPE.LAB_RESULT_READY,
    title: "Kết quả xét nghiệm đã sẵn sàng",
    message: [
      lab?.orderName || lab?.testGroup ? `Phiếu xét nghiệm: ${lab.orderName || lab.testGroup}.` : "",
      formatAppointmentWindow(schedule, appointment || lab) ? `Lịch liên quan: ${formatAppointmentWindow(schedule, appointment || lab)}.` : "",
      lab?.summary ? `Tóm tắt: ${lab.summary}.` : "",
    ]
      .filter(Boolean)
      .join(" "),
    eventKey: `lab-ready:${lab?._id}`,
    metadata: {
      appointmentId: appointment?._id || lab?.appointmentId || null,
      resultAt: lab?.resultAt || lab?.verifiedAt || lab?.finalizedAt || null,
      status: lab?.status || "",
    },
  });
}

async function createPrescriptionReadyNotification({
  tenantId,
  patient,
  prescription,
  appointment = null,
  schedule = null,
}) {
  return createNotificationOnce({
    tenantId,
    patient,
    appointmentId: appointment?._id || null,
    prescriptionId: prescription?._id || null,
    type: NOTIFICATION_TYPE.PRESCRIPTION_READY,
    title: "Đơn thuốc đã sẵn sàng",
    message: [
      `Đơn thuốc đã được cấp phát cho bệnh nhân ${normalizePatientContact(patient).fullName}.`,
      formatAppointmentWindow(schedule, appointment || {}) ? `Lịch liên quan: ${formatAppointmentWindow(schedule, appointment || {})}.` : "",
      prescription?.instructionNote ? `Hướng dẫn: ${prescription.instructionNote}.` : "",
    ]
      .filter(Boolean)
      .join(" "),
    eventKey: `prescription-ready:${prescription?._id}`,
    metadata: {
      appointmentId: appointment?._id || null,
      dispensedAt: prescription?.dispensedAt || null,
      dispensingStatus: prescription?.dispensingStatus || "",
    },
  });
}

async function createPrescriptionNotPurchasedNotification({
  tenantId,
  patient,
  prescription,
  appointment = null,
  schedule = null,
  reason = "",
}) {
  return createNotificationOnce({
    tenantId,
    patient,
    appointmentId: appointment?._id || null,
    prescriptionId: prescription?._id || null,
    type: NOTIFICATION_TYPE.PRESCRIPTION_NOT_PURCHASED,
    title: "Đơn thuốc chưa được nhận",
    message: [
      "Nhà thuốc đã ghi nhận bạn chưa đến nhận thuốc theo đơn đã kê.",
      formatAppointmentWindow(schedule, appointment || {}) ? `Lịch liên quan: ${formatAppointmentWindow(schedule, appointment || {})}.` : "",
      reason ? `Lý do: ${reason}.` : "",
    ]
      .filter(Boolean)
      .join(" "),
    eventKey: `prescription-not-purchased:${prescription?._id}:${trimText(reason)}`,
    metadata: {
      appointmentId: appointment?._id || null,
      reason: trimText(reason),
      dispensingStatus: prescription?.pharmacyFulfillmentStatus || prescription?.dispensingStatus || "",
    },
  });
}

async function createPrescriptionVoidedNotification({
  tenantId,
  patient,
  prescription,
  appointment = null,
  schedule = null,
  reason = "",
}) {
  return createNotificationOnce({
    tenantId,
    patient,
    appointmentId: appointment?._id || null,
    prescriptionId: prescription?._id || null,
    type: NOTIFICATION_TYPE.PRESCRIPTION_VOIDED,
    title: "Đơn thuốc bị vô hiệu",
    message: [
      "Nhà thuốc chưa thể xử lý đơn thuốc của bạn và đã chuyển sang trạng thái vô hiệu.",
      formatAppointmentWindow(schedule, appointment || {}) ? `Lịch liên quan: ${formatAppointmentWindow(schedule, appointment || {})}.` : "",
      reason ? `Lý do: ${reason}.` : "",
    ]
      .filter(Boolean)
      .join(" "),
    eventKey: `prescription-voided:${prescription?._id}:${trimText(reason)}`,
    metadata: {
      appointmentId: appointment?._id || null,
      reason: trimText(reason),
      dispensingStatus: prescription?.pharmacyFulfillmentStatus || prescription?.dispensingStatus || "",
    },
  });
}

async function createPaymentCollectedNotification({
  tenantId,
  patient,
  invoice,
  appointment = null,
  schedule = null,
}) {
  const paymentSummary = invoice?.paymentSummary || {};
  const chargeSummary = invoice?.chargeSummary || {};
  const currency = invoice?.currency || "VND";
  const breakdown = summarizeBillingItems(invoice?.billingItems || [], currency);

  return createNotificationOnce({
    tenantId,
    patient,
    appointmentId: appointment?._id || invoice?.appointmentId || null,
    type: NOTIFICATION_TYPE.PAYMENT_COLLECTED,
    title: "Thanh toán hóa đơn thành công",
    message: [
      invoice?.invoiceNumber ? `Hóa đơn ${invoice.invoiceNumber} đã được thanh toán.` : "Hóa đơn của bạn đã được thanh toán thành công.",
      `Tổng chi phí: ${formatMoney(chargeSummary.totalAmount, currency)}.`,
      `Đặt cọc: ${formatMoney(paymentSummary.depositPaid, currency)}.`,
      `Tiền khám: ${formatMoney(chargeSummary.examAmount, currency)}.`,
      `Tiền thuốc: ${formatMoney(chargeSummary.medicationAmount, currency)}.`,
      chargeSummary.labAmount ? `Xét nghiệm: ${formatMoney(chargeSummary.labAmount, currency)}.` : "",
      chargeSummary.otherAmount ? `Khoản khác: ${formatMoney(chargeSummary.otherAmount, currency)}.` : "",
      `Thu ngân đã thu: ${formatMoney(paymentSummary.finalPaid, currency)}.`,
      breakdown ? `Chi tiết: ${breakdown}.` : "",
      formatAppointmentWindow(schedule, appointment || {}) ? `Lịch liên quan: ${formatAppointmentWindow(schedule, appointment || {})}.` : "",
    ]
      .filter(Boolean)
      .join(" "),
    eventKey: `payment-collected:${invoice?._id}:${invoice?.lastPaymentAt || invoice?.updatedAt || ""}`,
    metadata: {
      invoiceId: invoice?._id || null,
      invoiceNumber: invoice?.invoiceNumber || "",
      totalAmount: Number(chargeSummary.totalAmount || 0),
      depositPaid: Number(paymentSummary.depositPaid || 0),
      finalPaid: Number(paymentSummary.finalPaid || 0),
      medicationAmount: Number(chargeSummary.medicationAmount || 0),
      labAmount: Number(chargeSummary.labAmount || 0),
      otherAmount: Number(chargeSummary.otherAmount || 0),
      outstanding: Number(paymentSummary.amountOutstanding || 0),
    },
  });
}

async function processDueNotifications({ tenantId, patientId = null, limit = 100 } = {}) {
  if (!tenantId) return [];

  const now = new Date();
  const filter = {
    tenantId,
    status: "PENDING",
    scheduledFor: { $lte: now },
  };

  if (patientId) {
    filter.patientId = patientId;
  }

  const items = await Notification.find(filter)
    .sort({ scheduledFor: 1, createdAt: 1 })
    .limit(Math.max(Number(limit) || 0, 1));

  for (const item of items) {
    recalculateNotificationStatus(item, now);
    await item.save();
  }

  return items;
}

module.exports = {
  NOTIFICATION_CHANNEL,
  NOTIFICATION_TYPE,
  Notification,
  buildReminderSchedule,
  cancelPendingAppointmentReminders,
  createAppointmentBookedNotifications,
  createAppointmentCancelledNotification,
  createAppointmentScheduleChangedNotifications,
  createLabResultReadyNotification,
  createPaymentCollectedNotification,
  createPrescriptionNotPurchasedNotification,
  createPrescriptionReadyNotification,
  createPrescriptionVoidedNotification,
  formatAppointmentWindow,
  processDueNotifications,
  recalculateNotificationStatus,
};
