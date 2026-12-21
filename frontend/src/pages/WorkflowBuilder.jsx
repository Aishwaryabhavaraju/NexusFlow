import React, { useState, useCallback, useRef, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
  useNodesState,
  useEdgesState,
  addEdge,
  ReactFlowProvider
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";

import { nodeTypes } from "../components/nodes";
import NodePalette from "../components/workflow/NodePalette";
import NodeConfigPanel from "../components/workflow/NodeConfigPanel";
import API from "../services/api";
import { useAuth } from "../context/AuthContext";
import { joinWorkflowRoom, leaveWorkflowRoom } from "../services/socket";
import { useSocketEvents } from "../hooks/useSocketEvents";
import {
  Save,
  CheckCircle,
  AlertTriangle,
  RotateCcw,
  Sparkles,
  Play,
  Square,
  ArrowLeft,
  Bell,
  Lock
} from "lucide-react";

const initialNodes = [
  {
    id: "sensor-1",
    type: "sensor",
    position: { x: 100, y: 180 },
    data: {
      label: "Turbine Sensor",
      deviceId: "TURBINE-001",
      metric: "temperature"
    }
  },
  {
    id: "filter-1",
    type: "movingAverage",
    position: { x: 380, y: 180 },
    data: {
      label: "Moving Average",
      windowSize: 3
    }
  },
  {
    id: "threshold-1",
    type: "threshold",
    position: { x: 660, y: 180 },
    data: {
      label: "Threshold",
      operator: "gte",
      value: 80
    }
  },
  {
    id: "action-1",
    type: "actionTrigger",
    position: { x: 940, y: 180 },
    data: {
      label: "Action Trigger",
      actionType: "alert",
      severity: "warning",
      message: "High turbine temperature detected!"
    }
  }
];

const initialEdges = [
  { id: "edge-1", source: "sensor-1", target: "filter-1" },
  { id: "edge-2", source: "filter-1", target: "threshold-1" },
  { id: "edge-3", source: "threshold-1", target: "action-1" }
];

let idCounter = 10;

const WorkflowBuilderContent = () => {
  const { id: routeGraphId } = useParams();
  const navigate = useNavigate();
  const { can } = useAuth();
  const canEdit = routeGraphId ? can("workflows:edit") : can("workflows:create");
  const canExecute = can("workflows:execute");

  const reactFlowWrapper = useRef(null);
  const activityTimersRef = useRef(new Map());
  const [nodes, setNodes, onNodesChange] = useNodesState(initialNodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState(initialEdges);
  const [reactFlowInstance, setReactFlowInstance] = useState(null);

  const [workflowId, setWorkflowId] = useState(routeGraphId || null);
  const [workflowName, setWorkflowName] = useState("Turbine Temperature Alert");
  const [workflowDesc, setWorkflowDesc] = useState(
    "Monitors turbine temperature with moving average and triggers alert"
  );
  const [isEnabled, setIsEnabled] = useState(true);
  const [runtimeState, setRuntimeState] = useState("stopped");
  const [runtimeError, setRuntimeError] = useState(null);
  const [liveAlerts, setLiveAlerts] = useState([]);

  const [selectedNode, setSelectedNode] = useState(null);
  const [validationResult, setValidationResult] = useState(null);
  const [saving, setSaving] = useState(false);
  const [togglingRuntime, setTogglingRuntime] = useState(false);
  const [statusMessage, setStatusMessage] = useState(null);

  const showMessage = (type, text) => {
    setStatusMessage({ type, text });
    setTimeout(() => setStatusMessage(null), 5000);
  };

  const fetchRuntimeStatus = useCallback(async (id) => {
    if (!id) return;
    try {
      const res = await API.get(`/rules/${id}/status`);
      const st = res.data?.data?.status || res.data?.status || "stopped";
      setRuntimeState(st);
      setRuntimeError(res.data?.data?.error || null);
    } catch {
      setRuntimeState("stopped");
    }
  }, []);

  const loadWorkflow = useCallback(async (graphId) => {
    try {
      const res = await API.get(`/graphs/${graphId}`);
      const g = res.data.data;
      setWorkflowId(g._id);
      setWorkflowName(g.name);
      setWorkflowDesc(g.description || "");
      setIsEnabled(g.config?.isEnabled !== false);
      if (g.nodes && g.nodes.length > 0) {
        setNodes(g.nodes);
      }
      if (g.edges && g.edges.length > 0) {
        setEdges(g.edges);
      }
      await fetchRuntimeStatus(g._id);
      showMessage("success", `Loaded workflow "${g.name}"`);
    } catch (err) {
      showMessage(
        "error",
        `Failed to load workflow: ${err.response?.data?.message || err.message}`
      );
    }
  }, [fetchRuntimeStatus, setEdges, setNodes]);

  useEffect(() => {
    if (routeGraphId) {
      loadWorkflow(routeGraphId);
    }
  }, [routeGraphId, loadWorkflow]);

  useEffect(() => {
    if (!workflowId) return;
    joinWorkflowRoom(workflowId);
    return () => {
      leaveWorkflowRoom(workflowId);
      for (const timer of activityTimersRef.current.values()) {
        clearTimeout(timer);
      }
      activityTimersRef.current.clear();
    };
  }, [workflowId]);

  const handleWorkflowStarted = useCallback(
    (payload) => {
      if (payload?.graphId === workflowId) {
        setRuntimeState("running");
        setRuntimeError(null);
      }
    },
    [workflowId]
  );

  const handleWorkflowStopped = useCallback(
    (payload) => {
      if (payload?.graphId === workflowId) {
        setRuntimeState("stopped");
        setNodes((nds) =>
          nds.map((n) => ({ ...n, data: { ...n.data, _active: false } }))
        );
        setEdges((eds) =>
          eds.map((e) => ({ ...e, animated: false, style: undefined }))
        );
      }
    },
    [workflowId, setNodes, setEdges]
  );

  const handleWorkflowError = useCallback(
    (payload) => {
      if (payload?.graphId === workflowId) {
        setRuntimeState("error");
        setRuntimeError(payload.message || "Workflow execution failed");
      }
    },
    [workflowId]
  );

  const handleNodeActivity = useCallback(
    (payload) => {
      if (!payload || payload.graphId !== workflowId) return;
      const { nodeId, value } = payload;

      setNodes((nds) =>
        nds.map((n) =>
          n.id === nodeId
            ? { ...n, data: { ...n.data, _active: true, _lastValue: value } }
            : n
        )
      );

      setEdges((eds) =>
        eds.map((e) =>
          e.source === nodeId || e.target === nodeId
            ? { ...e, animated: true, style: { stroke: "#22d3ee", strokeWidth: 2 } }
            : e
        )
      );

      if (activityTimersRef.current.has(nodeId)) {
        clearTimeout(activityTimersRef.current.get(nodeId));
      }

      const timer = setTimeout(() => {
        setNodes((nds) =>
          nds.map((n) =>
            n.id === nodeId
              ? { ...n, data: { ...n.data, _active: false } }
              : n
          )
        );
        setEdges((eds) =>
          eds.map((e) =>
            e.source === nodeId || e.target === nodeId
              ? { ...e, animated: false, style: undefined }
              : e
          )
        );
        activityTimersRef.current.delete(nodeId);
      }, 900);

      activityTimersRef.current.set(nodeId, timer);
    },
    [workflowId, setNodes, setEdges]
  );

  const handleAlert = useCallback(
    (alert) => {
      if (!alert || (workflowId && alert.workflowId && alert.workflowId !== workflowId)) {
        return;
      }
      setLiveAlerts((prev) => [alert, ...prev].slice(0, 5));
    },
    [workflowId]
  );

  useSocketEvents({
    onWorkflowStarted: handleWorkflowStarted,
    onWorkflowStopped: handleWorkflowStopped,
    onWorkflowError: handleWorkflowError,
    onNodeActivity: handleNodeActivity,
    onAlert: handleAlert
  });

  const onConnect = useCallback(
    (params) => setEdges((eds) => addEdge({ ...params }, eds)),
    [setEdges]
  );

  const onNodeClick = useCallback((_, node) => {
    setSelectedNode(node);
  }, []);

  const onPaneClick = useCallback(() => {
    setSelectedNode(null);
  }, []);

  const updateNodeData = useCallback(
    (nodeId, newData) => {
      setNodes((nds) =>
        nds.map((n) => {
          if (n.id === nodeId) {
            const updated = { ...n, data: { ...newData } };
            setSelectedNode(updated);
            return updated;
          }
          return n;
        })
      );
    },
    [setNodes]
  );

  const deleteNode = useCallback(
    (nodeId) => {
      setNodes((nds) => nds.filter((n) => n.id !== nodeId));
      setEdges((eds) => eds.filter((e) => e.source !== nodeId && e.target !== nodeId));
      setSelectedNode(null);
    },
    [setNodes, setEdges]
  );

  const onDragOver = useCallback((event) => {
    event.preventDefault();
    event.dataTransfer.dropEffect = "move";
  }, []);

  const onDrop = useCallback(
    (event) => {
      event.preventDefault();

      const raw = event.dataTransfer.getData("application/reactflow");
      if (!raw) return;

      const nodeItem = JSON.parse(raw);
      const position = reactFlowInstance.screenToFlowPosition({
        x: event.clientX,
        y: event.clientY
      });

      const newNode = {
        id: `${nodeItem.type}-${++idCounter}`,
        type: nodeItem.type,
        position,
        data: { ...nodeItem.defaultData }
      };

      setNodes((nds) => nds.concat(newNode));
      setSelectedNode(newNode);
    },
    [reactFlowInstance, setNodes]
  );

  const handleAddNodeFromPalette = (item) => {
    const newNode = {
      id: `${item.type}-${++idCounter}`,
      type: item.type,
      position: { x: 300 + Math.random() * 200, y: 150 + Math.random() * 100 },
      data: { ...item.defaultData }
    };
    setNodes((nds) => nds.concat(newNode));
    setSelectedNode(newNode);
  };

  const serializeGraph = () => {
    return {
      name: workflowName,
      description: workflowDesc,
      config: {
        version: "1.0",
        executionMode: "realtime",
        isEnabled
      },
      nodes: nodes.map((n) => {
        const { _active, _lastValue, _triggered, ...cleanData } = n.data || {};
        return {
          id: n.id,
          type: n.type,
          position: n.position,
          data: cleanData
        };
      }),
      edges: edges.map((e) => ({
        id: e.id,
        source: e.source,
        target: e.target
      }))
    };
  };

  const handleValidate = async () => {
    try {
      const graphData = serializeGraph();
      const res = await API.post("/graphs/validate", graphData);

      if (res.data.success) {
        setValidationResult({
          isValid: true,
          message: "Graph validation passed! The workflow is topologically valid and ready for execution.",
          errors: []
        });
      }
    } catch (err) {
      const errs = err.response?.data?.errors || [err.response?.data?.message || err.message];
      setValidationResult({
        isValid: false,
        message: "Validation failed. Please resolve the errors below:",
        errors: errs
      });
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const payload = serializeGraph();

      if (workflowId) {
        const res = await API.put(`/graphs/${workflowId}`, payload);
        showMessage("success", `Workflow "${res.data.data.name}" updated successfully in MongoDB.`);
        return res.data.data._id;
      } else {
        const res = await API.post("/graphs", payload);
        setWorkflowId(res.data.data._id);
        navigate(`/builder/${res.data.data._id}`, { replace: true });
        showMessage("success", `Workflow "${res.data.data.name}" saved to MongoDB.`);
        return res.data.data._id;
      }
    } catch (err) {
      const msg = err.response?.data?.message || err.message;
      showMessage("error", `Save error: ${msg}`);
      return null;
    } finally {
      setSaving(false);
    }
  };

  const handleStartStop = async () => {
    setTogglingRuntime(true);
    try {
      let targetId = workflowId;
      if (!targetId) {
        targetId = await handleSave();
        if (!targetId) return;
      }

      if (runtimeState === "running") {
        await API.post(`/rules/${targetId}/stop`);
        setRuntimeState("stopped");
        showMessage("success", "Workflow runtime stopped.");
      } else {
        await API.post(`/rules/${targetId}/start`);
        setRuntimeState("running");
        setRuntimeError(null);
        showMessage("success", "Workflow compiled and subscribed to live telemetry.");
      }
    } catch (err) {
      const msg = err.response?.data?.message || err.message;
      setRuntimeError(msg);
      showMessage("error", `Runtime error: ${msg}`);
    } finally {
      setTogglingRuntime(false);
    }
  };

  const handleResetCanvas = () => {
    if (window.confirm("Are you sure you want to reset the canvas?")) {
      setNodes([]);
      setEdges([]);
      setSelectedNode(null);
      setValidationResult(null);
    }
  };

  return (
    <div className="flex flex-col h-[calc(100vh-4rem)] overflow-hidden">
      {/* Builder Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 bg-slate-900/90 px-6 py-3">
        <div className="flex items-center gap-3">
          <button
            onClick={() => navigate("/workflows")}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
            title="Back to workflows"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div>
            <div className="flex items-center gap-2">
              <input
                type="text"
                readOnly={!canEdit}
                value={workflowName}
                onChange={(e) => setWorkflowName(e.target.value)}
                className="bg-transparent text-sm font-semibold text-white focus:outline-none focus:ring-1 focus:ring-cyan-500 rounded px-1.5 py-0.5 border border-transparent hover:border-slate-700 read-only:hover:border-transparent"
                placeholder="Workflow Name"
              />
              {!canEdit && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono uppercase border bg-slate-800/80 text-slate-300 border-slate-700">
                  <Lock className="h-2.5 w-2.5" />
                  Read-Only
                </span>
              )}
              <span
                className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-mono uppercase border ${
                  runtimeState === "running"
                    ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/30"
                    : runtimeState === "error"
                      ? "bg-rose-500/10 text-rose-400 border-rose-500/30"
                      : "bg-slate-800 text-slate-400 border-slate-700"
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    runtimeState === "running"
                      ? "bg-emerald-400"
                      : runtimeState === "error"
                        ? "bg-rose-400"
                        : "bg-slate-500"
                  }`}
                />
                {runtimeState}
              </span>
            </div>
            <div className="flex items-center gap-2 mt-0.5 px-1.5">
              <span className="text-[10px] font-mono text-slate-500">
                {workflowId ? `ID: ${workflowId}` : "Unsaved Workflow"}
              </span>
              <span className="text-slate-600">•</span>
              <label className={`flex items-center gap-1.5 text-[10px] text-slate-400 ${canEdit ? "cursor-pointer" : "opacity-70"}`}>
                <input
                  type="checkbox"
                  disabled={!canEdit}
                  checked={isEnabled}
                  onChange={(e) => setIsEnabled(e.target.checked)}
                  className="rounded border-slate-700 text-cyan-500 focus:ring-0"
                />
                Enabled
              </label>
            </div>
          </div>
        </div>

        {/* Status Message Toast */}
        {(statusMessage || runtimeError) && (
          <div
            className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium ${
              statusMessage?.type === "success" && !runtimeError
                ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20"
                : "bg-rose-500/10 text-rose-400 border border-rose-500/20"
            }`}
          >
            {statusMessage?.type === "success" && !runtimeError ? (
              <CheckCircle className="h-3.5 w-3.5" />
            ) : (
              <AlertTriangle className="h-3.5 w-3.5" />
            )}
            <span>{runtimeError || statusMessage?.text}</span>
          </div>
        )}

        {/* Toolbar Buttons */}
        <div className="flex items-center gap-2.5">
          {canEdit && (
            <>
              <button
                onClick={handleResetCanvas}
                className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/80 px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-700 transition-colors"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Reset</span>
              </button>

              <button
                onClick={handleValidate}
                className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-cyan-500/50 hover:text-cyan-400 transition-colors"
              >
                <Sparkles className="h-3.5 w-3.5 text-cyan-400" />
                <span>Validate</span>
              </button>

              <button
                onClick={handleSave}
                disabled={saving}
                className="flex items-center gap-1.5 rounded-lg border border-cyan-500/30 bg-cyan-950/60 px-3.5 py-1.5 text-xs font-semibold text-cyan-300 hover:bg-cyan-900/60 disabled:opacity-50 transition-all"
              >
                <Save className="h-3.5 w-3.5" />
                <span>{saving ? "Saving..." : "Save"}</span>
              </button>
            </>
          )}

          {canExecute && (
            <button
              onClick={handleStartStop}
              disabled={togglingRuntime}
              className={`flex items-center gap-1.5 rounded-lg px-4 py-1.5 text-xs font-semibold shadow-lg transition-all disabled:opacity-50 ${
                runtimeState === "running"
                  ? "bg-amber-500 text-slate-950 hover:bg-amber-400 shadow-amber-500/20"
                  : "bg-gradient-to-r from-emerald-500 to-cyan-500 text-slate-950 hover:from-emerald-400 hover:to-cyan-400 shadow-emerald-500/20"
              }`}
            >
              {runtimeState === "running" ? (
                <>
                  <Square className="h-3.5 w-3.5 fill-current" />
                  <span>{togglingRuntime ? "Stopping..." : "Stop Workflow"}</span>
                </>
              ) : (
                <>
                  <Play className="h-3.5 w-3.5 fill-current" />
                  <span>{togglingRuntime ? "Starting..." : "Start Workflow"}</span>
                </>
              )}
            </button>
          )}
        </div>
      </div>

      {/* Main Builder Area: Palette + Canvas */}
      <div className="flex flex-1 overflow-hidden relative" ref={reactFlowWrapper}>
        {canEdit && <NodePalette onAddNode={handleAddNodeFromPalette} />}

        <div className="flex-1 h-full relative">
          <ReactFlow
            nodes={nodes}
            edges={edges}
            nodeTypes={nodeTypes}
            onNodesChange={canEdit ? onNodesChange : undefined}
            onEdgesChange={canEdit ? onEdgesChange : undefined}
            onConnect={canEdit ? onConnect : undefined}
            nodesDraggable={canEdit}
            nodesConnectable={canEdit}
            elementsSelectable
            onInit={setReactFlowInstance}
            onDrop={canEdit ? onDrop : undefined}
            onDragOver={canEdit ? onDragOver : undefined}
            onNodeClick={onNodeClick}
            onPaneClick={onPaneClick}
            fitView
            proOptions={{ hideAttribution: true }}
          >
            <Background color="#1e293b" gap={20} size={1} />
            <Controls className="!bg-slate-900 !border-slate-800 !fill-slate-300 !rounded-xl !shadow-xl" />
            <MiniMap
              nodeStrokeColor="#06b6d4"
              nodeColor="#1e293b"
              maskColor="rgba(11, 15, 25, 0.7)"
              className="!bg-slate-950/80 !border-slate-800 !rounded-xl"
            />
          </ReactFlow>

          {/* Live Alerts Overlay when running */}
          {liveAlerts.length > 0 && (
            <div className="absolute bottom-6 left-6 z-10 w-80 rounded-2xl border border-rose-500/30 bg-slate-900/95 backdrop-blur-xl p-3.5 shadow-2xl">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-semibold text-rose-400 flex items-center gap-1.5">
                  <Bell className="h-3.5 w-3.5" />
                  Live Workflow Alerts ({liveAlerts.length})
                </span>
                <button
                  onClick={() => setLiveAlerts([])}
                  className="text-[10px] text-slate-400 hover:text-white"
                >
                  Clear
                </button>
              </div>
              <div className="space-y-1.5 max-h-32 overflow-y-auto">
                {liveAlerts.map((a, i) => (
                  <div
                    key={a.eventId || a.alertId || i}
                    className="rounded-lg bg-slate-950/80 border border-slate-800 px-2.5 py-1.5 text-[11px]"
                  >
                    <div className="flex items-center justify-between text-rose-300 font-mono text-[10px]">
                      <span>{a.deviceId} ({a.metric})</span>
                      <span>{Number(a.processedValue ?? a.value).toFixed(2)}</span>
                    </div>
                    <p className="text-slate-300 truncate">{a.message}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Node Configuration Panel */}
          {selectedNode && (
            <NodeConfigPanel
              selectedNode={selectedNode}
              updateNodeData={updateNodeData}
              deleteNode={deleteNode}
              onClose={() => setSelectedNode(null)}
              readOnly={!canEdit}
            />
          )}

          {/* Validation Result Modal / Drawer */}
          {validationResult && (
            <div className="absolute bottom-6 left-6 right-6 md:left-auto md:right-6 md:w-96 z-20 rounded-2xl border border-slate-800 bg-slate-900/95 backdrop-blur-xl p-4 shadow-2xl shadow-black/80">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-2">
                  {validationResult.isValid ? (
                    <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-400">
                      <CheckCircle className="h-4 w-4" />
                    </div>
                  ) : (
                    <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-rose-500/10 text-rose-400">
                      <AlertTriangle className="h-4 w-4" />
                    </div>
                  )}
                  <div>
                    <h4 className="text-xs font-semibold text-white">
                      {validationResult.isValid ? "Validation Successful" : "Validation Errors"}
                    </h4>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      {validationResult.message}
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setValidationResult(null)}
                  className="text-slate-400 hover:text-white p-1"
                >
                  &times;
                </button>
              </div>

              {!validationResult.isValid && validationResult.errors.length > 0 && (
                <div className="mt-3 max-h-40 overflow-y-auto space-y-1 rounded-lg bg-slate-950 p-2.5 border border-slate-800">
                  {validationResult.errors.map((err, idx) => (
                    <div key={idx} className="flex items-start gap-1.5 text-[11px] text-rose-400">
                      <span className="text-rose-500 font-bold">•</span>
                      <span>{err}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

const WorkflowBuilder = () => (
  <ReactFlowProvider>
    <WorkflowBuilderContent />
  </ReactFlowProvider>
);

export default WorkflowBuilder;
