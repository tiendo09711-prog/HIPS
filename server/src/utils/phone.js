function normalizePhone(value) {
  return String(value || "").replace(/\D/g, "");
}

function isValidPhone(value) {
  return /^\d{9,11}$/.test(normalizePhone(value));
}

module.exports = {
  normalizePhone,
  isValidPhone,
};
