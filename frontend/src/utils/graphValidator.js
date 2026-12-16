import { getNodeDefinition } from './nodeCatalog.js';

/**
 * Returns the allowed input and output handle IDs for a given node.
 * @param {Object} node - React Flow node object.
 * @returns {{ inputs: string[], outputs: string[] }}
 */
export function getValidHandlesForNode(node) {
  if (!node) return { inputs: [], outputs: [] };
  const def = getNodeDefinition(node.type) || {};
  const category = def.category;

  if (category === 'sources') {
    return { inputs: [], outputs: ['output-0'] };
  }
  if (category === 'actions') {
    return { inputs: ['input-0'], outputs: [] };
  }
  if (node.type === 'andOr') {
    return { inputs: ['input-a', 'input-b'], outputs: ['output-0'] };
  }
  return { inputs: ['input-0'], outputs: ['output-0'] };
}

/**
 * Checks in O(V + E) whether adding edge sourceId -> targetId would introduce a cycle.
 * A cycle is created if sourceId is already reachable from targetId.
 */
export function wouldCreateCycle(sourceId, targetId, nodes = [], edges = []) {
  if (!sourceId || !targetId) return false;
  if (sourceId === targetId) return true;

  const adj = new Map();
  nodes.forEach((n) => adj.set(n.id, []));
  edges.forEach((e) => {
    if (adj.has(e.source)) {
      adj.get(e.source).push(e.target);
    }
  });

  const visited = new Set([targetId]);
  const queue = [targetId];
  let head = 0;

  while (head < queue.length) {
    const current = queue[head++];
    if (current === sourceId) {
      return true;
    }
    const neighbors = adj.get(current) || [];
    for (let i = 0; i < neighbors.length; i++) {
      const next = neighbors[i];
      if (!visited.has(next)) {
        visited.add(next);
        queue.push(next);
      }
    }
  }

  return false;
}

/**
 * Validates a connection between two handles before the edge is created.
 * Prevents self-connections, incompatible categories, invalid handles, duplicate wires, and cycles.
 */
export function isValidConnection(connection, nodes = [], edges = []) {
  const { source, target, sourceHandle, targetHandle } = connection || {};

  // Rule 7: Prevent self-connections
  if (!source || !target || source === target) {
    return false;
  }

  const sourceNode = nodes.find((n) => n.id === source);
  const targetNode = nodes.find((n) => n.id === target);

  if (!sourceNode || !targetNode) {
    return false;
  }

  const sourceDef = getNodeDefinition(sourceNode.type) || {};
  const targetDef = getNodeDefinition(targetNode.type) || {};

  // Rule 6: Category compatibility rules
  if (targetDef.category === 'sources' || sourceDef.category === 'actions') {
    return false;
  }

  // Rule 5: Verify explicit sourceHandle and targetHandle against node ports
  const sourceHandles = getValidHandlesForNode(sourceNode);
  const targetHandles = getValidHandlesForNode(targetNode);

  if (sourceHandles.outputs.length === 0 || targetHandles.inputs.length === 0) {
    return false;
  }

  if (sourceHandle && !sourceHandles.outputs.includes(sourceHandle)) {
    return false;
  }

  if (targetHandle && !targetHandles.inputs.includes(targetHandle)) {
    return false;
  }

  // Prevent exact duplicate connection between the same handles
  const normalizedSrcHandle = sourceHandle || sourceHandles.outputs[0];
  const normalizedTgtHandle = targetHandle || targetHandles.inputs[0];
  const duplicateExists = edges.some(
    (e) =>
      e.source === source &&
      e.target === target &&
      (e.sourceHandle || sourceHandles.outputs[0]) === normalizedSrcHandle &&
      (e.targetHandle || targetHandles.inputs[0]) === normalizedTgtHandle
  );
  if (duplicateExists) {
    return false;
  }

  // Rule 8: Prevent introducing a cycle into the DAG
  if (edges.length > 0 && wouldCreateCycle(source, target, nodes, edges)) {
    return false;
  }

  return true;
}

/**
 * Validates per-node configuration requirements across all 16 IIoT node types.
 */
function validateNodeConfigurations(nodes, errors, warnings) {
  nodes.forEach((node) => {
    const data = node.data || {};
    const def = getNodeDefinition(node.type) || {};
    const nodeLabel = data.label || node.id;

    if (!def.type) {
      errors.push({
        rule: 'Rule 3: Unknown Node Type',
        nodeId: node.id,
        message: `Node "${nodeLabel}" has unrecognized type "${node.type}".`,
        severity: 'error'
      });
      return;
    }

    if (def.category === 'sources') {
      if (!data.unit || String(data.unit).trim() === '') {
        warnings.push({
          rule: 'Rule 3: Node Configuration',
          nodeId: node.id,
          message: `Source sensor "${nodeLabel}" is missing an engineering measurement unit.`,
          severity: 'warning'
        });
      }
      if (!data.samplingRate || Number(data.samplingRate) <= 0) {
        errors.push({
          rule: 'Rule 3: Node Configuration',
          nodeId: node.id,
          message: `Source sensor "${nodeLabel}" must have a positive sampling rate (ms).`,
          severity: 'error'
        });
      }
    }

    if (node.type === 'movingAverage' && (!data.windowSize || Number(data.windowSize) < 2)) {
      errors.push({
        rule: 'Rule 3: Node Configuration',
        nodeId: node.id,
        message: `Moving Average "${nodeLabel}" requires a sliding window size of at least 2 samples.`,
        severity: 'error'
      });
    }

    if (node.type === 'mathOperation' && data.operation === 'divide' && Number(data.factor) === 0) {
      errors.push({
        rule: 'Rule 3: Node Configuration',
        nodeId: node.id,
        message: `Math Operation "${nodeLabel}" cannot divide by zero (factor = 0).`,
        severity: 'error'
      });
    }

    if (node.type === 'filter' && (!data.thresholdDelta || Number(data.thresholdDelta) <= 0)) {
      warnings.push({
        rule: 'Rule 3: Node Configuration',
        nodeId: node.id,
        message: `Filter node "${nodeLabel}" has a deadband delta of 0 or undefined; jitter will not be suppressed.`,
        severity: 'warning'
      });
    }

    if (
      node.type === 'threshold' &&
      (data.limit === undefined || data.limit === null || Number.isNaN(Number(data.limit)))
    ) {
      errors.push({
        rule: 'Rule 3: Node Configuration',
        nodeId: node.id,
        message: `Threshold node "${nodeLabel}" requires a numeric threshold limit value.`,
        severity: 'error'
      });
    }

    if (
      (node.type === 'greaterThan' || node.type === 'lessThan') &&
      (data.value === undefined || data.value === null || Number.isNaN(Number(data.value)))
    ) {
      errors.push({
        rule: 'Rule 3: Node Configuration',
        nodeId: node.id,
        message: `Comparison node "${nodeLabel}" requires a valid numeric setpoint value.`,
        severity: 'error'
      });
    }

    if (node.type === 'andOr' && data.logicGate && !['AND', 'OR'].includes(data.logicGate)) {
      errors.push({
        rule: 'Rule 3: Node Configuration',
        nodeId: node.id,
        message: `Logic gate "${nodeLabel}" must use either AND or OR mode.`,
        severity: 'error'
      });
    }

    if (node.type === 'smsAlert') {
      const phone = data.phoneNumber || data.recipient;
      if (!phone || String(phone).trim() === '') {
        errors.push({
          rule: 'Rule 3: Node Configuration',
          nodeId: node.id,
          message: `SMS Alert "${nodeLabel}" is missing a destination phone number.`,
          severity: 'error'
        });
      }
    }

    if (node.type === 'emailAlert') {
      if (!data.recipient || !String(data.recipient).includes('@')) {
        errors.push({
          rule: 'Rule 3: Node Configuration',
          nodeId: node.id,
          message: `Email Alert "${nodeLabel}" requires a valid recipient email address.`,
          severity: 'error'
        });
      }
    }

    if (node.type === 'webhook') {
      if (
        !data.endpointUrl ||
        (!String(data.endpointUrl).startsWith('http://') &&
          !String(data.endpointUrl).startsWith('https://'))
      ) {
        errors.push({
          rule: 'Rule 3: Node Configuration',
          nodeId: node.id,
          message: `Webhook "${nodeLabel}" requires a valid HTTP or HTTPS endpoint URL.`,
          severity: 'error'
        });
      }
    }
  });
}

/**
 * Comprehensive O(V + E) frontend pipeline validator evaluating 10 topological and configuration rules.
 * Returns structured errors, warnings, topological order, and per-node visual status states.
 */
export function validatePipelineGraph(nodes = [], edges = []) {
  const errors = [];
  const warnings = [];

  // Rule 1: Empty graph check
  if (!Array.isArray(nodes) || nodes.length === 0) {
    return {
      isValid: false,
      errors: [
        {
          rule: 'Rule 1: Empty Pipeline',
          message: 'A pipeline must contain at least one node to be valid.',
          severity: 'error'
        }
      ],
      warnings: [],
      nodeStatusMap: {},
      topologicalOrder: [],
      stats: {
        totalNodes: 0,
        totalEdges: 0,
        sources: 0,
        processing: 0,
        conditions: 0,
        actions: 0,
        reachableCount: 0
      }
    };
  }

  const nodeMap = new Map();
  const inDegree = new Map();
  const outDegree = new Map();
  const adjacencyList = new Map();
  const seenEdgeIds = new Set();

  let sourceCount = 0;
  let processingCount = 0;
  let conditionCount = 0;
  let actionCount = 0;

  // Rule 2a: Index nodes and detect duplicate node IDs
  nodes.forEach((node) => {
    if (!node || !node.id) {
      errors.push({
        rule: 'Rule 2: Duplicate Identifiers',
        message: 'Encountered a node without a valid identifier.',
        severity: 'error'
      });
      return;
    }

    if (nodeMap.has(node.id)) {
      errors.push({
        rule: 'Rule 2: Duplicate Identifiers',
        nodeId: node.id,
        message: `Duplicate node ID "${node.id}" detected. Every node must have a unique identifier.`,
        severity: 'error'
      });
      return;
    }

    nodeMap.set(node.id, node);
    inDegree.set(node.id, 0);
    outDegree.set(node.id, 0);
    adjacencyList.set(node.id, []);

    const def = getNodeDefinition(node.type) || {};
    if (def.category === 'sources') sourceCount++;
    else if (def.category === 'processing') processingCount++;
    else if (def.category === 'conditions') conditionCount++;
    else if (def.category === 'actions') actionCount++;
  });

  // Rule 2b, 5, 6, 7: Inspect edges in O(E)
  (edges || []).forEach((edge) => {
    if (!edge || !edge.id) {
      errors.push({
        rule: 'Rule 2: Duplicate Identifiers',
        message: 'Encountered a connection edge without a valid identifier.',
        severity: 'error'
      });
      return;
    }

    if (seenEdgeIds.has(edge.id)) {
      errors.push({
        rule: 'Rule 2: Duplicate Identifiers',
        nodeId: edge.source,
        message: `Duplicate edge ID "${edge.id}" detected.`,
        severity: 'error'
      });
    } else {
      seenEdgeIds.add(edge.id);
    }

    const srcNode = nodeMap.get(edge.source);
    const tgtNode = nodeMap.get(edge.target);

    if (!srcNode || !tgtNode) {
      errors.push({
        rule: 'Rule 6: Invalid Connection',
        nodeId: srcNode ? edge.source : tgtNode ? edge.target : undefined,
        message: `Edge "${edge.id}" references a missing node (${!srcNode ? edge.source : edge.target}).`,
        severity: 'error'
      });
      return;
    }

    // Rule 7: Self-connections
    if (edge.source === edge.target) {
      errors.push({
        rule: 'Rule 7: Self-Connection',
        nodeId: edge.source,
        message: `Node "${srcNode.data?.label || edge.source}" has an invalid self-connection loop.`,
        severity: 'error'
      });
    }

    inDegree.set(edge.target, (inDegree.get(edge.target) || 0) + 1);
    outDegree.set(edge.source, (outDegree.get(edge.source) || 0) + 1);
    adjacencyList.get(edge.source).push(edge.target);

    // Rule 5: Handle validation
    const srcHandles = getValidHandlesForNode(srcNode);
    const tgtHandles = getValidHandlesForNode(tgtNode);

    if (edge.sourceHandle && !srcHandles.outputs.includes(edge.sourceHandle)) {
      errors.push({
        rule: 'Rule 5: Invalid Handle',
        nodeId: srcNode.id,
        message: `Edge "${edge.id}" uses invalid source handle "${edge.sourceHandle}" on "${srcNode.data?.label || srcNode.id}".`,
        severity: 'error'
      });
    }

    if (edge.targetHandle && !tgtHandles.inputs.includes(edge.targetHandle)) {
      errors.push({
        rule: 'Rule 5: Invalid Handle',
        nodeId: tgtNode.id,
        message: `Edge "${edge.id}" uses invalid target handle "${edge.targetHandle}" on "${tgtNode.data?.label || tgtNode.id}".`,
        severity: 'error'
      });
    }

    // Rule 6: Category compatibility
    const srcDef = getNodeDefinition(srcNode.type) || {};
    const tgtDef = getNodeDefinition(tgtNode.type) || {};

    if (tgtDef.category === 'sources') {
      errors.push({
        rule: 'Rule 6: Type Incompatibility',
        nodeId: tgtNode.id,
        message: `Data Source "${tgtNode.data?.label || tgtNode.id}" cannot accept incoming connections.`,
        severity: 'error'
      });
    }

    if (srcDef.category === 'actions') {
      errors.push({
        rule: 'Rule 6: Type Incompatibility',
        nodeId: srcNode.id,
        message: `Action node "${srcNode.data?.label || srcNode.id}" is a terminal sink and cannot have outgoing connections.`,
        severity: 'error'
      });
    }
  });

  // Rule 3: Missing / invalid node configurations
  validateNodeConfigurations(Array.from(nodeMap.values()), errors, warnings);

  // Rule 4: Data source origin & inflow invariant
  if (sourceCount === 0) {
    errors.push({
      rule: 'Rule 4: Missing Source',
      message: 'A pipeline must start with at least one Data Source (Turbine, Temperature, Pressure, or Vibration).',
      severity: 'error'
    });
  }

  // Rule 8: Cycle Detection via Kahn's Topological Sort O(V + E)
  const kahnInDegree = new Map(inDegree);
  const kahnQueue = [];
  kahnInDegree.forEach((deg, id) => {
    if (deg === 0) kahnQueue.push(id);
  });

  const topologicalOrder = [];
  let head = 0;
  while (head < kahnQueue.length) {
    const current = kahnQueue[head++];
    topologicalOrder.push(current);
    const neighbors = adjacencyList.get(current) || [];
    for (let i = 0; i < neighbors.length; i++) {
      const neighborId = neighbors[i];
      const nextDeg = (kahnInDegree.get(neighborId) || 0) - 1;
      kahnInDegree.set(neighborId, nextDeg);
      if (nextDeg === 0) {
        kahnQueue.push(neighborId);
      }
    }
  }

  if (topologicalOrder.length < nodeMap.size) {
    const visitedSet = new Set(topologicalOrder);
    const cyclicNodeIds = [];
    nodeMap.forEach((_, id) => {
      if (!visitedSet.has(id) && (kahnInDegree.get(id) || 0) > 0) {
        cyclicNodeIds.push(id);
      }
    });

    errors.push({
      rule: 'Rule 8: Cycle Detected',
      nodeId: cyclicNodeIds[0],
      message: 'Circular dependency detected. Telemetry pipelines must form a Directed Acyclic Graph (DAG).',
      severity: 'error'
    });

    cyclicNodeIds.forEach((cid) => {
      const cNode = nodeMap.get(cid);
      errors.push({
        rule: 'Rule 8: Cycle Member',
        nodeId: cid,
        message: `Node "${cNode?.data?.label || cid}" participates in a cyclic feedback loop.`,
        severity: 'error'
      });
    });
  }

  // Rule 9: Reachability from Data Sources via BFS in O(V + E) & connectivity checks
  const reachableFromSources = new Set();
  const bfsQueue = [];
  nodeMap.forEach((node, id) => {
    const def = getNodeDefinition(node.type) || {};
    if (def.category === 'sources') {
      reachableFromSources.add(id);
      bfsQueue.push(id);
    }
  });

  let bfsHead = 0;
  while (bfsHead < bfsQueue.length) {
    const curr = bfsQueue[bfsHead++];
    const neighbors = adjacencyList.get(curr) || [];
    for (let i = 0; i < neighbors.length; i++) {
      const next = neighbors[i];
      if (!reachableFromSources.has(next)) {
        reachableFromSources.add(next);
        bfsQueue.push(next);
      }
    }
  }

  if (actionCount === 0) {
    warnings.push({
      rule: 'Rule 9: No Actions',
      message: 'No Action node connected. Pipeline will process telemetry but cannot emit alerts or logs.',
      severity: 'warning'
    });
  }

  nodeMap.forEach((node, id) => {
    const def = getNodeDefinition(node.type) || {};
    const inCount = inDegree.get(id) || 0;
    const outCount = outDegree.get(id) || 0;
    const nodeLabel = node.data?.label || id;

    if (inCount === 0 && outCount === 0) {
      errors.push({
        rule: 'Rule 9: Orphan Node',
        nodeId: id,
        message: `Disconnected node "${nodeLabel}" is isolated on the canvas without any connections.`,
        severity: 'error'
      });
      return;
    }

    if ((def.category === 'processing' || def.category === 'conditions') && inCount === 0) {
      errors.push({
        rule: 'Rule 9: Missing Input',
        nodeId: id,
        message: `${def.category === 'processing' ? 'Processing' : 'Condition'} node "${nodeLabel}" requires an incoming connection.`,
        severity: 'error'
      });
    } else if (def.category === 'actions' && inCount === 0) {
      errors.push({
        rule: 'Rule 9: Unreachable Action',
        nodeId: id,
        message: `Action node "${nodeLabel}" has no incoming connection and will never trigger.`,
        severity: 'error'
      });
    } else if (sourceCount > 0 && !reachableFromSources.has(id)) {
      errors.push({
        rule: 'Rule 9: Disconnected Subgraph',
        nodeId: id,
        message: `Node "${nodeLabel}" is not reachable from any Data Source stream.`,
        severity: 'error'
      });
    }

    if (def.category === 'sources' && outCount === 0) {
      warnings.push({
        rule: 'Rule 9: Unused Source',
        nodeId: id,
        message: `Data Source "${nodeLabel}" is not streaming to any downstream node.`,
        severity: 'warning'
      });
    }

    if (node.type === 'andOr' && inCount === 1) {
      warnings.push({
        rule: 'Rule 9: Partial Condition',
        nodeId: id,
        message: `AND/OR gate "${nodeLabel}" only has 1 input connected; connect both Pin A and Pin B for dual logic.`,
        severity: 'warning'
      });
    }
  });

  // Rule 10: Build per-node status map in O(V + Errors + Warnings)
  const nodeStatusMap = {};
  nodeMap.forEach((_, id) => {
    nodeStatusMap[id] = 'valid';
  });
  warnings.forEach((w) => {
    if (w.nodeId && nodeStatusMap[w.nodeId] === 'valid') {
      nodeStatusMap[w.nodeId] = 'warning';
    }
  });
  errors.forEach((err) => {
    if (err.nodeId && nodeStatusMap[err.nodeId]) {
      nodeStatusMap[err.nodeId] = 'error';
    }
  });

  return {
    isValid: errors.length === 0,
    errors,
    warnings,
    nodeStatusMap,
    topologicalOrder,
    stats: {
      totalNodes: nodeMap.size,
      totalEdges: (edges || []).length,
      sources: sourceCount,
      processing: processingCount,
      conditions: conditionCount,
      actions: actionCount,
      reachableCount: reachableFromSources.size
    }
  };
}
