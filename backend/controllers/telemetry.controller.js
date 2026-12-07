const Telemetry = require("../models/telemetry.model");
const asyncHandler = require("../utils/asyncHandler");
const AppError = require("../utils/AppError");
const telemetryStream = require("../services/telemetryStream.service");

const {
  publishTelemetry,
  publishTelemetryBatch,
  validateTelemetry
} = telemetryStream;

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
const ingestTelemetryBulk = async (req, res, next) => {
  try {
    const events =
      req.body?.events ||
      req.body?.readings ||
      (Array.isArray(req.body) ? req.body : null);

    if (!Array.isArray(events) || events.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Events must be a non-empty array"
      });
    }

    // Prevent excessively large requests
    const MAX_BATCH_SIZE = 500;

    if (events.length > MAX_BATCH_SIZE) {
      return res.status(400).json({
        success: false,
        message: `Maximum batch size is ${MAX_BATCH_SIZE}`
      });
    }

    // Validate all events before database insertion
    const documents = [];

    for (const event of events) {
      if (
        !event ||
        typeof event.deviceId !== "string" ||
        !event.deviceId.trim() ||
        typeof event.metric !== "string" ||
        !event.metric.trim() ||
        typeof event.value === "boolean" ||
        !Number.isFinite(Number(event.value))
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid telemetry event",
          invalidEvent: event
        });
      }

      const timestamp = event.timestamp
        ? new Date(event.timestamp)
        : new Date();

      if (Number.isNaN(timestamp.getTime())) {
        return res.status(400).json({
          success: false,
          message: "Invalid telemetry event",
          invalidEvent: event
        });
      }

      documents.push({
        deviceId: event.deviceId.trim(),
        metric: event.metric.trim(),
        value: Number(event.value),
        timestamp
      });
    }

    // Insert the complete batch into MongoDB
    const savedEvents = await Telemetry.insertMany(documents, {
      ordered: false
    });

    const plainEvents = savedEvents.map((doc) =>
      typeof doc.toObject === "function" ? doc.toObject() : doc
    );

    // Publish saved events to the RxJS pipeline
    if (typeof publishTelemetryBatch === "function") {
      publishTelemetryBatch(plainEvents);
    } else {
      plainEvents.forEach((event) => {
        publishTelemetry(event);
      });
    }

    return res.status(201).json({
      success: true,
      message: "Telemetry batch processed successfully",
      received: events.length,
      inserted: savedEvents.length,
      count: savedEvents.length
    });
  } catch (error) {
    next(error);
  }
};

// POST /api/telemetry/bulk (legacy alias kept for compatibility)
const ingestTelemetryBatch = asyncHandler(async (req, res, next) => {
  return ingestTelemetryBulk(req, res, next);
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
  ingestTelemetryBulk,
  ingestTelemetryBatch,
  getTelemetry
};
