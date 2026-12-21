const express = require("express");
const router = express.Router();
const {
  ingestSingle,
  ingestBulk,
  getTelemetry,
  getTelemetryStats,
  generateMockTelemetry
} = require("../controllers/telemetry.controller");
const { protect, authorize } = require("../middleware/auth.middleware");
const { ROLES } = require("../constants/rbac.constants");

// Control-plane telemetry queries (Viewer / Operator / Admin)
router.get("/stats", protect, authorize(ROLES.VIEWER, ROLES.OPERATOR, ROLES.ADMIN), getTelemetryStats);
router.get("/", protect, authorize(ROLES.VIEWER, ROLES.OPERATOR, ROLES.ADMIN), getTelemetry);

// Interactive telemetry simulation (Operator / Admin)
router.post("/mock", protect, authorize(ROLES.OPERATOR, ROLES.ADMIN), generateMockTelemetry);

// Device / Gateway telemetry ingestion (supports M2M ingestion & benchmarking)
router.post("/bulk", ingestBulk);
router.post("/", ingestSingle);

module.exports = router;
