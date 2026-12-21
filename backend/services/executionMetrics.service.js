const {
  incrementExecutionCount
} = require("./executionLog.service");

const metrics = new Map();

const ALLOWED_COUNTERS = [
  "telemetryProcessed",
  "alertsGenerated",
  "notificationsSent"
];

const recordMetric = (
  executionId,
  field,
  amount = 1
) => {
  if (!executionId) {
    return;
  }

  if (!ALLOWED_COUNTERS.includes(field)) {
    throw new Error("Invalid execution metric");
  }

  if (!Number.isFinite(amount) || amount <= 0) {
    throw new Error("Invalid metric increment");
  }

  if (!metrics.has(executionId)) {
    metrics.set(executionId, {
      telemetryProcessed: 0,
      alertsGenerated: 0,
      notificationsSent: 0
    });
  }

  const record = metrics.get(executionId);

  record[field] += amount;
};

// Flush accumulated counters to MongoDB.
const flushMetrics = async (executionId) => {
  const record = metrics.get(executionId);

  if (!record) {
    return;
  }

  const snapshot = { ...record };

  // Reset only the values being flushed.
  metrics.set(executionId, {
    telemetryProcessed: 0,
    alertsGenerated: 0,
    notificationsSent: 0
  });

  try {
    for (const field of ALLOWED_COUNTERS) {
      if (snapshot[field] > 0) {
        await incrementExecutionCount(
          executionId,
          field,
          snapshot[field]
        );
      }
    }
  } catch (error) {
    // Restore unsaved increments.
    const current = metrics.get(executionId);

    if (current) {
      for (const field of ALLOWED_COUNTERS) {
        current[field] += snapshot[field];
      }
    }

    throw error;
  }
};

const removeMetrics = (executionId) => {
  metrics.delete(executionId);
};

const FLUSH_INTERVAL = 5000;

const flushAllMetrics = async () => {
  const executionIds = [...metrics.keys()];

  for (const executionId of executionIds) {
    try {
      await flushMetrics(executionId);
    } catch (error) {
      console.error(
        "Execution metrics flush failed:",
        executionId,
        error.message
      );
    }
  }
};

const flushTimer = setInterval(
  flushAllMetrics,
  FLUSH_INTERVAL
);

flushTimer.unref?.();

module.exports = {
  recordMetric,
  flushMetrics,
  removeMetrics,
  flushAllMetrics
};
