# NexusFlow Frontend

Dark-themed React + Vite control plane for **NexusFlow — Visual IoT Telemetry & Dynamic Rule Engine**.

---

## Stack
- **Framework / Build:** React `^18.3.1`, Vite `^6.1.1`, React Router `^6.28.0`
- **Workflow Canvas:** `@xyflow/react` `^12.4.4`
- **Charts:** `recharts` `^2.15.1`
- **Networking:** `axios` `^1.7.9`, `socket.io-client` `^4.8.1`
- **Styling / Icons:** Tailwind CSS `^3.4.17`, `lucide-react` `^0.475.0`

---

## Local Development

```powershell
cd frontend
npm install
npm run dev      # Starts Vite dev server at http://localhost:5173
```

Other scripts:
- `npm run build` — Production Vite bundle into `dist/`
- `npm run preview` — Preview built bundle locally

### Proxy Configuration ([vite.config.js](vite.config.js))
Vite proxies both REST and WebSocket traffic to the backend at `http://localhost:5000`:
- `/api` → `http://localhost:5000` (`changeOrigin: true`)
- `/socket.io` → `http://localhost:5000` (`ws: true`, `changeOrigin: true`)

---

## Application Routes & RBAC Behavior

Authentication state is managed in [src/context/AuthContext.jsx](src/context/AuthContext.jsx), which attaches JWT tokens via [src/services/api.js](src/services/api.js), loads `/api/auth/me` permissions, and exposes `role`, `permissions`, and `can(permissionKey)`.

| Route | Page | Viewer | Operator | Administrator |
| :--- | :--- | :--- | :--- | :--- |
| `/login`, `/register` | [Login.jsx](src/pages/Login.jsx), [Register.jsx](src/pages/Register.jsx) | Public (selects role with dynamic permission preview) | Public | Public |
| `/`, `/dashboard` | [Dashboard.jsx](src/pages/Dashboard.jsx) | Live telemetry chart, alerts, devices, runtime status | Same + `Create Workflow` CTA | Same + `Create Workflow` CTA |
| `/workflows` | [WorkflowList.jsx](src/pages/WorkflowList.jsx) | View status, logs, and inspect (`Eye`) | Same + Start/Stop & Edit | Same + Delete workflow |
| `/builder` | [WorkflowBuilder.jsx](src/pages/WorkflowBuilder.jsx) | Blocked by `PermissionRoute` (`workflows:create`) | Full drag-drop builder + validate/save/run | Full drag-drop builder + validate/save/run |
| `/builder/:id` | [WorkflowBuilder.jsx](src/pages/WorkflowBuilder.jsx) | **Read-Only** inspect mode with live node highlights & alerts | Full edit + Start/Stop + live highlights | Full edit + Start/Stop + live highlights |
| `/monitoring` | [Monitoring.jsx](src/pages/Monitoring.jsx) | Live telemetry stream & filters (simulator hidden) | Live stream + Mock Telemetry Simulator | Live stream + Mock Telemetry Simulator |
| `/history` | [History.jsx](src/pages/History.jsx) | Paginated/filtered Alert History & Execution Logs | Same | Same |
| `/settings` | [Settings.jsx](src/pages/Settings.jsx) | Profile, live DB/Socket diagnostics & RBAC matrix | Same | Same + **User & Role Management table** |

---

## Custom React Flow Nodes (`src/components/nodes/`)
All 7 node components support live execution highlighting (`_active`) and processed reading badges via [LiveValueBadge.jsx](src/components/nodes/LiveValueBadge.jsx):
- `SensorNode.jsx` (`sensor`)
- `MovingAverageNode.jsx` (`movingAverage`)
- `MathOperationNode.jsx` (`mathOperation`)
- `ThresholdNode.jsx` (`threshold`)
- `SmsAlertNode.jsx` (`smsAlert`)
- `ActionTriggerNode.jsx` (`actionTrigger`)
- `WebhookNode.jsx` (`webhook`)

Transient runtime display fields (`_active`, `_lastValue`, `_triggered`) are stripped by `serializeGraph()` in `WorkflowBuilder.jsx` before saving or validating graphs.

---

## Real-Time Socket Hooks ([src/hooks/useSocketEvents.js](src/hooks/useSocketEvents.js))
- `useSocketStatus()`: Tracks live WebSocket connection status (`CONNECTED` / `RECONNECTING` / `OFFLINE`) displayed in `Navbar`, `Sidebar`, `Dashboard`, `Monitoring`, and `Settings`.
- `useSocketEvents(handlers)`: Subscribes/unsubscribes cleanly to `telemetry:update`, `telemetry:batch`, `workflow:started`, `workflow:stopped`, `workflow:error`, `workflow:node_activity`, `alert:triggered`, `notification:sms`, and `webhook:result`.
