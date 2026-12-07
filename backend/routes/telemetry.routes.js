const express = require("express");

const router = express.Router();

const {
  ingestTelemetry,
  ingestTelemetryBulk,
  getTelemetry
} = require("../controllers/telemetry.controller");

// Bulk telemetry ingestion
router.post("/bulk", ingestTelemetryBulk);

// Single telemetry ingestion and query
router.post("/", ingestTelemetry);
router.get("/", getTelemetry);

module.exports = router;
