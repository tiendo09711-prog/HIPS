const express = require("express");
const {
  login,
  me,
  logout,
  register,
  requestOtp,
  verifyOtp,
} = require("../controllers/auth.controller");
const { authRequired } = require("../middlewares/authRequired");

const router = express.Router();

router.post("/login", login);
router.post("/register", register);
router.post("/otp/request", requestOtp);
router.post("/otp/verify", verifyOtp);
router.get("/me", authRequired, me);
router.post("/logout", logout);

module.exports = router;
