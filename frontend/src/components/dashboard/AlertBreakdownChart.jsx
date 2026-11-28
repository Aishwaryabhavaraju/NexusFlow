import React, { useMemo } from 'react';
import {
  PieChart, Pie, Cell, Tooltip, Legend, ResponsiveContainer
} from 'recharts';
import { useAlerts } from '../../context/AlertContext';
import { useTheme } from '../../context/ThemeContext';

const SEVERITY_COLORS = {
  critical: '#ef4444',
  warn:     '#f59e0b',
  info:     '#3b82f6',
};

const CustomTooltip = ({ active, payload, isDark }) => {
  if (!active || !payload?.length) return null;
  const { name, value } = payload[0];
  const tooltipClass = isDark
    ? 'bg-slate-900/95 border-slate-700 text-slate-100'
    : 'bg-white border-slate-200 text-slate-900 shadow-xl';

  return (
    <div className={`border rounded-xl px-3 py-2 text-xs shadow-xl backdrop-blur-sm ${tooltipClass}`}>
      <span style={{ color: SEVERITY_COLORS[name] }} className="font-bold capitalize">{name}</span>
      <span className={`ml-2 ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>{value} alert{value !== 1 ? 's' : ''}</span>
    </div>
  );
};

const renderCustomLabel = ({ cx, cy, midAngle, innerRadius, outerRadius, percent }) => {
  if (percent < 0.05) return null;
  const RADIAN = Math.PI / 180;
  const r = innerRadius + (outerRadius - innerRadius) * 0.5;
  const x = cx + r * Math.cos(-midAngle * RADIAN);
  const y = cy + r * Math.sin(-midAngle * RADIAN);
  return (
    <text x={x} y={y} fill="white" textAnchor="middle" dominantBaseline="central" fontSize={11} fontWeight="bold">
      {`${(percent * 100).toFixed(0)}%`}
    </text>
  );
};

export default function AlertBreakdownChart() {
  const { alerts } = useAlerts();
  const { isDark } = useTheme();

  const data = useMemo(() => {
    const counts = { critical: 0, warn: 0, info: 0 };
    alerts.forEach(a => { if (counts[a.severity] !== undefined) counts[a.severity]++; });
    return Object.entries(counts)
      .filter(([, v]) => v > 0)
      .map(([name, value]) => ({ name, value }));
  }, [alerts]);

  const total = data.reduce((s, d) => s + d.value, 0);

  return (
    <div className="bg-slate-800/60 border border-slate-700 light-card rounded-xl p-4 flex flex-col justify-between gap-3 h-full">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-sm font-bold uppercase tracking-wider text-slate-200 light-text">
            Alert Breakdown
          </h2>
          <p className="text-[11px] text-slate-400 light-muted">Severity distribution</p>
        </div>
        <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${
          isDark ? 'bg-slate-700/60 text-slate-300' : 'bg-slate-100 text-slate-600'
        }`}>
          {total} total
        </span>
      </div>

      {total === 0 ? (
        <div className="flex flex-col items-center justify-center py-10 text-slate-400 gap-2">
          <span className="text-2xl">🟢</span>
          <span className="text-xs font-medium">All systems nominal · Zero active alerts</span>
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
                <Cell key={entry.name} fill={SEVERITY_COLORS[entry.name] ?? '#64748b'} stroke="transparent" />
              ))}
            </Pie>
            <Tooltip content={<CustomTooltip isDark={isDark} />} />
            <Legend
              formatter={(value) => (
                <span className={`text-xs capitalize font-medium ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
                  {value}
                </span>
              )}
              iconType="circle"
              iconSize={8}
            />
          </PieChart>
        </ResponsiveContainer>
      )}

      {/* stat row */}
      <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-700/40 light-border">
        {[['critical','#ef4444'],['warn','#f59e0b'],['info','#3b82f6']].map(([sev, color]) => {
          const count = alerts.filter(a => a.severity === sev).length;
          return (
            <div
              key={sev}
              className={`text-center py-1.5 rounded-lg border ${
                isDark ? 'bg-slate-900/40 border-slate-800' : 'bg-slate-50 border-slate-200'
              }`}
            >
              <div className="text-lg font-black tracking-tight" style={{ color }}>{count}</div>
              <div className="text-[10px] text-slate-400 capitalize font-medium">{sev}</div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
