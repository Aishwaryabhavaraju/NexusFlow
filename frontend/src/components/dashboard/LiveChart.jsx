
import React, { useState } from 'react';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine,
  Brush,
} from 'recharts';

import { ZoomIn, ZoomOut, Maximize2 } from 'lucide-react';
import { useAlerts } from '../../context/AlertContext';
import { useTheme } from '../../context/ThemeContext';

const SENSOR_CONFIG = {
  temperature: { color: '#f97316', unit: '°C' },
  pressure: { color: '#0ea5e9', unit: ' bar' },
  vibration: { color: '#8b5cf6', unit: ' mm/s' },
};

const ALL_SENSORS = Object.keys(SENSOR_CONFIG);

/* ── Theme configurations ─────────────────────────────── */

const THEME_STYLES = {
  dark: {
    panel: 'bg-slate-800/60 border-slate-700',
    heading: 'text-slate-200',
    subtitle: 'text-slate-400',
    muted: 'text-slate-400',
    grid: '#334155',
    axis: '#94a3b8',
    tooltip: 'bg-slate-900 border-slate-700 text-slate-100',
    tooltipLabel: 'text-slate-400',
    inactiveButton: 'border-slate-700 text-slate-400 bg-slate-900/40 hover:bg-slate-800',
    controls: 'border-slate-700 bg-slate-900/50',
    controlButton: 'text-slate-400 hover:text-white hover:bg-slate-800',
    brush: '#475569',
    brushFill: '#1e293b',
  },

  light: {
    panel: 'bg-white border-slate-200 shadow-sm',
    heading: 'text-slate-900',
    subtitle: 'text-slate-500',
    muted: 'text-slate-500',
    grid: '#e2e8f0',
    axis: '#64748b',
    tooltip: 'bg-white border-slate-200 text-slate-900 shadow-xl',
    tooltipLabel: 'text-slate-500',
    inactiveButton: 'border-slate-200 text-slate-500 bg-slate-50 hover:bg-slate-100',
    controls: 'border-slate-200 bg-slate-50',
    controlButton: 'text-slate-500 hover:text-slate-900 hover:bg-white',
    brush: '#cbd5e1',
    brushFill: '#f8fafc',
  },

  midnight: {
    panel: 'bg-[#102642] border-[#25496d] shadow-lg shadow-[#020b18]/20',
    heading: 'text-[#eaf6ff]',
    subtitle: 'text-[#83a9ca]',
    muted: 'text-[#83a9ca]',
    grid: '#25496d',
    axis: '#83a9ca',
    tooltip: 'bg-[#071426]/95 border-[#25496d] text-[#eaf6ff]',
    tooltipLabel: 'text-[#83a9ca]',
    inactiveButton: 'border-[#25496d] text-[#83a9ca] bg-[#0b1b31] hover:bg-[#173454]',
    controls: 'border-[#25496d] bg-[#0b1b31]',
    controlButton: 'text-[#83a9ca] hover:text-[#eaf6ff] hover:bg-[#173454]',
    brush: '#38bdf8',
    brushFill: '#0b1b31',
  },

  emerald: {
    panel: 'bg-[#10382f] border-[#285b4c] shadow-lg shadow-[#00140f]/20',
    heading: 'text-[#e9fff5]',
    subtitle: 'text-[#83c9aa]',
    muted: 'text-[#83c9aa]',
    grid: '#285b4c',
    axis: '#83c9aa',
    tooltip: 'bg-[#071b17]/95 border-[#285b4c] text-[#e9fff5]',
    tooltipLabel: 'text-[#83c9aa]',
    inactiveButton: 'border-[#285b4c] text-[#83c9aa] bg-[#0b2822] hover:bg-[#17483c]',
    controls: 'border-[#285b4c] bg-[#0b2822]',
    controlButton: 'text-[#83c9aa] hover:text-[#e9fff5] hover:bg-[#17483c]',
    brush: '#4de0b5',
    brushFill: '#0b2822',
  },
};

/* ── Custom Tooltip ────────────────────────────────────── */

const CustomTooltip = ({ active, payload, label, styles }) => {
  if (!active || !payload?.length) return null;

  return (
    <div
      className={`border rounded-xl p-3 text-xs shadow-2xl backdrop-blur-sm ${styles.tooltip}`}
    >
      <p className={`font-semibold mb-1.5 ${styles.tooltipLabel}`}>
        {label}
      </p>

      <div className="flex flex-col gap-1">
        {payload.map((p) => (
          <div
            key={p.dataKey}
            className="flex items-center justify-between gap-4 font-mono"
          >
            <span
              className="capitalize font-semibold"
              style={{ color: p.color }}
            >
              {p.dataKey}:
            </span>

            <span className="font-bold">
              {Number(p.value)?.toFixed(2)}
              {SENSOR_CONFIG[p.dataKey]?.unit}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
};

/* ── Live Chart ────────────────────────────────────────── */

export default function LiveChart({ series, sensors = ALL_SENSORS }) {
  const { thresholds } = useAlerts();
  const { theme } = useTheme();

  const styles = THEME_STYLES[theme] || THEME_STYLES.dark;

  const [activeSensors, setActiveSensors] = useState(
    new Set(sensors)
  );

  const [brushRange, setBrushRange] = useState(null);
  const [zoomLevel, setZoomLevel] = useState(60);

  const toggle = (sensor) => {
    setActiveSensors((prev) => {
      const next = new Set(prev);

      if (next.has(sensor)) {
        next.delete(sensor);
      } else {
        next.add(sensor);
      }

      return next;
    });
  };

  const handleZoomIn = () => {
    setZoomLevel((v) => Math.max(10, v - 10));
    setBrushRange(null);
  };

  const handleZoomOut = () => {
    setZoomLevel((v) => Math.min(series.length, v + 10));
    setBrushRange(null);
  };

  const handleReset = () => {
    setZoomLevel(60);
    setBrushRange(null);
  };

  const defaultStart = Math.max(0, series.length - zoomLevel);

  const startIndex = brushRange?.startIndex ?? defaultStart;
  const endIndex = brushRange?.endIndex ?? series.length - 1;

  return (
    <div
      className={`border rounded-xl p-4 flex flex-col gap-3 transition-colors duration-300 ${styles.panel}`}
    >
      {/* ── Header ─────────────────────────────────────── */}

      <div className="flex items-center justify-between flex-wrap gap-2">
        <div>
          <h2
            className={`text-sm font-bold uppercase tracking-wider ${styles.heading}`}
          >
            Live Telemetry Stream
          </h2>

          <p className={`text-[11px] ${styles.subtitle}`}>
            Continuous multi-channel sensor waveform monitor
          </p>
        </div>

        <div className="flex items-center gap-3 flex-wrap">

          {/* Sensor toggles */}

          <div className="flex gap-1.5 flex-wrap">
            {ALL_SENSORS.map((sensor) => {
              const active = activeSensors.has(sensor);
              const color = SENSOR_CONFIG[sensor].color;

              return (
                <button
                  key={sensor}
                  type="button"
                  onClick={() => toggle(sensor)}
                  className={`text-xs px-2.5 py-1 rounded-full border font-semibold transition-all duration-200 cursor-pointer ${
                    active
                      ? 'shadow-sm text-white'
                      : styles.inactiveButton
                  }`}
                  style={
                    active
                      ? {
                          backgroundColor: color,
                          borderColor: color,
                        }
                      : {}
                  }
                >
                  {sensor}
                </button>
              );
            })}
          </div>

          {/* Zoom controls */}

          <div
            className={`flex items-center gap-0.5 border rounded-lg p-0.5 ${styles.controls}`}
          >
            <button
              type="button"
              onClick={handleZoomIn}
              title="Zoom in waveform"
              className={`p-1.5 rounded transition-colors cursor-pointer ${styles.controlButton}`}
            >
              <ZoomIn size={13} />
            </button>

            <button
              type="button"
              onClick={handleZoomOut}
              title="Zoom out waveform"
              className={`p-1.5 rounded transition-colors cursor-pointer ${styles.controlButton}`}
            >
              <ZoomOut size={13} />
            </button>

            <button
              type="button"
              onClick={handleReset}
              title="Reset default window"
              className={`p-1.5 rounded transition-colors cursor-pointer ${styles.controlButton}`}
            >
              <Maximize2 size={13} />
            </button>
          </div>
        </div>
      </div>

      {/* ── Main Chart ─────────────────────────────────── */}

      <ResponsiveContainer width="100%" height={250}>
        <LineChart
          data={series}
          margin={{ top: 8, right: 10, left: -10, bottom: 0 }}
        >
          <CartesianGrid
            strokeDasharray="3 3"
            stroke={styles.grid}
          />

          <XAxis
            dataKey="timestamp"
            tick={{
              fill: styles.axis,
              fontSize: 10,
            }}
            interval="preserveStartEnd"
            tickLine={false}
            axisLine={{ stroke: styles.grid }}
            domain={[startIndex, endIndex]}
          />

          <YAxis
            tick={{
              fill: styles.axis,
              fontSize: 10,
            }}
            tickLine={false}
            axisLine={false}
          />

          <Tooltip
            content={<CustomTooltip styles={styles} />}
          />

          {/* Threshold reference lines */}

          {ALL_SENSORS
            .filter(
              (sensor) =>
                activeSensors.has(sensor) &&
                thresholds?.[sensor]
            )
            .flatMap((sensor) => [
              <ReferenceLine
                key={`${sensor}-w`}
                y={thresholds[sensor].warn}
                stroke={SENSOR_CONFIG[sensor].color}
                strokeDasharray="4 4"
                strokeOpacity={0.45}
              />,

              <ReferenceLine
                key={`${sensor}-c`}
                y={thresholds[sensor].critical}
                stroke="#ef4444"
                strokeDasharray="4 2"
                strokeOpacity={0.65}
              />,
            ])}

          {/* Sensor lines */}

          {ALL_SENSORS
            .filter((sensor) => activeSensors.has(sensor))
            .map((sensor) => (
              <Line
                key={sensor}
                type="monotone"
                dataKey={sensor}
                stroke={SENSOR_CONFIG[sensor].color}
                dot={false}
                strokeWidth={2.2}
                isAnimationActive={false}
              />
            ))}

          {/* Timeline scrubber */}

          <Brush
            dataKey="timestamp"
            startIndex={startIndex}
            endIndex={endIndex}
            height={26}
            travellerWidth={8}
            stroke={styles.brush}
            fill={styles.brushFill}
            onChange={({ startIndex: si, endIndex: ei }) =>
              setBrushRange({
                startIndex: si,
                endIndex: ei,
              })
            }
          >
            <LineChart>
              {ALL_SENSORS
                .filter((sensor) => activeSensors.has(sensor))
                .map((sensor) => (
                  <Line
                    key={sensor}
                    type="monotone"
                    dataKey={sensor}
                    stroke={SENSOR_CONFIG[sensor].color}
                    dot={false}
                    strokeWidth={1}
                    isAnimationActive={false}
                  />
                ))}
            </LineChart>
          </Brush>
        </LineChart>
      </ResponsiveContainer>

      {/* ── Footer ─────────────────────────────────────── */}

      <p className={`text-[10px] text-right ${styles.muted}`}>
        Drag timeline scrubber below chart to pan · ⊕ ⊖ to zoom
        · Dashed lines indicate safety thresholds
      </p>
    </div>
  );
}
