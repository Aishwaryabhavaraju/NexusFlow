
import React, { useMemo } from 'react';

import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts';

import { useTheme } from '../../context/ThemeContext';

const SENSOR_COLORS = {
  temperature: '#f97316',
  pressure: '#0ea5e9',
  vibration: '#8b5cf6',
};

const UNIT_MAP = {
  temperature: '°C',
  pressure: 'bar',
  vibration: 'mm/s',
};

/* ── Theme styles ─────────────────────────────────────── */

const THEME_STYLES = {
  dark: {
    panel: 'bg-slate-800/60 border-slate-700',
    heading: 'text-slate-200',
    muted: 'text-slate-400',
    grid: '#334155',
    axis: '#94a3b8',
    tooltip: 'bg-slate-900/95 border-slate-700 text-slate-100',
    tooltipLabel: 'text-slate-400',
    legend: 'text-slate-300',
    minBar: '#475569',
    summary: 'bg-slate-900/60 border-slate-700/80',
    summaryValue: 'text-white',
    summaryLabel: 'text-slate-400',
    divider: 'border-slate-700/60',
    cursor: 'rgba(255,255,255,0.04)',
  },

  light: {
    panel: 'bg-white border-slate-200 shadow-sm',
    heading: 'text-slate-900',
    muted: 'text-slate-500',
    grid: '#e2e8f0',
    axis: '#64748b',
    tooltip: 'bg-white border-slate-200 text-slate-900 shadow-xl',
    tooltipLabel: 'text-slate-500',
    legend: 'text-slate-600',
    minBar: '#cbd5e1',
    summary: 'bg-slate-50 border-slate-200',
    summaryValue: 'text-slate-900',
    summaryLabel: 'text-slate-500',
    divider: 'border-slate-200',
    cursor: 'rgba(0,0,0,0.04)',
  },

  midnight: {
    panel: 'bg-[#102642] border-[#25496d] shadow-lg shadow-[#020b18]/20',
    heading: 'text-[#eaf6ff]',
    muted: 'text-[#83a9ca]',
    grid: '#25496d',
    axis: '#83a9ca',
    tooltip: 'bg-[#071426]/95 border-[#25496d] text-[#eaf6ff]',
    tooltipLabel: 'text-[#83a9ca]',
    legend: 'text-[#c4def4]',
    minBar: '#355879',
    summary: 'bg-[#0b1b31] border-[#25496d]',
    summaryValue: 'text-[#eaf6ff]',
    summaryLabel: 'text-[#83a9ca]',
    divider: 'border-[#25496d]',
    cursor: 'rgba(56,189,248,0.07)',
  },

  emerald: {
    panel: 'bg-[#10382f] border-[#285b4c] shadow-lg shadow-[#00140f]/20',
    heading: 'text-[#e9fff5]',
    muted: 'text-[#83c9aa]',
    grid: '#285b4c',
    axis: '#83c9aa',
    tooltip: 'bg-[#071b17]/95 border-[#285b4c] text-[#e9fff5]',
    tooltipLabel: 'text-[#83c9aa]',
    legend: 'text-[#c5f2df]',
    minBar: '#397b65',
    summary: 'bg-[#0b2822] border-[#285b4c]',
    summaryValue: 'text-[#e9fff5]',
    summaryLabel: 'text-[#83c9aa]',
    divider: 'border-[#285b4c]',
    cursor: 'rgba(77,224,181,0.07)',
  },
};

/* ── Custom Tooltip ───────────────────────────────────── */

const CustomTooltip = ({ active, payload, label, styles }) => {
  if (!active || !payload?.length) return null;

  return (
    <div
      className={`border rounded-xl p-3 text-xs shadow-2xl backdrop-blur-sm ${styles.tooltip}`}
    >
      <p className={`font-semibold mb-1 capitalize ${styles.tooltipLabel}`}>
        {label}
      </p>

      {payload.map((p) => (
        <div
          key={p.dataKey}
          className="flex justify-between gap-4 py-0.5 font-mono"
          style={{ color: p.color }}
        >
          <span className="capitalize font-medium">
            {p.name || p.dataKey}:
          </span>

          <span className="font-bold">
            {Number(p.value)?.toFixed(2)}
          </span>
        </div>
      ))}
    </div>
  );
};

/* ── Sensor Statistics ────────────────────────────────── */

export default function SensorBarChart({ series, sensors }) {
  const { theme } = useTheme();

  const styles = THEME_STYLES[theme] || THEME_STYLES.dark;

  const data = useMemo(() => {
    return sensors.map((sensor) => {
      const vals = series
        .map((point) => point[sensor])
        .filter((value) => value != null);

      if (!vals.length) {
        return {
          sensor: sensor.charAt(0).toUpperCase() + sensor.slice(1),
          min: 0,
          avg: 0,
          max: 0,
          unit: UNIT_MAP[sensor] ?? '',
          color: SENSOR_COLORS[sensor],
        };
      }

      const min = Math.min(...vals);
      const max = Math.max(...vals);
      const avg = vals.reduce((a, b) => a + b, 0) / vals.length;

      return {
        sensor: sensor.charAt(0).toUpperCase() + sensor.slice(1),
        min: +min.toFixed(2),
        avg: +avg.toFixed(2),
        max: +max.toFixed(2),
        unit: UNIT_MAP[sensor] ?? '',
        color: SENSOR_COLORS[sensor],
      };
    });
  }, [series, sensors]);

  return (
    <div
      className={`border rounded-xl p-4 flex flex-col gap-3 transition-colors duration-300 ${styles.panel}`}
    >
      {/* ── Header ─────────────────────────────────────── */}

      <div className="flex items-center justify-between gap-2">
        <div>
          <h2
            className={`text-sm font-bold uppercase tracking-wider ${styles.heading}`}
          >
            Sensor Statistics
          </h2>

          <p className={`text-[11px] ${styles.muted}`}>
            Min, average, and peak readings across rolling window
          </p>
        </div>

        <span className={`text-xs font-mono whitespace-nowrap ${styles.muted}`}>
          Last {series.length}s window
        </span>
      </div>

      {/* ── Bar Chart ──────────────────────────────────── */}

      <ResponsiveContainer width="100%" height={230}>
        <BarChart
          data={data}
          margin={{ top: 8, right: 10, left: -10, bottom: 0 }}
          barCategoryGap="28%"
        >
          <defs>
            <linearGradient
              id="avgGrad"
              x1="0"
              y1="0"
              x2="0"
              y2="1"
            >
              <stop
                offset="0%"
                stopColor={
                  theme === 'emerald' ? '#4de0b5' :
                  theme === 'midnight' ? '#38bdf8' :
                  '#0ea5e9'
                }
                stopOpacity={0.95}
              />

              <stop
                offset="100%"
                stopColor={
                  theme === 'emerald' ? '#059669' :
                  theme === 'midnight' ? '#6366f1' :
                  '#6366f1'
                }
                stopOpacity={0.75}
              />
            </linearGradient>
          </defs>

          <CartesianGrid
            strokeDasharray="3 3"
            stroke={styles.grid}
            vertical={false}
          />

          <XAxis
            dataKey="sensor"
            tick={{
              fill: styles.axis,
              fontSize: 11,
            }}
            tickLine={false}
            axisLine={false}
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
            cursor={{ fill: styles.cursor }}
          />

          <Legend
            formatter={(value) => (
              <span className={`text-xs capitalize ${styles.legend}`}>
                {value}
              </span>
            )}
            iconType="square"
            iconSize={8}
          />

          <Bar
            dataKey="min"
            fill={styles.minBar}
            radius={[4, 4, 0, 0]}
            name="Minimum"
          />

          <Bar
            dataKey="avg"
            fill="url(#avgGrad)"
            radius={[4, 4, 0, 0]}
            name="Average"
          />

          <Bar
            dataKey="max"
            fill="#f43f5e"
            opacity={0.8}
            radius={[4, 4, 0, 0]}
            name="Peak"
          />
        </BarChart>
      </ResponsiveContainer>

      {/* ── Average Reading Summary Cards ──────────────── */}

      <div className={`flex flex-wrap gap-2 pt-3 border-t ${styles.divider}`}>
        {data.map((item) => (
          <div
            key={item.sensor}
            className={`flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs border transition-colors duration-300 ${styles.summary}`}
          >
            <span
              className="font-semibold"
              style={{ color: item.color }}
            >
              {item.sensor}
            </span>

            <span className={styles.summaryLabel}>
              avg
            </span>

            <span
              className={`font-bold tabular-nums ${styles.summaryValue}`}
            >
              {item.avg}{item.unit}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
