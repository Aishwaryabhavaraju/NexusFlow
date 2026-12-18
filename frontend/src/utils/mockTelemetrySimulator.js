import { getNodeDefinition } from './nodeCatalog.js';
import { telemetryBus } from './telemetryEventBus.js';

/**
 * Computes topological wave levels starting from Data Source nodes in O(V + E).
 * Each wave represents a concurrent stage in the pipeline execution flow.
 */
export function computeExecutionWaves(nodes = [], edges = []) {
  const nodeMap = new Map(nodes.map((n) => [n.id, n]));
  const adjEdges = new Map();
  nodes.forEach((n) => adjEdges.set(n.id, []));

  edges.forEach((e) => {
    if (adjEdges.has(e.source) && nodeMap.has(e.target)) {
      adjEdges.get(e.source).push(e);
    }
  });

  const visited = new Set();
  const waves = [];

  let currentWave = nodes
    .filter((n) => (getNodeDefinition(n.type)?.category || '') === 'sources')
    .map((n) => n.id);

  if (currentWave.length === 0 && nodes.length > 0) {
    currentWave = [nodes[0].id];
  }

  currentWave.forEach((id) => visited.add(id));

  while (currentWave.length > 0) {
    const outgoingEdges = [];
    const nextWaveSet = new Set();

    currentWave.forEach((nodeId) => {
      const edgesOut = adjEdges.get(nodeId) || [];
      edgesOut.forEach((edge) => {
        outgoingEdges.push(edge);
        if (!visited.has(edge.target)) {
          visited.add(edge.target);
          nextWaveSet.add(edge.target);
        }
      });
    });

    waves.push({
      nodeIds: currentWave,
      edges: outgoingEdges
    });

    currentWave = Array.from(nextWaveSet);
  }

  return waves;
}

/**
 * Formats a realistic simulated sample badge for a node during demo playback.
 */
function buildMockValueLabel(node) {
  if (!node) return null;
  const def = getNodeDefinition(node.type) || {};
  const data = node.data || {};

  if (def.category === 'sources') {
    const base = Number.isFinite(Number(data.currentValue)) ? Number(data.currentValue) : 100;
    const jitter = Number((base + (Math.random() - 0.5) * (base * 0.04 || 2)).toFixed(1));
    return `${jitter} ${data.unit || ''}`.trim();
  }
  if (def.category === 'processing') {
    return node.type === 'movingAverage' ? `SMA(${data.windowSize || 10})` : 'Processed';
  }
  if (def.category === 'conditions') {
    return `${data.comparator || '>'} ${data.limit ?? data.value ?? ''}`.trim();
  }
  if (def.category === 'actions') {
    return 'Dispatched';
  }
  return null;
}

/**
 * Clearly-isolated FRONTEND MOCK TELEMETRY SIMULATOR for demonstration only.
 * Does NOT connect to a backend WebSocket or claim live production telemetry.
 */
export function createMockTelemetrySimulator(bus = telemetryBus) {
  let waveIntervalId = null;
  let scheduledTimeouts = [];
  let running = false;

  function clearScheduled() {
    scheduledTimeouts.forEach((t) => clearTimeout(t));
    scheduledTimeouts = [];
  }

  function triggerSingleWave(nodes = [], edges = []) {
    if (!nodes.length) return;
    const nodeMap = new Map(nodes.map((n) => [n.id, n]));
    const waves = computeExecutionWaves(nodes, edges);
    const stepDelayMs = 460;

    bus.dispatchTelemetryEvent({
      type: 'PIPELINE_TICK',
      message: 'Mock simulation pulse traversing graph topology'
    });

    waves.forEach((wave, waveIndex) => {
      const nodeDelay = waveIndex * stepDelayMs;

      const tNode = setTimeout(() => {
        wave.nodeIds.forEach((nodeId) => {
          const node = nodeMap.get(nodeId);
          bus.dispatchTelemetryEvent({
            type: 'NODE_ACTIVE',
            nodeId,
            durationMs: 900,
            payload: {
              valueLabel: buildMockValueLabel(node),
              status: 'active'
            }
          });
        });
      }, nodeDelay);
      scheduledTimeouts.push(tNode);

      if (wave.edges.length > 0) {
        const edgeDelay = nodeDelay + 170;
        const tEdge = setTimeout(() => {
          wave.edges.forEach((edge) => {
            const srcNode = nodeMap.get(edge.source);
            bus.dispatchTelemetryEvent({
              type: 'EDGE_PULSE',
              edgeId: edge.id,
              durationMs: 800,
              payload: {
                valueLabel: buildMockValueLabel(srcNode),
                status: 'active'
              }
            });
          });
        }, edgeDelay);
        scheduledTimeouts.push(tEdge);
      }
    });
  }

  function start(getGraphSnapshot) {
    if (running) stop();
    running = true;

    const initial = getGraphSnapshot();
    const waves = computeExecutionWaves(initial.nodes, initial.edges);
    const cycleMs = Math.max(1800, waves.length * 520 + 600);

    bus.setSimulatorState({
      isRunning: true,
      mode: 'mock-demo',
      tickCount: 0,
      lastMessage: 'Demo Simulator running (mock frontend events)'
    });

    triggerSingleWave(initial.nodes, initial.edges);

    waveIntervalId = setInterval(() => {
      const snapshot = getGraphSnapshot();
      if (!snapshot.nodes || snapshot.nodes.length === 0) {
        stop();
        return;
      }
      triggerSingleWave(snapshot.nodes, snapshot.edges);
    }, cycleMs);
  }

  function stop() {
    running = false;
    if (waveIntervalId) {
      clearInterval(waveIntervalId);
      waveIntervalId = null;
    }
    clearScheduled();
    bus.resetActivity();
    bus.setSimulatorState({
      isRunning: false,
      mode: 'idle',
      lastMessage: null
    });
  }

  return {
    start,
    stop,
    triggerSingleWave,
    isRunning: () => running
  };
}

export const mockSimulator = createMockTelemetrySimulator(telemetryBus);
