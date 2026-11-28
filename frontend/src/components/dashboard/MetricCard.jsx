import React from 'react';
import { TrendingUp, TrendingDown, Minus } from 'lucide-react';
import { useAlerts } from '../../context/AlertContext';
import { useTheme } from '../../context/ThemeContext';

const UNIT_MAP = { temperature: '°C', pressure: 'bar', vibration: 'mm/s' };

function getSeverity(sensor, value, thresholds) {
  const t = thresholds?.[sensor];
  if (!t) return 'normal';
  if (value >= t.critical) return 'critical';
  if (value >= t.warn)     return 'warn';
  return 'normal';
}

export default function MetricCard({ sensor, value, prevValue }) {
  const { thresholds } = useAlerts();
  const { isDark } = useTheme();

  const unit = UNIT_MAP[sensor] ?? '';
  const severity = getSeverity(sensor, value, thresholds);
  const delta = value - (prevValue ?? value);
  const TrendIcon = delta > 0.05 ? TrendingUp : delta < -0.05 ? TrendingDown : Minus;
  const trendColor = delta > 0.05 ? 'text-rose-500' : delta < -0.05 ? 'text-emerald-500' : 'text-slate-400';
  const criticalMax = thresholds?.[sensor]?.critical;

  // Theme-aware styles
  let cardStyle = isDark
    ? 'border-slate-700/80 bg-slate-800/60 shadow-sm'
    : 'border-slate-200/90 bg-white shadow-sm hover:border-slate-300';
  let valueColor = isDark ? 'text-white' : 'text-slate-900';
  let labelColor = isDark ? 'text-slate-400' : 'text-slate-500';
  let badgeColor = '';

  if (severity === 'warn') {
    cardStyle = isDark
      ? 'border-amber-500/50 bg-amber-950/20 shadow-amber-900/10'
      : 'border-amber-300 bg-amber-50/70 shadow-sm';
    valueColor = isDark ? 'text-amber-300' : 'text-amber-900';
    badgeColor = isDark ? 'bg-amber-600 text-amber-50' : 'bg-amber-100 text-amber-800 border border-amber-300';
  } else if (severity === 'critical') {
    cardStyle = isDark
      ? 'border-rose-500 bg-rose-950/25 shadow-lg shadow-rose-950/30 animate-pulse'
      : 'border-rose-300 bg-rose-50/80 shadow-md animate-pulse';
    valueColor = isDark ? 'text-rose-400' : 'text-rose-900';
    badgeColor = isDark ? 'bg-rose-600 text-rose-50' : 'bg-rose-100 text-rose-800 border border-rose-300';
  }

  const trackBg = isDark ? 'bg-slate-700/70' : 'bg-slate-100';

  return (
    <div className={`rounded-xl border p-4 flex flex-col gap-2.5 transition-all duration-300 ${cardStyle}`}>
      <div className="flex justify-between items-center">
        <span className={`text-[11px] uppercase tracking-wider font-bold ${labelColor}`}>
          {sensor}
        </span>
        {severity !== 'normal' && (
          <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${badgeColor}`}>
            {severity.toUpperCase()}
          </span>
        )}
      </div>

      <div className="flex items-baseline gap-2">
        <span className={`text-3xl font-black tabular-nums tracking-tight ${valueColor}`}>
          {value?.toFixed(sensor === 'pressure' ? 2 : 1)}
        </span>
        <span className={`text-sm font-semibold ${labelColor}`}>{unit}</span>
      </div>

      <div className={`flex items-center gap-1.5 text-xs font-medium ${trendColor}`}>
        <TrendIcon size={13} />
        <span>{Math.abs(delta).toFixed(2)} {unit} from last reading</span>
      </div>

      <div className="mt-1 flex flex-col gap-1">
        <div className={`h-2 w-full ${trackBg} rounded-full overflow-hidden p-0.5`}>
          <div
            className={`h-full rounded-full transition-all duration-700 ${
              severity === 'critical'
                ? 'bg-rose-500'
                : severity === 'warn'
                ? 'bg-amber-500'
                : 'bg-cyan-500'
            }`}
            style={{ width: `${Math.min(100, (value / (criticalMax ?? value * 1.2)) * 100)}%` }}
          />
        </div>
        <div className="flex justify-between text-[10px] text-slate-400 font-medium">
          <span>0 {unit}</span>
          <span>Max: {criticalMax ?? '—'}{unit}</span>
        </div>
      </div>
    </div>
  );
}
