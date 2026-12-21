import React, { useState, useEffect, useCallback, useMemo } from "react";
import { Link } from "react-router-dom";
import API from "../services/api";
import { useAuth } from "../context/AuthContext";
import { useSocketEvents, useSocketStatus } from "../hooks/useSocketEvents";
import {
  Workflow,
  Radio,
  Activity,
  AlertTriangle,
  ArrowRight,
  RefreshCw,
  Plus,
  TrendingUp,
  History
} from "lucide-react";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer
} from "recharts";

const Dashboard = () => {
  const { can } = useAuth();
  const socketConnected = useSocketStatus();
  const [stats, setStats] = useState({
    totalWorkflows: 0,
    activeWorkflows: 0,
    runningWorkflowIds: [],
    connectedDevices: 0,
    devices: [],
    metrics: [],
    totalReadings: 0,
    totalAlerts: 0,
    recentAlerts: [],
    recentTelemetry: [],
    recentWorkflows: []
  });
  const [loading, setLoading] = useState(true);
  const [selectedDevice, setSelectedDevice] = useState("");
  const [selectedMetric, setSelectedMetric] = useState("");

  const fetchDashboardStats = useCallback(async () => {
    try {
      const res = await API.get("/dashboard/stats");
      setStats(res.data.data);
    } catch (err) {
      console.error("Dashboard fetch error:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDashboardStats();

    const handleUpdate = () => fetchDashboardStats();
    window.addEventListener("nexusflow:telemetry_updated", handleUpdate);
    return () => window.removeEventListener("nexusflow:telemetry_updated", handleUpdate);
  }, [fetchDashboardStats]);

  const handleTelemetry = useCallback((event) => {
    if (!event) return;
    setStats((prev) => {
      const devices = prev.devices?.includes(event.deviceId)
        ? prev.devices
        : [...(prev.devices || []), event.deviceId];
      const metrics = prev.metrics?.includes(event.metric)
        ? prev.metrics
        : [...(prev.metrics || []), event.metric];

      return {
        ...prev,
        totalReadings: (prev.totalReadings || 0) + 1,
        connectedDevices: devices.length,
        devices,
        metrics,
        recentTelemetry: [
          {
            _id: `${event.deviceId}-${event.timestamp}-${Math.random()}`,
            deviceId: event.deviceId,
            metric: event.metric,
            value: event.value,
            timestamp: event.timestamp || new Date().toISOString()
          },
          ...(prev.recentTelemetry || [])
        ].slice(0, 50)
      };
    });
  }, []);

  const handleTelemetryBatch = useCallback((batch) => {
    const events = batch?.events || [];
    if (events.length === 0) return;

    setStats((prev) => {
      const deviceSet = new Set(prev.devices || []);
      const metricSet = new Set(prev.metrics || []);
      events.forEach((ev) => {
        if (ev.deviceId) deviceSet.add(ev.deviceId);
        if (ev.metric) metricSet.add(ev.metric);
      });

      const mapped = events
        .slice(-30)
        .reverse()
        .map((ev, idx) => ({
          _id: `${ev.deviceId}-${ev.timestamp}-${idx}`,
          deviceId: ev.deviceId,
          metric: ev.metric,
          value: ev.value,
          timestamp: ev.timestamp || new Date().toISOString()
        }));

      return {
        ...prev,
        totalReadings: (prev.totalReadings || 0) + events.length,
        connectedDevices: deviceSet.size,
        devices: Array.from(deviceSet),
        metrics: Array.from(metricSet),
        recentTelemetry: [...mapped, ...(prev.recentTelemetry || [])].slice(0, 50)
      };
    });
  }, []);

  const handleAlert = useCallback((alert) => {
    if (!alert) return;
    setStats((prev) => {
      const id = alert.eventId || alert.alertId || `${Date.now()}`;
      const normalized = {
        id,
        eventId: id,
        deviceId: alert.deviceId,
        metric: alert.metric,
        processedValue: alert.processedValue ?? alert.value,
        severity: alert.severity || "warning",
        type: alert.type || "ALERT_TRIGGERED",
        message: alert.message,
        timestamp: alert.triggeredAt || new Date().toISOString()
      };
      return {
        ...prev,
        totalAlerts: (prev.totalAlerts || 0) + 1,
        recentAlerts: [normalized, ...(prev.recentAlerts || [])].slice(0, 10)
      };
    });
  }, []);

  const handleWorkflowStarted = useCallback((payload) => {
    if (!payload?.graphId) return;
    setStats((prev) => {
      const set = new Set(prev.runningWorkflowIds || []);
      set.add(payload.graphId);
      return {
        ...prev,
        activeWorkflows: set.size,
        runningWorkflowIds: Array.from(set)
      };
    });
  }, []);

  const handleWorkflowStoppedOrError = useCallback((payload) => {
    if (!payload?.graphId) return;
    setStats((prev) => {
      const set = new Set(prev.runningWorkflowIds || []);
      set.delete(payload.graphId);
      return {
        ...prev,
        activeWorkflows: set.size,
        runningWorkflowIds: Array.from(set)
      };
    });
  }, []);

  useSocketEvents({
    onTelemetry: handleTelemetry,
    onTelemetryBatch: handleTelemetryBatch,
    onAlert: handleAlert,
    onWorkflowStarted: handleWorkflowStarted,
    onWorkflowStopped: handleWorkflowStoppedOrError,
    onWorkflowError: handleWorkflowStoppedOrError
  });

  const filteredTelemetry = useMemo(() => {
    return (stats.recentTelemetry || []).filter((r) => {
      if (selectedDevice && r.deviceId !== selectedDevice) return false;
      if (selectedMetric && r.metric !== selectedMetric) return false;
      return true;
    });
  }, [stats.recentTelemetry, selectedDevice, selectedMetric]);

  const chartData = useMemo(() => {
    return filteredTelemetry
      .slice()
      .reverse()
      .map((r) => ({
        time: new Date(r.timestamp).toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit"
        }),
        value: r.value,
        metric: r.metric,
        deviceId: r.deviceId
      }));
  }, [filteredTelemetry]);

  // Latest reading per device
  const currentDeviceReadings = useMemo(() => {
    const latestMap = new Map();
    for (const r of stats.recentTelemetry || []) {
      const key = `${r.deviceId}:${r.metric}`;
      if (!latestMap.has(key)) {
        latestMap.set(key, r);
      }
    }
    return Array.from(latestMap.values()).slice(0, 6);
  }, [stats.recentTelemetry]);

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">
            IoT Telemetry &amp; Rule Engine
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Real-time RxJS stream compilation, live device telemetry, and automated threshold alerts.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <span
            className={`hidden sm:inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-mono ${
              socketConnected
                ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-400"
                : "border-amber-500/30 bg-amber-500/10 text-amber-400"
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                socketConnected ? "bg-emerald-400 animate-pulse" : "bg-amber-400"
              }`}
            />
            {socketConnected ? "LIVE STREAM" : "RECONNECTING"}
          </span>
          <button
            onClick={fetchDashboardStats}
            className="flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-900/80 px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-800 transition-colors"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Refresh</span>
          </button>
          <Link
            to="/history"
            className="flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-900/80 px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-800 transition-colors"
          >
            <History className="h-3.5 w-3.5 text-cyan-400" />
            <span>Alerts &amp; Logs</span>
          </Link>
          {can("workflows:create") && (
            <Link
              to="/builder"
              className="flex items-center gap-1.5 rounded-lg bg-cyan-500 px-3.5 py-1.5 text-xs font-semibold text-slate-950 shadow-md shadow-cyan-500/20 hover:bg-cyan-400 transition-colors"
            >
              <Plus className="h-3.5 w-3.5 stroke-[2.5]" />
              <span>Create Workflow</span>
            </Link>
          )}
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-slate-800/80 bg-slate-900/50 p-5 shadow-lg">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-400">Active Workflows</span>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-cyan-500/10 text-cyan-400">
              <Workflow className="h-4 w-4" />
            </div>
          </div>
          <p className="text-2xl font-bold text-white mt-3 font-mono">
            {stats.activeWorkflows}
            <span className="text-xs font-normal text-slate-500 ml-1.5">/ {stats.totalWorkflows} saved</span>
          </p>
          <div className="flex items-center gap-1.5 mt-2 text-[11px] text-emerald-400 font-medium">
            <span className={`flex h-1.5 w-1.5 rounded-full ${stats.activeWorkflows > 0 ? "bg-emerald-400" : "bg-slate-500"}`} />
            <span>{stats.activeWorkflows > 0 ? "RxJS pipelines running" : "Idle runtime"}</span>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-800/80 bg-slate-900/50 p-5 shadow-lg">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-400">Total Devices</span>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-500/10 text-indigo-400">
              <Radio className="h-4 w-4" />
            </div>
          </div>
          <p className="text-2xl font-bold text-white mt-3 font-mono">{stats.connectedDevices}</p>
          <p className="text-[11px] text-slate-500 mt-2">Connected telemetry sources</p>
        </div>

        <div className="rounded-2xl border border-slate-800/80 bg-slate-900/50 p-5 shadow-lg">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-400">Total Telemetry Readings</span>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-400">
              <Activity className="h-4 w-4" />
            </div>
          </div>
          <p className="text-2xl font-bold text-white mt-3 font-mono">{stats.totalReadings}</p>
          <p className="text-[11px] text-slate-500 mt-2">MongoDB Time-Series stream</p>
        </div>

        <div className="rounded-2xl border border-slate-800/80 bg-slate-900/50 p-5 shadow-lg">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-400">Triggered Alerts</span>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-rose-500/10 text-rose-400">
              <AlertTriangle className="h-4 w-4" />
            </div>
          </div>
          <p className="text-2xl font-bold text-white mt-3 font-mono">{stats.totalAlerts ?? stats.recentAlerts.length}</p>
          <p className="text-[11px] text-rose-400/80 mt-2">Persisted in AlertHistory</p>
        </div>
      </div>

      {/* Main Charts & Feed */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Real-time Telemetry Stream Chart */}
        <div className="lg:col-span-2 rounded-2xl border border-slate-800/80 bg-slate-900/50 p-6 shadow-xl flex flex-col justify-between">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div>
              <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-cyan-400" />
                Live Sensor Readings Over Time
              </h3>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Real-time Socket.IO stream backed by MongoDB Time-Series
              </p>
            </div>

            <div className="flex items-center gap-2">
              <select
                value={selectedDevice}
                onChange={(e) => setSelectedDevice(e.target.value)}
                className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1 text-[11px] text-slate-200 focus:outline-none"
              >
                <option value="">All Devices</option>
                {(stats.devices || []).map((d) => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>

              <select
                value={selectedMetric}
                onChange={(e) => setSelectedMetric(e.target.value)}
                className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1 text-[11px] text-slate-200 focus:outline-none"
              >
                <option value="">All Metrics</option>
                {(stats.metrics || []).map((m) => (
                  <option key={m} value={m}>{m}</option>
                ))}
              </select>

              <Link
                to="/monitoring"
                className="text-xs text-cyan-400 hover:text-cyan-300 flex items-center gap-1 ml-1"
              >
                <span>Details</span>
                <ArrowRight className="h-3 w-3" />
              </Link>
            </div>
          </div>

          <div className="h-64 w-full">
            {chartData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <defs>
                    <linearGradient id="telemetryGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#06b6d4" stopOpacity={0.4} />
                      <stop offset="95%" stopColor="#06b6d4" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                  <XAxis dataKey="time" stroke="#64748b" tick={{ fontSize: 10 }} />
                  <YAxis stroke="#64748b" tick={{ fontSize: 10 }} domain={["auto", "auto"]} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#0f172a",
                      borderColor: "#334155",
                      borderRadius: "0.75rem",
                      fontSize: "11px"
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="value"
                    stroke="#22d3ee"
                    strokeWidth={2}
                    fillOpacity={1}
                    fill="url(#telemetryGrad)"
                    isAnimationActive={false}
                  />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex h-full flex-col items-center justify-center text-slate-500 text-xs">
                <Activity className="h-8 w-8 text-slate-600 mb-2" />
                <span>{loading ? "Loading telemetry..." : "No matching telemetry readings."}</span>
                <span className="text-[11px] text-slate-600">
                  Click "Simulate Telemetry" in the top bar or ingest via API.
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Recent Alerts Feed */}
        <div className="rounded-2xl border border-slate-800/80 bg-slate-900/50 p-6 shadow-xl flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-white flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-rose-400" />
              Active Alerts
            </h3>
            <Link to="/history" className="text-[11px] text-cyan-400 hover:text-cyan-300">
              View History
            </Link>
          </div>

          <div className="space-y-3 flex-1 overflow-y-auto max-h-64">
            {stats.recentAlerts.length > 0 ? (
              stats.recentAlerts.map((alert) => (
                <div
                  key={alert.id || alert.eventId}
                  className="rounded-xl border border-rose-500/20 bg-rose-950/20 p-3.5"
                >
                  <div className="flex items-center justify-between text-[10px] text-rose-400 font-medium">
                    <span className="font-mono bg-rose-950/60 px-1.5 py-0.5 rounded border border-rose-900/40">
                      {alert.deviceId} {alert.processedValue !== undefined ? `• ${alert.processedValue}` : ""}
                    </span>
                    <span>{new Date(alert.timestamp).toLocaleTimeString()}</span>
                  </div>
                  <p className="text-xs text-slate-200 mt-1.5 font-medium leading-relaxed">
                    {alert.message}
                  </p>
                </div>
              ))
            ) : (
              <div className="flex h-40 flex-col items-center justify-center text-slate-500 text-xs text-center">
                <p>No alerts triggered yet.</p>
                <p className="text-[10px] text-slate-600 mt-1">
                  Start a workflow and publish readings above threshold to trigger alerts.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Current Sensor Readings & Workflow Execution Status */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Current Sensor Readings */}
        <div className="rounded-2xl border border-slate-800/80 bg-slate-900/50 p-6 shadow-xl">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-white flex items-center gap-2">
              <Radio className="h-4 w-4 text-cyan-400" />
              Current Sensor Readings
            </h3>
            <Link to="/monitoring" className="text-xs text-cyan-400 hover:text-cyan-300">
              All Devices
            </Link>
          </div>
          {currentDeviceReadings.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {currentDeviceReadings.map((r) => (
                <div
                  key={`${r.deviceId}-${r.metric}`}
                  className="rounded-xl border border-slate-800 bg-slate-950/70 p-3 flex items-center justify-between"
                >
                  <div>
                    <p className="text-xs font-mono font-semibold text-slate-200">{r.deviceId}</p>
                    <p className="text-[11px] text-cyan-400 capitalize">{r.metric}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-mono font-bold text-white">{r.value}</p>
                    <p className="text-[10px] text-slate-500">
                      {new Date(r.timestamp).toLocaleTimeString()}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-slate-500 py-6 text-center">No sensor readings available.</p>
          )}
        </div>

        {/* Workflow Execution Status */}
        <div className="rounded-2xl border border-slate-800/80 bg-slate-900/50 p-6 shadow-xl">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-white flex items-center gap-2">
              <Workflow className="h-4 w-4 text-cyan-400" />
              Workflow Execution Status
            </h3>
            <Link
              to="/workflows"
              className="text-xs text-cyan-400 hover:text-cyan-300 flex items-center gap-1"
            >
              <span>Manage All</span>
              <ArrowRight className="h-3 w-3" />
            </Link>
          </div>

          {stats.recentWorkflows.length > 0 ? (
            <div className="space-y-2.5">
              {stats.recentWorkflows.map((w) => {
                const isRunning = (stats.runningWorkflowIds || []).includes(w._id);
                return (
                  <Link
                    key={w._id}
                    to={`/builder/${w._id}`}
                    className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/70 p-3 hover:border-cyan-500/40 transition-colors"
                  >
                    <div>
                      <p className="text-xs font-semibold text-slate-200">{w.name}</p>
                      <p className="text-[10px] text-slate-500 mt-0.5">
                        {w.nodes?.length || 0} nodes • {w.edges?.length || 0} edges
                      </p>
                    </div>
                    <span
                      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-mono uppercase ${
                        isRunning
                          ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/30"
                          : "bg-slate-800 text-slate-400"
                      }`}
                    >
                      <span className={`h-1.5 w-1.5 rounded-full ${isRunning ? "bg-emerald-400" : "bg-slate-500"}`} />
                      {isRunning ? "running" : "stopped"}
                    </span>
                  </Link>
                );
              })}
            </div>
          ) : (
            <p className="text-xs text-slate-500 py-6 text-center">No workflows configured yet.</p>
          )}
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
