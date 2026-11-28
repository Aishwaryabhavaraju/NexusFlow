import React, { useState } from 'react';
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, ReferenceLine, Brush
} from 'recharts';
import { ZoomIn, ZoomOut, Maximize2 } from 'lucide-react';
import { useAlerts } from '../../context/AlertContext';
import { useTheme } from '../../context/ThemeContext';

const SENSOR_CONFIG = {
  temperature: { color: '#f97316', unit: '°C' },
  pressure:    { color: '#0ea5e9', unit: ' bar' },
  vibration:   { color: '#8b5cf6', unit: ' mm/s' },
};
const ALL_SENSORS = Object.keys(SENSOR_CONFIG);

const CustomTooltip = ({ active, payload, label, isDark }) => {
  if (!active || !payload?.length) return null;
  const tooltipClass = isDark
    ? 'bg-slate-900/95 border-slate-700 text-slate-100'
    : 'bg-white border-slate-200 text-slate-900 shadow-xl';

  return (
    <div className={`border rounded-xl p-3 text-xs shadow-2xl backdrop-blur-sm ${tooltipClass}`}>
      <p className={`font-semibold mb-1.5 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>{label}</p>
      <div className="flex flex-col gap-1">
        {payload.map((p) => (
          <div key={p.dataKey} className="flex items-center justify-between gap-4 font-mono">
            <span className="capitalize font-semibold" style={{ color: p.color }}>
              {p.dataKey}:
            </span>
            <span className="font-bold">
              {Number(p.value)?.toFixed(2)}{SENSOR_CONFIG[p.dataKey]?.unit}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
};

export default function LiveChart({ series, sensors = ALL_SENSORS }) {
  const { thresholds } = useAlerts();
  const { isDark } = useTheme();
  const [activeSensors, setActiveSensors] = useState(new Set(sensors));
  const [brushRange, setBrushRange] = useState(null);
  const [zoomLevel, setZoomLevel]   = useState(60);

  const toggle = (sensor) => setActiveSensors((prev) => {
    const next = new Set(prev);
    if (next.has(sensor)) next.delete(sensor);
    else next.add(sensor);
    return next;
  });

  const handleZoomIn = () => {
    setZoomLevel(v => Math.max(10, v - 10));
    setBrushRange(null);
  };
  const handleZoomOut = () => {
    setZoomLevel(v => Math.min(series.length, v + 10));
    setBrushRange(null);
  };
  const handleReset = () => {
    setZoomLevel(60);
    setBrushRange(null);
  };

  const defaultStart = Math.max(0, series.length - zoomLevel);
  const startIndex = brushRange?.startIndex ?? defaultStart;
  const endIndex   = brushRange?.endIndex   ?? series.length - 1;

  const gridColor = isDark ? '#334155' : '#f1f5f9';
  const tickColor = isDark ? '#94a3b8' : '#64748b';
  const brushStroke = isDark ? '#475569' : '#cbd5e1';
  const brushFill   = isDark ? '#1e293b' : '#f8fafc';

  return (
    <div className="bg-slate-800/60 border border-slate-700 light-card rounded-xl p-4 flex flex-col gap-3">
      {/* header row */}
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div>
          <h2 className="text-sm font-bold uppercase tracking-wider text-slate-200 light-text">
            Live Telemetry Stream
          </h2>
          <p className="text-[11px] text-slate-400 light-muted">
            Continuous multi-channel sensor waveform monitor
          </p>
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          {/* sensor toggles */}
          <div className="flex gap-1.5 flex-wrap">
            {ALL_SENSORS.map((s) => {
              const active = activeSensors.has(s);
              const color = SENSOR_CONFIG[s].color;

              return (
                <button
                  key={s}
                  type="button"
                  onClick={() => toggle(s)}
                  className={`text-xs px-2.5 py-1 rounded-full border font-semibold transition-all duration-200 cursor-pointer ${
                    active
                      ? 'shadow-sm text-white'
                      : isDark
                      ? 'border-slate-700 text-slate-400 bg-slate-900/40 hover:bg-slate-800'
                      : 'border-slate-200 text-slate-500 bg-slate-50 hover:bg-slate-100'
                  }`}
                  style={active ? { backgroundColor: color, borderColor: color } : {}}
                >
                  {s}
                </button>
              );
            })}
          </div>

          {/* zoom controls */}
          <div className={`flex items-center gap-0.5 border rounded-lg p-0.5 ${
            isDark ? 'border-slate-700 bg-slate-900/50' : 'border-slate-200 bg-slate-50'
          }`}>
            <button
              onClick={handleZoomIn}
              title="Zoom in waveform"
              className={`p-1.5 rounded transition-colors ${
                isDark ? 'text-slate-400 hover:text-white hover:bg-slate-800' : 'text-slate-500 hover:text-slate-900 hover:bg-white'
              }`}
            >
              <ZoomIn size={13} />
            </button>
            <button
              onClick={handleZoomOut}
              title="Zoom out waveform"
              className={`p-1.5 rounded transition-colors ${
                isDark ? 'text-slate-400 hover:text-white hover:bg-slate-800' : 'text-slate-500 hover:text-slate-900 hover:bg-white'
              }`}
            >
              <ZoomOut size={13} />
            </button>
            <button
              onClick={handleReset}
              title="Reset default window"
              className={`p-1.5 rounded transition-colors ${
                isDark ? 'text-slate-400 hover:text-white hover:bg-slate-800' : 'text-slate-500 hover:text-slate-900 hover:bg-white'
              }`}
            >
              <Maximize2 size={13} />
            </button>
          </div>
        </div>
      </div>

      {/* main chart */}
      <ResponsiveContainer width="100%" height={250}>
        <LineChart data={series} margin={{ top: 8, right: 10, left: -10, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
          <XAxis
            dataKey="timestamp"
            tick={{ fill: tickColor, fontSize: 10 }}
            interval="preserveStartEnd"
            tickLine={false}
            domain={[startIndex, endIndex]}
          />
          <YAxis tick={{ fill: tickColor, fontSize: 10 }} tickLine={false} axisLine={false} />
          <Tooltip content={<CustomTooltip isDark={isDark} />} />

          {/* threshold reference lines */}
          {ALL_SENSORS.filter(s => activeSensors.has(s) && thresholds?.[s]).flatMap(s => [
            <ReferenceLine key={`${s}-w`} y={thresholds[s].warn} stroke={SENSOR_CONFIG[s].color} strokeDasharray="4 4" strokeOpacity={0.45} />,
            <ReferenceLine key={`${s}-c`} y={thresholds[s].critical} stroke="#ef4444" strokeDasharray="4 2" strokeOpacity={0.65} />,
          ])}

          {ALL_SENSORS.filter(s => activeSensors.has(s)).map(s => (
            <Line
              key={s}
              type="monotone"
              dataKey={s}
              stroke={SENSOR_CONFIG[s].color}
              dot={false}
              strokeWidth={2.2}
              isAnimationActive={false}
            />
          ))}

          {/* zoom/pan brush scrubber */}
          <Brush
            dataKey="timestamp"
            startIndex={startIndex}
            endIndex={endIndex}
            height={26}
            travellerWidth={8}
            stroke={brushStroke}
            fill={brushFill}
            onChange={({ startIndex: si, endIndex: ei }) => setBrushRange({ startIndex: si, endIndex: ei })}
          >
            <LineChart>
              {ALL_SENSORS.filter(s => activeSensors.has(s)).map(s => (
                <Line
                  key={s}
                  type="monotone"
                  dataKey={s}
                  stroke={SENSOR_CONFIG[s].color}
                  dot={false}
                  strokeWidth={1}
                  isAnimationActive={false}
                />
              ))}
            </LineChart>
          </Brush>
        </LineChart>
      </ResponsiveContainer>

      <p className="text-[10px] text-slate-400 light-muted text-right">
        Drag timeline scrubber below chart to pan · ⊕ ⊖ to zoom · Dashed lines indicate safety thresholds
      </p>
    </div>
  );
}
