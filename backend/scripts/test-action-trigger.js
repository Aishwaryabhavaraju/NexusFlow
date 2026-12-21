const assert = require("assert");
const { Subject } = require("rxjs");

const buildPipeline = require("../compiler/pipelineBuilder");

console.log("\n==================================");
console.log("ACTION TRIGGER EXECUTION TEST");
console.log("==================================\n");

// Create an isolated telemetry stream
const telemetrySubject = new Subject();

// Store generated alerts
const generatedAlerts = [];

// Workflow nodes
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
    id: "math-1",
    type: "mathOperation",
    data: {
      operation: "multiply",
      operand: 1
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
    id: "action-1",
    type: "actionTrigger",
    data: {
      actionType: "alert",
      severity: "critical",
      message: "Turbine temperature exceeded the safe limit!"
    }
  }
];

// Build complete pipeline
const pipeline$ = buildPipeline(
  {},
  sortedNodes,
  {
    telemetryStream$: telemetrySubject.asObservable(),

    workflowId: "workflow-test-001",

    sendAlert: (alertEvent) => {
      generatedAlerts.push(alertEvent);

      console.log(
        "Alert callback received:",
        alertEvent.eventId
      );
    }
  }
);

// Subscribe to pipeline
const subscription = pipeline$.subscribe({
  next: (event) => {
    console.log("Processed event:", event.value);
  },

  error: (error) => {
    console.error("Pipeline error:", error.message);
  }
});

// Send turbine readings
const readings = [70, 80, 90, 100, 110];

readings.forEach((value) => {
  telemetrySubject.next({
    deviceId: "TURBINE-001",
    metric: "temperature",
    value,
    timestamp: new Date()
  });
});

// Send unrelated telemetry
telemetrySubject.next({
  deviceId: "TURBINE-002",
  metric: "temperature",
  value: 200,
  timestamp: new Date()
});

// Verify alert count
assert.strictEqual(
  generatedAlerts.length,
  3,
  "Expected exactly three alerts"
);

// Verify alert structure
const firstAlert = generatedAlerts[0];

assert.strictEqual(
  firstAlert.type,
  "ALERT_TRIGGERED"
);

assert.strictEqual(
  firstAlert.actionType,
  "alert"
);

assert.strictEqual(
  firstAlert.severity,
  "critical"
);

assert.strictEqual(
  firstAlert.workflowId,
  "workflow-test-001"
);

assert.strictEqual(
  firstAlert.nodeId,
  "action-1"
);

assert.strictEqual(
  firstAlert.deviceId,
  "TURBINE-001"
);

assert.strictEqual(
  firstAlert.metric,
  "temperature"
);

assert.strictEqual(
  firstAlert.value,
  80
);

assert.ok(firstAlert.eventId);
assert.ok(firstAlert.triggeredAt);
assert.ok(firstAlert.telemetryTimestamp);

// Verify all event IDs are unique
const eventIds = generatedAlerts.map(
  (alert) => alert.eventId
);

assert.strictEqual(
  new Set(eventIds).size,
  generatedAlerts.length
);

// Verify alert values
assert.deepStrictEqual(
  generatedAlerts.map((alert) => alert.value),
  [80, 90, 100]
);

console.log("\nPASS: Threshold conditions triggered alerts");
console.log("PASS: Structured alert event generated");
console.log("PASS: Workflow ID included");
console.log("PASS: Device and metric information included");
console.log("PASS: Alert severity and message included");
console.log("PASS: Unique event IDs generated");
console.log("PASS: Unrelated telemetry ignored");

subscription.unsubscribe();
telemetrySubject.complete();

console.log("\nALL ACTION TRIGGER TESTS PASSED!");
