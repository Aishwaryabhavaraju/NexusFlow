const path = require("path");
require("dotenv").config({ path: path.resolve(__dirname, "../.env") });

const mongoose = require("mongoose");
const fs = require("fs");
const { performance } = require("perf_hooks");

const Telemetry = require("../models/telemetry.model");

const RAW_API_URL =
  process.env.LOAD_TEST_URL ||
  "http://localhost:5000/api/telemetry/bulk";

const API_URL = RAW_API_URL.endsWith("/api/telemetry/bulk")
  ? RAW_API_URL
  : `${RAW_API_URL.replace(/\/+$/, "")}/api/telemetry/bulk`;

const DURATION_SECONDS = Number(
  process.env.LOAD_DURATION || 30
);

const CONCURRENCY = Number(
  process.env.LOAD_CONCURRENCY || 20
);

const BATCH_SIZE = Number(
  process.env.LOAD_BATCH_SIZE || 100
);

const REQUEST_TIMEOUT_MS = Number(
  process.env.LOAD_REQUEST_TIMEOUT || 15000
);

const TARGET_THROUGHPUT = 5000;

let running = true;

const metrics = {
  attemptedEvents: 0,
  successfulEvents: 0,
  failedEvents: 0,
  successfulRequests: 0,
  failedRequests: 0,
  httpErrors: 0,
  timeoutErrors: 0,
  networkErrors: 0,
  latencySamples: [],
  errorSamples: []
};

function recordError(error) {
  if (metrics.errorSamples.length < 20) {
    metrics.errorSamples.push(error);
  }
}

function generateBatch(workerId, sequence) {
  return Array.from({ length: BATCH_SIZE }, (_, index) => ({
    deviceId: `TURBINE-${workerId}`,
    metric: "temperature",
    value: Number((60 + Math.random() * 50).toFixed(2)),
    timestamp: new Date().toISOString(),
    testId: `worker-${workerId}-${sequence}-${index}`
  }));
}

function percentile(values, p) {
  if (values.length === 0) return 0;

  const sorted = [...values].sort((a, b) => a - b);
  const index = Math.ceil((p / 100) * sorted.length) - 1;

  return sorted[Math.max(0, index)];
}

function getLatencyStatistics() {
  const values = metrics.latencySamples;

  if (values.length === 0) {
    return {
      minMs: 0,
      maxMs: 0,
      averageMs: 0,
      p50Ms: 0,
      p95Ms: 0,
      p99Ms: 0
    };
  }

  let min = values[0];
  let max = values[0];
  let sum = 0;

  for (const value of values) {
    if (value < min) min = value;
    if (value > max) max = value;
    sum += value;
  }

  return {
    minMs: Number(min.toFixed(2)),
    maxMs: Number(max.toFixed(2)),
    averageMs: Number((sum / values.length).toFixed(2)),
    p50Ms: Number(percentile(values, 50).toFixed(2)),
    p95Ms: Number(percentile(values, 95).toFixed(2)),
    p99Ms: Number(percentile(values, 99).toFixed(2))
  };
}

async function getStorageStatistics() {
  const db = mongoose.connection.db;
  const collectionName =
    Telemetry.collection.collectionName;

  let collectionStats = {};
  try {
    collectionStats = await db.command({
      collStats: collectionName
    });
  } catch (err) {
    if (err.code !== 26 && !String(err.message).includes("ns not found")) {
      throw err;
    }
  }

  const databaseStats = await db.command({
    dbStats: 1
  });

  const documentCount =
    collectionStats.count !== undefined
      ? collectionStats.count
      : await Telemetry.countDocuments();

  return {
    collection: collectionName,
    documentCount,
    logicalDataSizeBytes: collectionStats.size || 0,
    storageSizeBytes: collectionStats.storageSize || 0,
    indexSizeBytes: collectionStats.totalIndexSize || 0,
    databaseDataSizeBytes: databaseStats.dataSize || 0,
    databaseStorageSizeBytes: databaseStats.storageSize || 0,
    databaseIndexSizeBytes: databaseStats.indexSize || 0
  };
}

async function worker(workerId, deadline) {
  let sequence = 0;

  while (running && Date.now() < deadline) {
    const events = generateBatch(workerId, sequence++);

    metrics.attemptedEvents += events.length;

    const requestStart = performance.now();

    try {
      const headers = {
        "Content-Type": "application/json"
      };

      if (process.env.LOAD_TEST_TOKEN) {
        headers.Authorization =
          `Bearer ${process.env.LOAD_TEST_TOKEN}`;
      }

      const response = await fetch(API_URL, {
        method: "POST",
        headers,
        body: JSON.stringify({ events }),
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS)
      });

      const latency = performance.now() - requestStart;
      metrics.latencySamples.push(latency);

      const body = await response.json().catch(() => ({}));

      if (!response.ok) {
        metrics.failedRequests++;
        metrics.httpErrors++;
        metrics.failedEvents += events.length;

        recordError({
          status: response.status,
          message: body.message || "HTTP request failed"
        });

        continue;
      }

      const inserted = Number(body.inserted);

      if (
        !Number.isInteger(inserted) ||
        inserted < 0 ||
        inserted > events.length
      ) {
        metrics.failedRequests++;
        metrics.failedEvents += events.length;

        recordError({
          message: "Invalid inserted count in API response"
        });

        continue;
      }

      metrics.successfulRequests++;
      metrics.successfulEvents += inserted;
      metrics.failedEvents += events.length - inserted;

      if (inserted < events.length) {
        recordError({
          message: "Partial batch insertion",
          expected: events.length,
          inserted
        });
      }
    } catch (error) {
      const latency = performance.now() - requestStart;
      metrics.latencySamples.push(latency);

      metrics.failedRequests++;
      metrics.failedEvents += events.length;

      if (
        error.name === "TimeoutError" ||
        error.name === "AbortError"
      ) {
        metrics.timeoutErrors++;
      } else {
        metrics.networkErrors++;
      }

      recordError({
        message: error.message
      });
    }
  }
}

async function runBenchmark() {
  if (!process.env.MONGO_URI) {
    throw new Error("MONGO_URI is missing from .env");
  }

  if (
    !Number.isInteger(DURATION_SECONDS) ||
    DURATION_SECONDS < 1 ||
    !Number.isInteger(CONCURRENCY) ||
    CONCURRENCY < 1 ||
    !Number.isInteger(BATCH_SIZE) ||
    BATCH_SIZE < 1 ||
    BATCH_SIZE > 500
  ) {
    throw new Error("Invalid load test configuration");
  }

  await mongoose.connect(process.env.MONGO_URI);

  console.log("\n========== NEXUSFLOW INGESTION BENCHMARK ==========");
  console.log("API:", API_URL);
  console.log("Duration:", DURATION_SECONDS, "seconds");
  console.log("Concurrency:", CONCURRENCY);
  console.log("Batch size:", BATCH_SIZE);
  console.log("Target:", TARGET_THROUGHPUT, "events/sec");

  const storageBefore = await getStorageStatistics();

  const startTime = performance.now();
  const deadline = Date.now() + DURATION_SECONDS * 1000;

  const workers = Array.from(
    { length: CONCURRENCY },
    (_, index) => worker(index + 1, deadline)
  );

  await Promise.all(workers);

  running = false;

  const elapsedSeconds =
    (performance.now() - startTime) / 1000;

  // Allow MongoDB statistics to reflect completed writes.
  const storageAfter = await getStorageStatistics();

  const throughput =
    metrics.successfulEvents / elapsedSeconds;

  const latency = getLatencyStatistics();

  const storageDelta = {
    documentCount:
      storageAfter.documentCount - storageBefore.documentCount,

    logicalDataSizeBytes:
      storageAfter.logicalDataSizeBytes -
      storageBefore.logicalDataSizeBytes,

    storageSizeBytes:
      storageAfter.storageSizeBytes -
      storageBefore.storageSizeBytes,

    indexSizeBytes:
      storageAfter.indexSizeBytes -
      storageBefore.indexSizeBytes
  };

  const report = {
    project: "NexusFlow",
    test: "Telemetry Ingestion Load Test",
    generatedAt: new Date().toISOString(),

    configuration: {
      durationSeconds: DURATION_SECONDS,
      concurrency: CONCURRENCY,
      batchSize: BATCH_SIZE,
      requestTimeoutMs: REQUEST_TIMEOUT_MS,
      targetEventsPerSecond: TARGET_THROUGHPUT
    },

    results: {
      elapsedSeconds: Number(elapsedSeconds.toFixed(2)),
      attemptedEvents: metrics.attemptedEvents,
      successfulEvents: metrics.successfulEvents,
      failedEvents: metrics.failedEvents,
      successfulRequests: metrics.successfulRequests,
      failedRequests: metrics.failedRequests,
      httpErrors: metrics.httpErrors,
      timeoutErrors: metrics.timeoutErrors,
      networkErrors: metrics.networkErrors,

      throughputEventsPerSecond:
        Number(throughput.toFixed(2)),

      targetAchievementPercent:
        Number(
          ((throughput / TARGET_THROUGHPUT) * 100).toFixed(2)
        ),

      targetAchieved:
        throughput >= TARGET_THROUGHPUT,

      errorRatePercent:
        metrics.attemptedEvents > 0
          ? Number(
              (
                (metrics.failedEvents /
                  metrics.attemptedEvents) * 100
              ).toFixed(2)
            )
          : 0,

      latency
    },

    storage: {
      before: storageBefore,
      after: storageAfter,
      delta: storageDelta
    },

    errorSamples: metrics.errorSamples.slice(0, 20)
  };

  const reportDirectory = path.join(__dirname, "../reports");

  fs.mkdirSync(reportDirectory, { recursive: true });

  const reportFile = path.join(
    reportDirectory,
    `ingestion-report-${Date.now()}.json`
  );

  fs.writeFileSync(
    reportFile,
    JSON.stringify(report, null, 2)
  );

  console.log("\n========== PERFORMANCE RESULTS ==========");
  console.log("Attempted events:", metrics.attemptedEvents);
  console.log("Successful events:", metrics.successfulEvents);
  console.log("Failed events:", metrics.failedEvents);
  console.log("Successful requests:", metrics.successfulRequests);
  console.log("Failed requests:", metrics.failedRequests);
  console.log("HTTP errors:", metrics.httpErrors);
  console.log("Timeout errors:", metrics.timeoutErrors);
  console.log("Network errors:", metrics.networkErrors);

  console.log("\nThroughput:", throughput.toFixed(2), "events/sec");
  console.log("Error rate:", report.results.errorRatePercent, "%");

  console.log("\nLatency:");
  console.table(latency);

  console.log("\nStorage change:");
  console.table(storageDelta);

  console.log("\nTarget achieved:", report.results.targetAchieved);
  console.log("Report saved:", reportFile);

  await mongoose.disconnect();
}

runBenchmark().catch(async (error) => {
  console.error("Benchmark failed:", error);

  running = false;

  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }

  process.exitCode = 1;
});
