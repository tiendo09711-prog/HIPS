const express = require("express");
const { login, me, logout } = require("../controllers/auth.controller");
const { authRequired } = require("../middlewares/authRequired");

const router = express.Router();

router.post("/login", login);
router.get("/me", authRequired, me);
router.post("/logout", logout);

module.exports = router;