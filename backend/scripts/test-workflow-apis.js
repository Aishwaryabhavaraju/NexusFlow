const assert = require("assert");
const http = require("http");
const mongoose = require("mongoose");
const jwt = require("jsonwebtoken");
const app = require("../app");
const User = require("../models/user.model");
const Graph = require("../models/graph.model");
const AlertHistory = require("../models/alertHistory.model");
const WorkflowExecution = require("../models/workflowExecution.model");
const { publishTelemetry } = require("../services/telemetryStream.service");

console.log("\n==================================");
console.log("WORKFLOW RUNTIME & APIS TEST");
console.log("==================================\n");

// Valid 24-character hex ObjectIds for testing
const validGraphId = new mongoose.Types.ObjectId().toString();
const disabledGraphId = new mongoose.Types.ObjectId().toString();
const missingGraphId = new mongoose.Types.ObjectId().toString();

const sampleGraph = {
  _id: validGraphId,
  name: "Turbine Monitoring Test Workflow",
  config: {
    version: "1.0",
    executionMode: "realtime",
    isEnabled: true
  },
  nodes: [
    {
      id: "sensor-1",
      type: "sensor",
      position: { x: 100, y: 150 },
      data: {
        label: "Turbine Sensor",
        deviceId: "TURBINE-001",
        metric: "temperature"
      }
    },
    {
      id: "average-1",
      type: "movingAverage",
      position: { x: 350, y: 150 },
      data: {
        label: "Moving Average",
        windowSize: 3
      }
    },
    {
      id: "threshold-1",
      type: "threshold",
      position: { x: 600, y: 150 },
      data: {
        label: "Temperature Threshold",
        operator: "gte",
        value: 80
      }
    },
    {
      id: "action-1",
      type: "actionTrigger",
      position: { x: 850, y: 150 },
      data: {
        label: "Alert",
        actionType: "alert",
        severity: "warning",
        message: "Turbine temperature exceeded 80 degrees!"
      }
    }
  ],
  edges: [
    { id: "e1", source: "sensor-1", target: "average-1" },
    { id: "e2", source: "average-1", target: "threshold-1" },
    { id: "e3", source: "threshold-1", target: "action-1" }
  ]
};

const disabledGraph = {
  _id: disabledGraphId,
  name: "Disabled Workflow",
  config: {
    version: "1.0",
    executionMode: "realtime",
    isEnabled: false
  },
  nodes: sampleGraph.nodes,
  edges: sampleGraph.edges
};

// Mock Graph.findById
const mockDb = new Map();
mockDb.set(validGraphId, {
  ...sampleGraph,
  toObject: () => ({ ...sampleGraph })
});
mockDb.set(disabledGraphId, {
  ...disabledGraph,
  toObject: () => ({ ...disabledGraph })
});

Graph.findById = async (id) => {
  const idStr = id ? id.toString() : "";
  return mockDb.get(idStr) || null;
};

// Mock AlertHistory and WorkflowExecution so runtime logging runs without live MongoDB
const mockExecutions = new Map();
WorkflowExecution.create = async (doc) => {
  const record = { ...doc };
  mockExecutions.set(record.executionId, record);
  return record;
};
WorkflowExecution.findOne = async ({ executionId }) =>
  mockExecutions.get(executionId) || null;
WorkflowExecution.findOneAndUpdate = async ({ executionId }, update) => {
  const existing = mockExecutions.get(executionId);
  if (!existing) return null;
  if (update.$set) Object.assign(existing, update.$set);
  if (update.$inc) {
    for (const [k, v] of Object.entries(update.$inc)) {
      existing[k] = (existing[k] || 0) + v;
    }
  }
  return existing;
};

const mockAlerts = new Map();
AlertHistory.findOneAndUpdate = async ({ eventId }, update, opts) => {
  let existing = mockAlerts.get(eventId);
  if (!existing && opts?.upsert && update.$setOnInsert) {
    existing = { ...update.$setOnInsert, notificationResults: [] };
    mockAlerts.set(eventId, existing);
  }
  if (existing && update.$push?.notificationResults) {
    existing.notificationResults.push(update.$push.notificationResults);
  }
  return existing || null;
};

const mockUserId = new mongoose.Types.ObjectId().toString();
const testToken = jwt.sign(
  { id: mockUserId },
  process.env.JWT_SECRET || "nexusflow_jwt_secret_dev_key_2026"
);
User.findById = async (id) =>
  String(id) === mockUserId
    ? { _id: mockUserId, name: "Test Operator", email: "op@nexusflow.io", role: "operator" }
    : null;

// Helper function for HTTP requests
const request = (server, method, path) => {
  return new Promise((resolve, reject) => {
    const address = server.address();
    const port = address.port;

    const req = http.request(
      {
        hostname: "127.0.0.1",
        port,
        path,
        method,
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${testToken}`
        }
      },
      (res) => {
        let rawData = "";
        res.on("data", (chunk) => {
          rawData += chunk;
        });
        res.on("end", () => {
          try {
            const parsed = rawData ? JSON.parse(rawData) : {};
            resolve({ status: res.statusCode, body: parsed });
          } catch (e) {
            resolve({ status: res.statusCode, raw: rawData });
          }
        });
      }
    );

    req.on("error", reject);
    req.end();
  });
};

const runTests = async () => {
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));

  try {
    // --------------------------------------------------
    // TEST 1: Invalid ObjectId validation
    // --------------------------------------------------
    console.log("TEST 1: Invalid ObjectId validation");
    const invalidRes = await request(server, "POST", "/api/rules/invalid-id/start");
    assert.strictEqual(invalidRes.status, 400);
    assert.strictEqual(invalidRes.body.success, false);
    assert.strictEqual(invalidRes.body.message, "Invalid workflow ID");
    console.log("PASS: Invalid ObjectId returns 400");

    // --------------------------------------------------
    // TEST 2: Missing workflow
    // --------------------------------------------------
    console.log("\nTEST 2: Missing workflow returns 404");
    const missingRes = await request(server, "POST", `/api/rules/${missingGraphId}/start`);
    assert.strictEqual(missingRes.status, 404);
    assert.strictEqual(missingRes.body.success, false);
    assert.strictEqual(missingRes.body.message, "Workflow not found");
    console.log("PASS: Missing workflow returns 404");

    // --------------------------------------------------
    // TEST 3: Disabled workflow
    // --------------------------------------------------
    console.log("\nTEST 3: Disabled workflow returns 400");
    const disabledRes = await request(server, "POST", `/api/rules/${disabledGraphId}/start`);
    assert.strictEqual(disabledRes.status, 400);
    assert.strictEqual(disabledRes.body.success, false);
    assert.strictEqual(disabledRes.body.message, "Workflow is disabled");
    console.log("PASS: Disabled workflow returns 400");

    // --------------------------------------------------
    // TEST 4: Initial status before starting
    // --------------------------------------------------
    console.log("\nTEST 4: Status before starting");
    const initialStatusRes = await request(server, "GET", `/api/rules/${validGraphId}/status`);
    assert.strictEqual(initialStatusRes.status, 200);
    assert.strictEqual(initialStatusRes.body.data.status, "stopped");
    assert.strictEqual(initialStatusRes.body.data.isActive, false);
    console.log("PASS: Unstarted workflow status is stopped");

    // --------------------------------------------------
    // TEST 5: Start valid workflow
    // --------------------------------------------------
    console.log("\nTEST 5: Start valid workflow");
    const startRes = await request(server, "POST", `/api/rules/${validGraphId}/start`);
    assert.strictEqual(startRes.status, 200);
    assert.strictEqual(startRes.body.success, true);
    assert.strictEqual(startRes.body.data.status, "running");
    assert.strictEqual(startRes.body.data.graphId, validGraphId);
    console.log("PASS: Workflow started successfully");

    // --------------------------------------------------
    // TEST 6: Prevent duplicate starts (409 Conflict)
    // --------------------------------------------------
    console.log("\nTEST 6: Prevent duplicate execution");
    const dupRes = await request(server, "POST", `/api/rules/${validGraphId}/start`);
    assert.strictEqual(dupRes.status, 409);
    assert.strictEqual(dupRes.body.success, false);
    assert.strictEqual(dupRes.body.message, "Workflow is already running or starting");
    console.log("PASS: Duplicate start returns 409 Conflict");

    // --------------------------------------------------
    // TEST 7: Check workflow status when running
    // --------------------------------------------------
    console.log("\nTEST 7: Check running workflow status");
    const statusRes = await request(server, "GET", `/api/rules/${validGraphId}/status`);
    assert.strictEqual(statusRes.status, 200);
    assert.strictEqual(statusRes.body.data.status, "running");
    assert.strictEqual(statusRes.body.data.isActive, true);
    assert.ok(statusRes.body.data.startedAt);
    console.log("PASS: Workflow status is running and active");

    // --------------------------------------------------
    // TEST 8: Check active workflows list
    // --------------------------------------------------
    console.log("\nTEST 8: Check active workflows summary");
    const activeRes = await request(server, "GET", "/api/rules/active");
    assert.strictEqual(activeRes.status, 200);
    assert.strictEqual(activeRes.body.data.activeCount, 1);
    assert.ok(activeRes.body.data.activeWorkflows.includes(validGraphId));
    console.log("PASS: Active workflows lists running workflow");

    // --------------------------------------------------
    // TEST 9: Publish telemetry to running workflow
    // --------------------------------------------------
    console.log("\nTEST 9: Publish telemetry to running workflow");
    publishTelemetry({
      deviceId: "TURBINE-001",
      metric: "temperature",
      value: 85,
      timestamp: new Date()
    });
    console.log("PASS: Telemetry published to running workflow");

    // --------------------------------------------------
    // TEST 10: Stop workflow
    // --------------------------------------------------
    console.log("\nTEST 10: Stop workflow");
    const stopRes = await request(server, "POST", `/api/rules/${validGraphId}/stop`);
    assert.strictEqual(stopRes.status, 200);
    assert.strictEqual(stopRes.body.success, true);
    assert.strictEqual(stopRes.body.data.status, "stopped");
    console.log("PASS: Workflow stopped successfully");

    // --------------------------------------------------
    // TEST 11: Stop when not running returns 409
    // --------------------------------------------------
    console.log("\nTEST 11: Stop when not running returns 409");
    const stopAgainRes = await request(server, "POST", `/api/rules/${validGraphId}/stop`);
    assert.strictEqual(stopAgainRes.status, 409);
    assert.strictEqual(stopAgainRes.body.success, false);
    assert.strictEqual(stopAgainRes.body.message, "Workflow is not running");
    console.log("PASS: Stopping inactive workflow returns 409");

    // --------------------------------------------------
    // TEST 12: Check workflow status after stop
    // --------------------------------------------------
    console.log("\nTEST 12: Check stopped workflow status");
    const stoppedStatusRes = await request(server, "GET", `/api/rules/${validGraphId}/status`);
    assert.strictEqual(stoppedStatusRes.status, 200);
    assert.strictEqual(stoppedStatusRes.body.data.status, "stopped");
    assert.strictEqual(stoppedStatusRes.body.data.isActive, false);
    assert.ok(stoppedStatusRes.body.data.stoppedAt);
    console.log("PASS: Workflow status is stopped and inactive");

    // --------------------------------------------------
    // TEST 13: Check active workflows after stop
    // --------------------------------------------------
    console.log("\nTEST 13: Check active workflows summary after stop");
    const activeAfterStopRes = await request(server, "GET", "/api/rules/active");
    assert.strictEqual(activeAfterStopRes.status, 200);
    assert.strictEqual(activeAfterStopRes.body.data.activeCount, 0);
    assert.strictEqual(activeAfterStopRes.body.data.activeWorkflows.length, 0);
    console.log("PASS: Active count is 0 after stop");

    console.log("\n==================================");
    console.log("ALL WORKFLOW API TESTS PASSED!");
    console.log("==================================\n");
  } finally {
    server.close();
  }
};

runTests().catch((err) => {
  console.error("Test failed:", err);
  process.exit(1);
});
