const { Subject } = require("rxjs");
const { map, tap } = require("rxjs/operators");
const { broadcast } = require("./socket.service");
const AppError = require("../utils/AppError");

// Shared telemetry stream.
const telemetrySubject = new Subject();

const telemetryStream$ =
  telemetrySubject.asObservable();

// Validate a telemetry event.
const validateTelemetry = (event) => {
  if (!event || typeof event !== "object") {
    throw new AppError("Telemetry event must be an object", 400);
  }

  if (
    typeof event.deviceId !== "string" ||
    !event.deviceId.trim()
  ) {
    throw new AppError("Valid deviceId is required", 400);
  }

  if (
    typeof event.metric !== "string" ||
    !event.metric.trim()
  ) {
    throw new AppError("Valid metric is required", 400);
  }

  if (
    typeof event.value !== "number" ||
    !Number.isFinite(event.value)
  ) {
    throw new AppError("Telemetry value must be finite", 400);
  }

  const timestamp = event.timestamp
    ? new Date(event.timestamp)
    : new Date();

  if (Number.isNaN(timestamp.getTime())) {
    throw new AppError("Invalid telemetry timestamp", 400);
  }

  return {
    deviceId: event.deviceId.trim(),
    metric: event.metric.trim(),
    value: event.value,
    timestamp
  };
};

// Publish one telemetry event (or expand measurements map if supplied).
const publishTelemetry = (input) => {
  if (
    input &&
    typeof input === "object" &&
    input.measurements &&
    typeof input.measurements === "object" &&
    !Array.isArray(input.measurements) &&
    typeof input.metric !== "string"
  ) {
    const events = [];

    for (const [metric, value] of Object.entries(input.measurements)) {
      if (!metric.trim()) continue;
      if (typeof value !== "number" || !Number.isFinite(value)) continue;

      events.push(
        validateTelemetry({
          deviceId: input.deviceId,
          metric,
          value,
          timestamp: input.timestamp
        })
      );
    }

    if (events.length === 0) {
      throw new AppError("No valid telemetry measurements provided", 400);
    }

    for (const event of events) {
      telemetrySubject.next(event);
      broadcast("telemetry:update", {
        ...event,
        receivedAt: new Date()
      });
    }

    return events;
  }

  const event = validateTelemetry(input);

  telemetrySubject.next(event);

  broadcast("telemetry:update", {
    ...event,
    receivedAt: new Date()
  });

  return event;
};

// Publish multiple telemetry events.
const publishTelemetryBatch = (inputs) => {
  if (!Array.isArray(inputs) || inputs.length === 0) {
    throw new AppError("Telemetry batch must not be empty", 400);
  }

  const events = inputs.map(validateTelemetry);

  // Validate the entire batch before publishing.
  for (const event of events) {
    telemetrySubject.next(event);
  }

  // Broadcast one batch instead of many individual messages.
  broadcast("telemetry:batch", {
    count: events.length,
    events,
    receivedAt: new Date()
  });

  return events;
};

// Processed stream retained for streamProcessor compatibility.
const processedTelemetry$ = telemetryStream$.pipe(
  map((event) => ({
    ...event,
    measurements: {
      [event.metric]: event.value
    }
  })),
  tap((event) => {
    console.log("Telemetry published:", event);
  })
);

module.exports = {
  telemetryStream$,
  processedTelemetry$,
  telemetrySubject,
  publishTelemetry,
  publishTelemetryBatch,
  validateTelemetry
};
