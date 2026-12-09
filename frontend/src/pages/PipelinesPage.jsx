import React, { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Play, Plus, Clock, Cpu } from 'lucide-react';
import Button from '../components/common/Button.jsx';
import Badge from '../components/common/Badge.jsx';
import { PIPELINE_PRESETS } from '../utils/pipelinePresets.js';
import './PipelinesPage.css';

const basePipelines = [
  {
    id: 'pipe-turb-01',
    presetKey: 'tpl-turbine-speed',
    name: 'Turbine Vibration & RPM Monitor',
    description:
      'High-frequency telemetry stream monitoring rotor shaft speed and bearing displacement with SMS dispatch.',
    status: 'ACTIVE',
    nodeCount: 5,
    updatedAt: '10 mins ago',
    category: 'Energy & Power'
  },
  {
    id: 'pipe-cool-02',
    presetKey: 'tpl-thermal-runaway',
    name: 'Coolant Heat Exchanger Interlock',
    description:
      'Calculates peak thermal envelope and fires safety emergency email alert when coolant temp > 95°C.',
    status: 'ACTIVE',
    nodeCount: 4,
    updatedAt: '1 hour ago',
    category: 'Thermodynamics'
  },
  {
    id: 'pipe-press-03',
    presetKey: 'tpl-hydraulic-burst',
    name: 'Hydraulic Pressure Guard',
    description:
      'Deadband jitter filter connected to low pressure tripwire (< 30 bar) for hydraulic cylinder safety.',
    status: 'DRAFT',
    nodeCount: 4,
    updatedAt: '2 days ago',
    category: 'Hydraulics'
  }
];

export default function PipelinesPage({ onLoadPipeline }) {
  const navigate = useNavigate();

  const pipelines = useMemo(() => {
    try {
      const savedRaw = localStorage.getItem('nexusflow_saved_pipeline');
      if (!savedRaw) return basePipelines;
      const saved = JSON.parse(savedRaw);
      if (!saved || !Array.isArray(saved.nodes)) return basePipelines;

      const localEntry = {
        id: saved.pipelineId || 'pipe-local-saved',
        name: saved.name || 'Saved Local Pipeline',
        description: 'Last validated pipeline saved locally in browser storage.',
        status: 'ACTIVE',
        nodeCount: saved.nodes.length,
        updatedAt: 'Saved locally',
        category: 'Local Workspace',
        customPreset: {
          name: saved.name || 'Saved Local Pipeline',
          nodes: saved.nodes,
          edges: saved.edges || []
        }
      };
      return [localEntry, ...basePipelines];
    } catch {
      return basePipelines;
    }
  }, []);

  const handleOpenInCanvas = (pipe) => {
    const preset = pipe.customPreset || PIPELINE_PRESETS[pipe.presetKey];
    if (preset && onLoadPipeline) {
      onLoadPipeline({ ...preset, name: pipe.name });
    }
    navigate('/');
  };

  return (
    <div className="nf-pipelines-page">
      <div className="nf-page-header">
        <div className="nf-page-header__left">
          <h1 className="nf-page-title">Industrial IoT Pipelines</h1>
          <p className="nf-page-subtitle">
            Overview of stream graph pipelines configured in the NexusFlow visual builder.
          </p>
        </div>
        <Button
          variant="primary"
          size="md"
          icon={Plus}
          onClick={() => {
            if (onLoadPipeline) {
              onLoadPipeline({ name: 'New Telemetry Pipeline', nodes: [], edges: [] });
            }
            navigate('/');
          }}
        >
          New Visual Pipeline
        </Button>
      </div>

      <div className="nf-pipelines-grid">
        {pipelines.map((pipe) => (
          <div key={pipe.id} className="nf-pipe-card">
            <div className="nf-pipe-card__header">
              <div className="nf-pipe-card__cat">
                <Badge variant="cyan" size="sm">{pipe.category}</Badge>
                <span className="nf-pipe-card__id">{pipe.id}</span>
              </div>
              <Badge variant={pipe.status === 'ACTIVE' ? 'green' : 'amber'} size="sm">
                {pipe.status}
              </Badge>
            </div>

            <h3 className="nf-pipe-card__title">{pipe.name}</h3>
            <p className="nf-pipe-card__desc">{pipe.description}</p>

            <div className="nf-pipe-card__meta">
              <div className="nf-meta-item">
                <Cpu size={14} />
                <span>{pipe.nodeCount} Active Nodes</span>
              </div>
              <div className="nf-meta-item">
                <Clock size={14} />
                <span>{pipe.updatedAt}</span>
              </div>
            </div>

            <div className="nf-pipe-card__footer">
              <Button
                variant="secondary"
                size="sm"
                icon={Play}
                onClick={() => handleOpenInCanvas(pipe)}
              >
                Open in Canvas
              </Button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
