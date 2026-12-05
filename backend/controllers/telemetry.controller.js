const Telemetry = require("../models/telemetry.model");
const asyncHandler = require("../utils/asyncHandler");
const AppError = require("../utils/AppError");
const {
  publishTelemetry,
  publishTelemetryBatch,
  validateTelemetry
} = require("../services/telemetryStream.service");

// POST /api/telemetry
const ingestTelemetry = asyncHandler(async (req, res) => {
  const normalized = validateTelemetry(req.body);

  const [saved] = await Telemetry.create([normalized]);

  // Publish only after successful persistence.
  publishTelemetry(saved.toObject());

  return res.status(201).json({
    success: true,
    message: "Telemetry ingested successfully",
    data: saved
  });
});

// POST /api/telemetry/bulk
const ingestTelemetryBatch = asyncHandler(async (req, res) => {
  const events =
    req.body?.events ||
    req.body?.readings ||
    (Array.isArray(req.body) ? req.body : null);

  if (
    !Array.isArray(events) ||
    events.length === 0 ||
    events.length > 1000
  ) {
    throw new AppError(
      "Provide between 1 and 1000 telemetry events",
      400
    );
  }

  // Validate the entire batch first.
  const normalized = events.map(validateTelemetry);

  // One bulk database operation.
  const saved = await Telemetry.insertMany(normalized, {
    ordered: true
  });

  // Publish only after database persistence.
  const published = publishTelemetryBatch(
    saved.map((record) => record.toObject())
  );

  return res.status(201).json({
    success: true,
    message: "Telemetry batch ingested successfully",
    count: published.length
  });
});

// GET /api/telemetry
const getTelemetry = asyncHandler(async (req, res) => {
  const records = await Telemetry.find()
    .sort({ timestamp: -1 })
    .limit(100)
    .lean();

  res.status(200).json({
    success: true,
    data: records
  });
});

module.exports = {
  ingestTelemetry,
  ingestTelemetryBatch,
  getTelemetry
};
