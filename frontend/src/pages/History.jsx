import React, { useState, useEffect, useCallback } from "react";
import { useSearchParams } from "react-router-dom";
import API from "../services/api";
import { useSocketEvents } from "../hooks/useSocketEvents";
import {
  AlertTriangle,
  History as HistoryIcon,
  RefreshCw,
  CheckCircle,
  XCircle,
  Clock,
  Filter
} from "lucide-react";

const History = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = searchParams.get("tab") || "alerts";
  const initialWorkflowId = searchParams.get("workflowId") || "";

  const [activeTab, setActiveTab] = useState(initialTab);
  const [alerts, setAlerts] = useState([]);
  const [executions, setExecutions] = useState([]);
  const [workflows, setWorkflows] = useState([]);
  const [loading, setLoading] = useState(true);

  // Filters & pagination
  const [filterWorkflowId, setFilterWorkflowId] = useState(initialWorkflowId);
  const [filterDeviceId, setFilterDeviceId] = useState("");
  const [filterSeverity, setFilterSeverity] = useState("");
  const [filterStatus, setFilterStatus] = useState("");
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ total: 0, totalPages: 1 });

  const fetchWorkflows = useCallback(async () => {
    try {
      const res = await API.get("/graphs");
      setWorkflows(res.data.data || []);
    } catch {
      // ignore
    }
  }, []);

  const fetchHistory = useCallback(async () => {
    setLoading(true);
    try {
      if (activeTab === "alerts") {
        const params = { page, limit: 15 };
        if (filterWorkflowId) params.workflowId = filterWorkflowId;
        if (filterDeviceId.trim()) params.deviceId = filterDeviceId.trim();
        if (filterSeverity) params.severity = filterSeverity;

        const res = await API.get("/history/alerts", { params });
        setAlerts(res.data.data || []);
        setPagination(res.data.pagination || { total: 0, totalPages: 1 });
      } else {
        const params = { page, limit: 15 };
        if (filterWorkflowId) params.workflowId = filterWorkflowId;
        if (filterStatus) params.status = filterStatus;

        const res = await API.get("/history/executions", { params });
        setExecutions(res.data.data || []);
        setPagination(res.data.pagination || { total: 0, totalPages: 1 });
      }
    } catch (err) {
      console.error("History fetch error:", err);
    } finally {
      setLoading(false);
    }
  }, [activeTab, page, filterWorkflowId, filterDeviceId, filterSeverity, filterStatus]);

  useEffect(() => {
    fetchWorkflows();
  }, [fetchWorkflows]);

  useEffect(() => {
    fetchHistory();
  }, [fetchHistory]);

  const handleLiveEvent = useCallback(() => {
    fetchHistory();
  }, [fetchHistory]);

  useSocketEvents({
    onAlert: handleLiveEvent,
    onSMSResult: handleLiveEvent,
    onWebhookResult: handleLiveEvent,
    onWorkflowStarted: handleLiveEvent,
    onWorkflowStopped: handleLiveEvent,
    onWorkflowError: handleLiveEvent
  });

  const switchTab = (tab) => {
    setActiveTab(tab);
    setPage(1);
    const next = new URLSearchParams(searchParams);
    next.set("tab", tab);
    setSearchParams(next);
  };

  const severityBadge = (sev) => {
    switch (sev) {
      case "critical":
        return "bg-rose-500/15 text-rose-400 border-rose-500/30";
      case "warning":
        return "bg-amber-500/15 text-amber-400 border-amber-500/30";
      default:
        return "bg-cyan-500/15 text-cyan-400 border-cyan-500/30";
    }
  };

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white flex items-center gap-2.5">
            <HistoryIcon className="h-6 w-6 text-cyan-400" />
            Alerts &amp; Execution Logs
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Persistent MongoDB history of triggered alerts, SMS/webhook deliveries, and workflow executions.
          </p>
        </div>

        <button
          onClick={fetchHistory}
          className="flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-900/80 px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-800 transition-colors self-start"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          <span>Refresh</span>
        </button>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-800 pb-3">
        <button
          onClick={() => switchTab("alerts")}
          className={`flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition-colors ${
            activeTab === "alerts"
              ? "bg-rose-500/15 text-rose-400 border border-rose-500/30"
              : "text-slate-400 hover:text-slate-200 hover:bg-slate-900"
          }`}
        >
          <AlertTriangle className="h-3.5 w-3.5" />
          <span>Alert History</span>
        </button>

        <button
          onClick={() => switchTab("executions")}
          className={`flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition-colors ${
            activeTab === "executions"
              ? "bg-cyan-500/15 text-cyan-400 border border-cyan-500/30"
              : "text-slate-400 hover:text-slate-200 hover:bg-slate-900"
          }`}
        >
          <Clock className="h-3.5 w-3.5" />
          <span>Workflow Execution Logs</span>
        </button>
      </div>

      {/* Filters */}
      <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-4 flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-1.5 text-xs text-slate-400">
          <Filter className="h-3.5 w-3.5" />
          <span>Filters:</span>
        </div>

        <select
          value={filterWorkflowId}
          onChange={(e) => {
            setFilterWorkflowId(e.target.value);
            setPage(1);
          }}
          className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-slate-200 focus:outline-none"
        >
          <option value="">All Workflows</option>
          {workflows.map((w) => (
            <option key={w._id} value={w._id}>{w.name}</option>
          ))}
        </select>

        {activeTab === "alerts" ? (
          <>
            <input
              type="text"
              value={filterDeviceId}
              onChange={(e) => {
                setFilterDeviceId(e.target.value);
                setPage(1);
              }}
              placeholder="Device ID (e.g. TURBINE-001)"
              className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-slate-200 placeholder-slate-500 focus:outline-none"
            />

            <select
              value={filterSeverity}
              onChange={(e) => {
                setFilterSeverity(e.target.value);
                setPage(1);
              }}
              className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-slate-200 focus:outline-none"
            >
              <option value="">All Severities</option>
              <option value="info">Info</option>
              <option value="warning">Warning</option>
              <option value="critical">Critical</option>
            </select>
          </>
        ) : (
          <select
            value={filterStatus}
            onChange={(e) => {
              setFilterStatus(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-slate-200 focus:outline-none"
          >
            <option value="">All Statuses</option>
            <option value="running">Running</option>
            <option value="stopped">Stopped</option>
            <option value="completed">Completed</option>
            <option value="failed">Failed</option>
          </select>
        )}
      </div>

      {/* Table */}
      <div className="rounded-2xl border border-slate-800/80 bg-slate-900/50 shadow-xl overflow-hidden">
        <div className="overflow-x-auto">
          {activeTab === "alerts" ? (
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-800 bg-slate-950/60 text-slate-400 uppercase tracking-wider text-[10px]">
                  <th className="py-3 px-4 font-semibold">Timestamp</th>
                  <th className="py-3 px-4 font-semibold">Device / Metric</th>
                  <th className="py-3 px-4 font-semibold">Value</th>
                  <th className="py-3 px-4 font-semibold">Severity</th>
                  <th className="py-3 px-4 font-semibold">Message</th>
                  <th className="py-3 px-4 font-semibold">Notifications</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {alerts.length > 0 ? (
                  alerts.map((a) => (
                    <tr key={a.eventId} className="hover:bg-slate-800/30">
                      <td className="py-3 px-4 font-mono text-[11px] text-slate-400">
                        {new Date(a.triggeredAt).toLocaleString()}
                      </td>
                      <td className="py-3 px-4">
                        <span className="font-mono font-semibold text-slate-200">{a.deviceId}</span>
                        <span className="block text-[10px] text-cyan-400">{a.metric} • {a.type}</span>
                      </td>
                      <td className="py-3 px-4 font-mono font-bold text-white">
                        {Number(a.processedValue).toFixed(2)}
                      </td>
                      <td className="py-3 px-4">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase border ${severityBadge(a.severity)}`}>
                          {a.severity}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-slate-300 max-w-xs truncate">
                        {a.message}
                      </td>
                      <td className="py-3 px-4">
                        {a.notificationResults && a.notificationResults.length > 0 ? (
                          <div className="flex flex-wrap gap-1.5">
                            {a.notificationResults.map((nr, idx) => (
                              <span
                                key={idx}
                                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-mono border ${
                                  nr.status === "sent" || nr.status === "success"
                                    ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20"
                                    : "bg-rose-500/10 text-rose-400 border-rose-500/20"
                                }`}
                              >
                                {nr.status === "sent" || nr.status === "success" ? (
                                  <CheckCircle className="h-3 w-3" />
                                ) : (
                                  <XCircle className="h-3 w-3" />
                                )}
                                {nr.channel.toUpperCase()}: {nr.status}
                                {nr.httpStatus ? ` (${nr.httpStatus})` : ""}
                              </span>
                            ))}
                          </div>
                        ) : (
                          <span className="text-[11px] text-slate-500">System alert</span>
                        )}
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan="6" className="py-12 text-center text-slate-500">
                      {loading ? "Loading alert history..." : "No alert history records found."}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          ) : (
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-800 bg-slate-950/60 text-slate-400 uppercase tracking-wider text-[10px]">
                  <th className="py-3 px-4 font-semibold">Workflow</th>
                  <th className="py-3 px-4 font-semibold">Status</th>
                  <th className="py-3 px-4 font-semibold">Started At</th>
                  <th className="py-3 px-4 font-semibold">Duration</th>
                  <th className="py-3 px-4 font-semibold">Metrics (Telemetry / Alerts / Notif)</th>
                  <th className="py-3 px-4 font-semibold">Error</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {executions.length > 0 ? (
                  executions.map((ex) => (
                    <tr key={ex.executionId} className="hover:bg-slate-800/30">
                      <td className="py-3 px-4">
                        <span className="font-semibold text-slate-200">{ex.workflowName}</span>
                        <span className="block font-mono text-[10px] text-slate-500">{ex.executionId}</span>
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-mono uppercase border ${
                            ex.status === "running"
                              ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/30"
                              : ex.status === "failed"
                                ? "bg-rose-500/10 text-rose-400 border-rose-500/30"
                                : "bg-slate-800 text-slate-300 border-slate-700"
                          }`}
                        >
                          {ex.status}
                        </span>
                      </td>
                      <td className="py-3 px-4 font-mono text-[11px] text-slate-400">
                        {new Date(ex.startedAt).toLocaleString()}
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-300">
                        {ex.durationMs != null ? `${(ex.durationMs / 1000).toFixed(2)}s` : "Active"}
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-300">
                        <span className="text-cyan-400">{ex.telemetryProcessed}</span> /{" "}
                        <span className="text-rose-400">{ex.alertsGenerated}</span> /{" "}
                        <span className="text-emerald-400">{ex.notificationsSent}</span>
                      </td>
                      <td className="py-3 px-4 text-rose-400 text-[11px]">
                        {ex.error || "—"}
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan="6" className="py-12 text-center text-slate-500">
                      {loading ? "Loading execution logs..." : "No workflow execution logs found."}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          )}
        </div>

        {/* Pagination */}
        <div className="px-4 py-3 border-t border-slate-800 flex items-center justify-between text-xs text-slate-400 bg-slate-950/40">
          <span>
            Page {page} of {Math.max(1, pagination.totalPages || 1)} ({pagination.total || 0} records)
          </span>
          <div className="flex items-center gap-2">
            <button
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="rounded-lg border border-slate-700 px-3 py-1 hover:bg-slate-800 disabled:opacity-40"
            >
              Previous
            </button>
            <button
              disabled={page >= (pagination.totalPages || 1)}
              onClick={() => setPage((p) => p + 1)}
              className="rounded-lg border border-slate-700 px-3 py-1 hover:bg-slate-800 disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default History;
