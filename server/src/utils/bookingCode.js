function makeBookingCode(prefix = "BK") {
  const ts = Date.now().toString(36).toUpperCase();
  const rnd = Math.random().toString(36).slice(2, 7).toUpperCase();
  return `${prefix}${ts}${rnd}`;
}

module.exports = { makeBookingCode };
