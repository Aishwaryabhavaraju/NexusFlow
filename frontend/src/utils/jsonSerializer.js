import { MarkerType } from '@xyflow/react';
import { getNodeDefinition } from './nodeCatalog.js';
import { validatePipelineGraph, getValidHandlesForNode } from './graphValidator.js';

/**
 * Sorts an object's keys alphabetically so serialized JSON output is deterministic.
 */
function sortObjectKeys(obj) {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) {
    return obj;
  }
  const sorted = {};
  Object.keys(obj)
    .sort((a, b) => a.localeCompare(b))
    .forEach((key) => {
      sorted[key] = obj[key];
    });
  return sorted;
}

/**
 * Sanitizes nodes and edges before export:
 * - Prevents duplicate node IDs and duplicate edge IDs
 * - Fills missing positions and default node data cleanly
 * - Filters out dangling edges referencing non-existent nodes
 * - Orders nodes and edges deterministically
 */
function sanitizeGraphForExport(nodes = [], edges = []) {
  const seenNodeIds = new Set();
  const sanitizedNodes = [];

  (Array.isArray(nodes) ? nodes : []).forEach((node, index) => {
    if (!node || typeof node !== 'object') return;
    const baseId = node.id ? String(node.id).trim() : `${node.type || 'node'}-${index + 1}`;
    if (!baseId || seenNodeIds.has(baseId)) return;
    seenNodeIds.add(baseId);

    const def = getNodeDefinition(node.type) || {};
    const rawPos = node.position || {};
    const x = Number.isFinite(Number(rawPos.x)) ? Math.round(Number(rawPos.x)) : 0;
    const y = Number.isFinite(Number(rawPos.y)) ? Math.round(Number(rawPos.y)) : 0;

    const mergedData = sortObjectKeys({
      ...(def.defaultData || {}),
      ...(node.data && typeof node.data === 'object' ? node.data : {})
    });

    sanitizedNodes.push({
      id: baseId,
      type: node.type || 'unknown',
      category: def.category || node.category || 'general',
      position: { x, y },
      data: mergedData
    });
  });

  sanitizedNodes.sort((a, b) => a.id.localeCompare(b.id));

  const seenEdgeIds = new Set();
  const seenConnections = new Set();
  const sanitizedEdges = [];

  (Array.isArray(edges) ? edges : []).forEach((edge, index) => {
    if (!edge || typeof edge !== 'object') return;
    if (!edge.source || !edge.target) return;
    if (!seenNodeIds.has(edge.source) || !seenNodeIds.has(edge.target)) return;

    const sourceHandle = edge.sourceHandle || null;
    const targetHandle = edge.targetHandle || null;
    const connectionKey = `${edge.source}:${sourceHandle || ''}->${edge.target}:${targetHandle || ''}`;
    if (seenConnections.has(connectionKey)) return;
    seenConnections.add(connectionKey);

    let edgeId = edge.id ? String(edge.id).trim() : `e-${edge.source}-to-${edge.target}-${index + 1}`;
    if (seenEdgeIds.has(edgeId)) {
      let suffix = 2;
      while (seenEdgeIds.has(`${edgeId}-${suffix}`)) {
        suffix++;
      }
      edgeId = `${edgeId}-${suffix}`;
    }
    seenEdgeIds.add(edgeId);

    const serializedEdge = {
      id: edgeId,
      source: edge.source,
      sourceHandle,
      target: edge.target,
      targetHandle,
      animated: Boolean(edge.animated)
    };

    const edgeLabel = edge.label || edge.data?.label;
    if (edgeLabel) {
      serializedEdge.label = String(edgeLabel);
    }

    sanitizedEdges.push(serializedEdge);
  });

  sanitizedEdges.sort((a, b) => {
    const srcCmp = a.source.localeCompare(b.source);
    if (srcCmp !== 0) return srcCmp;
    const tgtCmp = a.target.localeCompare(b.target);
    if (tgtCmp !== 0) return tgtCmp;
    return a.id.localeCompare(b.id);
  });

  return { sanitizedNodes, sanitizedEdges };
}

/**
 * Serializes the React Flow visual graph into a structured, deterministic JSON pipeline specification
 * formatted specifically for Member 1's backend RxJS stream compiler.
 */
export function serializePipelineToJSON(pipelineName, nodes = [], edges = [], options = {}) {
  const { sanitizedNodes, sanitizedEdges } = sanitizeGraphForExport(nodes, edges);
  const validation = options.validationResult || validatePipelineGraph(sanitizedNodes, sanitizedEdges);

  return {
    pipelineId: options.pipelineId || `pipe_${Date.now().toString(36)}`,
    name: (pipelineName || '').trim() || 'Untitled IIoT Pipeline',
    version: '1.0.0',
    createdAt: options.createdAt || new Date().toISOString(),
    schemaVersion: 'nexusflow-stream-v1',
    topology: {
      nodeCount: sanitizedNodes.length,
      edgeCount: sanitizedEdges.length
    },
    nodes: sanitizedNodes,
    edges: sanitizedEdges,
    meta: {
      generatedBy: 'NexusFlow Member 3 Visual Graph Builder',
      targetRuntime: 'Member 1 RxJS Compiler Engine',
      isTopologyValid: Boolean(validation.isValid)
    }
  };
}

/**
 * Deserializes a pipeline JSON string or object back into React Flow nodes and edges.
 * Performs structural checks, restores missing node defaults, prevents duplicate IDs,
 * and filters out broken edge references.
 */
export function deserializePipelineFromJSON(jsonInput) {
  let parsed = jsonInput;

  if (typeof jsonInput === 'string') {
    try {
      parsed = JSON.parse(jsonInput);
    } catch (err) {
      return {
        success: false,
        error: `Invalid JSON syntax: ${err.message}`,
        nodes: [],
        edges: [],
        warnings: []
      };
    }
  }

  if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.nodes)) {
    return {
      success: false,
      error: 'Pipeline JSON must be an object containing a "nodes" array.',
      nodes: [],
      edges: [],
      warnings: []
    };
  }

  const warnings = [];
  const seenNodeIds = new Set();
  const restoredNodes = [];

  parsed.nodes.forEach((rawNode, index) => {
    if (!rawNode || typeof rawNode !== 'object') {
      warnings.push(`Skipped malformed node entry at index ${index}.`);
      return;
    }

    const type = rawNode.type;
    const def = getNodeDefinition(type);
    if (!def) {
      warnings.push(`Skipped unknown node type "${type || 'undefined'}" (id: ${rawNode.id || index}).`);
      return;
    }

    const id = rawNode.id ? String(rawNode.id).trim() : `${type}-${index + 1}`;
    if (seenNodeIds.has(id)) {
      warnings.push(`Duplicate node ID "${id}" skipped during import.`);
      return;
    }
    seenNodeIds.add(id);

    const pos = rawNode.position || {};
    restoredNodes.push({
      id,
      type,
      position: {
        x: Number.isFinite(Number(pos.x)) ? Number(pos.x) : 100 + index * 240,
        y: Number.isFinite(Number(pos.y)) ? Number(pos.y) : 160
      },
      data: {
        ...def.defaultData,
        ...(rawNode.data && typeof rawNode.data === 'object' ? rawNode.data : {})
      }
    });
  });

  const nodeLookup = new Map(restoredNodes.map((n) => [n.id, n]));
  const seenEdgeIds = new Set();
  const restoredEdges = [];

  const rawEdges = Array.isArray(parsed.edges) ? parsed.edges : [];
  rawEdges.forEach((rawEdge, index) => {
    if (!rawEdge || typeof rawEdge !== 'object') return;
    if (!nodeLookup.has(rawEdge.source) || !nodeLookup.has(rawEdge.target)) {
      warnings.push(`Removed edge "${rawEdge.id || index}" referencing missing node(s).`);
      return;
    }

    const srcNode = nodeLookup.get(rawEdge.source);
    const tgtNode = nodeLookup.get(rawEdge.target);
    const srcHandles = getValidHandlesForNode(srcNode);
    const tgtHandles = getValidHandlesForNode(tgtNode);

    const sourceHandle =
      rawEdge.sourceHandle && srcHandles.outputs.includes(rawEdge.sourceHandle)
        ? rawEdge.sourceHandle
        : null;
    const targetHandle =
      rawEdge.targetHandle && tgtHandles.inputs.includes(rawEdge.targetHandle)
        ? rawEdge.targetHandle
        : null;

    let edgeId = rawEdge.id ? String(rawEdge.id).trim() : `e-${rawEdge.source}-${rawEdge.target}-${index + 1}`;
    if (seenEdgeIds.has(edgeId)) {
      let counter = 2;
      while (seenEdgeIds.has(`${edgeId}-${counter}`)) counter++;
      edgeId = `${edgeId}-${counter}`;
    }
    seenEdgeIds.add(edgeId);

    const edgeObj = {
      id: edgeId,
      source: rawEdge.source,
      target: rawEdge.target,
      ...(sourceHandle ? { sourceHandle } : {}),
      ...(targetHandle ? { targetHandle } : {}),
      type: 'telemetry',
      animated: rawEdge.animated !== undefined ? Boolean(rawEdge.animated) : true,
      markerEnd: {
        type: MarkerType.ArrowClosed,
        color: '#64748b',
        width: 16,
        height: 16
      }
    };

    if (rawEdge.label) {
      edgeObj.label = String(rawEdge.label);
      edgeObj.data = { label: String(rawEdge.label) };
    }

    restoredEdges.push(edgeObj);
  });

  return {
    success: true,
    name: (parsed.name || '').trim() || 'Imported IIoT Pipeline',
    nodes: restoredNodes,
    edges: restoredEdges,
    warnings
  };
}
