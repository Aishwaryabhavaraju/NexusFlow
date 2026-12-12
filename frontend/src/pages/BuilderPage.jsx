import React, { useState, useCallback, useEffect, useRef, useMemo } from 'react';
import {
  Layers,
  Sliders,
  Copy,
  Check,
  Download,
  Upload,
  AlertCircle,
  CheckCircle2,
  Info,
  FileCode
} from 'lucide-react';
import Sidebar from '../components/layout/Sidebar.jsx';
import NodeLibrary from '../components/nodeLibrary/NodeLibrary.jsx';
import PropertiesPanel from '../components/properties/PropertiesPanel.jsx';
import GraphCanvas from '../components/canvas/GraphCanvas.jsx';
import ValidationBanner from '../components/validation/ValidationBanner.jsx';
import Modal from '../components/common/Modal.jsx';
import Button from '../components/common/Button.jsx';
import Badge from '../components/common/Badge.jsx';
import { validatePipelineGraph } from '../utils/graphValidator.js';
import { serializePipelineToJSON, deserializePipelineFromJSON } from '../utils/jsonSerializer.js';
import { initialDemoNodes, initialDemoEdges } from '../utils/nodeDefaults.js';
import { telemetryBus } from '../utils/telemetryEventBus.js';
import { mockSimulator } from '../utils/mockTelemetrySimulator.js';
import './BuilderPage.css';

// Prevent duplicate node IDs
function generateUniqueNodeId(type, existingNodes) {
  let counter = 1;
  let candidateId = `${type}-${counter}`;
  while (existingNodes.some((n) => n.id === candidateId)) {
    counter++;
    candidateId = `${type}-${counter}`;
  }
  return candidateId;
}

export default function BuilderPage({
  pipelineName,
  onNameChange,
  nodes,
  setNodes,
  onNodesChange,
  edges,
  setEdges,
  onEdgesChange,
  validationResult,
  setValidationResult,
  isExportModalOpen,
  setIsExportModalOpen,
  simMessage,
  setSimMessage,
  onSave,
  onNotify
}) {
  const [selectedNodeId, setSelectedNodeId] = useState(null);
  const [leftSidebarCollapsed, setLeftSidebarCollapsed] = useState(false);
  const [rightSidebarCollapsed, setRightSidebarCollapsed] = useState(false);
  const [copied, setCopied] = useState(false);
  const [modalTab, setModalTab] = useState('export'); // 'export' | 'import'
  const [importJsonText, setImportJsonText] = useState('');
  const [importError, setImportError] = useState('');
  const fileInputRef = useRef(null);

  const selectedNode = nodes.find((n) => n.id === selectedNodeId) || null;

  // Keep latest nodes/edges in a ref for the mock simulator interval
  const graphSnapshotRef = useRef({ nodes, edges });
  useEffect(() => {
    graphSnapshotRef.current = { nodes, edges };
  }, [nodes, edges]);

  // Stop mock simulator cleanly on unmount
  useEffect(() => {
    return () => {
      mockSimulator.stop();
      telemetryBus.clearValidationNodeStates();
    };
  }, []);

  // Sync per-node validation status badges to BaseNode via external store
  useEffect(() => {
    if (validationResult && validationResult.nodeStatusMap) {
      telemetryBus.setValidationNodeStates(validationResult.nodeStatusMap);
    } else {
      telemetryBus.clearValidationNodeStates();
    }
  }, [validationResult]);

  // Real-time re-validation when the validation panel is active
  const validationResultRef = useRef(validationResult);
  useEffect(() => {
    validationResultRef.current = validationResult;
  });

  useEffect(() => {
    if (validationResultRef.current !== null) {
      const liveResult = validatePipelineGraph(nodes, edges);
      setValidationResult(liveResult);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nodes, edges, setValidationResult]);

  // Keyboard shortcuts: Ctrl/Cmd+S to save, Escape to clear selection / close modal
  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        onSave?.();
      } else if (e.key === 'Escape') {
        if (isExportModalOpen) {
          setIsExportModalOpen(false);
        } else {
          setSelectedNodeId(null);
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isExportModalOpen, setIsExportModalOpen, onSave]);

  // Add node handler with duplicate ID prevention
  const handleAddNode = useCallback(
    (nodeDef, customPos) => {
      const newNodeId = generateUniqueNodeId(nodeDef.type, nodes);
      const position = customPos || {
        x: 180 + Math.random() * 120,
        y: 120 + Math.random() * 120
      };

      const newNode = {
        id: newNodeId,
        type: nodeDef.type,
        position,
        data: {
          ...nodeDef.defaultData,
          label: `${nodeDef.name} ${newNodeId.split('-').pop()}`
        }
      };

      setNodes((currentNodes) => [...currentNodes, newNode]);
      setSelectedNodeId(newNodeId);
    },
    [nodes, setNodes]
  );

  const handleAddNodeAtPosition = useCallback(
    (type, nodeDef, position) => {
      if (!nodeDef) return;
      handleAddNode(nodeDef, position);
    },
    [handleAddNode]
  );

  const handleUpdateNodeData = useCallback(
    (nodeId, newData) => {
      setNodes((nds) =>
        nds.map((node) => {
          if (node.id === nodeId) {
            return {
              ...node,
              data: {
                ...node.data,
                ...newData
              }
            };
          }
          return node;
        })
      );
    },
    [setNodes]
  );

  const handleDeleteNode = useCallback(
    (nodeId) => {
      setNodes((nds) => nds.filter((n) => n.id !== nodeId));
      setEdges((eds) => eds.filter((e) => e.source !== nodeId && e.target !== nodeId));
      if (selectedNodeId === nodeId) {
        setSelectedNodeId(null);
      }
    },
    [selectedNodeId, setNodes, setEdges]
  );

  const handleClearCanvas = useCallback(() => {
    if (window.confirm('Are you sure you want to clear the entire canvas?')) {
      mockSimulator.stop();
      setNodes([]);
      setEdges([]);
      setSelectedNodeId(null);
      setValidationResult(null);
      onNotify?.({
        variant: 'info',
        title: 'Canvas Cleared',
        message: 'Removed all nodes and connections from workspace.'
      });
    }
  }, [setNodes, setEdges, setValidationResult, onNotify]);

  const handleNodesChange = useCallback(
    (changes) => {
      onNodesChange(changes);
      const removals = changes.filter((c) => c.type === 'remove');
      if (removals.length > 0) {
        const removedIds = new Set(removals.map((c) => c.id));
        setSelectedNodeId((prev) => (removedIds.has(prev) ? null : prev));
      }
    },
    [onNodesChange]
  );

  const handleLoadDemo = useCallback(() => {
    mockSimulator.stop();
    setNodes(initialDemoNodes);
    setEdges(initialDemoEdges);
    setSelectedNodeId(null);
    setValidationResult(null);
    onNotify?.({
      variant: 'success',
      title: 'Demo Pipeline Loaded',
      message: 'Turbine → Moving Avg → Threshold → SMS Alert is ready on canvas.'
    });
  }, [setNodes, setEdges, setValidationResult, onNotify]);

  const handleToggleMockSimulator = useCallback(() => {
    if (mockSimulator.isRunning()) {
      mockSimulator.stop();
      onNotify?.({
        variant: 'info',
        title: 'Demo Simulator Stopped',
        message: 'Mock frontend telemetry pulse playback halted.'
      });
      return;
    }

    const check = validatePipelineGraph(nodes, edges);
    setValidationResult(check);

    if (!check.isValid) {
      onNotify?.({
        variant: 'error',
        title: 'Cannot Start Demo Pulse',
        message: `Resolve ${check.errors.length} validation error(s) before simulating edge activity.`
      });
      return;
    }

    mockSimulator.start(() => graphSnapshotRef.current);
    onNotify?.({
      variant: 'info',
      title: 'Demo Pulse Active (Mock Only)',
      message: 'Simulating frontend node & wire activity. Not connected to live backend telemetry.'
    });
  }, [nodes, edges, setValidationResult, onNotify]);

  // Memoize serialized JSON + validation preview when modal is open or graph updates
  const exportValidation = useMemo(
    () => validatePipelineGraph(nodes, edges),
    [nodes, edges]
  );

  const exportedJsonString = useMemo(
    () =>
      JSON.stringify(
        serializePipelineToJSON(pipelineName, nodes, edges, {
          validationResult: exportValidation
        }),
        null,
        2
      ),
    [pipelineName, nodes, edges, exportValidation]
  );

  const handleCopyJson = async () => {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(exportedJsonString);
      } else {
        const textArea = document.createElement('textarea');
        textArea.value = exportedJsonString;
        document.body.appendChild(textArea);
        textArea.select();
        document.execCommand('copy');
        document.body.removeChild(textArea);
      }
      setCopied(true);
      onNotify?.({
        variant: 'success',
        title: 'JSON Copied',
        message: 'Pipeline JSON copied to clipboard.'
      });
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const handleDownloadJson = () => {
    const blob = new Blob([exportedJsonString], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${(pipelineName || 'pipeline').toLowerCase().replace(/\s+/g, '_')}.json`;
    link.click();
    URL.revokeObjectURL(url);
    onNotify?.({
      variant: 'success',
      title: 'JSON Downloaded',
      message: 'Exported pipeline specification file.'
    });
  };

  const handleImportJsonSubmit = () => {
    setImportError('');
    if (!importJsonText.trim()) {
      setImportError('Paste a valid NexusFlow pipeline JSON payload first.');
      return;
    }

    const res = deserializePipelineFromJSON(importJsonText);
    if (!res.success) {
      setImportError(res.error);
      return;
    }

    mockSimulator.stop();
    if (onNameChange) onNameChange(res.name);
    setNodes(res.nodes);
    setEdges(res.edges);
    setSelectedNodeId(null);
    setValidationResult(validatePipelineGraph(res.nodes, res.edges));
    setIsExportModalOpen(false);
    setImportJsonText('');
    setModalTab('export');

    onNotify?.({
      variant: res.warnings.length > 0 ? 'warning' : 'success',
      title: 'Pipeline Imported',
      message:
        res.warnings.length > 0
          ? `Loaded ${res.nodes.length} nodes (${res.warnings.length} warning(s) sanitized).`
          : `Restored "${res.name}" (${res.nodes.length} nodes, ${res.edges.length} edges).`
    });
  };

  const handleUploadJsonFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      setImportJsonText(String(ev.target?.result || ''));
      setImportError('');
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const getSimBannerVariant = (message) => {
    if (!message) return 'info';
    if (
      message.startsWith('[BLOCKED]') ||
      message.startsWith('[ERROR]') ||
      message.startsWith('[COMPILER REJECTED]') ||
      message.startsWith('[SUBMISSION ERROR]')
    ) {
      return 'error';
    }
    if (
      message.startsWith('[SAVED') ||
      message.startsWith('[COMPILER SUCCESS]') ||
      message.startsWith('[SIMULATION ACTIVE]') ||
      message.startsWith('[LOADED]')
    ) {
      return 'success';
    }
    return 'info';
  };

  const bannerVariant = getSimBannerVariant(simMessage);

  return (
    <div className="nf-builder-page">
      {/* Topology Validation Alert Panel */}
      <ValidationBanner
        validationResult={validationResult}
        onClose={() => setValidationResult(null)}
        onSelectNode={(nodeId) => setSelectedNodeId(nodeId)}
      />

      {/* Simulation / Save Feedback Banner */}
      {simMessage && (
        <div className={`nf-sim-banner nf-sim-banner--${bannerVariant}`} role="status">
          <div className="nf-sim-banner__content">
            {bannerVariant === 'error' ? (
              <AlertCircle size={16} />
            ) : bannerVariant === 'success' ? (
              <CheckCircle2 size={16} />
            ) : (
              <Info size={16} />
            )}
            <span>{simMessage}</span>
          </div>
          <button
            className="nf-sim-banner__close"
            onClick={() => setSimMessage(null)}
            aria-label="Dismiss notification"
          >
            ×
          </button>
        </div>
      )}

      <div className="nf-builder-workspace">
        {/* Left Panel: Draggable Node Library */}
        <Sidebar
          title="Node Library"
          icon={Layers}
          position="left"
          isCollapsed={leftSidebarCollapsed}
          onToggleCollapse={() => setLeftSidebarCollapsed(!leftSidebarCollapsed)}
          badge="16 Nodes"
        >
          <NodeLibrary onAddNode={(nodeDef) => handleAddNode(nodeDef)} />
        </Sidebar>

        {/* Center Canvas */}
        <div className="nf-builder-canvas-area">
          <GraphCanvas
            nodes={nodes}
            edges={edges}
            onNodesChange={handleNodesChange}
            onEdgesChange={onEdgesChange}
            setEdges={setEdges}
            selectedNodeId={selectedNodeId}
            onNodeSelect={(node) => setSelectedNodeId(node ? node.id : null)}
            onAddNodeAtPosition={handleAddNodeAtPosition}
            onDeleteNode={handleDeleteNode}
            onLoadDemo={handleLoadDemo}
            onClearCanvas={handleClearCanvas}
            onToggleMockSimulator={handleToggleMockSimulator}
          />
        </div>

        {/* Right Panel: Dynamic Properties Panel */}
        <Sidebar
          title="Node Properties"
          icon={Sliders}
          position="right"
          isCollapsed={rightSidebarCollapsed}
          onToggleCollapse={() => setRightSidebarCollapsed(!rightSidebarCollapsed)}
        >
          <PropertiesPanel
            selectedNode={selectedNode}
            onUpdateNodeData={handleUpdateNodeData}
            onDeleteNode={handleDeleteNode}
          />
        </Sidebar>
      </div>

      {/* Export & Import Pipeline JSON Spec Modal */}
      <Modal
        isOpen={isExportModalOpen}
        onClose={() => {
          setIsExportModalOpen(false);
          setImportError('');
        }}
        title={`Pipeline JSON Specification · ${pipelineName}`}
        maxWidth="780px"
        footer={
          modalTab === 'export' ? (
            <div className="nf-json-modal-footer">
              <div className="nf-json-modal-stats">
                <span>
                  {nodes.length} nodes · {edges.length} connections
                </span>
                <Badge variant={exportValidation.isValid ? 'green' : 'rose'} size="sm">
                  {exportValidation.isValid
                    ? 'Valid Topology'
                    : `${exportValidation.errors.length} Error(s)`}
                </Badge>
              </div>
              <div className="nf-json-modal-btns">
                <Button
                  variant="secondary"
                  size="sm"
                  icon={copied ? Check : Copy}
                  onClick={handleCopyJson}
                >
                  {copied ? 'Copied!' : 'Copy JSON'}
                </Button>
                <Button
                  variant="primary"
                  size="sm"
                  icon={Download}
                  onClick={handleDownloadJson}
                >
                  Download JSON (.json)
                </Button>
              </div>
            </div>
          ) : (
            <div className="nf-json-modal-footer">
              <div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="application/json,.json"
                  style={{ display: 'none' }}
                  onChange={handleUploadJsonFile}
                />
                <Button
                  variant="secondary"
                  size="sm"
                  icon={Upload}
                  onClick={() => fileInputRef.current?.click()}
                >
                  Upload .json File
                </Button>
              </div>
              <div className="nf-json-modal-btns">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setModalTab('export');
                    setImportError('');
                  }}
                >
                  Cancel
                </Button>
                <Button
                  variant="primary"
                  size="sm"
                  icon={FileCode}
                  onClick={handleImportJsonSubmit}
                >
                  Load onto Canvas
                </Button>
              </div>
            </div>
          )
        }
      >
        <div className="nf-modal-tabs">
          <button
            type="button"
            className={`nf-modal-tab ${modalTab === 'export' ? 'nf-modal-tab--active' : ''}`}
            onClick={() => setModalTab('export')}
          >
            Export JSON Spec
          </button>
          <button
            type="button"
            className={`nf-modal-tab ${modalTab === 'import' ? 'nf-modal-tab--active' : ''}`}
            onClick={() => setModalTab('import')}
          >
            Import Pipeline JSON
          </button>
        </div>

        {modalTab === 'export' ? (
          <>
            <p className="nf-modal-helper-text">
              Deterministic stream topology specification formatted for{' '}
              <strong>Member 1&apos;s backend RxJS compiler</strong>. Edits on the canvas update this JSON in real time.
            </p>
            {!exportValidation.isValid && (
              <div className="nf-modal-warn-box">
                <AlertCircle size={15} />
                <span>
                  Graph currently has {exportValidation.errors.length} validation error(s).{' '}
                  <code>meta.isTopologyValid</code> is marked <code>false</code>.
                </span>
              </div>
            )}
            <pre className="nf-json-viewer">
              <code>{exportedJsonString}</code>
            </pre>
          </>
        ) : (
          <div className="nf-import-box">
            <p className="nf-modal-helper-text">
              Paste a previously exported NexusFlow JSON specification or upload a <code>.json</code> file to reconstruct the graph on canvas.
            </p>
            {importError && (
              <div className="nf-modal-err-box" role="alert">
                <AlertCircle size={15} />
                <span>{importError}</span>
              </div>
            )}
            <textarea
              className="nf-json-import-textarea"
              rows={12}
              value={importJsonText}
              onChange={(e) => setImportJsonText(e.target.value)}
              placeholder='{ "name": "...", "nodes": [...], "edges": [...] }'
            />
          </div>
        )}
      </Modal>
    </div>
  );
}
