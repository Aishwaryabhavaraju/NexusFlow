const path = require("path");
require("dotenv").config({ path: path.resolve(__dirname, "../.env") });

const BASE_URL =
  process.env.LOAD_TEST_URL || "http://localhost:5000";

const ENDPOINT = BASE_URL.endsWith("/api/telemetry/bulk")
  ? BASE_URL
  : `${BASE_URL.replace(/\/+$/, "")}/api/telemetry/bulk`;

const DURATION_SECONDS = Number(
  process.env.LOAD_DURATION || 30
);

const CONCURRENCY = Number(
  process.env.LOAD_CONCURRENCY || 50
);

const BATCH_SIZE = Number(
  process.env.LOAD_BATCH_SIZE || 100
);

const TARGET_WRITES_PER_SECOND = 5000;

let successfulEvents = 0;
let failedRequests = 0;
let successfulRequests = 0;
let totalLatency = 0;
let latencySamples = 0;

let running = true;

const startTime = Date.now();

function generateBatch(workerId, sequence) {
  const events = [];

  for (let i = 0; i < BATCH_SIZE; i++) {
    events.push({
      deviceId: `TURBINE-${workerId}`,
      metric: "temperature",
      value: 60 + Math.random() * 50,
      timestamp: new Date().toISOString()
    });
  }

  return events;
}

async function worker(workerId) {
  let sequence = 0;

  while (running) {
    const events = generateBatch(workerId, sequence++);
    const requestStart = Date.now();

    try {
      const response = await fetch(ENDPOINT, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ events })
      });

      const latency = Date.now() - requestStart;

      totalLatency += latency;
      latencySamples++;

      if (!response.ok) {
        failedRequests++;

        // Consume response body before continuing
        await response.text();
        continue;
      }

      const result = await response.json();

      successfulRequests++;

      successfulEvents +=
        Number(result.inserted ?? events.length);
    } catch (error) {
      failedRequests++;

      console.error(
        `Worker ${workerId} error:`,
        error.message
      );
    }
  }
}

async function runLoadTest() {
  console.log("\n==================================");
  console.log("   NEXUSFLOW LOAD TEST");
  console.log("==================================");

  console.log(`Endpoint: ${ENDPOINT}`);
  console.log(`Duration: ${DURATION_SECONDS} seconds`);
  console.log(`Concurrent workers: ${CONCURRENCY}`);
  console.log(`Batch size: ${BATCH_SIZE}`);
  console.log(
    `Target: ${TARGET_WRITES_PER_SECOND} events/sec\n`
  );

  const workers = [];

  for (let i = 1; i <= CONCURRENCY; i++) {
    workers.push(worker(i));
  }

  // Stop after the configured test duration
  await new Promise((resolve) => {
    setTimeout(resolve, DURATION_SECONDS * 1000);
  });

  running = false;

  await Promise.all(workers);

  const elapsedSeconds =
    (Date.now() - startTime) / 1000;

  const throughput =
    successfulEvents / elapsedSeconds;

  const averageLatency =
    latencySamples > 0
      ? totalLatency / latencySamples
      : 0;

  console.log("\n==================================");
  console.log("       LOAD TEST RESULTS");
  console.log("==================================");

  console.log(
    `Total successful events : ${successfulEvents}`
  );

  console.log(
    `Successful requests     : ${successfulRequests}`
  );

  console.log(
    `Failed requests         : ${failedRequests}`
  );

  console.log(
    `Average request latency : ${averageLatency.toFixed(2)} ms`
  );

  console.log(
    `Actual throughput       : ${throughput.toFixed(2)} events/sec`
  );

  console.log(
    `Target throughput       : ${TARGET_WRITES_PER_SECOND} events/sec`
  );

  console.log(
    `Target achieved         : ${
      throughput >= TARGET_WRITES_PER_SECOND
        ? "YES"
        : "NO"
    }`
  );

  console.log("==================================\n");
}

runLoadTest();
