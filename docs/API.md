# NexusFlow API & Socket.IO Reference

Base URL (direct): `http://localhost:5000/api`  
Base URL (via Vite dev proxy): `http://localhost:5173/api`

Protected endpoints expect header:
```http
Authorization: Bearer <jwt_token>
```

---

## 1. Health Endpoint

### `GET /api/health` *(Public)*
Returns live server, MongoDB connection, and workflow runtime status.
```json
{
  "success": true,
  "message": "NexusFlow backend is running",
  "environment": "development",
  "database": "connected",
  "activeWorkflows": 1,
  "uptimeSeconds": 143,
  "timestamp": "2026-12-21T05:24:04.663Z"
}
```

---

## 2. Authentication & RBAC (`/api/auth`)

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/register` | Public | Register user with `{ name, email, password, role }` (`admin`, `operator`, or `viewer`; defaults to `operator`). Returns `{ token, user }`. |
| `POST` | `/api/auth/login` | Public | Authenticate `{ email, password }`. Returns `{ token, user }` including `permissions`. |
| `GET` | `/api/auth/roles` | Public | Returns metadata and effective capability map for all 3 roles (`viewer`, `operator`, `admin`). |
| `GET` | `/api/auth/me` | Authenticated | Returns current user profile and `permissions`. |
| `GET` | `/api/auth/permissions` | Authenticated | Returns `{ role, permissions, roles }` for current user. |
| `GET` | `/api/auth/users` | `admin` | Lists all user accounts (excluding passwords). |
| `PATCH` | `/api/auth/users/:userId/role` | `admin` | Updates `{ role }` for another user (`400` if attempting self-demotion). |
| `DELETE` | `/api/auth/users/:userId` | `admin` | Deletes another user account (`400` if attempting self-deletion). |

---

## 3. Workflow Graphs (`/api/graphs`)

| Method | Endpoint | Allowed Roles | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/graphs` | `viewer`, `operator`, `admin` | List all saved workflows sorted by `updatedAt` desc. |
| `GET` | `/api/graphs/:graphId` | `viewer`, `operator`, `admin` | Fetch one workflow graph by MongoDB ObjectId. |
| `POST` | `/api/graphs` | `operator`, `admin` | Validate structure & save a new React Flow graph (`name`, `description`, `config`, `nodes`, `edges`). |
| `PUT` | `/api/graphs/:graphId` | `operator`, `admin` | Update an existing workflow graph. |
| `POST` | `/api/graphs/validate` | `operator`, `admin` | Run Stream Compiler `graphParser` + `graphValidator` (cycles, node configs, topology) without saving. |
| `DELETE` | `/api/graphs/:graphId` | `admin` | Permanently delete a workflow graph. |

---

## 4. Telemetry Ingestion & Queries (`/api/telemetry`)

| Method | Endpoint | Allowed Roles | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/telemetry` | M2M / Public | Ingest single reading (`{ deviceId, metric, value, timestamp? }` or `{ metadata: { deviceId, metric }, value, timestamp? }`) into Time-Series MongoDB and publish to `telemetryStream$`. |
| `POST` | `/api/telemetry/bulk` | M2M / Public | Bulk insert up to `5000` events (accepts array body, `{ events: [...] }`, or `{ readings: [...] }`) and broadcast via `publishTelemetryBatch`. |
| `POST` | `/api/telemetry/mock` | `operator`, `admin` | Generate `{ count }` synthetic readings across sample devices, persist to MongoDB, and publish to live stream. |
| `GET` | `/api/telemetry` | `viewer`, `operator`, `admin` | Query readings filtered by `deviceId`, `metric`, `startDate`, `endDate`, `limit`, `page`. |
| `GET` | `/api/telemetry/stats` | `viewer`, `operator`, `admin` | Return `totalReadings`, `connectedDevices`, `devices[]`, and `metrics[]`. |

---

## 5. Workflow Execution & Rules (`/api/rules`)

| Method | Endpoint | Allowed Roles | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/rules/active` | `viewer`, `operator`, `admin` | List currently active workflow IDs and count. |
| `GET` | `/api/rules/:graphId/status` | `viewer`, `operator`, `admin` | Get runtime status (`running`, `stopped`, `starting`, `error`), `executionId`, `startedAt`, `stoppedAt`. |
| `GET` | `/api/rules/:graphId/logs` | `viewer`, `operator`, `admin` | Retrieve persisted `WorkflowExecution` logs for `:graphId` (supports `page`, `limit`, `status`). |
| `POST` | `/api/rules/:graphId/start` | `operator`, `admin` | Compile saved graph into RxJS pipeline and subscribe to telemetry (`409` if already running, `400` if disabled). |
| `POST` | `/api/rules/:graphId/stop` | `operator`, `admin` | Unsubscribe active RxJS pipeline and finalize execution log (`409` if not running). |

---

## 6. Alert History & Execution Logs (`/api/history`)

Requires `viewer`, `operator`, or `admin`:
- `GET /api/history/alerts` — Filters: `workflowId`, `deviceId`, `severity` (`info` | `warning` | `critical`), `type`, `from`, `to`, `page`, `limit`.
- `GET /api/history/alerts/:eventId` — Single alert record by `eventId`.
- `GET /api/history/executions` — Filters: `workflowId`, `status` (`starting` | `running` | `stopped` | `completed` | `failed`), `from`, `to`, `page`, `limit`.
- `GET /api/history/executions/:executionId` — Single execution record by `executionId`.

---

## 7. Dashboard Aggregation (`/api/dashboard`)

- `GET /api/dashboard/stats` (`viewer`, `operator`, `admin`) — Returns `totalWorkflows`, `enabledWorkflows`, `activeWorkflows`, `runningWorkflowIds`, `connectedDevices`, `devices`, `metrics`, `totalReadings`, `totalAlerts`, `recentAlerts`, `recentTelemetry`, and `recentWorkflows`.

---

## 8. Socket.IO Real-Time Events

### Client → Server
- `workflow:join` (`graphId`) → joins room `workflow:<graphId>`, replies with `workflow:joined`
- `workflow:leave` (`graphId`) → leaves room `workflow:<graphId>`, replies with `workflow:left`

### Server → Client
- `telemetry:update` — Broadcast for single telemetry ingestion
- `telemetry:batch` — Broadcast for bulk telemetry batch (`{ count, events, receivedAt }`)
- `workflow:started` — Broadcast when workflow runtime starts
- `workflow:stopped` — Broadcast when workflow runtime stops
- `workflow:error` — Broadcast on runtime compilation or stream error
- `workflow:node_activity` — Emitted to room `workflow:<graphId>` per processed node (`{ graphId, nodeId, deviceId, metric, value, rawValue, timestamp }`)
- `alert:triggered` — Broadcast on `ActionTrigger`, `SMS Alert`, or `Webhook` alert generation
- `notification:sms` — Broadcast when `sendMockSMS` records a mock SMS dispatch
- `webhook:result` — Broadcast with outbound webhook HTTP status/payload or failure details
