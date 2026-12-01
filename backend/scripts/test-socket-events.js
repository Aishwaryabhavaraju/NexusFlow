const assert = require("assert");
const http = require("http");

const { Server } = require("socket.io");
const { io: createClient } = require("socket.io-client");

const {
  initializeSocket,
  broadcast
} = require("../services/socket.service");

const {
  publishTelemetry
} = require("../services/telemetryStream.service");

const startTest = async () => {
  const httpServer = http.createServer();

  const socketServer = new Server(httpServer, {
    cors: {
      origin: "*"
    }
  });

  initializeSocket(socketServer);

  await new Promise((resolve) => {
    httpServer.listen(0, "127.0.0.1", resolve);
  });

  const port = httpServer.address().port;

  const client = createClient(
    `http://127.0.0.1:${port}`,
    {
      transports: ["websocket"],
      reconnection: false
    }
  );

  const received = {
    telemetry: [],
    started: [],
    stopped: [],
    alerts: [],
    errors: []
  };

  client.on("telemetry:update", (data) => {
    received.telemetry.push(data);
  });

  client.on("workflow:started", (data) => {
    received.started.push(data);
  });

  client.on("workflow:stopped", (data) => {
    received.stopped.push(data);
  });

  client.on("alert:triggered", (data) => {
    received.alerts.push(data);
  });

  client.on("workflow:error", (data) => {
    received.errors.push(data);
  });

  try {
    await new Promise((resolve, reject) => {
      client.once("connect", resolve);
      client.once("connect_error", reject);
    });

    console.log("PASS: Socket client connected");

    // Test telemetry broadcasting.
    publishTelemetry({
      deviceId: "TURBINE-001",
      metric: "temperature",
      value: 85,
      timestamp: new Date()
    });

    // Test workflow events.
    broadcast("workflow:started", {
      type: "WORKFLOW_STARTED",
      graphId: "workflow-test-001",
      status: "running"
    });

    broadcast("workflow:stopped", {
      type: "WORKFLOW_STOPPED",
      graphId: "workflow-test-001",
      status: "stopped"
    });

    // Test alert event.
    broadcast("alert:triggered", {
      eventId: "alert-test-001",
      type: "ALERT_TRIGGERED",
      workflowId: "workflow-test-001",
      deviceId: "TURBINE-001",
      metric: "temperature",
      value: 85,
      severity: "critical",
      message: "Temperature exceeded the safe limit!"
    });

    // Test workflow error event.
    broadcast("workflow:error", {
      type: "WORKFLOW_ERROR",
      graphId: "workflow-test-001",
      status: "error",
      message: "Test execution error"
    });

    // Wait for Socket.IO event delivery.
    await new Promise((resolve) => setTimeout(resolve, 150));

    assert.strictEqual(received.telemetry.length, 1);
    assert.strictEqual(received.started.length, 1);
    assert.strictEqual(received.stopped.length, 1);
    assert.strictEqual(received.alerts.length, 1);
    assert.strictEqual(received.errors.length, 1);

    assert.strictEqual(
      received.telemetry[0].deviceId,
      "TURBINE-001"
    );

    assert.strictEqual(
      received.telemetry[0].value,
      85
    );

    assert.strictEqual(
      received.started[0].status,
      "running"
    );

    assert.strictEqual(
      received.stopped[0].status,
      "stopped"
    );

    assert.strictEqual(
      received.alerts[0].type,
      "ALERT_TRIGGERED"
    );

    assert.strictEqual(
      received.errors[0].status,
      "error"
    );

    console.log("PASS: Telemetry broadcasting");
    console.log("PASS: Workflow started broadcasting");
    console.log("PASS: Workflow stopped broadcasting");
    console.log("PASS: Alert broadcasting");
    console.log("PASS: Workflow error broadcasting");

    console.log("\nALL SOCKET.IO TESTS PASSED!");
  } finally {
    client.disconnect();

    await new Promise((resolve) => {
      socketServer.close(resolve);
    });

    if (httpServer.listening) {
      await new Promise((resolve) => {
        httpServer.close(resolve);
      });
    }
  }
};

startTest().catch((error) => {
  console.error("Socket test failed:", error);
  process.exitCode = 1;
});
