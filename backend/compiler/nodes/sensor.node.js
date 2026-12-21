const { filter, map } = require("rxjs/operators");

const createSensorStream = (node, context = {}) => {
  const { deviceId, metric } = node.data || {};

  if (!deviceId || typeof deviceId !== "string") {
    throw new Error("Sensor requires a valid deviceId");
  }

  if (!metric || typeof metric !== "string") {
    throw new Error("Sensor requires a valid metric");
  }

  const telemetryStream$ = context.telemetryStream$;

  if (!telemetryStream$) {
    throw new Error("Telemetry stream is not available");
  }

  return telemetryStream$.pipe(
    filter(
      (event) =>
        event.deviceId === deviceId &&
        event.metric === metric
    ),
    map((event) => ({
      deviceId: event.deviceId,
      metric: event.metric,
      value: event.value,
      timestamp: event.timestamp
    }))
  );
};

module.exports = createSensorStream;
