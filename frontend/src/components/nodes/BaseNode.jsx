import React, { memo } from 'react';
import { Handle, Position } from '@xyflow/react';
import { CheckCircle2, AlertTriangle, AlertCircle } from 'lucide-react';
import { useNodeActivity, useNodeValidationStatus } from '../../utils/telemetryEventBus.js';
import './BaseNode.css';

function BaseNode({
  id,
  selected,
  title,
  subtitle,
  description,
  category = 'sources',
  icon: Icon,
  hasInput = true,
  hasOutput = true,
  inputHandles = [{ id: 'input-0', position: Position.Left }],
  outputHandles = [{ id: 'output-0', position: Position.Right }],
  children
}) {
  const activity = useNodeActivity(id);
  const validationStatus = useNodeValidationStatus(id);

  const stateClasses = [
    'nf-node',
    `nf-node--${category}`,
    selected ? 'nf-node--selected' : '',
    validationStatus ? `nf-node--${validationStatus}` : '',
    activity.isActive ? 'nf-node--active' : ''
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div
      className={stateClasses}
      aria-label={`${title} (${subtitle || category})`}
    >
      {/* Category color indicator strip */}
      <div className="nf-node__color-bar" />

      {/* Target (input) connection handles */}
      {hasInput &&
        inputHandles.map((handle) => (
          <Handle
            key={handle.id}
            type="target"
            position={handle.position || Position.Left}
            id={handle.id}
            style={handle.style}
            className="nf-node__handle nf-node__handle--target"
          />
        ))}

      {/* Node Header */}
      <div className="nf-node__header">
        <div className="nf-node__icon-wrap">
          {Icon && <Icon size={16} className="nf-node__icon" />}
        </div>
        <div className="nf-node__title-group">
          <div className="nf-node__title" title={title}>{title}</div>
          {subtitle && <div className="nf-node__subtitle">{subtitle}</div>}
        </div>

        {/* Visual state indicators: Active execution pulse OR Validation status */}
        <div className="nf-node__state-badges">
          {activity.isActive && (
            <span
              className="nf-node__live-pill"
              title="Simulated frontend execution pulse active"
            >
              <span className="nf-node__live-dot" />
              {activity.valueLabel || 'ACTIVE'}
            </span>
          )}
          {!activity.isActive && validationStatus === 'error' && (
            <span className="nf-node__status-icon nf-node__status-icon--error" title="Validation error on this node">
              <AlertCircle size={14} />
            </span>
          )}
          {!activity.isActive && validationStatus === 'warning' && (
            <span className="nf-node__status-icon nf-node__status-icon--warning" title="Validation warning on this node">
              <AlertTriangle size={14} />
            </span>
          )}
          {!activity.isActive && validationStatus === 'valid' && (
            <span className="nf-node__status-icon nf-node__status-icon--valid" title="Node passed validation">
              <CheckCircle2 size={14} />
            </span>
          )}
        </div>
      </div>

      {/* Node Body with short description and telemetry content */}
      <div className="nf-node__body">
        {description && (
          <p className="nf-node__desc" title={description}>
            {description}
          </p>
        )}
        {children}
      </div>

      {/* Source (output) connection handles */}
      {hasOutput &&
        outputHandles.map((handle) => (
          <Handle
            key={handle.id}
            type="source"
            position={handle.position || Position.Right}
            id={handle.id}
            style={handle.style}
            className="nf-node__handle nf-node__handle--source"
          />
        ))}
    </div>
  );
}

export default memo(BaseNode);
