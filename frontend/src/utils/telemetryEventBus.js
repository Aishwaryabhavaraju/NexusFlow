import { useSyncExternalStore } from 'react';

const INACTIVE_ACTIVITY = Object.freeze({
  isActive: false,
  valueLabel: null,
  status: 'idle',
  pulseKey: 0
});

const DEFAULT_SIM_STATE = Object.freeze({
  isRunning: false,
  mode: 'idle', // 'idle' | 'mock-demo' | 'external-stream'
  tickCount: 0,
  lastMessage: null
});

/**
 * Lightweight event-driven store for graph execution activity and validation states.
 * Uses per-ID listener sets so activating one node or edge NEVER re-renders unrelated
 * nodes/edges on large React Flow graphs.
 */
export function createTelemetryEventBus() {
  const nodeActivity = new Map();
  const edgeActivity = new Map();
  const nodeValidation = new Map();

  const nodeActivityListeners = new Map();
  const edgeActivityListeners = new Map();
  const nodeValidationListeners = new Map();
  const simStateListeners = new Set();

  const nodeTimers = new Map();
  const edgeTimers = new Map();

  let simState = { ...DEFAULT_SIM_STATE };

  function notifyMap(listenerMap, id) {
    const set = listenerMap.get(id);
    if (!set) return;
    set.forEach((cb) => cb());
  }

  function notifySimState() {
    simStateListeners.forEach((cb) => cb());
  }

  function subscribeToKey(listenerMap, id, cb) {
    if (!listenerMap.has(id)) {
      listenerMap.set(id, new Set());
    }
    listenerMap.get(id).add(cb);
    return () => {
      const set = listenerMap.get(id);
      if (!set) return;
      set.delete(cb);
      if (set.size === 0) {
        listenerMap.delete(id);
      }
    };
  }

  function emitNodeActive(nodeId, payload = {}, durationMs = 950) {
    if (!nodeId) return;
    if (nodeTimers.has(nodeId)) {
      clearTimeout(nodeTimers.get(nodeId));
      nodeTimers.delete(nodeId);
    }

    const prev = nodeActivity.get(nodeId) || INACTIVE_ACTIVITY;
    nodeActivity.set(nodeId, {
      isActive: true,
      valueLabel: payload.valueLabel || null,
      status: payload.status || 'active',
      pulseKey: prev.pulseKey + 1
    });
    notifyMap(nodeActivityListeners, nodeId);

    if (durationMs > 0) {
      const timer = setTimeout(() => {
        nodeTimers.delete(nodeId);
        nodeActivity.delete(nodeId);
        notifyMap(nodeActivityListeners, nodeId);
      }, durationMs);
      nodeTimers.set(nodeId, timer);
    }
  }

  function emitEdgePulse(edgeId, payload = {}, durationMs = 850) {
    if (!edgeId) return;
    if (edgeTimers.has(edgeId)) {
      clearTimeout(edgeTimers.get(edgeId));
      edgeTimers.delete(edgeId);
    }

    const prev = edgeActivity.get(edgeId) || INACTIVE_ACTIVITY;
    edgeActivity.set(edgeId, {
      isActive: true,
      valueLabel: payload.valueLabel || null,
      status: payload.status || 'active',
      pulseKey: prev.pulseKey + 1
    });
    notifyMap(edgeActivityListeners, edgeId);

    if (durationMs > 0) {
      const timer = setTimeout(() => {
        edgeTimers.delete(edgeId);
        edgeActivity.delete(edgeId);
        notifyMap(edgeActivityListeners, edgeId);
      }, durationMs);
      edgeTimers.set(edgeId, timer);
    }
  }

  function setSimulatorState(partial) {
    simState = { ...simState, ...partial };
    notifySimState();
  }

  /**
   * Unified event ingestion handler for both the local mock simulator
   * and future backend WebSocket / SSE execution streams.
   */
  function dispatchTelemetryEvent(event) {
    if (!event || !event.type) return;

    switch (event.type) {
      case 'NODE_ACTIVE':
        emitNodeActive(event.nodeId, event.payload, event.durationMs ?? 950);
        break;
      case 'EDGE_PULSE':
        emitEdgePulse(event.edgeId, event.payload, event.durationMs ?? 850);
        break;
      case 'PIPELINE_TICK':
        setSimulatorState({
          tickCount: simState.tickCount + 1,
          lastMessage: event.message || null
        });
        break;
      case 'RESET':
        resetActivity();
        break;
      default:
        break;
    }
  }

  /**
   * Clean integration adapter for attaching an external WebSocket or SSE source later.
   * Example:
   *   const detach = telemetryBus.attachExternalEventSource((emit) => {
   *     const ws = new WebSocket(url);
   *     ws.onmessage = (msg) => emit(JSON.parse(msg.data));
   *     return () => ws.close();
   *   });
   */
  function attachExternalEventSource(subscribeFn) {
    if (typeof subscribeFn !== 'function') {
      return () => {};
    }
    setSimulatorState({ isRunning: true, mode: 'external-stream' });
    const cleanup = subscribeFn(dispatchTelemetryEvent);
    return () => {
      if (typeof cleanup === 'function') cleanup();
      setSimulatorState({ isRunning: false, mode: 'idle', lastMessage: null });
    };
  }

  function resetActivity() {
    nodeTimers.forEach((t) => clearTimeout(t));
    edgeTimers.forEach((t) => clearTimeout(t));
    nodeTimers.clear();
    edgeTimers.clear();

    const affectedNodes = Array.from(nodeActivity.keys());
    const affectedEdges = Array.from(edgeActivity.keys());
    nodeActivity.clear();
    edgeActivity.clear();

    affectedNodes.forEach((id) => notifyMap(nodeActivityListeners, id));
    affectedEdges.forEach((id) => notifyMap(edgeActivityListeners, id));
  }

  function setValidationNodeStates(statusMap = {}) {
    const keysToNotify = new Set([
      ...Array.from(nodeValidation.keys()),
      ...Object.keys(statusMap || {})
    ]);
    nodeValidation.clear();
    Object.entries(statusMap || {}).forEach(([id, status]) => {
      nodeValidation.set(id, status);
    });
    keysToNotify.forEach((id) => notifyMap(nodeValidationListeners, id));
  }

  function clearValidationNodeStates() {
    const keys = Array.from(nodeValidation.keys());
    nodeValidation.clear();
    keys.forEach((id) => notifyMap(nodeValidationListeners, id));
  }

  return {
    emitNodeActive,
    emitEdgePulse,
    dispatchTelemetryEvent,
    attachExternalEventSource,
    setSimulatorState,
    resetActivity,
    setValidationNodeStates,
    clearValidationNodeStates,
    subscribeNodeActivity: (id, cb) => subscribeToKey(nodeActivityListeners, id, cb),
    getNodeActivity: (id) => nodeActivity.get(id) || INACTIVE_ACTIVITY,
    subscribeEdgeActivity: (id, cb) => subscribeToKey(edgeActivityListeners, id, cb),
    getEdgeActivity: (id) => edgeActivity.get(id) || INACTIVE_ACTIVITY,
    subscribeNodeValidation: (id, cb) => subscribeToKey(nodeValidationListeners, id, cb),
    getNodeValidation: (id) => nodeValidation.get(id) || null,
    subscribeSimState: (cb) => {
      simStateListeners.add(cb);
      return () => simStateListeners.delete(cb);
    },
    getSimState: () => simState
  };
}

export const telemetryBus = createTelemetryEventBus();

export function useNodeActivity(nodeId) {
  return useSyncExternalStore(
    (cb) => telemetryBus.subscribeNodeActivity(nodeId, cb),
    () => telemetryBus.getNodeActivity(nodeId),
    () => INACTIVE_ACTIVITY
  );
}

export function useEdgeActivity(edgeId) {
  return useSyncExternalStore(
    (cb) => telemetryBus.subscribeEdgeActivity(edgeId, cb),
    () => telemetryBus.getEdgeActivity(edgeId),
    () => INACTIVE_ACTIVITY
  );
}

export function useNodeValidationStatus(nodeId) {
  return useSyncExternalStore(
    (cb) => telemetryBus.subscribeNodeValidation(nodeId, cb),
    () => telemetryBus.getNodeValidation(nodeId),
    () => null
  );
}

export function useSimulatorState() {
  return useSyncExternalStore(
    (cb) => telemetryBus.subscribeSimState(cb),
    () => telemetryBus.getSimState(),
    () => DEFAULT_SIM_STATE
  );
}
