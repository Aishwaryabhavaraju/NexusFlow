import React, { useState, useCallback, useRef } from 'react';
import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
  Panel,
  addEdge,
  reconnectEdge,
  useReactFlow,
  ReactFlowProvider,
  MarkerType
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { nodeTypes } from '../nodes/nodeTypes.js';
import TelemetryEdge from './TelemetryEdge.jsx';
import EmptyCanvasState from './EmptyCanvasState.jsx';
import Button from '../common/Button.jsx';
import { Maximize2, ZoomIn, ZoomOut, Trash2, Activity, Square } from 'lucide-react';
import { isValidConnection } from '../../utils/graphValidator.js';
import { useSimulatorState } from '../../utils/telemetryEventBus.js';
import './GraphCanvas.css';

const edgeTypes = {
  telemetry: TelemetryEdge
};

function deriveEdgeLabel(params, nodes) {
  if (params.targetHandle === 'input-a') return 'Pin A';
  if (params.targetHandle === 'input-b') return 'Pin B';
  const src = nodes.find((n) => n.id === params.source);
  if (src?.data?.unit) return src.data.unit;
  return undefined;
}

function FlowCanvasInternal({
  nodes,
  edges,
  onNodesChange,
  onEdgesChange,
  setEdges,
  selectedNodeId,
  onNodeSelect,
  onAddNodeAtPosition,
  onDeleteNode,
  onLoadDemo,
  onClearCanvas,
  onToggleMockSimulator
}) {
  const reactFlowWrapper = useRef(null);
  const [selectedEdgeId, setSelectedEdgeId] = useState(null);
  const [isConnecting, setIsConnecting] = useState(false);
  const { screenToFlowPosition, fitView, zoomIn, zoomOut } = useReactFlow();
  const simState = useSimulatorState();

  const checkValidConnection = useCallback(
    (connection) => isValidConnection(connection, nodes, edges),
    [nodes, edges]
  );

  const onConnectStart = useCallback(() => {
    setIsConnecting(true);
  }, []);

  const onConnectEnd = useCallback(() => {
    setIsConnecting(false);
  }, []);

  const onConnect = useCallback(
    (params) => {
      setIsConnecting(false);
      if (!isValidConnection(params, nodes, edges)) {
        return;
      }
      const autoLabel = deriveEdgeLabel(params, nodes);
      setEdges((eds) =>
        addEdge(
          {
            ...params,
            type: 'telemetry',
            animated: true,
            ...(autoLabel ? { label: autoLabel, data: { label: autoLabel } } : {}),
            markerEnd: {
              type: MarkerType.ArrowClosed,
              color: '#64748b',
              width: 16,
              height: 16
            }
          },
          eds
        )
      );
    },
    [nodes, edges, setEdges]
  );

  const onReconnect = useCallback(
    (oldEdge, newConnection) => {
      const remainingEdges = edges.filter((e) => e.id !== oldEdge.id);
      if (!isValidConnection(newConnection, nodes, remainingEdges)) {
        return;
      }
      setEdges((els) => reconnectEdge(oldEdge, newConnection, els));
    },
    [nodes, edges, setEdges]
  );

  const onDragOver = useCallback((event) => {
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
  }, []);

  const onDrop = useCallback(
    (event) => {
      event.preventDefault();
      const nodeType = event.dataTransfer.getData('application/reactflow-type');
      const nodeDataStr = event.dataTransfer.getData('application/reactflow-node');

      if (!nodeType) return;

      let nodeDef = null;
      if (nodeDataStr) {
        try {
          nodeDef = JSON.parse(nodeDataStr);
        } catch {
          nodeDef = null;
        }
      }
      const position = screenToFlowPosition({
        x: event.clientX,
        y: event.clientY
      });

      onAddNodeAtPosition(nodeType, nodeDef, position);
    },
    [screenToFlowPosition, onAddNodeAtPosition]
  );

  const onNodeClick = useCallback(
    (_, node) => {
      setSelectedEdgeId(null);
      onNodeSelect(node);
    },
    [onNodeSelect]
  );

  const onEdgeClick = useCallback(
    (_, edge) => {
      setSelectedEdgeId(edge.id);
      onNodeSelect(null);
    },
    [onNodeSelect]
  );

  const onPaneClick = useCallback(() => {
    onNodeSelect(null);
    setSelectedEdgeId(null);
  }, [onNodeSelect]);

  const handleDeleteActive = useCallback(() => {
    if (selectedNodeId) {
      onDeleteNode(selectedNodeId);
    } else if (selectedEdgeId) {
      setEdges((eds) => eds.filter((e) => e.id !== selectedEdgeId));
      setSelectedEdgeId(null);
    } else {
      onClearCanvas();
    }
  }, [selectedNodeId, selectedEdgeId, onDeleteNode, setEdges, onClearCanvas]);

  return (
    <div
      className={`nf-canvas-wrapper ${isConnecting ? 'nf-canvas-wrapper--connecting' : ''}`}
      ref={reactFlowWrapper}
    >
      <ReactFlow
        nodes={nodes}
        edges={edges}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onConnect={onConnect}
        onConnectStart={onConnectStart}
        onConnectEnd={onConnectEnd}
        onReconnect={onReconnect}
        isValidConnection={checkValidConnection}
        edgesReconnectable={true}
        onNodeClick={onNodeClick}
        onEdgeClick={onEdgeClick}
        onPaneClick={onPaneClick}
        onDragOver={onDragOver}
        onDrop={onDrop}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        fitView
        deleteKeyCode={['Backspace', 'Delete']}
        snapToGrid={true}
        snapGrid={[15, 15]}
        nodesDraggable={true}
        connectionLineStyle={{ stroke: '#38bdf8', strokeWidth: 2.5 }}
        defaultEdgeOptions={{
          type: 'telemetry',
          animated: true,
          markerEnd: {
            type: MarkerType.ArrowClosed,
            color: '#64748b',
            width: 16,
            height: 16
          }
        }}
      >
        <Background lineColor="#1e293b" gap={20} size={1} />
        <Controls className="nf-canvas-controls" showInteractive={false} />
        <MiniMap
          nodeStrokeColor="#38bdf8"
          nodeColor="#1e293b"
          nodeBorderRadius={4}
          maskColor="rgba(10, 14, 23, 0.72)"
          className="nf-canvas-minimap"
        />

        {/* Clear Event Source / Demo Mode Indicator */}
        {nodes.length > 0 && (
          <Panel position="top-left" className="nf-canvas-status-pill">
            <span
              className={`nf-canvas-status-dot ${
                simState.isRunning ? 'nf-canvas-status-dot--live' : ''
              }`}
            />
            <span className="nf-canvas-status-text">
              {simState.isRunning
                ? `Demo Simulator (Mock Frontend Pulse · Tick ${simState.tickCount})`
                : `${nodes.length} Nodes · ${edges.length} Wires · Local Graph`}
            </span>
          </Panel>
        )}

        {nodes.length > 0 && (
          <Panel position="top-right" className="nf-canvas-toolbar-panel">
            <Button
              variant={simState.isRunning ? 'primary' : 'secondary'}
              size="sm"
              icon={simState.isRunning ? Square : Activity}
              onClick={onToggleMockSimulator}
              title={
                simState.isRunning
                  ? 'Stop Frontend Demo Pulse Simulator'
                  : 'Run Frontend Mock Event Pulse Simulator (Demo Only)'
              }
            >
              {simState.isRunning ? 'Stop Pulse' : 'Demo Pulse'}
            </Button>
            <div className="nf-toolbar-divider" />
            <Button
              variant="secondary"
              size="sm"
              icon={ZoomIn}
              onClick={() => zoomIn({ duration: 300 })}
              title="Zoom In"
              aria-label="Zoom In"
            />
            <Button
              variant="secondary"
              size="sm"
              icon={ZoomOut}
              onClick={() => zoomOut({ duration: 300 })}
              title="Zoom Out"
              aria-label="Zoom Out"
            />
            <Button
              variant="secondary"
              size="sm"
              icon={Maximize2}
              onClick={() => fitView({ padding: 0.2, duration: 400 })}
              title="Fit View"
            >
              Fit
            </Button>
            {selectedNodeId ? (
              <Button
                variant="danger"
                size="sm"
                icon={Trash2}
                onClick={handleDeleteActive}
                title="Delete Selected Node (or press Del/Backspace)"
              >
                Delete Node
              </Button>
            ) : selectedEdgeId ? (
              <Button
                variant="danger"
                size="sm"
                icon={Trash2}
                onClick={handleDeleteActive}
                title="Disconnect Selected Edge (or press Del/Backspace)"
              >
                Disconnect Edge
              </Button>
            ) : (
              <Button
                variant="danger"
                size="sm"
                icon={Trash2}
                onClick={onClearCanvas}
                title="Clear all nodes"
              >
                Clear
              </Button>
            )}
          </Panel>
        )}
      </ReactFlow>

      {nodes.length === 0 && <EmptyCanvasState onLoadDemo={onLoadDemo} />}
    </div>
  );
}

export default function GraphCanvas(props) {
  return (
    <ReactFlowProvider>
      <FlowCanvasInternal {...props} />
    </ReactFlowProvider>
  );
}
