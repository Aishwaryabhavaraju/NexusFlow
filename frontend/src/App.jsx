import React from "react";
import { BrowserRouter, Routes, Route, Navigate, Link } from "react-router-dom";
import { AuthProvider, useAuth } from "./context/AuthContext";

import AppLayout from "./components/layout/AppLayout";
import Dashboard from "./pages/Dashboard";
import WorkflowBuilder from "./pages/WorkflowBuilder";
import WorkflowList from "./pages/WorkflowList";
import Monitoring from "./pages/Monitoring";
import History from "./pages/History";
import Settings from "./pages/Settings";
import Login from "./pages/Login";
import Register from "./pages/Register";

// Protected Route wrapper
const ProtectedRoute = ({ children }) => {
  const { isAuthenticated, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center text-slate-400 text-xs">
        Loading NexusFlow...
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  return children;
};

// Permission-based Route guard
const PermissionRoute = ({ permission, children }) => {
  const { can, role } = useAuth();

  if (permission && !can(permission)) {
    return (
      <div className="p-8 max-w-xl mx-auto mt-16 rounded-2xl border border-rose-500/30 bg-rose-950/10 text-center space-y-3">
        <h2 className="text-lg font-bold text-rose-400">Access Restricted</h2>
        <p className="text-xs text-slate-300 leading-relaxed">
          Your current role (<span className="font-mono uppercase text-white">{role}</span>) does not have the{" "}
          <span className="font-mono text-rose-300">{permission}</span> permission required to access this view.
        </p>
        <div className="pt-2 flex items-center justify-center gap-3">
          <Link
            to="/workflows"
            className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-slate-200 hover:bg-slate-800"
          >
            Inspect Workflows
          </Link>
          <Link
            to="/"
            className="rounded-lg bg-cyan-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-cyan-400"
          >
            Go to Dashboard
          </Link>
        </div>
      </div>
    );
  }

  return children;
};

const App = () => {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          {/* Public Auth Routes */}
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />

          {/* Protected Application Routes */}
          <Route
            path="/"
            element={
              <ProtectedRoute>
                <AppLayout />
              </ProtectedRoute>
            }
          >
            <Route index element={<Dashboard />} />
            <Route path="dashboard" element={<Dashboard />} />
            <Route
              path="builder"
              element={
                <PermissionRoute permission="workflows:create">
                  <WorkflowBuilder />
                </PermissionRoute>
              }
            />
            <Route path="builder/:id" element={<WorkflowBuilder />} />
            <Route path="workflows" element={<WorkflowList />} />
            <Route path="monitoring" element={<Monitoring />} />
            <Route path="history" element={<History />} />
            <Route path="settings" element={<Settings />} />
          </Route>

          {/* Fallback */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
};

export default App;
