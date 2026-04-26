const express = require("express");
const healthRoutes = require("./health.routes");
const authRoutes = require("./auth.routes");
const publicRoutes = require("./public.routes");
const adminRoutes = require("./admin.routes");
const patientRoutes = require("./patient.routes");
const staffRoutes = require("./staff.routes");
const govRoutes = require("./govPortal.routes");
const chatbotRoutes = require("./chatbot.routes");

const router = express.Router();

router.use("/health", healthRoutes);
router.use("/auth", authRoutes);
router.use("/public", publicRoutes);
router.use("/admin", adminRoutes);
router.use("/patient", patientRoutes);
router.use("/staff", staffRoutes);
router.use("/gov", govRoutes);
router.use("/chatbot", chatbotRoutes);

module.exports = router;
