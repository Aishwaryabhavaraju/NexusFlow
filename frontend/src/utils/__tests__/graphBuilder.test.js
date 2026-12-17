import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  validatePipelineGraph,
  isValidConnection,
  wouldCreateCycle,
  getValidHandlesForNode
} from '../graphValidator.js';
import {
  serializePipelineToJSON,
  deserializePipelineFromJSON
} from '../jsonSerializer.js';
import { createTelemetryEventBus } from '../telemetryEventBus.js';
import { computeExecutionWaves } from '../mockTelemetrySimulator.js';
import { PIPELINE_PRESETS } from '../pipelinePresets.js';

describe('NexusFlow Graph Serialization & Validation Engine', () => {
  it('1. Validates and deterministically serializes a linear pipeline', () => {
    const nodes = [
      {
        id: 'turbineSensor-1',
        type: 'turbineSensor',
        position: { x: 60.4, y: 160.8 },
        data: { label: 'Turbine Main', unit: 'RPM', samplingRate: 100, currentValue: 2450 }
      },
      {
        id: 'movingAverage-1',
        type: 'movingAverage',
        position: { x: 340, y: 160 },
        data: { label: 'SMA 10', windowSize: 10 }
      },
      {
        id: 'threshold-1',
        type: 'threshold',
        position: { x: 620, y: 160 },
        data: { label: 'Limit > 2200', comparator: '>', limit: 2200 }
      },
      {
        id: 'smsAlert-1',
        type: 'smsAlert',
        position: { x: 900, y: 160 },
        data: { label: 'Tech SMS', phoneNumber: '+1-555-0144' }
      }
    ];

    const edges = [
      { id: 'e1', source: 'turbineSensor-1', target: 'movingAverage-1', animated: true },
      { id: 'e2', source: 'movingAverage-1', target: 'threshold-1', animated: true },
      { id: 'e3', source: 'threshold-1', target: 'smsAlert-1', animated: true }
    ];

    const validation = validatePipelineGraph(nodes, edges);
    assert.equal(validation.isValid, true);
    assert.equal(validation.errors.length, 0);
    assert.deepEqual(validation.topologicalOrder, [
      'turbineSensor-1',
      'movingAverage-1',
      'threshold-1',
      'smsAlert-1'
    ]);

    const jsonA = serializePipelineToJSON('Linear Turbine Check', nodes, edges, {
      pipelineId: 'pipe_test_1',
      createdAt: '2026-12-10T00:00:00.000Z',
      validationResult: validation
    });

    // Reverse input arrays to verify deterministic ordering
    const jsonB = serializePipelineToJSON('Linear Turbine Check', [...nodes].reverse(), [...edges].reverse(), {
      pipelineId: 'pipe_test_1',
      createdAt: '2026-12-10T00:00:00.000Z',
      validationResult: validation
    });

    assert.equal(JSON.stringify(jsonA), JSON.stringify(jsonB));
    assert.equal(jsonA.schemaVersion, 'nexusflow-stream-v1');
    assert.equal(jsonA.topology.nodeCount, 4);
    assert.equal(jsonA.topology.edgeCount, 3);
    assert.equal(jsonA.meta.isTopologyValid, true);
  });

  it('2. Supports branching fan-out to multiple downstream action nodes', () => {
    const preset = PIPELINE_PRESETS['tpl-turbine-speed'];
    const validation = validatePipelineGraph(preset.nodes, preset.edges);

    assert.equal(validation.isValid, true);
    assert.equal(validation.stats.actions, 2);

    const exported = serializePipelineToJSON(preset.name, preset.nodes, preset.edges, {
      pipelineId: 'pipe_branch_1',
      createdAt: '2026-12-10T00:00:00.000Z'
    });
    assert.equal(exported.nodes.length, 5);
    assert.equal(exported.edges.length, 4);
    assert.equal(exported.meta.isTopologyValid, true);
  });

  it('3. Supports multiple data sources merging into AND/OR dual handles', () => {
    const preset = PIPELINE_PRESETS['tpl-predictive-maintenance'];
    const validation = validatePipelineGraph(preset.nodes, preset.edges);

    assert.equal(validation.isValid, true);
    assert.equal(validation.stats.sources, 2);
    assert.equal(validation.stats.conditions, 3);
    assert.equal(validation.stats.actions, 1);

    const exported = serializePipelineToJSON(preset.name, preset.nodes, preset.edges);
    const edgeToPinA = exported.edges.find((e) => e.targetHandle === 'input-a');
    const edgeToPinB = exported.edges.find((e) => e.targetHandle === 'input-b');

    assert.ok(edgeToPinA, 'Should preserve input-a handle on merge edge');
    assert.ok(edgeToPinB, 'Should preserve input-b handle on merge edge');
  });

  it('4. Validates and serializes complex multi-stage processing pipelines', () => {
    const nodes = [
      { id: 'pressureSensor-1', type: 'pressureSensor', position: { x: 0, y: 0 }, data: { unit: 'bar', samplingRate: 100 } },
      { id: 'filter-1', type: 'filter', position: { x: 200, y: 0 }, data: { thresholdDelta: 0.5 } },
      { id: 'mathOperation-1', type: 'mathOperation', position: { x: 400, y: 0 }, data: { operation: 'multiply', factor: 14.5 } },
      { id: 'movingAverage-1', type: 'movingAverage', position: { x: 600, y: 0 }, data: { windowSize: 5 } },
      { id: 'threshold-1', type: 'threshold', position: { x: 800, y: 0 }, data: { comparator: '>', limit: 1500 } },
      { id: 'webhook-1', type: 'webhook', position: { x: 1000, y: 0 }, data: { endpointUrl: 'https://scada.local/trip' } },
      { id: 'logEvent-1', type: 'logEvent', position: { x: 1000, y: 150 }, data: { logLevel: 'CRITICAL' } }
    ];
    const edges = [
      { id: 'e1', source: 'pressureSensor-1', target: 'filter-1' },
      { id: 'e2', source: 'filter-1', target: 'mathOperation-1' },
      { id: 'e3', source: 'mathOperation-1', target: 'movingAverage-1' },
      { id: 'e4', source: 'movingAverage-1', target: 'threshold-1' },
      { id: 'e5', source: 'threshold-1', target: 'webhook-1' },
      { id: 'e6', source: 'threshold-1', target: 'logEvent-1' }
    ];

    const validation = validatePipelineGraph(nodes, edges);
    assert.equal(validation.isValid, true);
    assert.equal(validation.stats.reachableCount, 7);

    const waves = computeExecutionWaves(nodes, edges);
    assert.equal(waves.length, 6);
  });

  it('5. Rejects cyclic graphs via Kahn topological sort and blocks cyclic connections', () => {
    const nodes = [
      { id: 'temp-1', type: 'temperatureSensor', position: { x: 0, y: 0 }, data: { unit: '°C', samplingRate: 200 } },
      { id: 'ma-1', type: 'movingAverage', position: { x: 200, y: 0 }, data: { windowSize: 4 } },
      { id: 'thresh-1', type: 'threshold', position: { x: 400, y: 0 }, data: { limit: 80 } },
      { id: 'log-1', type: 'logEvent', position: { x: 600, y: 0 }, data: {} }
    ];

    const cyclicEdges = [
      { id: 'e1', source: 'temp-1', target: 'ma-1' },
      { id: 'e2', source: 'ma-1', target: 'thresh-1' },
      { id: 'e3', source: 'thresh-1', target: 'ma-1' }, // feedback cycle
      { id: 'e4', source: 'thresh-1', target: 'log-1' }
    ];

    const validation = validatePipelineGraph(nodes, cyclicEdges);
    assert.equal(validation.isValid, false);
    assert.ok(validation.errors.some((e) => e.rule === 'Rule 8: Cycle Detected'));
    assert.equal(validation.nodeStatusMap['ma-1'], 'error');
    assert.equal(validation.nodeStatusMap['thresh-1'], 'error');

    // Interactive connection guard must reject edge that would close a cycle
    const acyclicEdges = cyclicEdges.filter((e) => e.id !== 'e3');
    assert.equal(wouldCreateCycle('thresh-1', 'ma-1', nodes, acyclicEdges), true);
    assert.equal(
      isValidConnection({ source: 'thresh-1', target: 'ma-1' }, nodes, acyclicEdges),
      false
    );
  });

  it('6. Catches empty graphs, missing nodes, dangling edges, duplicate IDs, invalid handles, and orphans', () => {
    // Empty graph
    const emptyRes = validatePipelineGraph([], []);
    assert.equal(emptyRes.isValid, false);
    assert.equal(emptyRes.errors[0].rule, 'Rule 1: Empty Pipeline');

    // Missing source, orphan, duplicate IDs, invalid handle, dangling edge
    const malformedNodes = [
      { id: 'ma-1', type: 'movingAverage', position: { x: 0, y: 0 }, data: { windowSize: 1 } }, // invalid windowSize
      { id: 'ma-1', type: 'movingAverage', position: { x: 100, y: 0 }, data: { windowSize: 5 } }, // duplicate ID
      { id: 'and-1', type: 'andOr', position: { x: 300, y: 0 }, data: { logicGate: 'AND' } },
      { id: 'orphan-1', type: 'logEvent', position: { x: 500, y: 200 }, data: {} }
    ];
    const malformedEdges = [
      { id: 'e-dup', source: 'ma-1', target: 'and-1', targetHandle: 'bad-pin' },
      { id: 'e-dup', source: 'ma-1', target: 'missing-node-99' } // duplicate edge ID + missing target
    ];

    const res = validatePipelineGraph(malformedNodes, malformedEdges);
    assert.equal(res.isValid, false);
    assert.ok(res.errors.some((e) => e.rule === 'Rule 2: Duplicate Identifiers'));
    assert.ok(res.errors.some((e) => e.rule === 'Rule 4: Missing Source'));
    assert.ok(res.errors.some((e) => e.rule === 'Rule 5: Invalid Handle'));
    assert.ok(res.errors.some((e) => e.rule === 'Rule 6: Invalid Connection'));
    assert.ok(res.errors.some((e) => e.rule === 'Rule 9: Orphan Node'));

    // Serializer should gracefully strip dangling edges and deduplicate nodes/edges
    const safeJson = serializePipelineToJSON('Sanitized Test', malformedNodes, malformedEdges);
    assert.equal(safeJson.nodes.length, 3);
    assert.equal(safeJson.edges.length, 1);
    assert.equal(safeJson.meta.isTopologyValid, false);

    // Handle lookup verification
    assert.deepEqual(getValidHandlesForNode({ type: 'turbineSensor' }), {
      inputs: [],
      outputs: ['output-0']
    });
    assert.deepEqual(getValidHandlesForNode({ type: 'andOr' }), {
      inputs: ['input-a', 'input-b'],
      outputs: ['output-0']
    });
  });

  it('7. Supports round-trip serialization and deserialization', () => {
    const preset = PIPELINE_PRESETS['tpl-predictive-maintenance'];
    const exported = serializePipelineToJSON(preset.name, preset.nodes, preset.edges, {
      pipelineId: 'pipe_roundtrip',
      createdAt: '2026-12-10T12:00:00.000Z'
    });

    const jsonString = JSON.stringify(exported, null, 2);
    const restored = deserializePipelineFromJSON(jsonString);

    assert.equal(restored.success, true);
    assert.equal(restored.name, preset.name);
    assert.equal(restored.nodes.length, preset.nodes.length);
    assert.equal(restored.edges.length, preset.edges.length);

    const reExported = serializePipelineToJSON(restored.name, restored.nodes, restored.edges, {
      pipelineId: 'pipe_roundtrip',
      createdAt: '2026-12-10T12:00:00.000Z'
    });
    assert.equal(JSON.stringify(reExported), JSON.stringify(exported));

    // Malformed JSON handling
    const badJson = deserializePipelineFromJSON('{ not valid json');
    assert.equal(badJson.success, false);
    assert.match(badJson.error, /Invalid JSON syntax/);
  });

  it('8. Event bus isolates per-node/edge updates and supports external event adapters', () => {
    const bus = createTelemetryEventBus();
    let node1Calls = 0;
    let node2Calls = 0;
    let edgeCalls = 0;

    const unsubN1 = bus.subscribeNodeActivity('n1', () => node1Calls++);
    const unsubN2 = bus.subscribeNodeActivity('n2', () => node2Calls++);
    const unsubE1 = bus.subscribeEdgeActivity('e1', () => edgeCalls++);

    bus.dispatchTelemetryEvent({
      type: 'NODE_ACTIVE',
      nodeId: 'n1',
      durationMs: 0,
      payload: { valueLabel: '2400 RPM' }
    });
    bus.dispatchTelemetryEvent({
      type: 'EDGE_PULSE',
      edgeId: 'e1',
      durationMs: 0,
      payload: { valueLabel: '2400 RPM' }
    });

    assert.equal(node1Calls, 1);
    assert.equal(node2Calls, 0); // Unrelated node did NOT re-render
    assert.equal(edgeCalls, 1);
    assert.equal(bus.getNodeActivity('n1').isActive, true);
    assert.equal(bus.getEdgeActivity('e1').valueLabel, '2400 RPM');

    bus.resetActivity();
    assert.equal(bus.getNodeActivity('n1').isActive, false);
    assert.equal(bus.getEdgeActivity('e1').isActive, false);

    unsubN1();
    unsubN2();
    unsubE1();
  });
});
