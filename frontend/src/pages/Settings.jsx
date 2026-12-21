import React, { useState, useEffect, useCallback } from "react";
import { useAuth } from "../context/AuthContext";
import { useSocketEvents, useSocketStatus } from "../hooks/useSocketEvents";
import API from "../services/api";
import {
  Settings as SettingsIcon,
  User,
  ShieldCheck,
  Database,
  Users,
  RefreshCw,
  Check,
  X,
  Trash2,
  Activity
} from "lucide-react";

const Settings = () => {
  const { user, role, permissions, can, refreshUser } = useAuth();
  const socketConnected = useSocketStatus();

  const [rbacData, setRbacData] = useState(null);
  const [systemHealth, setSystemHealth] = useState(null);
  const [telemetryStats, setTelemetryStats] = useState(null);
  const [usersList, setUsersList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState(null);

  const showFeedback = (type, message) => {
    setFeedback({ type, message });
    setTimeout(() => setFeedback(null), 4000);
  };

  const fetchSettingsData = useCallback(async () => {
    setLoading(true);
    try {
      const requests = [
        API.get("/auth/permissions"),
        API.get("/health"),
        API.get("/telemetry/stats")
      ];

      if (can("users:manage")) {
        requests.push(API.get("/auth/users"));
      }

      const [permRes, healthRes, statsRes, usersRes] = await Promise.all(requests);
      setRbacData(permRes.data?.data || null);
      setSystemHealth(healthRes.data || null);
      setTelemetryStats(statsRes.data?.data || null);
      if (usersRes) {
        setUsersList(usersRes.data?.data || []);
      }
    } catch (err) {
      console.error("Failed to fetch live settings:", err);
    } finally {
      setLoading(false);
    }
  }, [can]);

  useEffect(() => {
    fetchSettingsData();
  }, [fetchSettingsData]);

  useSocketEvents({
    onTelemetry: () => {
      setTelemetryStats((prev) =>
        prev ? { ...prev, totalReadings: (prev.totalReadings || 0) + 1 } : prev
      );
    },
    onWorkflowStarted: fetchSettingsData,
    onWorkflowStopped: fetchSettingsData
  });

  const handleRoleChange = async (targetUserId, newRole) => {
    try {
      const res = await API.patch(`/auth/users/${targetUserId}/role`, { role: newRole });
      setUsersList((prev) =>
        prev.map((u) => (u.id === targetUserId ? { ...u, role: res.data.data.role } : u))
      );
      if (String(targetUserId) === String(user?.id)) {
        await refreshUser();
      }
      showFeedback("success", res.data.message || "User role updated.");
    } catch (err) {
      showFeedback("error", err.response?.data?.message || "Failed to update role.");
    }
  };

  const handleDeleteUser = async (targetUserId, targetName) => {
    if (!window.confirm(`Delete account for "${targetName}"?`)) return;
    try {
      await API.delete(`/auth/users/${targetUserId}`);
      setUsersList((prev) => prev.filter((u) => u.id !== targetUserId));
      showFeedback("success", `Deleted user "${targetName}".`);
    } catch (err) {
      showFeedback("error", err.response?.data?.message || "Failed to delete user.");
    }
  };

  const effectivePermissions = rbacData?.permissions || permissions;
  const roleDefinitions = rbacData?.roles || [];

  return (
    <div className="p-8 max-w-6xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white flex items-center gap-2.5">
            <SettingsIcon className="h-6 w-6 text-cyan-400" />
            System, Access Control &amp; Settings
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Live RBAC permissions, real-time runtime telemetry diagnostics, and account management.
          </p>
        </div>

        <button
          onClick={fetchSettingsData}
          disabled={loading}
          className="flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-900/80 px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-800 transition-colors self-start"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          <span>Refresh Live Status</span>
        </button>
      </div>

      {feedback && (
        <div
          className={`p-3 rounded-xl text-xs font-medium border ${
            feedback.type === "success"
              ? "bg-emerald-500/10 border-emerald-500/20 text-emerald-400"
              : "bg-rose-500/10 border-rose-500/20 text-rose-400"
          }`}
        >
          {feedback.message}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Live User Profile */}
        <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-6 space-y-4">
          <h3 className="text-sm font-semibold text-white flex items-center gap-2">
            <User className="h-4 w-4 text-cyan-400" />
            Account Profile
          </h3>

          <div className="space-y-3 text-xs">
            <div className="flex justify-between py-2 border-b border-slate-800">
              <span className="text-slate-400">Name:</span>
              <span className="text-slate-200 font-medium">{user?.name || "—"}</span>
            </div>
            <div className="flex justify-between py-2 border-b border-slate-800">
              <span className="text-slate-400">Email:</span>
              <span className="text-slate-200 font-mono">{user?.email || "—"}</span>
            </div>
            <div className="flex justify-between py-2 border-b border-slate-800">
              <span className="text-slate-400">Assigned Role:</span>
              <span className="text-cyan-400 font-mono font-semibold uppercase">{role}</span>
            </div>
            <div className="flex justify-between py-2">
              <span className="text-slate-400">Account Created:</span>
              <span className="text-slate-300 font-mono">
                {user?.createdAt ? new Date(user.createdAt).toLocaleDateString() : "Active Session"}
              </span>
            </div>
          </div>
        </div>

        {/* Live Platform & Time-Series Diagnostics */}
        <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-6 space-y-4">
          <h3 className="text-sm font-semibold text-white flex items-center gap-2">
            <Database className="h-4 w-4 text-emerald-400" />
            Live Engine &amp; Database Health
          </h3>

          <div className="space-y-3 text-xs">
            <div className="flex justify-between py-2 border-b border-slate-800">
              <span className="text-slate-400">MongoDB Connection:</span>
              <span
                className={`font-mono uppercase font-semibold ${
                  systemHealth?.database === "connected" ? "text-emerald-400" : "text-rose-400"
                }`}
              >
                {systemHealth?.database || "checking..."}
              </span>
            </div>
            <div className="flex justify-between py-2 border-b border-slate-800">
              <span className="text-slate-400">Socket.IO Stream:</span>
              <span
                className={`font-mono uppercase font-semibold ${
                  socketConnected ? "text-emerald-400" : "text-amber-400"
                }`}
              >
                {socketConnected ? "connected" : "disconnected"}
              </span>
            </div>
            <div className="flex justify-between py-2 border-b border-slate-800">
              <span className="text-slate-400">Active Workflows / Devices:</span>
              <span className="font-mono text-cyan-400">
                {systemHealth?.activeWorkflows ?? 0} running • {telemetryStats?.connectedDevices ?? 0} devices
              </span>
            </div>
            <div className="flex justify-between py-2">
              <span className="text-slate-400">Total Stored Telemetry:</span>
              <span className="font-mono text-slate-200 flex items-center gap-1.5">
                <Activity className="h-3.5 w-3.5 text-emerald-400" />
                {(telemetryStats?.totalReadings ?? 0).toLocaleString()} readings (Time-Series)
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Live Effective Permissions Matrix */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-white flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-cyan-400" />
            Effective Role Permissions ({role.toUpperCase()})
          </h3>
          <span className="text-[11px] text-slate-400">
            Synced live from backend RBAC policy
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs">
          {Object.entries(effectivePermissions || {}).map(([perm, allowed]) => (
            <div
              key={perm}
              className={`flex items-center justify-between px-3 py-2 rounded-xl border ${
                allowed
                  ? "bg-emerald-500/5 border-emerald-500/20 text-slate-200"
                  : "bg-slate-950/60 border-slate-800 text-slate-500"
              }`}
            >
              <span className="font-mono text-[11px]">{perm}</span>
              {allowed ? (
                <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-400">
                  <Check className="h-3.5 w-3.5" /> Allowed
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-slate-500">
                  <X className="h-3.5 w-3.5" /> Restricted
                </span>
              )}
            </div>
          ))}
        </div>

        {roleDefinitions.length > 0 && (
          <div className="pt-3 border-t border-slate-800 grid grid-cols-1 md:grid-cols-3 gap-3">
            {roleDefinitions.map((def) => (
              <div
                key={def.role}
                className={`rounded-xl border p-3 text-[11px] ${
                  def.role === role
                    ? "border-cyan-500/40 bg-cyan-950/20"
                    : "border-slate-800 bg-slate-950/50"
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="font-semibold text-white">{def.label}</span>
                  {def.role === role && (
                    <span className="text-[9px] font-mono uppercase text-cyan-400 bg-cyan-500/10 px-1.5 py-0.5 rounded">
                      Your Role
                    </span>
                  )}
                </div>
                <p className="text-slate-400 leading-relaxed">{def.description}</p>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Administrator User & Role Management */}
      {can("users:manage") && (
        <div className="rounded-2xl border border-slate-800 bg-slate-900/50 overflow-hidden shadow-xl">
          <div className="p-5 border-b border-slate-800 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                <Users className="h-4 w-4 text-purple-400" />
                User &amp; Role Management (Administrator)
              </h3>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Assign viewer, operator, or administrator privileges across NexusFlow accounts.
              </p>
            </div>
            <span className="text-xs font-mono text-slate-400">{usersList.length} accounts</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-800 bg-slate-950/60 text-slate-400 uppercase tracking-wider text-[10px]">
                  <th className="py-3 px-5 font-semibold">Name</th>
                  <th className="py-3 px-5 font-semibold">Email</th>
                  <th className="py-3 px-5 font-semibold">Role</th>
                  <th className="py-3 px-5 font-semibold">Joined</th>
                  <th className="py-3 px-5 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {usersList.map((u) => {
                  const isSelf = String(u.id) === String(user?.id);
                  return (
                    <tr key={u.id} className="hover:bg-slate-800/30 transition-colors">
                      <td className="py-3 px-5 font-medium text-slate-200">
                        {u.name}
                        {isSelf && (
                          <span className="ml-2 text-[9px] font-mono uppercase text-cyan-400 bg-cyan-500/10 px-1.5 py-0.5 rounded">
                            You
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-5 font-mono text-slate-400">{u.email}</td>
                      <td className="py-3 px-5">
                        <select
                          value={u.role}
                          disabled={isSelf}
                          onChange={(e) => handleRoleChange(u.id, e.target.value)}
                          className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1 text-xs text-slate-200 disabled:opacity-50 focus:border-cyan-500 focus:outline-none"
                        >
                          <option value="viewer">Viewer</option>
                          <option value="operator">Operator</option>
                          <option value="admin">Administrator</option>
                        </select>
                      </td>
                      <td className="py-3 px-5 text-slate-400 font-mono text-[11px]">
                        {u.createdAt ? new Date(u.createdAt).toLocaleDateString() : "—"}
                      </td>
                      <td className="py-3 px-5 text-right">
                        <button
                          disabled={isSelf}
                          onClick={() => handleDeleteUser(u.id, u.name)}
                          className="rounded-lg p-1.5 text-slate-400 hover:text-rose-400 hover:bg-slate-800 disabled:opacity-30 disabled:pointer-events-none"
                          title={isSelf ? "Cannot delete active session user" : "Delete user"}
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};

export default Settings;
