const assert = require("assert");
const http = require("http");
const { once } = require("events");

const { sendWebhook } = require("../services/webhook.service");

const receivedPayloads = [];

const mockServer = http.createServer((req, res) => {
  if (
    req.method !== "POST" ||
    req.url !== "/mock-webhook"
  ) {
    res.writeHead(404);
    return res.end("Not Found");
  }

  let body = "";

  req.on("data", (chunk) => {
    body += chunk;
  });

  req.on("end", () => {
    const payload = JSON.parse(body);

    receivedPayloads.push(payload);

    res.writeHead(200, {
      "Content-Type": "application/json"
    });

    res.end(JSON.stringify({
      success: true,
      message: "Webhook received successfully"
    }));
  });
});

const runTest = async () => {
  mockServer.listen(4000, "127.0.0.1");

  await once(mockServer, "listening");

  try {
    const alertData = {
      type: "WEBHOOK_TRIGGERED",
      workflowId: "workflow-001",
      nodeId: "webhook-1",
      deviceId: "TURBINE-001",
      metric: "temperature",
      processedValue: 85,
      severity: "critical",
      message: "Temperature exceeded safe limit",
      telemetryTimestamp: new Date().toISOString()
    };

    const result = await sendWebhook(
      {
        url: "http://127.0.0.1:4000/mock-webhook",
        method: "POST",
        timeout: 5000
      },
      alertData
    );

    assert.strictEqual(result.status, "success");

    assert.strictEqual(result.httpStatus, 200);

    assert.strictEqual(receivedPayloads.length, 1);

    const received = receivedPayloads[0];

    assert.strictEqual(
      received.deviceId,
      "TURBINE-001"
    );

    assert.strictEqual(
      received.metric,
      "temperature"
    );

    assert.strictEqual(
      received.processedValue,
      85
    );

    assert.strictEqual(
      received.severity,
      "critical"
    );

    assert.strictEqual(
      received.workflowId,
      "workflow-001"
    );

    assert.ok(received.eventId);
    assert.ok(received.webhookTriggeredAt);

    console.log("\nPASS: Webhook HTTP POST request");
    console.log("PASS: JSON payload transmission");
    console.log("PASS: Device details included");
    console.log("PASS: Processed value included");
    console.log("PASS: Workflow details included");
    console.log("PASS: Timestamp included");
    console.log("PASS: HTTP response captured");

    // Verify failure handling.
    const failedResult = await sendWebhook(
      {
        url: "http://127.0.0.1:4000/unavailable",
        method: "POST",
        timeout: 2000
      },
      alertData
    );

    assert.strictEqual(
      failedResult.status,
      "failed"
    );

    console.log("PASS: Webhook failure handling");

    console.log("\nALL WEBHOOK TESTS PASSED!");
  } finally {
    mockServer.close();
  }
};

runTest().catch((error) => {
  console.error("Webhook test failed:", error);

  mockServer.close();

  process.exitCode = 1;
});
