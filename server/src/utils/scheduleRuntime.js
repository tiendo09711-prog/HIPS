function padNumber(value) {
  return String(value).padStart(2, "0");
}

function formatDateKey(date) {
  return `${date.getFullYear()}-${padNumber(date.getMonth() + 1)}-${padNumber(date.getDate())}`;
}

function getCurrentMonthStartKey(now = new Date()) {
  return `${now.getFullYear()}-${padNumber(now.getMonth() + 1)}-01`;
}

function buildScheduleDateTime(dateValue, timeValue = "00:00") {
  const date = String(dateValue || "").trim();
  const time = String(timeValue || "").trim();
  if (!date || !time) return null;

  const parsed = new Date(`${date}T${time}:00`);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed;
}

function getScheduleFutureSlots(schedule, now = new Date()) {
  const slots = Array.isArray(schedule?.slots) ? schedule.slots : [];

  return slots.filter((slot) => {
    const endAt = buildScheduleDateTime(schedule?.date, slot?.endTime);
    if (!endAt) return false;
    return endAt.getTime() > now.getTime();
  });
}

function getEffectiveScheduleStatus(schedule, now = new Date()) {
  const baseStatus = String(schedule?.status || "").trim().toUpperCase();
  if (baseStatus !== "OPEN") return "CLOSED";
  return getScheduleFutureSlots(schedule, now).length > 0 ? "OPEN" : "CLOSED";
}

function isScheduleFromPreviousMonth(schedule, now = new Date()) {
  const currentMonthStartKey = getCurrentMonthStartKey(now);
  return String(schedule?.date || "") < currentMonthStartKey;
}

function isScheduleEffectiveOpen(schedule, now = new Date()) {
  return getEffectiveScheduleStatus(schedule, now) === "OPEN";
}

function decorateScheduleWithRuntime(schedule, now = new Date(), options = {}) {
  const futureSlotsOnly = options.futureSlotsOnly === true;
  const futureSlots = getScheduleFutureSlots(schedule, now);

  return {
    ...schedule,
    status: getEffectiveScheduleStatus(schedule, now),
    runtimeStatus: getEffectiveScheduleStatus(schedule, now),
    baseStatus: String(schedule?.status || "").trim().toUpperCase() || "OPEN",
    slots: futureSlotsOnly ? futureSlots : Array.isArray(schedule?.slots) ? schedule.slots : [],
    hasExpired: futureSlots.length === 0,
    monthKey: String(schedule?.date || "").slice(0, 7) || "",
    isCurrentMonth: String(schedule?.date || "").startsWith(getCurrentMonthStartKey(now).slice(0, 7)),
    isToday: String(schedule?.date || "") === formatDateKey(now),
  };
}

module.exports = {
  buildScheduleDateTime,
  decorateScheduleWithRuntime,
  formatDateKey,
  getCurrentMonthStartKey,
  getEffectiveScheduleStatus,
  getScheduleFutureSlots,
  isScheduleEffectiveOpen,
  isScheduleFromPreviousMonth,
};
