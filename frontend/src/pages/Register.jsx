import React, { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import API from "../services/api";
import { Cpu, Lock, Mail, User, AlertTriangle, ArrowRight, ShieldCheck, Check, X } from "lucide-react";

const PERMISSION_LABELS = {
  "dashboard:view": "View Dashboards & Analytics",
  "telemetry:view": "View Telemetry & Devices",
  "history:view": "View Alerts & Execution Logs",
  "workflows:create": "Create & Save Workflows",
  "workflows:edit": "Edit Workflows & Validation",
  "workflows:execute": "Start / Stop Workflow Pipelines",
  "telemetry:simulate": "Simulate Mock Telemetry",
  "workflows:delete": "Delete Workflows",
  "users:manage": "Manage Users & Roles"
};

const Register = () => {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState("operator");
  const [roleDefinitions, setRoleDefinitions] = useState([]);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);

  const { register } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    API.get("/auth/roles")
      .then((res) => setRoleDefinitions(res.data?.data || []))
      .catch(() => {});
  }, []);

  const selectedRoleDef = roleDefinitions.find((r) => r.role === role);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      await register(name, email, password, role);
      navigate("/");
    } catch (err) {
      setError(err.response?.data?.message || "Registration failed.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-950 p-6 relative overflow-hidden">
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] bg-cyan-500/10 rounded-full blur-3xl pointer-events-none" />

      <div className="w-full max-w-md relative z-10">
        <div className="text-center mb-8">
          <div className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-tr from-cyan-500 to-blue-600 text-white shadow-xl shadow-cyan-500/20 mb-3">
            <Cpu className="h-7 w-7" />
          </div>
          <h1 className="text-2xl font-bold text-white tracking-tight">NexusFlow</h1>
          <p className="text-xs text-slate-400 mt-1">IoT Telemetry & Visual Rule Engine</p>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/70 backdrop-blur-xl p-8 shadow-2xl">
          <h2 className="text-lg font-semibold text-white mb-2">Create Account</h2>
          <p className="text-xs text-slate-400 mb-6">Register a new engineer or operator account.</p>

          {error && (
            <div className="mb-5 flex items-center gap-2 rounded-xl bg-rose-500/10 border border-rose-500/20 p-3 text-xs text-rose-400">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4 text-xs">
            <div>
              <label className="block text-[11px] font-medium text-slate-300 mb-1.5">
                Full Name
              </label>
              <div className="relative">
                <User className="h-4 w-4 absolute left-3 top-2.5 text-slate-500" />
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 pl-9 pr-3 py-2 text-slate-100 placeholder-slate-500 focus:border-cyan-500 focus:outline-none focus:ring-1 focus:ring-cyan-500"
                  placeholder="Alex Rivera"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-slate-300 mb-1.5">
                Email Address
              </label>
              <div className="relative">
                <Mail className="h-4 w-4 absolute left-3 top-2.5 text-slate-500" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 pl-9 pr-3 py-2 text-slate-100 placeholder-slate-500 focus:border-cyan-500 focus:outline-none focus:ring-1 focus:ring-cyan-500"
                  placeholder="alex@nexusflow.io"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-slate-300 mb-1.5">
                Password
              </label>
              <div className="relative">
                <Lock className="h-4 w-4 absolute left-3 top-2.5 text-slate-500" />
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 pl-9 pr-3 py-2 text-slate-100 placeholder-slate-500 focus:border-cyan-500 focus:outline-none focus:ring-1 focus:ring-cyan-500"
                  placeholder="At least 6 characters"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-slate-300 mb-1.5">
                Role
              </label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-slate-100 focus:border-cyan-500 focus:outline-none focus:ring-1 focus:ring-cyan-500"
              >
                {roleDefinitions.length > 0 ? (
                  roleDefinitions.map((r) => (
                    <option key={r.role} value={r.role}>
                      {r.label}
                    </option>
                  ))
                ) : (
                  <>
                    <option value="operator">Operator</option>
                    <option value="admin">Administrator</option>
                    <option value="viewer">Viewer</option>
                  </>
                )}
              </select>

              {selectedRoleDef && (
                <div className="mt-2.5 rounded-xl border border-slate-800 bg-slate-950/70 p-3 space-y-2">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold text-cyan-400">
                    <ShieldCheck className="h-3.5 w-3.5" />
                    <span>{selectedRoleDef.label} Permissions</span>
                  </div>
                  <p className="text-[11px] text-slate-400 leading-relaxed">
                    {selectedRoleDef.description}
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1 pt-1">
                    {Object.entries(PERMISSION_LABELS).map(([key, label]) => {
                      const allowed = Boolean(selectedRoleDef.permissions?.[key]);
                      return (
                        <div
                          key={key}
                          className={`flex items-center gap-1.5 text-[10px] ${
                            allowed ? "text-emerald-400" : "text-slate-600"
                          }`}
                        >
                          {allowed ? (
                            <Check className="h-3 w-3 shrink-0" />
                          ) : (
                            <X className="h-3 w-3 shrink-0" />
                          )}
                          <span>{label}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full mt-2 flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 py-2.5 text-xs font-semibold text-white shadow-lg shadow-cyan-500/25 hover:from-cyan-400 hover:to-blue-500 disabled:opacity-50 transition-all"
            >
              <span>{loading ? "Registering..." : "Create Account"}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </form>

          <div className="mt-6 pt-5 border-t border-slate-800 text-center text-xs text-slate-400">
            Already have an account?{" "}
            <Link to="/login" className="text-cyan-400 hover:underline font-medium">
              Sign in
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Register;
