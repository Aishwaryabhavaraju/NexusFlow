import React, { useState, useEffect, useCallback } from "react";
import { NavLink } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { useSocketEvents, useSocketStatus } from "../../hooks/useSocketEvents";
import API from "../../services/api";
import {
  LayoutDashboard,
  Workflow,
  Radio,
  Settings,
  FolderGit2,
  History
} from "lucide-react";

const navItems = [
  { path: "/", label: "Dashboard", icon: LayoutDashboard, permission: "dashboard:view" },
  { path: "/builder", label: "Workflow Builder", icon: Workflow, permission: "workflows:create" },
  { path: "/workflows", label: "Workflows", icon: FolderGit2, permission: "workflows:view" },
  { path: "/monitoring", label: "Telemetry & Devices", icon: Radio, permission: "telemetry:view" },
  { path: "/history", label: "Alerts & Logs", icon: History, permission: "history:view" },
  { path: "/settings", label: "Settings", icon: Settings }
];

const Sidebar = () => {
  const { role, can } = useAuth();
  const socketConnected = useSocketStatus();
  const [status, setStatus] = useState({ database: "connecting", activeWorkflows: 0 });

  const refreshHealth = useCallback(async () => {
    try {
      const res = await API.get("/health");
      setStatus({
        database: res.data?.database || "unknown",
        activeWorkflows: res.data?.activeWorkflows ?? 0
      });
    } catch {
      setStatus((prev) => ({ ...prev, database: "offline" }));
    }
  }, []);

  useEffect(() => {
    refreshHealth();
    const id = setInterval(refreshHealth, 30000);
    return () => clearInterval(id);
  }, [refreshHealth]);

  useSocketEvents({
    onWorkflowStarted: refreshHealth,
    onWorkflowStopped: refreshHealth,
    onWorkflowError: refreshHealth
  });

  const visibleItems = navItems.filter((item) => !item.permission || can(item.permission));

  return (
    <aside className="w-56 shrink-0 border-r border-slate-800 bg-slate-950 flex flex-col justify-between p-3 select-none">
      <div className="space-y-1">
        <p className="px-3 pt-2 pb-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
          Core Engine
        </p>
        {visibleItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.path}
              to={item.path}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-xl px-3 py-2 text-xs font-medium transition-all ${
                  isActive
                    ? "bg-cyan-500/10 text-cyan-400 border border-cyan-500/20 shadow-sm shadow-cyan-500/10"
                    : "text-slate-400 hover:bg-slate-900 hover:text-slate-200"
                }`
              }
            >
              <Icon className="h-4 w-4" />
              <span>{item.label}</span>
            </NavLink>
          );
        })}
      </div>

      <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-3 text-[11px] space-y-1.5">
        <div className="flex items-center justify-between text-slate-400">
          <span>WebSocket:</span>
          <span className={`font-mono ${socketConnected ? "text-emerald-400" : "text-amber-400"}`}>
            {socketConnected ? "CONNECTED" : "OFFLINE"}
          </span>
        </div>
        <div className="flex items-center justify-between text-slate-400">
          <span>Active Rules:</span>
          <span className="font-mono text-cyan-400">{status.activeWorkflows}</span>
        </div>
        <div className="flex items-center justify-between text-slate-400">
          <span>MongoDB:</span>
          <span className={`font-mono uppercase ${status.database === "connected" ? "text-emerald-400" : "text-rose-400"}`}>
            {status.database}
          </span>
        </div>
        <div className="flex items-center justify-between text-slate-400 pt-1 border-t border-slate-800/80">
          <span>Access Role:</span>
          <span className="font-mono uppercase text-slate-200">{role}</span>
        </div>
      </div>
    </aside>
  );
};

export default Sidebar;
