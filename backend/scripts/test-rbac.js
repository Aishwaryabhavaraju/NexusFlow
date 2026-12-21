const assert = require("assert");
const http = require("http");
const mongoose = require("mongoose");
const jwt = require("jsonwebtoken");
const { once } = require("events");

const app = require("../app");
const User = require("../models/user.model");
const Graph = require("../models/graph.model");
const Telemetry = require("../models/telemetry.model");
const AlertHistory = require("../models/alertHistory.model");
const WorkflowExecution = require("../models/workflowExecution.model");

const JWT_SECRET = process.env.JWT_SECRET || "nexusflow_jwt_secret_dev_key_2026";

console.log("\n=========================================");
console.log("RBAC AUTHORIZATION & ROLE PERMISSIONS TEST");
console.log("=========================================\n");

const viewerId = new mongoose.Types.ObjectId().toString();
const operatorId = new mongoose.Types.ObjectId().toString();
const adminId = new mongoose.Types.ObjectId().toString();
const graphId = new mongoose.Types.ObjectId().toString();

const users = new Map([
  [viewerId, { _id: viewerId, name: "Viewer User", email: "viewer@nexusflow.io", role: "viewer", createdAt: new Date() }],
  [operatorId, { _id: operatorId, name: "Operator User", email: "operator@nexusflow.io", role: "operator", createdAt: new Date() }],
  [adminId, { _id: adminId, name: "Admin User", email: "admin@nexusflow.io", role: "admin", createdAt: new Date() }]
]);

const sign = (id) => jwt.sign({ id }, JWT_SECRET);
const tokens = {
  viewer: sign(viewerId),
  operator: sign(operatorId),
  admin: sign(adminId)
};

// In-memory Mongoose stubs
User.findById = async (id) => users.get(String(id)) || null;
User.find = () => ({
  sort: () => ({
    lean: async () => Array.from(users.values())
  })
});
User.findByIdAndUpdate = async (id, update) => {
  const existing = users.get(String(id));
  if (!existing) return null;
  Object.assign(existing, update);
  return existing;
};
User.findByIdAndDelete = async (id) => {
  const existing = users.get(String(id));
  if (!existing) return null;
  users.delete(String(id));
  return existing;
};

const sampleGraph = {
  _id: graphId,
  name: "RBAC Test Graph",
  config: { version: "1.0", executionMode: "realtime", isEnabled: true },
  nodes: [
    { id: "sensor-1", type: "sensor", position: { x: 0, y: 0 }, data: { deviceId: "DEV-1", metric: "temp" } },
    { id: "action-1", type: "actionTrigger", position: { x: 200, y: 0 }, data: { actionType: "alert", message: "High temp" } }
  ],
  edges: [{ id: "e1", source: "sensor-1", target: "action-1" }]
};

const graphStore = new Map([[graphId, sampleGraph]]);
Graph.create = async (doc) => {
  const id = new mongoose.Types.ObjectId().toString();
  const saved = { _id: id, ...doc };
  graphStore.set(id, saved);
  return saved;
};
Graph.find = () => {
  const arr = Array.from(graphStore.values());
  const chain = Promise.resolve(arr);
  chain.sort = () => chain;
  chain.limit = (n) => {
    const sliced = Promise.resolve(arr.slice(0, n));
    sliced.select = () => sliced;
    sliced.lean = async () => arr.slice(0, n);
    return sliced;
  };
  chain.select = () => chain;
  chain.lean = async () => arr;
  return chain;
};
Graph.findById = async (id) => {
  const g = graphStore.get(String(id));
  return g ? { ...g, toObject: () => ({ ...g }) } : null;
};
Graph.findByIdAndUpdate = async (id, doc) => {
  if (!graphStore.has(String(id))) return null;
  const updated = { _id: id, ...doc };
  graphStore.set(String(id), updated);
  return updated;
};
Graph.findByIdAndDelete = async (id) => {
  const g = graphStore.get(String(id)) || null;
  graphStore.delete(String(id));
  return g;
};
Graph.countDocuments = async () => graphStore.size;

const emptyChain = () => {
  const arr = [];
  const p = Promise.resolve(arr);
  p.sort = () => emptyChain();
  p.skip = () => emptyChain();
  p.limit = () => emptyChain();
  p.lean = async () => arr;
  return p;
};
Telemetry.countDocuments = async () => 0;
Telemetry.distinct = async () => [];
Telemetry.find = () => emptyChain();
AlertHistory.countDocuments = async () => 0;
AlertHistory.find = () => emptyChain();
WorkflowExecution.create = async (doc) => doc;
WorkflowExecution.find = () => emptyChain();
WorkflowExecution.countDocuments = async () => 0;
WorkflowExecution.findOneAndUpdate = async () => null;

const callApi = (server, method, path, token = null, body = null) =>
  new Promise((resolve, reject) => {
    const { port } = server.address();
    const payload = body ? JSON.stringify(body) : null;
    const headers = { "Content-Type": "application/json" };
    if (token) headers.Authorization = `Bearer ${token}`;
    if (payload) headers["Content-Length"] = Buffer.byteLength(payload);

    const req = http.request(
      { hostname: "127.0.0.1", port, path, method, headers },
      (res) => {
        let raw = "";
        res.on("data", (c) => (raw += c));
        res.on("end", () => resolve({ status: res.statusCode, body: raw ? JSON.parse(raw) : {} }));
      }
    );
    req.on("error", reject);
    if (payload) req.write(payload);
    req.end();
  });

const run = async () => {
  const server = http.createServer(app);
  server.listen(0, "127.0.0.1");
  await once(server, "listening");

  try {
    // 1. Public role metadata & health
    const rolesRes = await callApi(server, "GET", "/api/auth/roles");
    assert.strictEqual(rolesRes.status, 200);
    assert.strictEqual(rolesRes.body.data.length, 3);
    console.log("PASS: GET /api/auth/roles returns 3 dynamic role definitions");

    // 2. Unauthenticated requests rejected with 401
    for (const [method, path] of [
      ["GET", "/api/graphs"],
      ["GET", "/api/dashboard/stats"],
      ["GET", "/api/history/alerts"],
      ["GET", "/api/rules/active"],
      ["POST", "/api/telemetry/mock"],
      ["GET", "/api/auth/users"]
    ]) {
      const res = await callApi(server, method, path);
      assert.strictEqual(res.status, 401, `${method} ${path} should return 401 without token`);
    }
    console.log("PASS: Unauthenticated control-plane routes return 401");

    // 3. Viewer permissions (read allowed, mutations forbidden)
    for (const path of [
      "/api/auth/permissions",
      "/api/graphs",
      `/api/graphs/${graphId}`,
      "/api/rules/active",
      `/api/rules/${graphId}/status`,
      `/api/rules/${graphId}/logs`,
      "/api/history/alerts",
      "/api/dashboard/stats",
      "/api/telemetry/stats"
    ]) {
      const res = await callApi(server, "GET", path, tokens.viewer);
      assert.strictEqual(res.status, 200, `Viewer GET ${path} should succeed`);
    }
    for (const [method, path, body] of [
      ["POST", "/api/graphs", sampleGraph],
      ["POST", "/api/graphs/validate", sampleGraph],
      ["PUT", `/api/graphs/${graphId}`, sampleGraph],
      ["DELETE", `/api/graphs/${graphId}`],
      ["POST", `/api/rules/${graphId}/start`],
      ["POST", `/api/rules/${graphId}/stop`],
      ["POST", "/api/telemetry/mock", { count: 2 }],
      ["GET", "/api/auth/users"]
    ]) {
      const res = await callApi(server, method, path, tokens.viewer, body);
      assert.strictEqual(res.status, 403, `Viewer ${method} ${path} should return 403`);
    }
    console.log("PASS: Viewer role is read-only and gets 403 on all mutation/admin actions");

    // 4. Operator permissions (build/edit/execute allowed, delete graph & manage users forbidden)
    const opCreate = await callApi(server, "POST", "/api/graphs", tokens.operator, sampleGraph);
    assert.strictEqual(opCreate.status, 201);
    const createdId = opCreate.body.data._id;

    const opStart = await callApi(server, "POST", `/api/rules/${createdId}/start`, tokens.operator);
    assert.strictEqual(opStart.status, 200);
    const opStop = await callApi(server, "POST", `/api/rules/${createdId}/stop`, tokens.operator);
    assert.strictEqual(opStop.status, 200);

    const opDelete = await callApi(server, "DELETE", `/api/graphs/${createdId}`, tokens.operator);
    assert.strictEqual(opDelete.status, 403, "Operator cannot delete workflow");

    const opUsers = await callApi(server, "GET", "/api/auth/users", tokens.operator);
    assert.strictEqual(opUsers.status, 403, "Operator cannot list users");
    console.log("PASS: Operator can create/execute workflows, blocked (403) from delete & user management");

    // 5. Admin permissions (full access including delete workflow & manage users)
    const adminUsers = await callApi(server, "GET", "/api/auth/users", tokens.admin);
    assert.strictEqual(adminUsers.status, 200);
    assert.strictEqual(adminUsers.body.data.length, 3);

    const selfDemote = await callApi(
      server,
      "PATCH",
      `/api/auth/users/${adminId}/role`,
      tokens.admin,
      { role: "viewer" }
    );
    assert.strictEqual(selfDemote.status, 400, "Admin cannot demote own account");

    const promoteViewer = await callApi(
      server,
      "PATCH",
      `/api/auth/users/${viewerId}/role`,
      tokens.admin,
      { role: "operator" }
    );
    assert.strictEqual(promoteViewer.status, 200);
    assert.strictEqual(promoteViewer.body.data.role, "operator");

    const adminDeleteGraph = await callApi(server, "DELETE", `/api/graphs/${createdId}`, tokens.admin);
    assert.strictEqual(adminDeleteGraph.status, 200);

    const adminDeleteUser = await callApi(server, "DELETE", `/api/auth/users/${viewerId}`, tokens.admin);
    assert.strictEqual(adminDeleteUser.status, 200);
    console.log("PASS: Administrator can manage users/roles and delete workflows");

    console.log("\n=========================================");
    console.log("ALL RBAC AUTHORIZATION TESTS PASSED!");
    console.log("=========================================\n");
  } finally {
    server.close();
  }
};

run().catch((err) => {
  console.error("RBAC TEST FAILED:", err);
  process.exit(1);
});
