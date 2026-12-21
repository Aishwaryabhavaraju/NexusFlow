const assert = require("assert");
const http = require("http");
const mongoose = require("mongoose");
const jwt = require("jsonwebtoken");
const { once } = require("events");

const app = require("../app");
const User = require("../models/user.model");
const Graph = require("../models/graph.model");
const AlertHistory = require("../models/alertHistory.model");
const WorkflowExecution = require("../models/workflowExecution.model");

const {
  startExecution,
  updateExecution,
  incrementExecutionCount,
  finishExecution
} = require("../services/executionLog.service");
const {
  saveAlert,
  updateNotificationResult
} = require("../services/alertHistory.service");
const { sendWebhook } = require("../services/webhook.service");
const {
  startWorkflow,
  stopWorkflow
} = require("../services/workflowRuntime.service");
const { publishTelemetry } = require("../services/telemetryStream.service");

console.log("\n=========================================");
console.log("ALERT HISTORY & EXECUTION LOGS TEST");
console.log("=========================================\n");

// In-memory store backing AlertHistory and WorkflowExecution models
const alertStore = new Map();
const executionStore = new Map();

const createChainableQuery = (itemsProvider) => {
  let sortSpec = null;
  let skipVal = 0;
  let limitVal = Infinity;

  const query = {
    sort(spec) {
      sortSpec = spec;
      return query;
    },
    skip(val) {
      skipVal = val;
      return query;
    },
    limit(val) {
      limitVal = val;
      return query;
    },
    lean() {
      return Promise.resolve(execute());
    },
    then(resolve, reject) {
      return Promise.resolve(execute()).then(resolve, reject);
    }
  };

  function execute() {
    let list = [...itemsProvider()];
    if (sortSpec) {
      const [field, dir] = Object.entries(sortSpec)[0];
      list.sort((a, b) => {
        const av = new Date(a[field]).getTime();
        const bv = new Date(b[field]).getTime();
        return dir === -1 ? bv - av : av - bv;
      });
    }
    return list.slice(skipVal, skipVal + limitVal);
  }

  return query;
};

const matchesFilter = (doc, filter) => {
  for (const [key, val] of Object.entries(filter)) {
    if (key === "triggeredAt" && typeof val === "object") {
      const t = new Date(doc.triggeredAt).getTime();
      if (val.$gte && t < new Date(val.$gte).getTime()) return false;
      if (val.$lte && t > new Date(val.$lte).getTime()) return false;
    } else if (String(doc[key]) !== String(val)) {
      return false;
    }
  }
  return true;
};

AlertHistory.findOneAndUpdate = async (filter, update, opts = {}) => {
  const { eventId } = filter;
  let existing = alertStore.get(eventId);
  if (!existing && opts.upsert && update.$setOnInsert) {
    existing = {
      ...update.$setOnInsert,
      triggeredAt: update.$setOnInsert.triggeredAt || new Date(),
      notificationResults: []
    };
    alertStore.set(eventId, existing);
  }
  if (existing && update.$push?.notificationResults) {
    existing.notificationResults.push(update.$push.notificationResults);
  }
  return existing || null;
};

AlertHistory.find = (filter = {}) =>
  createChainableQuery(() =>
    Array.from(alertStore.values()).filter((doc) => matchesFilter(doc, filter))
  );

AlertHistory.countDocuments = async (filter = {}) =>
  Array.from(alertStore.values()).filter((doc) => matchesFilter(doc, filter)).length;

AlertHistory.findOne = (filter = {}) => ({
  lean: async () => alertStore.get(filter.eventId) || null
});

WorkflowExecution.create = async (doc) => {
  const record = {
    telemetryProcessed: 0,
    alertsGenerated: 0,
    notificationsSent: 0,
    error: null,
    metadata: {},
    ...doc
  };
  executionStore.set(record.executionId, record);
  return record;
};

WorkflowExecution.findOne = (filter = {}) => {
  const doc = executionStore.get(filter.executionId) || null;
  const promise = Promise.resolve(doc);
  promise.lean = async () => doc;
  return promise;
};

WorkflowExecution.findOneAndUpdate = async (filter, update) => {
  const existing = executionStore.get(filter.executionId);
  if (!existing) return null;
  if (update.$set) {
    Object.assign(existing, update.$set);
  }
  if (update.$inc) {
    for (const [k, v] of Object.entries(update.$inc)) {
      existing[k] = (existing[k] || 0) + v;
    }
  }
  return existing;
};

WorkflowExecution.find = (filter = {}) =>
  createChainableQuery(() =>
    Array.from(executionStore.values()).filter((doc) => matchesFilter(doc, filter))
  );

WorkflowExecution.countDocuments = async (filter = {}) =>
  Array.from(executionStore.values()).filter((doc) => matchesFilter(doc, filter)).length;

const mockUserId = new mongoose.Types.ObjectId().toString();
const testToken = jwt.sign(
  { id: mockUserId },
  process.env.JWT_SECRET || "nexusflow_jwt_secret_dev_key_2026"
);
User.findById = async (id) =>
  String(id) === mockUserId
    ? { _id: mockUserId, name: "History Viewer", email: "viewer@nexusflow.io", role: "viewer" }
    : null;

const request = (server, method, path) =>
  new Promise((resolve, reject) => {
    const { port } = server.address();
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
        let raw = "";
        res.on("data", (c) => (raw += c));
        res.on("end", () => {
          resolve({
            status: res.statusCode,
            body: raw ? JSON.parse(raw) : {}
          });
        });
      }
    );
    req.on("error", reject);
    req.end();
  });

const runTests = async () => {
  const graphId = new mongoose.Types.ObjectId().toString();
  const webhookGraphId = new mongoose.Types.ObjectId().toString();

  // --------------------------------------------------
  // TEST 1: Mongoose Schema Validation
  // --------------------------------------------------
  console.log("TEST 1: Mongoose Schema Validation");
  const validAlertDoc = new AlertHistory({
    eventId: "evt-schema-1",
    workflowId: graphId,
    nodeId: "action-1",
    deviceId: "TURBINE-001",
    metric: "temperature",
    processedValue: 85,
    severity: "critical",
    type: "ALERT_TRIGGERED",
    message: "High temp"
  });
  assert.strictEqual(validAlertDoc.validateSync(), undefined);

  const validExecDoc = new WorkflowExecution({
    executionId: "exec-schema-1",
    workflowId: graphId,
    workflowName: "Test WF",
    status: "running"
  });
  assert.strictEqual(validExecDoc.validateSync(), undefined);
  console.log("PASS: AlertHistory and WorkflowExecution schemas validate cleanly");

  // --------------------------------------------------
  // TEST 2: AlertHistory & ExecutionLog Services
  // --------------------------------------------------
  console.log("\nTEST 2: AlertHistory & ExecutionLog Services");
  const exec = await startExecution(graphId, "Service Test Workflow");
  assert.strictEqual(exec.status, "starting");
  await updateExecution(exec.executionId, { status: "running" });
  await incrementExecutionCount(exec.executionId, "telemetryProcessed", 2);
  await incrementExecutionCount(exec.executionId, "alertsGenerated", 1);

  await assert.rejects(
    () => incrementExecutionCount(exec.executionId, "invalidCounter"),
    /Invalid execution counter/
  );

  const finishedExec = await finishExecution(exec.executionId, "completed");
  assert.strictEqual(finishedExec.status, "completed");
  assert.strictEqual(finishedExec.telemetryProcessed, 2);
  assert.strictEqual(finishedExec.alertsGenerated, 1);
  assert.ok(finishedExec.durationMs >= 0);

  const savedAlert = await saveAlert({
    eventId: "evt-dup-1",
    workflowId: graphId,
    nodeId: "action-1",
    deviceId: "TURBINE-001",
    metric: "temperature",
    processedValue: 88,
    severity: "critical",
    type: "ALERT_TRIGGERED",
    message: "Initial message"
  });
  assert.strictEqual(savedAlert.processedValue, 88);

  // Duplicate saveAlert should not overwrite existing record
  await saveAlert({
    eventId: "evt-dup-1",
    workflowId: graphId,
    nodeId: "action-1",
    deviceId: "TURBINE-001",
    metric: "temperature",
    processedValue: 999,
    severity: "info",
    type: "ALERT_TRIGGERED",
    message: "Should be ignored"
  });
  assert.strictEqual(alertStore.get("evt-dup-1").processedValue, 88);

  await updateNotificationResult("evt-dup-1", {
    channel: "sms",
    status: "sent",
    destination: "+919876543210",
    completedAt: new Date()
  });
  assert.strictEqual(alertStore.get("evt-dup-1").notificationResults.length, 1);
  console.log("PASS: Service CRUD, idempotency, counters, and notification tracking");

  // --------------------------------------------------
  // TEST 3: Webhook Failure Payload Preservation
  // --------------------------------------------------
  console.log("\nTEST 3: Webhook Failure Payload Preservation");
  const mockWebhookServer = http.createServer((req, res) => {
    if (req.url === "/ok" && req.method === "POST") {
      res.writeHead(200, { "Content-Type": "application/json" });
      return res.end(JSON.stringify({ ok: true }));
    }
    res.writeHead(500);
    res.end("Fail");
  });
  mockWebhookServer.listen(0, "127.0.0.1");
  await once(mockWebhookServer, "listening");
  const webhookPort = mockWebhookServer.address().port;

  const failedWebhookRes = await sendWebhook(
    { url: `http://127.0.0.1:${webhookPort}/fail`, method: "POST" },
    {
      eventId: "evt-fail-webhook-1",
      type: "WEBHOOK_TRIGGERED",
      workflowId: graphId,
      nodeId: "webhook-1",
      deviceId: "TURBINE-001",
      metric: "temperature",
      processedValue: 95,
      message: "Test failure"
    }
  );
  assert.strictEqual(failedWebhookRes.status, "failed");
  assert.ok(failedWebhookRes.payload);
  assert.strictEqual(failedWebhookRes.payload.eventId, "evt-fail-webhook-1");
  console.log("PASS: Failed webhook returns payload for alert history storage");

  // --------------------------------------------------
  // TEST 4: Workflow Runtime + Action + Webhook Integration
  // --------------------------------------------------
  console.log("\nTEST 4: Workflow Runtime Persistence Integration");
  const webhookGraph = {
    _id: webhookGraphId,
    name: "Turbine Webhook Persistence WF",
    config: { version: "1.0", executionMode: "realtime", isEnabled: true },
    nodes: [
      {
        id: "sensor-1",
        type: "sensor",
        position: { x: 100, y: 100 },
        data: { deviceId: "TURBINE-777", metric: "temperature" }
      },
      {
        id: "threshold-1",
        type: "threshold",
        position: { x: 300, y: 100 },
        data: { operator: "gte", value: 80 }
      },
      {
        id: "action-1",
        type: "actionTrigger",
        position: { x: 500, y: 100 },
        data: { actionType: "alert", severity: "warning", message: "Action limit!" }
      },
      {
        id: "webhook-1",
        type: "webhook",
        position: { x: 700, y: 100 },
        data: {
          url: `http://127.0.0.1:${webhookPort}/ok`,
          method: "POST",
          severity: "critical",
          message: "Webhook limit!"
        }
      }
    ],
    edges: [
      { id: "e1", source: "sensor-1", target: "threshold-1" },
      { id: "e2", source: "threshold-1", target: "action-1" },
      { id: "e3", source: "action-1", target: "webhook-1" }
    ]
  };

  Graph.findById = async (id) =>
    String(id) === webhookGraphId
      ? { ...webhookGraph, toObject: () => ({ ...webhookGraph }) }
      : null;

  const started = await startWorkflow(webhookGraphId);
  assert.strictEqual(started.status, "running");
  assert.ok(started.executionId);

  publishTelemetry({
    deviceId: "TURBINE-777",
    metric: "temperature",
    value: 92,
    timestamp: new Date()
  });

  await new Promise((r) => setTimeout(r, 150));

  const stopped = await stopWorkflow(webhookGraphId);
  assert.strictEqual(stopped.status, "stopped");

  const wfExecRecord = executionStore.get(started.executionId);
  assert.strictEqual(wfExecRecord.status, "stopped");
  assert.strictEqual(wfExecRecord.telemetryProcessed, 1);
  assert.strictEqual(wfExecRecord.alertsGenerated, 1);
  assert.strictEqual(wfExecRecord.notificationsSent, 1);
  console.log("PASS: Runtime recorded execution counters, Action Trigger alert, and Webhook result");

  // --------------------------------------------------
  // TEST 5: History REST APIs
  // --------------------------------------------------
  console.log("\nTEST 5: History REST APIs");
  const apiServer = http.createServer(app);
  apiServer.listen(0, "127.0.0.1");
  await once(apiServer, "listening");

  try {
    // 5a. Invalid query parameters -> 400
    const badWfRes = await request(apiServer, "GET", "/api/history/alerts?workflowId=bad-id");
    assert.strictEqual(badWfRes.status, 400);

    const badSevRes = await request(apiServer, "GET", "/api/history/alerts?severity=extreme");
    assert.strictEqual(badSevRes.status, 400);

    const badDateRes = await request(apiServer, "GET", "/api/history/alerts?from=not-a-date");
    assert.strictEqual(badDateRes.status, 400);

    const badRangeRes = await request(
      apiServer,
      "GET",
      "/api/history/alerts?from=2026-12-05T00:00:00Z&to=2026-12-01T00:00:00Z"
    );
    assert.strictEqual(badRangeRes.status, 400);

    // 5b. Retrieve alerts with filters & pagination
    const alertsRes = await request(
      apiServer,
      "GET",
      `/api/history/alerts?deviceId=TURBINE-777&page=1&limit=10`
    );
    assert.strictEqual(alertsRes.status, 200);
    assert.strictEqual(alertsRes.body.success, true);
    assert.strictEqual(alertsRes.body.pagination.total, 2);
    assert.strictEqual(alertsRes.body.data.length, 2);

    const webhookAlert = alertsRes.body.data.find(
      (a) => a.type === "WEBHOOK_TRIGGERED"
    );
    assert.ok(webhookAlert);
    assert.strictEqual(webhookAlert.notificationResults.length, 1);
    assert.strictEqual(webhookAlert.notificationResults[0].channel, "webhook");
    assert.strictEqual(webhookAlert.notificationResults[0].status, "success");

    // 5c. Retrieve single alert by eventId (200 & 404)
    const singleAlertRes = await request(
      apiServer,
      "GET",
      `/api/history/alerts/${webhookAlert.eventId}`
    );
    assert.strictEqual(singleAlertRes.status, 200);
    assert.strictEqual(singleAlertRes.body.data.eventId, webhookAlert.eventId);

    const missingAlertRes = await request(
      apiServer,
      "GET",
      "/api/history/alerts/non-existent-id"
    );
    assert.strictEqual(missingAlertRes.status, 404);

    // 5d. Retrieve executions with filters & invalid status check
    const badStatusRes = await request(
      apiServer,
      "GET",
      "/api/history/executions?status=unknown"
    );
    assert.strictEqual(badStatusRes.status, 400);

    const execsRes = await request(
      apiServer,
      "GET",
      `/api/history/executions?workflowId=${webhookGraphId}&status=stopped`
    );
    assert.strictEqual(execsRes.status, 200);
    assert.strictEqual(execsRes.body.data.length, 1);
    assert.strictEqual(execsRes.body.data[0].executionId, started.executionId);

    // 5e. Retrieve single execution (200 & 404)
    const singleExecRes = await request(
      apiServer,
      "GET",
      `/api/history/executions/${started.executionId}`
    );
    assert.strictEqual(singleExecRes.status, 200);
    assert.strictEqual(singleExecRes.body.data.telemetryProcessed, 1);

    const missingExecRes = await request(
      apiServer,
      "GET",
      "/api/history/executions/non-existent-exec"
    );
    assert.strictEqual(missingExecRes.status, 404);

    console.log("PASS: History APIs validation, filtering, pagination, and single-record lookups");
    console.log("\n=========================================");
    console.log("ALL ALERT HISTORY & EXECUTION TESTS PASSED!");
    console.log("=========================================\n");
  } finally {
    apiServer.close();
    mockWebhookServer.close();
  }
};

runTests().catch((error) => {
  console.error("History test failed:", error);
  process.exit(1);
});
