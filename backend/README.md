# NexusFlow Backend

Express 5 + Mongoose 9 + RxJS 7 + Socket.IO backend for **NexusFlow — Visual IoT Telemetry & Dynamic Rule Engine**.

---

## Stack
- **Runtime / Web:** Node.js, Express `^5.3.0`, Helmet, CORS, Morgan
- **Database:** MongoDB + Mongoose `^9.12.1` (with native Time-Series collection `telemetries`)
- **Stream Processing:** RxJS `^7.8.2`
- **Real-Time Transport:** Socket.IO `^4.8.4`
- **Auth & Security:** `jsonwebtoken` `^9.0.3`, `bcryptjs` `^3.0.3`
- **Outbound Integrations:** `axios` `^1.22.0`

---

## Environment Configuration

Copy `.env.example` to `.env` inside `backend/`:

```dotenv
PORT=5000
NODE_ENV=development
CLIENT_URL=http://localhost:5173
MONGODB_URI=mongodb://127.0.0.1:27017/nexusflow
MONGO_URI=mongodb://127.0.0.1:27017/nexusflow
JWT_SECRET=your_jwt_secret_key_here
JWT_EXPIRES_IN=7d

# Optional benchmark settings (ingestion-benchmark.js)
LOAD_TEST_URL=http://localhost:5000/api/telemetry/bulk
LOAD_DURATION=30
LOAD_CONCURRENCY=20
LOAD_BATCH_SIZE=100
LOAD_REQUEST_TIMEOUT=15000
```

> Both `MONGODB_URI` (used by `config/db.js`) and `MONGO_URI` (used by `scripts/ingestion-benchmark.js`) should point to your MongoDB instance.

---

## Running the Backend

```powershell
# Development (auto-reload with nodemon)
npm run dev

# Production / standard start
npm start
```

Startup flow in [server.js](server.js):
1. Connects to MongoDB and calls `ensureTimeSeriesCollection()` (`config/db.js`) to ensure `telemetries` exists as a native Time-Series collection.
2. Starts the default `streamProcessor.service.js`.
3. Initializes Socket.IO (`services/socket.service.js`) on the HTTP server.
4. Registers graceful `SIGTERM` / `SIGINT` handlers to flush `executionMetrics`, close Socket.IO, and disconnect Mongoose cleanly.

---

## Stream Compiler & Node Registry

Located in `compiler/`:
1. **`graphParser.js`**: Validates top-level graph payload, indexes nodes/edges, builds incoming/outgoing adjacency maps, and identifies source/terminal nodes.
2. **`graphValidator.js`**: Rejects unsupported node types, invalid node configs (`sensor`, `movingAverage`, `mathOperation`, `threshold`, `smsAlert`, `actionTrigger`, `webhook`), edge errors, and cyclic graphs.
3. **`graphSorter.js`**: Performs Kahn's topological sort (`O(V + E)` using an index pointer queue) to compute execution order.
4. **`nodeRegistry.js`**: Maps `NODE_TYPES` (`constants/graph.constants.js`) to operator factories inside `compiler/nodes/`.
5. **`pipelineBuilder.js`**: Connects compiled nodes into an RxJS Observable pipeline, wiring optional `context.onNodeEvent` traces for live Socket.IO `workflow:node_activity` highlighting.
6. **`services/streamCompiler.service.js`**: Exposes `compile(graph, options)` and `execute(graph, options)`.
7. **`services/workflowRuntime.service.js`**: Manages `workflowStates` & `activeWorkflows` maps, prevents duplicate runs (`409 Conflict`), records `WorkflowExecution` & `AlertHistory` records, and broadcasts lifecycle/alert Socket.IO events.

---

## Mongoose Data Models

| Model | Collection | Key Fields |
| :--- | :--- | :--- |
| `User` ([user.model.js](models/user.model.js)) | `users` | `name`, `email` (unique), `password` (bcryptjs hashed, `select: false`), `role` (`admin` \| `operator` \| `viewer`, default `operator`) |
| `Graph` ([graph.model.js](models/graph.model.js)) | `graphs` | `name`, `description`, `config` (`version`, `executionMode`, `isEnabled`), `nodes[]`, `edges[]`, `status` |
| `Telemetry` ([telemetry.model.js](models/telemetry.model.js)) | `telemetries` *(Time-Series)* | `timestamp` (`timeField`), `metadata: { deviceId, metric }` (`metaField`), `value` (`Number`), `granularity: "seconds"` |
| `AlertHistory` ([alertHistory.model.js](models/alertHistory.model.js)) | `alerthistories` | `eventId` (unique), `workflowId` (ref `Graph`), `nodeId`, `deviceId`, `metric`, `processedValue`, `severity`, `type`, `message`, `telemetryTimestamp`, `triggeredAt`, `notificationResults[]` |
| `WorkflowExecution` ([workflowExecution.model.js](models/workflowExecution.model.js)) | `workflowexecutions` | `executionId` (unique), `workflowId` (ref `Graph`), `workflowName`, `status`, `startedAt`, `endedAt`, `durationMs`, `telemetryProcessed`, `alertsGenerated`, `notificationsSent`, `error`, `metadata` |

---

## RBAC & Route Security

Roles and permissions are centralized in [constants/rbac.constants.js](constants/rbac.constants.js) and enforced by `protect`, `authorize(...)`, and `requirePermission(...)` in [middleware/auth.middleware.js](middleware/auth.middleware.js).

- Control-plane routes (`/api/graphs`, `/api/rules`, `/api/history`, `/api/dashboard`, `/api/telemetry` queries, `/api/telemetry/mock`, `/api/auth/permissions`, `/api/auth/users`) require a valid JWT `Bearer` token and matching role.
- Device/gateway telemetry ingestion (`POST /api/telemetry`, `POST /api/telemetry/bulk`) and `GET /api/health` / `GET /api/auth/roles` remain open for IoT sensors, load benchmarks, health checks, and registration UI role metadata.

---

## Available Scripts (`backend/package.json`)

| Script | Description |
| :--- | :--- |
| `npm start` / `npm run dev` | Run HTTP + Socket.IO server |
| `npm run test:rbac` | Verify `401` / `403` / `200` permissions across `viewer`, `operator`, and `admin` |
| `npm run test:parser` | Test React Flow JSON parser |
| `npm run test:validator` | Test structural, config, and cycle validation |
| `npm run test:sorter` | Test Kahn's topological sorting |
| `npm run test:compiler` | Test end-to-end RxJS compilation |
| `npm run test:pipeline` | Test `nodeRegistry` + `pipelineBuilder` execution |
| `npm run test:core-nodes` | Test `sensor`, `movingAverage`, `mathOperation`, `threshold` |
| `npm run test:live-telemetry` | Test shared `telemetrySubject` broadcasting |
| `npm run test:action` | Test `actionTrigger` alert event generation |
| `npm run test:rules` | Test workflow start/stop/status/conflict APIs |
| `npm run test:socket` | Test Socket.IO client & room events |
| `npm run test:sms` | Test `smsAlert` + mock SMS delivery |
| `npm run test:webhook` | Test `webhook` HTTP POST delivery & failure capture |
| `npm run test:history` | Test `AlertHistory`, `WorkflowExecution` & `/api/history` APIs |
| `npm run test:performance` | Measure in-memory RxJS stream throughput (`100,000` events) |
| `npm run test:part1` | Live MongoDB Time-Series + User + Graph check |
| `npm run test:e2e:workflow` | Live MongoDB Auth + Graph + Runtime Start/Stop + Telemetry E2E |
| `npm run test:ingestion` | Live `/api/telemetry/bulk` benchmark saving JSON reports in `backend/reports/` |
