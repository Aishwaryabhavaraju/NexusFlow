import { MarkerType } from '@xyflow/react';

const EDGE_STYLE = { stroke: '#38bdf8', strokeWidth: 2 };
const EDGE_MARKER = { type: MarkerType.ArrowClosed, color: '#38bdf8', width: 16, height: 16 };

function createEdge(id, source, target, targetHandle) {
  return {
    id,
    source,
    target,
    ...(targetHandle ? { targetHandle } : {}),
    type: 'smoothstep',
    animated: true,
    style: EDGE_STYLE,
    markerEnd: EDGE_MARKER
  };
}

export const PIPELINE_PRESETS = {
  'tpl-turbine-speed': {
    name: 'Turbine Overspeed & Vibration Protection',
    nodes: [
      {
        id: 'turbineSensor-1',
        type: 'turbineSensor',
        position: { x: 60, y: 160 },
        data: { label: 'Turbine Main Shaft', unit: 'RPM', samplingRate: 100, currentValue: 2450 }
      },
      {
        id: 'movingAverage-1',
        type: 'movingAverage',
        position: { x: 340, y: 160 },
        data: { label: 'SMA Window Filter', windowSize: 10, inputField: 'rpm', outputName: 'avg_rpm' }
      },
      {
        id: 'threshold-1',
        type: 'threshold',
        position: { x: 620, y: 160 },
        data: { label: 'Overspeed Tripwire', comparator: '>', limit: 2200, unit: 'RPM', hysteresis: 2.0 }
      },
      {
        id: 'smsAlert-1',
        type: 'smsAlert',
        position: { x: 920, y: 90 },
        data: {
          label: 'Floor Lead SMS',
          phoneNumber: '+1-555-0144',
          recipient: '+1-555-0144',
          message: '[CRITICAL] Turbine rotor exceeded 2200 RPM limit.'
        }
      },
      {
        id: 'logEvent-1',
        type: 'logEvent',
        position: { x: 920, y: 240 },
        data: { label: 'Audit Stream Log', logLevel: 'CRITICAL', retentionDays: 90 }
      }
    ],
    edges: [
      createEdge('e-turb-ma', 'turbineSensor-1', 'movingAverage-1'),
      createEdge('e-ma-thresh', 'movingAverage-1', 'threshold-1'),
      createEdge('e-thresh-sms', 'threshold-1', 'smsAlert-1'),
      createEdge('e-thresh-log', 'threshold-1', 'logEvent-1')
    ]
  },

  'tpl-thermal-runaway': {
    name: 'Cooling Loop Thermal Runaway Detector',
    nodes: [
      {
        id: 'temperatureSensor-1',
        type: 'temperatureSensor',
        position: { x: 60, y: 160 },
        data: { label: 'Coolant Temp Probe', unit: '°C', samplingRate: 500, currentValue: 98.4 }
      },
      {
        id: 'minMax-1',
        type: 'minMax',
        position: { x: 350, y: 160 },
        data: { label: 'Peak Envelope Tracker', mode: 'max', windowDuration: '60s' }
      },
      {
        id: 'greaterThan-1',
        type: 'greaterThan',
        position: { x: 640, y: 160 },
        data: { label: 'Thermal Breach > 95°C', value: 95.0 }
      },
      {
        id: 'emailAlert-1',
        type: 'emailAlert',
        position: { x: 930, y: 160 },
        data: {
          label: 'Thermal Ops Email',
          recipient: 'thermal-ops@nexusflow.io',
          subject: '[URGENT] Coolant Loop Thermal Runaway'
        }
      }
    ],
    edges: [
      createEdge('e-temp-mm', 'temperatureSensor-1', 'minMax-1'),
      createEdge('e-mm-gt', 'minMax-1', 'greaterThan-1'),
      createEdge('e-gt-email', 'greaterThan-1', 'emailAlert-1')
    ]
  },

  'tpl-hydraulic-burst': {
    name: 'Hydraulic Line Burst Interlock',
    nodes: [
      {
        id: 'pressureSensor-1',
        type: 'pressureSensor',
        position: { x: 60, y: 160 },
        data: { label: 'Hydraulic Line A', unit: 'bar', samplingRate: 250, currentValue: 26.5 }
      },
      {
        id: 'filter-1',
        type: 'filter',
        position: { x: 350, y: 160 },
        data: { label: 'Deadband Jitter Filter', thresholdDelta: 0.5, filterType: 'deadband' }
      },
      {
        id: 'lessThan-1',
        type: 'lessThan',
        position: { x: 640, y: 160 },
        data: { label: 'Low Pressure < 30 bar', value: 30.0 }
      },
      {
        id: 'webhook-1',
        type: 'webhook',
        position: { x: 930, y: 160 },
        data: {
          label: 'SCADA Emergency Hook',
          endpointUrl: 'https://scada.plant.internal/api/v1/trips',
          method: 'POST'
        }
      }
    ],
    edges: [
      createEdge('e-press-filt', 'pressureSensor-1', 'filter-1'),
      createEdge('e-filt-lt', 'filter-1', 'lessThan-1'),
      createEdge('e-lt-hook', 'lessThan-1', 'webhook-1')
    ]
  },

  'tpl-predictive-maintenance': {
    name: 'Bearing Fatigue Predictive Monitor',
    nodes: [
      {
        id: 'vibrationSensor-1',
        type: 'vibrationSensor',
        position: { x: 60, y: 80 },
        data: { label: 'Bearing X-Axis', unit: 'mm/s', samplingRate: 50, currentValue: 14.2 }
      },
      {
        id: 'temperatureSensor-1',
        type: 'temperatureSensor',
        position: { x: 60, y: 260 },
        data: { label: 'Bearing Casing Temp', unit: '°C', samplingRate: 500, currentValue: 88.0 }
      },
      {
        id: 'greaterThan-1',
        type: 'greaterThan',
        position: { x: 360, y: 80 },
        data: { label: 'High Vibration > 10', value: 10.0 }
      },
      {
        id: 'greaterThan-2',
        type: 'greaterThan',
        position: { x: 360, y: 260 },
        data: { label: 'Casing Heat > 80°C', value: 80.0 }
      },
      {
        id: 'andOr-1',
        type: 'andOr',
        position: { x: 660, y: 170 },
        data: { label: 'Dual Fault Gate (AND)', logicGate: 'AND', inputCount: 2 }
      },
      {
        id: 'logEvent-1',
        type: 'logEvent',
        position: { x: 950, y: 170 },
        data: { label: 'Predictive Alert Log', logLevel: 'WARN', retentionDays: 180 }
      }
    ],
    edges: [
      createEdge('e-vib-gt1', 'vibrationSensor-1', 'greaterThan-1'),
      createEdge('e-temp-gt2', 'temperatureSensor-1', 'greaterThan-2'),
      createEdge('e-gt1-and', 'greaterThan-1', 'andOr-1', 'input-a'),
      createEdge('e-gt2-and', 'greaterThan-2', 'andOr-1', 'input-b'),
      createEdge('e-and-log', 'andOr-1', 'logEvent-1')
    ]
  }
};
