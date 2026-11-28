import React, { useMemo } from 'react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid,
  Tooltip, Legend, ResponsiveContainer
} from 'recharts';
import { useTheme } from '../../context/ThemeContext';

const SENSOR_COLORS = {
  temperature: '#f97316',
  pressure:    '#0ea5e9',
  vibration:   '#8b5cf6',
};

const UNIT_MAP = {
  temperature: '°C',
  pressure:    'bar',
  vibration:   'mm/s',
};

const CustomTooltip = ({ active, payload, label, isDark }) => {
  if (!active || !payload?.length) return null;
  const tooltipClass = isDark
    ? 'bg-slate-900/95 border-slate-700 text-slate-100'
    : 'bg-white border-slate-200 text-slate-900 shadow-xl';

  return (
    <div className={`border rounded-xl p-3 text-xs shadow-2xl backdrop-blur-sm ${tooltipClass}`}>
      <p className={`font-semibold mb-1 capitalize ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>{label}</p>
      {payload.map(p => (
        <div key={p.dataKey} className="flex justify-between gap-4 py-0.5 font-mono" style={{ color: p.color }}>
          <span className="capitalize font-medium">{p.dataKey}:</span>
          <span className="font-bold">{Number(p.value)?.toFixed(2)}</span>
        </div>
      ))}
    </div>
  );
};

export default function SensorBarChart({ series, sensors }) {
  const { isDark } = useTheme();

  const data = useMemo(() => {
    return sensors.map(sensor => {
      const vals = series.map(p => p[sensor]).filter(v => v != null);
      if (!vals.length) return { sensor, min: 0, avg: 0, max: 0 };
      const min = Math.min(...vals);
      const max = Math.max(...vals);
      const avg = vals.reduce((a, b) => a + b, 0) / vals.length;
      return {
        sensor: sensor.charAt(0).toUpperCase() + sensor.slice(1),
        min:  +min.toFixed(2),
        avg:  +avg.toFixed(2),
        max:  +max.toFixed(2),
        unit: UNIT_MAP[sensor] ?? '',
        color: SENSOR_COLORS[sensor],
      };
    });
  }, [series, sensors]);

  const gridColor = isDark ? '#334155' : '#f1f5f9';
  const tickColor = isDark ? '#94a3b8' : '#64748b';
  const minBarFill = isDark ? '#334155' : '#cbd5e1';

  return (
    <div className="bg-slate-800/60 border border-slate-700 light-card rounded-xl p-4 flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-sm font-bold uppercase tracking-wider text-slate-200 light-text">
            Sensor Statistics
          </h2>
          <p className="text-[11px] text-slate-400 light-muted">
            Min, average, and peak readings across rolling window
          </p>
        </div>
        <span className="text-xs text-slate-400 light-muted font-mono">Last {series.length}s window</span>
      </div>

      <ResponsiveContainer width="100%" height={230}>
        <BarChart data={data} margin={{ top: 8, right: 10, left: -10, bottom: 0 }} barCategoryGap="28%">
          <defs>
            <linearGradient id="avgGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#0ea5e9" stopOpacity={0.9} />
              <stop offset="100%" stopColor="#6366f1" stopOpacity={0.7} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
          <XAxis dataKey="sensor" tick={{ fill: tickColor, fontSize: 11 }} tickLine={false} axisLine={false} />
          <YAxis tick={{ fill: tickColor, fontSize: 10 }} tickLine={false} axisLine={false} />
          <Tooltip content={<CustomTooltip isDark={isDark} />} cursor={{ fill: isDark ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.03)' }} />
          <Legend
            formatter={v => <span className={`text-xs capitalize ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>{v}</span>}
            iconType="square" iconSize={8}
          />
          <Bar dataKey="min" fill={minBarFill} radius={[4,4,0,0]} name="Minimum" />
          <Bar dataKey="avg" fill="url(#avgGrad)" radius={[4,4,0,0]} name="Average" />
          <Bar dataKey="max" fill="#f43f5e" opacity={0.75} radius={[4,4,0,0]} name="Peak" />
        </BarChart>
      </ResponsiveContainer>

      <div className="flex flex-wrap gap-2 pt-1 border-t border-slate-700/40 light-border">
        {data.map(d => (
          <div
            key={d.sensor}
            className={`flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs border ${
              isDark ? 'bg-slate-900/60 border-slate-700/80' : 'bg-slate-50 border-slate-200'
            }`}
          >
            <span className="font-semibold" style={{ color: d.color }}>{d.sensor}</span>
            <span className="text-slate-400">avg</span>
            <span className={`font-bold tabular-nums ${isDark ? 'text-white' : 'text-slate-900'}`}>
              {d.avg}{d.unit}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
