
import React from 'react';
import { TrendingUp, TrendingDown, Minus } from 'lucide-react';
import { useAlerts } from '../../context/AlertContext';
import { useTheme } from '../../context/ThemeContext';

const UNIT_MAP = {
  temperature: '°C',
  pressure: 'bar',
  vibration: 'mm/s',
};

const THEME_STYLES = {
  dark: {
    card: 'bg-slate-800/60 border-slate-700/80 hover:border-slate-600',
    label: 'text-slate-400',
    value: 'text-white',
    track: 'bg-slate-700/70',
    footer: 'text-slate-400',
    progress: 'bg-cyan-500',
  },

  light: {
    card: 'bg-white border-slate-200 hover:border-blue-300 shadow-sm',
    label: 'text-slate-500',
    value: 'text-slate-900',
    track: 'bg-slate-100',
    footer: 'text-slate-400',
    progress: 'bg-blue-600',
  },

  midnight: {
    card: 'bg-[#102642] border-[#25496d] hover:border-[#38bdf8] shadow-lg shadow-[#020b18]/20',
    label: 'text-[#83a9ca]',
    value: 'text-[#eaf6ff]',
    track: 'bg-[#25496d]',
    footer: 'text-[#83a9ca]',
    progress: 'bg-[#38bdf8]',
  },

  emerald: {
    card: 'bg-[#10382f] border-[#285b4c] hover:border-[#4de0b5] shadow-lg shadow-[#00140f]/20',
    label: 'text-[#83c9aa]',
    value: 'text-[#e9fff5]',
    track: 'bg-[#285b4c]',
    footer: 'text-[#83c9aa]',
    progress: 'bg-[#4de0b5]',
  },
};

function getSeverity(sensor, value, thresholds) {
  const t = thresholds?.[sensor];

  if (!t) return 'normal';
  if (value >= t.critical) return 'critical';
  if (value >= t.warn) return 'warn';

  return 'normal';
}

export default function MetricCard({ sensor, value, prevValue }) {
  const { thresholds } = useAlerts();
  const { theme } = useTheme();

  const styles = THEME_STYLES[theme] || THEME_STYLES.dark;

  const unit = UNIT_MAP[sensor] ?? '';
  const severity = getSeverity(sensor, value, thresholds);

  const delta = value - (prevValue ?? value);

  const TrendIcon =
    delta > 0.05
      ? TrendingUp
      : delta < -0.05
        ? TrendingDown
        : Minus;

  const trendColor =
    delta > 0.05
      ? 'text-rose-500'
      : delta < -0.05
        ? 'text-emerald-500'
        : styles.label;

  const criticalMax = thresholds?.[sensor]?.critical;

  let cardStyle = styles.card;
  let valueColor = styles.value;
  let badgeColor = '';

  if (severity === 'warn') {
    cardStyle +=
      ' border-amber-500/60 bg-amber-950/20';

    valueColor =
      theme === 'light'
        ? 'text-amber-900'
        : 'text-amber-300';

    badgeColor =
      theme === 'light'
        ? 'bg-amber-100 text-amber-800 border border-amber-300'
        : 'bg-amber-600 text-amber-50';
  }

  if (severity === 'critical') {
    cardStyle =
      'border-rose-500 bg-rose-950/25 shadow-lg shadow-rose-950/30 animate-pulse';

    valueColor =
      theme === 'light'
        ? 'text-rose-900'
        : 'text-rose-300';

    badgeColor =
      theme === 'light'
        ? 'bg-rose-100 text-rose-800 border border-rose-300'
        : 'bg-rose-600 text-rose-50';
  }

  const trackBg = styles.track;

  const progressColor =
    severity === 'critical'
      ? 'bg-rose-500'
      : severity === 'warn'
        ? 'bg-amber-500'
        : styles.progress;

  const progressMax = criticalMax ?? value * 1.2;

  const progressWidth =
    progressMax > 0
      ? Math.min(100, (value / progressMax) * 100)
      : 0;

  return (
    <div
      className={`rounded-xl border p-4 flex flex-col gap-2.5 transition-all duration-300 ${cardStyle}`}
    >
      {/* Sensor heading */}
      <div className="flex justify-between items-center">
        <span
          className={`text-[11px] uppercase tracking-wider font-bold ${styles.label}`}
        >
          {sensor}
        </span>

        {severity !== 'normal' && (
          <span
            className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${badgeColor}`}
          >
            {severity.toUpperCase()}
          </span>
        )}
      </div>

      {/* Sensor value */}
      <div className="flex items-baseline gap-2">
        <span
          className={`text-3xl font-black tabular-nums tracking-tight ${valueColor}`}
        >
          {value?.toFixed(sensor === 'pressure' ? 2 : 1)}
        </span>

        <span className={`text-sm font-semibold ${styles.label}`}>
          {unit}
        </span>
      </div>

      {/* Trend indicator */}
      <div className={`flex items-center gap-1.5 text-xs font-medium ${trendColor}`}>
        <TrendIcon size={13} />

        <span>
          {Math.abs(delta).toFixed(2)} {unit} from last reading
        </span>
      </div>

      {/* Progress bar */}
      <div className="mt-1 flex flex-col gap-1">
        <div
          className={`h-2 w-full ${trackBg} rounded-full overflow-hidden p-0.5`}
        >
          <div
            className={`h-full rounded-full transition-all duration-700 ${progressColor}`}
            style={{ width: `${progressWidth}%` }}
          />
        </div>

        {/* Minimum and maximum values */}
        <div
          className={`flex justify-between text-[10px] font-medium ${styles.footer}`}
        >
          <span>0 {unit}</span>

          <span>
            Max: {criticalMax ?? '—'}{unit}
          </span>
        </div>
      </div>
    </div>
  );
}
