
import React, { useMemo } from 'react';
import { Activity, Zap } from 'lucide-react';
import { useAlerts } from '../../context/AlertContext';
import { useTheme } from '../../context/ThemeContext';

const THEME_STYLES = {
  dark: {
    card: 'bg-slate-800/60 border-slate-700',
    heading: 'text-slate-200',
    secondary: 'text-slate-300',
    muted: 'text-slate-400',
    icon: 'bg-slate-900/60 border-slate-700 text-cyan-400',
    gaugeTrack: 'text-slate-700/60',
    barTrack: 'bg-slate-700/70',
    divider: 'border-slate-700/40',
  },
  light: {
    card: 'bg-white border-slate-200 shadow-sm',
    heading: 'text-slate-800',
    secondary: 'text-slate-700',
    muted: 'text-slate-500',
    icon: 'bg-cyan-50 border-cyan-200 text-cyan-600',
    gaugeTrack: 'text-slate-100',
    barTrack: 'bg-slate-100',
    divider: 'border-slate-200',
  },
  midnight: {
    card: 'bg-[#101d35] border-[#29466e] shadow-lg shadow-blue-950/20',
    heading: 'text-[#e0ecff]',
    secondary: 'text-[#c4d9f5]',
    muted: 'text-[#9bb2d4]',
    icon: 'bg-[#172d4c] border-[#365782] text-sky-400',
    gaugeTrack: 'text-[#29466e]',
    barTrack: 'bg-[#29466e]',
    divider: 'border-[#29466e]',
  },
  emerald: {
    card: 'bg-[#102923] border-[#245b49] shadow-lg shadow-emerald-950/20',
    heading: 'text-[#e2fff2]',
    secondary: 'text-[#b8e8cf]',
    muted: 'text-[#9acbb5]',
    icon: 'bg-[#163b30] border-[#34745b] text-emerald-400',
    gaugeTrack: 'text-[#245b49]',
    barTrack: 'bg-[#245b49]',
    divider: 'border-[#245b49]',
  },
};

function computeSensorHealth(value, warn, critical) {
  if (value == null || !warn || !critical) return 100;

  if (value <= warn) {
    const ratio = Math.max(0, value / warn);
    return Math.round(100 - ratio * 10);
  }

  if (value <= critical) {
    const ratio = (value - warn) / (critical - warn);
    return Math.round(85 - ratio * 35);
  }

  const excessRatio = Math.min(1, (value - critical) / (critical * 0.3));
  return Math.max(10, Math.round(45 - excessRatio * 35));
}

function getStatusStyles(status, theme) {
  const styles = {
    dark: {
      OPTIMAL: 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400',
      STABLE: 'bg-cyan-500/10 border-cyan-500/30 text-cyan-400',
      WARNING: 'bg-amber-500/15 border-amber-500/40 text-amber-400',
      CRITICAL: 'bg-rose-500/15 border-rose-500/40 text-rose-400 animate-pulse',
    },
    light: {
      OPTIMAL: 'bg-emerald-50 border-emerald-200 text-emerald-700',
      STABLE: 'bg-cyan-50 border-cyan-200 text-cyan-700',
      WARNING: 'bg-amber-50 border-amber-300 text-amber-800',
      CRITICAL: 'bg-rose-50 border-rose-300 text-rose-700 animate-pulse',
    },
    midnight: {
      OPTIMAL: 'bg-emerald-500/15 border-emerald-400/40 text-emerald-300',
      STABLE: 'bg-sky-500/15 border-sky-400/40 text-sky-300',
      WARNING: 'bg-amber-500/15 border-amber-400/40 text-amber-300',
      CRITICAL: 'bg-rose-500/15 border-rose-400/40 text-rose-300 animate-pulse',
    },
    emerald: {
      OPTIMAL: 'bg-emerald-400/15 border-emerald-400/40 text-emerald-300',
      STABLE: 'bg-teal-400/15 border-teal-400/40 text-teal-300',
      WARNING: 'bg-amber-400/15 border-amber-400/40 text-amber-300',
      CRITICAL: 'bg-rose-400/15 border-rose-400/40 text-rose-300 animate-pulse',
    },
  };

  return (styles[theme] || styles.dark)[status];
}

export default function SystemHealthScore({ latest, sensors, activeDevice }) {
  const { thresholds, alerts } = useAlerts();
  const { theme } = useTheme();

  const styles = THEME_STYLES[theme] || THEME_STYLES.dark;

  const healthData = useMemo(() => {
    if (!latest) {
      return {
        score: 95,
        status: 'OPTIMAL',
        color: '#10b981',
        description: 'Telemetry nominal, all systems within safe design limits.',
        sensorScores: {},
      };
    }

    const sensorScores = {};
    let totalScore = 0;

    for (const sensor of sensors || ['temperature', 'pressure', 'vibration']) {
      const val = latest[sensor];
      const t = thresholds?.[sensor] || { warn: 80, critical: 100 };

      const score = computeSensorHealth(val, t.warn, t.critical);

      sensorScores[sensor] = score;
      totalScore += score;
    }

    let avgScore = Math.round(totalScore / (sensors?.length || 3));

    const recentCritical = alerts.filter(
      (a) => !a.acknowledged && a.severity === 'critical'
    ).length;

    avgScore = Math.max(5, avgScore - recentCritical * 5);

    let status = 'OPTIMAL';
    let color = '#10b981';
    let description = 'All sensor channels operating within nominal envelope.';

    if (avgScore < 50) {
      status = 'CRITICAL';
      color = '#ef4444';
      description = 'Critical parameter breach! Rapid divergence detected.';
    } else if (avgScore < 75) {
      status = 'WARNING';
      color = '#f59e0b';
      description = 'Elevated operating strain. Approaching warning thresholds.';
    } else if (avgScore < 90) {
      status = 'STABLE';
      color = '#06b6d4';
      description = 'Nominal continuous telemetry with minor stochastic variance.';
    }

    return {
      score: avgScore,
      status,
      color,
      description,
      sensorScores,
    };
  }, [latest, sensors, thresholds, alerts]);

  const radius = 34;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset =
    circumference - (healthData.score / 100) * circumference;

  return (
    <div className={`rounded-xl border p-4 flex flex-col justify-between gap-3 relative overflow-hidden transition-all duration-300 ${styles.card}`}>

      {/* Health glow */}
      <div
        className="absolute -top-12 -right-12 w-32 h-32 rounded-full blur-3xl opacity-20 pointer-events-none"
        style={{ backgroundColor: healthData.color }}
      />

      {/* Header */}
      <div className="flex items-center justify-between relative">
        <div className="flex items-center gap-2">
          <div className={`p-1.5 rounded-lg border ${styles.icon}`}>
            <Activity size={15} />
          </div>

          <div>
            <h2 className={`text-xs font-bold uppercase tracking-wider ${styles.heading}`}>
              System Health Score
            </h2>

            <p className={`text-[10px] truncate max-w-[170px] ${styles.muted}`}>
              {activeDevice?.name || 'Primary Machinery'}
            </p>
          </div>
        </div>

        <span
          className={`px-2 py-0.5 rounded-full text-[10px] font-bold tracking-wide border flex items-center gap-1 ${getStatusStyles(healthData.status, theme)}`}
        >
          <span
            className="w-1.5 h-1.5 rounded-full"
            style={{ backgroundColor: healthData.color }}
          />
          {healthData.status}
        </span>
      </div>

      {/* Gauge and sensor breakdown */}
      <div className="flex items-center gap-4 py-1 relative">

        {/* Circular gauge */}
        <div className="relative w-20 h-20 shrink-0 flex items-center justify-center">
          <svg
            className="w-20 h-20 -rotate-90 transform"
            viewBox="0 0 80 80"
          >
            <circle
              cx="40"
              cy="40"
              r={radius}
              stroke="currentColor"
              strokeWidth="6"
              className={styles.gaugeTrack}
              fill="transparent"
            />

            <circle
              cx="40"
              cy="40"
              r={radius}
              stroke={healthData.color}
              strokeWidth="6"
              strokeDasharray={circumference}
              strokeDashoffset={strokeDashoffset}
              strokeLinecap="round"
              fill="transparent"
              className="transition-all duration-700 ease-out"
            />
          </svg>

          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className={`text-xl font-black tracking-tight ${styles.heading}`}>
              {healthData.score}
            </span>

            <span className={`text-[9px] font-bold ${styles.muted}`}>
              /100
            </span>
          </div>
        </div>

        {/* Sensor breakdown bars */}
        <div className="flex-1 flex flex-col gap-1.5 text-xs">
          {['temperature', 'pressure', 'vibration'].map((key) => {
            const sc = healthData.sensorScores[key] ?? 95;

            const barColor =
              sc >= 85
                ? 'bg-emerald-500'
                : sc >= 60
                ? 'bg-amber-500'
                : 'bg-rose-500';

            return (
              <div key={key} className="flex flex-col gap-0.5">
                <div className="flex justify-between items-center text-[10px]">
                  <span className={`capitalize font-semibold ${styles.secondary}`}>
                    {key}
                  </span>

                  <span className={`font-bold ${styles.muted}`}>
                    {sc}%
                  </span>
                </div>

                <div className={`w-full h-1.5 rounded-full overflow-hidden ${styles.barTrack}`}>
                  <div
                    className={`h-full ${barColor} rounded-full transition-all duration-500`}
                    style={{ width: `${sc}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Description */}
      <p className={`text-[10px] leading-tight border-t pt-2 flex items-center gap-1.5 ${styles.muted} ${styles.divider}`}>
        <Zap size={11} className="text-cyan-500 shrink-0" />
        <span className="truncate font-medium">
          {healthData.description}
        </span>
      </p>
    </div>
  );
}
