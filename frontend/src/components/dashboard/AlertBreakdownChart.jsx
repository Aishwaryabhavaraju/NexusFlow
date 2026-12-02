
import React, { useMemo } from 'react';
import {
  PieChart, Pie, Cell, Tooltip, Legend, ResponsiveContainer
} from 'recharts';
import { useAlerts } from '../../context/AlertContext';
import { useTheme } from '../../context/ThemeContext';

const SEVERITY_COLORS = {
  critical: '#ef4444',
  warn: '#f59e0b',
  info: '#3b82f6',
};

const THEME_STYLES = {
  dark: {
    card: 'bg-slate-800/60 border-slate-700',
    heading: 'text-slate-200',
    muted: 'text-slate-400',
    badge: 'bg-slate-700/60 text-slate-300',
    stat: 'bg-slate-900/40 border-slate-800',
    divider: 'border-slate-700/40',
    empty: 'text-slate-400',
    tooltip: 'bg-slate-900/95 border-slate-700 text-slate-100',
    tooltipMuted: 'text-slate-300',
    legend: 'text-slate-300',
  },
  light: {
    card: 'bg-white border-slate-200 shadow-sm',
    heading: 'text-slate-800',
    muted: 'text-slate-500',
    badge: 'bg-slate-100 text-slate-600',
    stat: 'bg-slate-50 border-slate-200',
    divider: 'border-slate-200',
    empty: 'text-slate-500',
    tooltip: 'bg-white border-slate-200 text-slate-900 shadow-xl',
    tooltipMuted: 'text-slate-600',
    legend: 'text-slate-600',
  },
  midnight: {
    card: 'bg-[#101d35] border-[#29466e] shadow-lg shadow-blue-950/20',
    heading: 'text-[#e0ecff]',
    muted: 'text-[#9bb2d4]',
    badge: 'bg-[#203858] text-[#bfdbfe]',
    stat: 'bg-[#142642] border-[#29466e]',
    divider: 'border-[#29466e]',
    empty: 'text-[#9bb2d4]',
    tooltip: 'bg-[#0b1730] border-[#365782] text-[#e0ecff]',
    tooltipMuted: 'text-[#a9c2e8]',
    legend: 'text-[#c4d9f5]',
  },
  emerald: {
    card: 'bg-[#102923] border-[#245b49] shadow-lg shadow-emerald-950/20',
    heading: 'text-[#e2fff2]',
    muted: 'text-[#9acbb5]',
    badge: 'bg-[#1b4436] text-[#a7f3d0]',
    stat: 'bg-[#0d211c] border-[#245b49]',
    divider: 'border-[#245b49]',
    empty: 'text-[#9acbb5]',
    tooltip: 'bg-[#0b211a] border-[#34745b] text-[#e2fff2]',
    tooltipMuted: 'text-[#a7d8c0]',
    legend: 'text-[#b8e8cf]',
  },
};

const CustomTooltip = ({ active, payload, theme }) => {
  if (!active || !payload?.length) return null;

  const styles = THEME_STYLES[theme] || THEME_STYLES.dark;
  const { name, value } = payload[0];

  return (
    <div className={`border rounded-xl px-3 py-2 text-xs shadow-xl backdrop-blur-sm ${styles.tooltip}`}>
      <span
        style={{ color: SEVERITY_COLORS[name] }}
        className="font-bold capitalize"
      >
        {name}
      </span>
      <span className={`ml-2 ${styles.tooltipMuted}`}>
        {value} alert{value !== 1 ? 's' : ''}
      </span>
    </div>
  );
};

const renderCustomLabel = ({
  cx, cy, midAngle, innerRadius, outerRadius, percent
}) => {
  if (percent < 0.05) return null;

  const RADIAN = Math.PI / 180;
  const radius = innerRadius + (outerRadius - innerRadius) * 0.5;
  const x = cx + radius * Math.cos(-midAngle * RADIAN);
  const y = cy + radius * Math.sin(-midAngle * RADIAN);

  return (
    <text
      x={x}
      y={y}
      fill="white"
      textAnchor="middle"
      dominantBaseline="central"
      fontSize={11}
      fontWeight="bold"
    >
      {`${(percent * 100).toFixed(0)}%`}
    </text>
  );
};

export default function AlertBreakdownChart() {
  const { alerts } = useAlerts();
  const { theme } = useTheme();

  const styles = THEME_STYLES[theme] || THEME_STYLES.dark;

  const data = useMemo(() => {
    const counts = { critical: 0, warn: 0, info: 0 };

    alerts.forEach((alert) => {
      if (counts[alert.severity] !== undefined) {
        counts[alert.severity]++;
      }
    });

    return Object.entries(counts)
      .filter(([, value]) => value > 0)
      .map(([name, value]) => ({ name, value }));
  }, [alerts]);

  const total = data.reduce((sum, item) => sum + item.value, 0);

  const severityStats = [
    ['critical', '#ef4444'],
    ['warn', '#f59e0b'],
    ['info', '#3b82f6'],
  ];

  return (
    <div className={`rounded-xl border p-4 flex flex-col justify-between gap-3 h-full transition-colors duration-300 ${styles.card}`}>
      <div className="flex items-center justify-between">
        <div>
          <h2 className={`text-sm font-bold uppercase tracking-wider ${styles.heading}`}>
            Alert Breakdown
          </h2>
          <p className={`text-[11px] ${styles.muted}`}>
            Severity distribution
          </p>
        </div>

        <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${styles.badge}`}>
          {total} total
        </span>
      </div>

      {total === 0 ? (
        <div className={`flex flex-col items-center justify-center py-10 gap-2 ${styles.empty}`}>
          <span className="text-2xl">🟢</span>
          <span className="text-xs font-medium">
            All systems nominal · Zero active alerts
          </span>
        </div>
      ) : (
        <ResponsiveContainer width="100%" height={190}>
          <PieChart>
            <Pie
              data={data}
              cx="50%"
              cy="50%"
              innerRadius={48}
              outerRadius={78}
              dataKey="value"
              labelLine={false}
              label={renderCustomLabel}
              paddingAngle={3}
            >
              {data.map((entry) => (
                <Cell
                  key={entry.name}
                  fill={SEVERITY_COLORS[entry.name] ?? '#64748b'}
                  stroke="transparent"
                />
              ))}
            </Pie>

            <Tooltip
              content={<CustomTooltip theme={theme} />}
            />

            <Legend
              formatter={(value) => (
                <span className={`text-xs capitalize font-medium ${styles.legend}`}>
                  {value}
                </span>
              )}
              iconType="circle"
              iconSize={8}
            />
          </PieChart>
        </ResponsiveContainer>
      )}

      <div className={`grid grid-cols-3 gap-2 pt-2 border-t ${styles.divider}`}>
        {severityStats.map(([severity, color]) => {
          const count = alerts.filter(
            (alert) => alert.severity === severity
          ).length;

          return (
            <div
              key={severity}
              className={`text-center py-1.5 rounded-lg border transition-colors duration-300 ${styles.stat}`}
            >
              <div
                className="text-lg font-black tracking-tight"
                style={{ color }}
              >
                {count}
              </div>

              <div className={`text-[10px] capitalize font-medium ${styles.muted}`}>
                {severity}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
