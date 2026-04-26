function padNumber(value, length) {
  return String(Number(value) || 0).padStart(length, "0");
}

function formatCodeDate(date = new Date()) {
  const current = date instanceof Date ? date : new Date(date);
  return [
    padNumber(current.getDate(), 2),
    padNumber(current.getMonth() + 1, 2),
    String(current.getFullYear()),
  ].join("");
}

function escapeRegex(value) {
  return String(value || "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function toCodeRegex(prefix, padLength) {
  const safePrefix = escapeRegex(prefix);
  return new RegExp(`^${safePrefix}(\\d{${padLength}})$`, "i");
}

async function findNextCodeSequence({
  Model,
  tenantId,
  fieldName,
  prefix,
  padLength,
  extraFilter = {},
}) {
  const regex = toCodeRegex(prefix, padLength);
  const items = await Model.find({
    tenantId,
    ...extraFilter,
    [fieldName]: { $regex: regex },
  })
    .select(fieldName)
    .lean();

  const maxSequence = items.reduce((currentMax, item) => {
    const matched = String(item?.[fieldName] || "").trim().toUpperCase().match(regex);
    return Math.max(currentMax, Number(matched?.[1] || 0));
  }, 0);

  return maxSequence + 1;
}

module.exports = {
  findNextCodeSequence,
  formatCodeDate,
  padNumber,
};
