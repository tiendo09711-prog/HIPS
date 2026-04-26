const { getDbStatus } = require("../config/db");

function health(req, res) {
  res.json({
    ok: true,
    service: "hips-server",
    db: getDbStatus(),
    time: new Date().toISOString(),
  });
}

module.exports = { health };
