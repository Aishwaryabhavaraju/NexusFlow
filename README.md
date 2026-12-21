# NexusFlow — Visual IoT Telemetry & Dynamic Rule Engine

NexusFlow is a full-stack MERN + RxJS no-code IoT workflow automation platform. Users visually design telemetry processing pipelines on a React Flow canvas, serialize them to MongoDB, compile graphs into executable RxJS observable streams, ingest high-throughput sensor telemetry into native MongoDB Time-Series storage, evaluate rule thresholds in real time, and monitor alerts, SMS/webhook notifications, and execution logs over Socket.IO.

---

## Key Capabilities

### 1. Visual Workflow Builder & Live Execution View
- **React Flow Canvas** (`@xyflow/react`): Drag-and-drop workflow builder supporting **7 node types** (`sensor`, `movingAverage`, `mathOperation`, `threshold`, `smsAlert`, `actionTrigger`, `webhook`), edge wiring, zoom/pan/minimap, validation, and JSON serialization.
- **Live Node Visualization**: Active workflows join Socket.IO room `workflow:<graphId>` and render live node ring highlights, edge animations, processed telemetry badges (`_lastValue`), and an in-canvas live alerts drawer.

### 2. RxJS Stream Compiler & Runtime Engine
- **Compilation Pipeline**: `React Flow JSON` → `graphParser` → `graphValidator` (topology, config & cycle checks) → `graphSorter` (Kahn's topological sort) → `nodeRegistry` → `pipelineBuilder` → executable RxJS `Observable`.
- **Modular Node Operators**:
  - `sensor`: Filters the shared `telemetryStream$` by `deviceId` and `metric`.
  - `movingAverage`: O(1) circular-buffer rolling average over configurable `windowSize` (`1`–`10000`).
  - `mathOperation`: `add`, `subtract`, `multiply`, `divide` (with divide-by-zero validation).
  - `threshold`: `gt`, `gte`, `lt`, `lte`, `eq` stream filter.
  - `smsAlert`: Generates `SMS_ALERT_TRIGGERED` events and dispatches via mock SMS service (`sendMockSMS`).
  - `actionTrigger`: Generates structured `ALERT_TRIGGERED` events with severity (`info`, `warning`, `critical`).
  - `webhook`: Sends outbound HTTP `POST` JSON alerts with timeout & response capture via `axios`.
- **Runtime Lifecycle**: Start, stop, status, and execution logs APIs (`/api/rules/*`) with duplicate-start prevention (`409 Conflict`), MongoDB `WorkflowExecution` logging, buffered `executionMetrics`, and graceful `SIGTERM`/`SIGINT` shutdown.

### 3. Native MongoDB Time-Series & Persistence
- **`telemetries` collection**: Native MongoDB Time-Series collection configured with `timeField: "timestamp"`, `metaField: "metadata"` (`deviceId`, `metric`), and `granularity: "seconds"`.
- **Persistent Alert & Execution History**: `AlertHistory` (`alerthistories`) and `WorkflowExecution` (`workflowexecutions`) collections exposed via paginated/filtered `/api/history` APIs.

### 4. Role-Based Access Control (RBAC) & Dynamic UI
Defined in `backend/constants/rbac.constants.js` and enforced via JWT (`protect`) + `authorize(...)`:
- **`viewer`**: Read-only access to dashboards, workflows (read-only canvas inspection), live telemetry monitoring, alerts, execution logs, and personal profile/permissions. Blocked (`403`) from creating/editing/deleting workflows, starting/stopping pipelines, simulating telemetry, or managing users.
- **`operator`**: Viewer permissions plus creating/editing/validating workflows, starting/stopping workflow executions, and simulating mock telemetry. Blocked (`403`) from deleting workflows and managing user accounts.
- **`admin`**: Full control including workflow deletion and live **User & Role Management** on the Settings page (`/settings`).

---

## Architecture

```text
React 18 + Vite Frontend (http://localhost:5173)
  │  REST (/api/*) & WebSocket (/socket.io proxied via Vite)
  ▼
Express 5 + Socket.IO Server (http://localhost:5000)
  ├── /api/auth       ──► JWT + bcryptjs + RBAC permissions & Admin user management
  ├── /api/graphs     ──► React Flow Graph CRUD + compiler graph validation
  ├── /api/telemetry  ──► Validation ─► MongoDB Time-Series (`telemetries`)
  │                                   └─► Shared RxJS Subject (`telemetryStream$`)
  ├── /api/rules      ──► workflowRuntime.service ─► StreamCompiler (RxJS pipeline)
  │                        └─► AlertHistory, WorkflowExecution, Mock SMS, Webhook POST
  ├── /api/history    ──► Alert & workflow execution log queries
  └── /api/dashboard  ──► Live metrics, device readings, alerts, active rules
```

---

## Folder Structure

```text
NexusFlow/
├── README.md
├── docs/
│   └── API.md                         # REST API & Socket.IO event reference
├── backend/
│   ├── README.md
│   ├── .env.example
│   ├── app.js                         # Express app, middleware & route mounting
│   ├── server.js                      # HTTP + Socket.IO server & graceful shutdown
│   ├── config/db.js                   # MongoDB connection + Time-Series bootstrap
│   ├── constants/
│   │   ├── graph.constants.js         # NODE_TYPES, EDGE_TYPES, DEFAULT_GRAPH_CONFIG
│   │   └── rbac.constants.js          # ROLES, ROLE_PERMISSIONS & role metadata
│   ├── compiler/
│   │   ├── compiler.constants.js
│   │   ├── graphParser.js
│   │   ├── graphValidator.js
│   │   ├── graphSorter.js             # Kahn's topological sort
│   │   ├── nodeRegistry.js
│   │   ├── pipelineBuilder.js
│   │   └── nodes/                     # sensor, movingAverage, mathOperation, threshold, smsAlert, actionTrigger, webhook
│   ├── controllers/                   # auth, graph, telemetry, rule, history, dashboard
│   ├── middleware/                    # protect, authorize, requirePermission, errorHandler
│   ├── models/                        # User, Graph, Telemetry, AlertHistory, WorkflowExecution
│   ├── routes/                        # Express route definitions with RBAC
│   ├── services/                      # streamCompiler, workflowRuntime, telemetryStream, socket, notification, webhook, alertHistory, executionLog, executionMetrics, streamProcessor
│   ├── utils/                         # AppError, asyncHandler, socket, validateGraph
│   └── scripts/                       # Unit, RBAC, Socket.IO, E2E, and ingestion benchmark scripts
└── frontend/
    ├── README.md
    ├── vite.config.js                 # Dev server (5173) + /api & /socket.io proxy
    └── src/
        ├── App.jsx                    # ProtectedRoute + PermissionRoute RBAC guards
        ├── context/AuthContext.jsx    # JWT auth, dynamic permissions & can() helper
        ├── hooks/useSocketEvents.js   # useSocketStatus() & typed Socket.IO bindings
        ├── services/                  # Axios client (api.js) & Socket.IO client (socket.js)
        ├── components/layout/         # AppLayout, Navbar, Sidebar
        ├── components/nodes/          # Custom React Flow nodes + LiveValueBadge
        ├── components/workflow/       # NodePalette, NodeConfigPanel (supports readOnly)
        └── pages/                     # Dashboard, WorkflowBuilder, WorkflowList, Monitoring, History, Settings, Login, Register
```

---

## Prerequisites & Local Setup

- **Node.js** `>= 18`
- **MongoDB** `>= 6.0` running locally on `127.0.0.1:27017` (or configured via `MONGODB_URI`)

### 1. Configure & Start Backend

```powershell
cd backend
npm install
Copy-Item .env.example .env   # Adjust MONGODB_URI and JWT_SECRET as needed
npm run dev                   # Or: npm start
```

The backend listens on `http://localhost:5000` and initializes the native `telemetries` Time-Series collection automatically.

### 2. Start Frontend

```powershell
cd frontend
npm install
npm run dev
```

Open **http://localhost:5173** in your browser. Vite proxies `/api` and `/socket.io` requests to `http://localhost:5000`.

---

## Testing & Verification

### Frontend Production Build

```powershell
npm --prefix frontend run build
```

### Backend Unit, Compiler, RBAC & Integration Suites

```powershell
npm --prefix backend run test:rbac            # RBAC 401/403/200 matrix (viewer, operator, admin)
npm --prefix backend run test:parser          # Graph parser
npm --prefix backend run test:validator       # Graph validator (cycles, invalid types/configs)
npm --prefix backend run test:sorter          # Kahn's topological sort
npm --prefix backend run test:compiler        # Stream compiler end-to-end stream
npm --prefix backend run test:pipeline        # Node registry & pipeline builder
npm --prefix backend run test:core-nodes      # Sensor, Moving Average, Math, Threshold
npm --prefix backend run test:live-telemetry  # Shared telemetrySubject streaming
npm --prefix backend run test:action          # Action Trigger structured alert events
npm --prefix backend run test:rules           # Workflow start/stop/status/conflict APIs
npm --prefix backend run test:socket          # Socket.IO event broadcasting
npm --prefix backend run test:sms             # Mock SMS delivery
npm --prefix backend run test:webhook         # Outbound HTTP POST webhook & failure capture
npm --prefix backend run test:history         # AlertHistory & WorkflowExecution APIs
npm --prefix backend run test:performance     # 100,000-event in-memory RxJS throughput benchmark
```

### Live MongoDB End-to-End Tests (requires MongoDB on `127.0.0.1:27017`)

```powershell
npm --prefix backend run test:part1
npm --prefix backend run test:e2e:workflow
node backend/scripts/test-part1-e2e.js
```

### Telemetry Bulk Ingestion Load Benchmark (requires running backend + MongoDB)

```powershell
npm --prefix backend run test:ingestion
```

Observed results against local MongoDB Time-Series (`telemetries`, 30s run, 20 workers, batch size 100, target `5,000 events/sec`):
- **Throughput:** `9,770.79 events/sec` (`295,000` events inserted across `2,950` HTTP requests, `0` failures)
- **Latency:** Min `126.09 ms` | Avg `203.29 ms` | P50 `146.11 ms` | P95 `446.69 ms` | P99 `543.79 ms` | Max `605.62 ms`

---

## Known Limitations
- **Single-Process In-Memory Streaming:** `telemetryStream$` (RxJS `Subject`), `activeWorkflows`, and `workflowStates` run in a single Node.js process. Multi-instance horizontal scaling requires Redis Pub/Sub (or Kafka/NATS) and `@socket.io/redis-adapter`.
- **Buffered Execution Metrics:** `telemetryProcessed`, `alertsGenerated`, and `notificationsSent` counters flush periodically and on stop/shutdown (`executionMetrics.service.js`), so an abrupt process crash (`SIGKILL`) may drop recent deltas.
- **Simulated SMS Gateway:** `sendMockSMS` logs delivery records instead of contacting a live telecom provider.

---

## Additional Documentation
- [API & Socket.IO Reference](docs/API.md)
- [Backend Architecture & Guide](backend/README.md)
- [Frontend Architecture & Guide](frontend/README.md)
