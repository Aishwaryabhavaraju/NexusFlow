import React, { useState, useCallback, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { useSocketEvents, useSocketStatus } from "../../hooks/useSocketEvents";
import {
  Bell,
  Cpu,
  LogOut,
  Activity,
  Plus
} from "lucide-react";
import API from "../../services/api";

const ROLE_BADGE_STYLES = {
  admin: "bg-purple-500/15 text-purple-300 border-purple-500/30",
  operator: "bg-cyan-500/15 text-cyan-300 border-cyan-500/30",
  viewer: "bg-slate-800 text-slate-300 border-slate-700"
};

const Navbar = () => {
  const { user, role, can, logout } = useAuth();
  const navigate = useNavigate();
  const socketConnected = useSocketStatus();
  const [unreadAlerts, setUnreadAlerts] = useState(0);
  const [health, setHealth] = useState({ database: "connecting", activeWorkflows: 0 });

  const fetchHealth = useCallback(async () => {
    try {
      const res = await API.get("/health");
      if (res.data) {
        setHealth({
          database: res.data.database || "unknown",
          activeWorkflows: res.data.activeWorkflows ?? 0
        });
      }
    } catch {
      setHealth((prev) => ({ ...prev, database: "unreachable" }));
    }
  }, []);

  useEffect(() => {
    fetchHealth();
    const timer = setInterval(fetchHealth, 30000);
    return () => clearInterval(timer);
  }, [fetchHealth]);

  const handleAlert = useCallback(() => {
    setUnreadAlerts((c) => c + 1);
  }, []);

  useSocketEvents({
    onAlert: handleAlert,
    onWorkflowStarted: fetchHealth,
    onWorkflowStopped: fetchHealth,
    onWorkflowError: fetchHealth
  });

  const handleSimulateTelemetry = async () => {
    try {
      await API.post("/telemetry/mock", { count: 8 });
      window.dispatchEvent(new CustomEvent("nexusflow:telemetry_updated"));
    } catch (err) {
      console.error("Telemetry simulation error:", err);
    }
  };

  const isHealthy = health.database === "connected";

  return (
    <header className="h-16 border-b border-slate-800 bg-slate-950/80 backdrop-blur-xl px-6 flex items-center justify-between sticky top-0 z-30">
      {/* Brand & System Status */}
      <div className="flex items-center gap-6">
        <Link to="/" className="flex items-center gap-2.5 group">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-tr from-cyan-600 to-blue-600 text-white shadow-lg shadow-cyan-500/25">
            <Cpu className="h-5 w-5" />
          </div>
          <div>
            <span className="text-base font-bold tracking-tight text-white group-hover:text-cyan-400 transition-colors">
              Nexus<span className="text-cyan-400 font-extrabold">Flow</span>
            </span>
            <span className="hidden sm:inline-block ml-2 text-[10px] font-mono text-cyan-400/80 bg-cyan-950/80 border border-cyan-800/40 px-1.5 py-0.5 rounded">
              v2.0 RxJS Engine
            </span>
          </div>
        </Link>

        <div className="hidden lg:flex items-center gap-2 text-xs text-slate-400 border-l border-slate-800 pl-6">
          <span
            className={`flex h-2 w-2 rounded-full ${
              isHealthy && socketConnected
                ? "bg-emerald-400 animate-pulse"
                : isHealthy
                  ? "bg-amber-400"
                  : "bg-rose-400"
            }`}
          />
          <span>Stream &amp; DB:</span>
          <span
            className={`font-mono font-medium uppercase ${
              isHealthy && socketConnected
                ? "text-emerald-400"
                : isHealthy
                  ? "text-amber-400"
                  : "text-rose-400"
            }`}
          >
            {isHealthy ? (socketConnected ? "LIVE" : "REST ONLY") : health.database}
          </span>
          <span className="text-slate-600">•</span>
          <span className="font-mono text-[11px] text-slate-300">
            {health.activeWorkflows} active
          </span>
        </div>
      </div>

      {/* Right Controls & User Profile */}
      <div className="flex items-center gap-3">
        {can("telemetry:simulate") && (
          <button
            onClick={handleSimulateTelemetry}
            className="hidden sm:flex items-center gap-1.5 rounded-lg border border-cyan-500/30 bg-cyan-950/40 px-3 py-1.5 text-xs font-medium text-cyan-300 hover:bg-cyan-900/50 hover:border-cyan-400 transition-all"
            title="Generates mock IoT telemetry events directly into MongoDB"
          >
            <Activity className="h-3.5 w-3.5 text-cyan-400" />
            <span>Simulate Telemetry</span>
          </button>
        )}

        {can("workflows:create") && (
          <button
            onClick={() => navigate("/builder")}
            className="flex items-center gap-1.5 rounded-lg bg-cyan-500 px-3 py-1.5 text-xs font-semibold text-slate-950 shadow-md shadow-cyan-500/20 hover:bg-cyan-400 transition-colors"
          >
            <Plus className="h-3.5 w-3.5 stroke-[2.5]" />
            <span>New Workflow</span>
          </button>
        )}

        <button
          onClick={() => {
            setUnreadAlerts(0);
            navigate("/history");
          }}
          className="relative rounded-lg p-2 text-slate-400 hover:bg-slate-800 hover:text-cyan-400 transition-colors"
          title="View Alerts & Execution Logs"
        >
          <Bell className="h-4 w-4" />
          {unreadAlerts > 0 && (
            <span className="absolute -top-0.5 -right-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-500 px-1 text-[9px] font-bold text-white">
              {unreadAlerts > 99 ? "99+" : unreadAlerts}
            </span>
          )}
        </button>

        {/* User Info / Logout */}
        <div className="flex items-center gap-3 border-l border-slate-800 pl-3">
          <div className="hidden md:block text-right">
            <p className="text-xs font-medium text-slate-200">{user?.name || "IoT Engineer"}</p>
            <span
              className={`inline-block mt-0.5 px-1.5 py-0.2 rounded border text-[9px] font-mono uppercase ${
                ROLE_BADGE_STYLES[role] || ROLE_BADGE_STYLES.viewer
              }`}
            >
              {role}
            </span>
          </div>

          <button
            onClick={logout}
            className="rounded-lg p-2 text-slate-400 hover:bg-slate-800 hover:text-rose-400 transition-colors"
            title="Log Out"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </header>
  );
};

export default Navbar;
