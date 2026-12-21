const assert = require("assert");
const { Subject } = require("rxjs");

const buildPipeline = require("../compiler/pipelineBuilder");
const { sendMockSMS } = require("../services/notification.service");

const telemetrySubject = new Subject();

const smsResults = [];
const alerts = [];

console.log("\n========== SMS ALERT TEST ==========\n");

const sortedNodes = [
  {
    id: "sensor-1",
    type: "sensor",
    data: {
      deviceId: "TURBINE-001",
      metric: "temperature"
    }
  },
  {
    id: "moving-average-1",
    type: "movingAverage",
    data: {
      windowSize: 3
    }
  },
  {
    id: "threshold-1",
    type: "threshold",
    data: {
      operator: "gte",
      value: 80
    }
  },
  {
    id: "sms-1",
    type: "smsAlert",
    data: {
      phoneNumber: "+919876543210",
      recipientName: "Maintenance Team",
      severity: "critical",
      message: "Turbine temperature exceeded the safe limit!"
    }
  }
];

const pipeline$ = buildPipeline(
  {},
  sortedNodes,
  {
    telemetryStream$: telemetrySubject.asObservable(),

    workflowId: "workflow-sms-001",

    sendAlert: (alert) => {
      alerts.push(alert);
    },

    sendSMS: sendMockSMS,

    onSMSResult: (result) => {
      smsResults.push(result);
    }
  }
);

const subscription = pipeline$.subscribe({
  next: (event) => {
    console.log("Processed telemetry:", event.value);
  },
  error: (error) => {
    console.error("Pipeline error:", error.message);
  }
});

// Publish telemetry readings.
[70, 80, 90, 100, 110].forEach((value) => {
  telemetrySubject.next({
    deviceId: "TURBINE-001",
    metric: "temperature",
    value,
    timestamp: new Date()
  });
});

// Publish unrelated device reading.
telemetrySubject.next({
  deviceId: "TURBINE-002",
  metric: "temperature",
  value: 200,
  timestamp: new Date()
});

// Wait for asynchronous mock SMS callbacks.
const waitForNotifications = async () => {
  // The mock provider resolves asynchronously.
  await new Promise((resolve) => setTimeout(resolve, 100));

  assert.strictEqual(
    alerts.length,
    3,
    "Expected three generated alerts"
  );

  assert.strictEqual(
    smsResults.length,
    3,
    "Expected three SMS notification results"
  );

  assert.deepStrictEqual(
    alerts.map((alert) => alert.processedValue),
    [80, 90, 100]
  );

  assert.strictEqual(
    alerts[0].deviceId,
    "TURBINE-001"
  );

  assert.strictEqual(
    alerts[0].metric,
    "temperature"
  );

  assert.strictEqual(
    alerts[0].severity,
    "critical"
  );

  assert.strictEqual(
    alerts[0].workflowId,
    "workflow-sms-001"
  );

  assert.strictEqual(
    smsResults[0].sms.status,
    "sent"
  );

  assert.ok(alerts[0].alertId);
  assert.ok(alerts[0].triggeredAt);
  assert.ok(alerts[0].telemetryTimestamp);

  assert.strictEqual(
    smsResults[0].sms.recipient,
    "+919876543210"
  );

  assert.strictEqual(
    new Set(alerts.map((alert) => alert.alertId)).size,
    3
  );

  console.log("\nPASS: Sensor telemetry filtering");
  console.log("PASS: Moving Average processing");
  console.log("PASS: Threshold condition checking");
  console.log("PASS: Structured SMS alert generation");
  console.log("PASS: Device details included");
  console.log("PASS: Processed values included");
  console.log("PASS: Timestamps included");
  console.log("PASS: Mock SMS delivery successful");

  console.log("\nALL SMS ALERT TESTS PASSED!");

  subscription.unsubscribe();
  telemetrySubject.complete();
};

waitForNotifications().catch((error) => {
  console.error("SMS test failed:", error);
  subscription.unsubscribe();
  telemetrySubject.complete();
  process.exitCode = 1;
});
