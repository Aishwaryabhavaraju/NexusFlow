const {
  publishTelemetry,
  telemetryStream$
} = require("../services/telemetryStream.service");

const TOTAL_EVENTS = 100000;

const runBenchmark = () => {
  let processed = 0;

  const subscription = telemetryStream$.subscribe(() => {
    processed++;
  });

  const start = process.hrtime.bigint();

  for (let i = 0; i < TOTAL_EVENTS; i++) {
    publishTelemetry({
      deviceId: "TURBINE-001",
      metric: "temperature",
      value: 60 + (i % 50),
      timestamp: new Date()
    });
  }

  const end = process.hrtime.bigint();

  subscription.unsubscribe();

  const durationMs =
    Number(end - start) / 1_000_000;

  const eventsPerSecond =
    (processed / durationMs) * 1000;

  console.log("\n========== PERFORMANCE TEST ==========");

  console.log("Total events:", TOTAL_EVENTS);

  console.log("Processed events:", processed);

  console.log(
    "Execution time:",
    durationMs.toFixed(2),
    "ms"
  );

  console.log(
    "Throughput:",
    Math.round(eventsPerSecond),
    "events/second"
  );

  console.log("======================================");

  if (processed !== TOTAL_EVENTS) {
    throw new Error("Not all events were processed");
  }

  console.log("PASS: All telemetry events processed");
};

runBenchmark();
