const express = require("express");
const {
  login,
  loginInternal,
  loginPatient,
  me,
  logout,
  checkRegistrationAvailability,
  checkUsername,
  register,
  resetPassword,
  requestOtp,
  verifyOtp,
} = require("../controllers/auth.controller");
const { authRequired } = require("../middlewares/authRequired");

const router = express.Router();

router.post("/login", login);
router.post("/patient/login", loginPatient);
router.post("/internal/login", loginInternal);
router.post("/register", register);
router.get("/registration-availability", checkRegistrationAvailability);
router.get("/username-availability", checkUsername);
router.post("/reset-password", resetPassword);
router.post("/otp/request", requestOtp);
router.post("/otp/verify", verifyOtp);
router.get("/me", authRequired, me);
router.post("/logout", logout);

module.exports = router;
