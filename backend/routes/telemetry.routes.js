const express = require("express");

const router = express.Router();

const {
  ingestTelemetry,
  ingestTelemetryBatch,
  getTelemetry
} = require("../controllers/telemetry.controller");

router.post("/", ingestTelemetry);
router.post("/bulk", ingestTelemetryBatch);
router.get("/", getTelemetry);

module.exports = router;
