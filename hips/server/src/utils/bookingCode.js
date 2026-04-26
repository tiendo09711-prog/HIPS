const { Appointment } = require("../models/Appointment");
const { findNextCodeSequence, formatCodeDate, padNumber } = require("./entityCodes");

async function generateBookingCode(tenantId, currentDate = new Date()) {
  const prefix = `BK${formatCodeDate(currentDate)}`;
  const nextSequence = await findNextCodeSequence({
    Model: Appointment,
    tenantId,
    fieldName: "bookingCode",
    prefix,
    padLength: 4,
  });

  return `${prefix}${padNumber(nextSequence, 4)}`;
}

module.exports = { generateBookingCode };
