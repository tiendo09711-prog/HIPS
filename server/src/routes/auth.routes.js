const express = require("express");
const { login, me } = require("../controllers/auth.controller");
const { authRequired } = require("../middlewares/authRequired");

const router = express.Router();

// SSO via JWT
router.post("/login", login);
router.get("/me", authRequired, me);

module.exports = router;
