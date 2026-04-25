function health(req, res) {
  res.json({
    ok: true,
    service: "hips-server",
    time: new Date().toISOString(),
  });
}

module.exports = { health };
