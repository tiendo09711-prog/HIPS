const express = require("express");
const { login, me, logout, register } = require("../controllers/auth.controller");
const { authRequired } = require("../middlewares/authRequired");

const router = express.Router();

router.post("/login", login);
router.post("/register", register);
router.get("/me", authRequired, me);
router.post("/logout", logout);

module.exports = router;
