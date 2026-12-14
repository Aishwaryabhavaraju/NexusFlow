import React, { memo } from 'react';
import { getSmoothStepPath, EdgeLabelRenderer } from '@xyflow/react';
import { useEdgeActivity } from '../../utils/telemetryEventBus.js';
import './TelemetryEdge.css';

function TelemetryEdge({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  selected,
  label,
  data,
  markerEnd
}) {
  const activity = useEdgeActivity(id);
  const isActive = activity.isActive;

  const [edgePath, labelX, labelY] = getSmoothStepPath({
    sourceX,
    sourceY,
    sourcePosition,
    targetX,
    targetY,
    targetPosition,
    borderRadius: 12
  });

  const displayLabel = isActive && activity.valueLabel
    ? activity.valueLabel
    : label || data?.label || null;

  return (
    <g
      className={`nf-edge ${selected ? 'nf-edge--selected' : ''} ${
        isActive ? 'nf-edge--active' : ''
      }`}
    >
      {/* Wide transparent path for comfortable pointer hit-testing */}
      <path d={edgePath} className="nf-edge__hitbox" fill="none" />

      {/* Outer glow aura shown during active pulse or selection */}
      {(isActive || selected) && (
        <path d={edgePath} className="nf-edge__aura" fill="none" />
      )}

      {/* Primary industrial connection wire */}
      <path
        id={id}
        d={edgePath}
        className="nf-edge__wire"
        fill="none"
        markerEnd={markerEnd}
      />

      {/* Animated dashed pulse + traveling packet during execution events */}
      {isActive && (
        <>
          <path d={edgePath} className="nf-edge__pulse" fill="none" />
          <circle r="4.5" className="nf-edge__packet">
            <animateMotion dur="0.72s" repeatCount="1" path={edgePath} fill="freeze" />
          </circle>
        </>
      )}

      {displayLabel && (
        <EdgeLabelRenderer>
          <div
            className={`nf-edge__label ${
              isActive ? 'nf-edge__label--active' : selected ? 'nf-edge__label--selected' : ''
            }`}
            style={{
              transform: `translate(-50%, -50%) translate(${labelX}px, ${labelY}px)`
            }}
          >
            {displayLabel}
          </div>
        </EdgeLabelRenderer>
      )}
    </g>
  );
}

export default memo(TelemetryEdge);
