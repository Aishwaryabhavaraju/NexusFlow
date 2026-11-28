import React, { useMemo } from 'react';
import { Activity, Zap } from 'lucide-react';
import { useAlerts } from '../../context/AlertContext';
import { useTheme } from '../../context/ThemeContext';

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

export default function SystemHealthScore({ latest, sensors, activeDevice }) {
  const { thresholds, alerts } = useAlerts();
  const { isDark } = useTheme();

  const healthData = useMemo(() => {
    if (!latest) {
      return {
        score: 95,
        status: 'OPTIMAL',
        color: '#10b981',
        strokeClass: 'text-emerald-500',
        bgClass: isDark ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400' : 'bg-emerald-50 border-emerald-300 text-emerald-700',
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
    let strokeClass = 'text-emerald-500';
    let bgClass = isDark
      ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
      : 'bg-emerald-50 border-emerald-200 text-emerald-700';
    let description = 'All sensor channels operating within nominal envelope.';

    if (avgScore < 50) {
      status = 'CRITICAL';
      color = '#ef4444';
      strokeClass = 'text-rose-500';
      bgClass = isDark
        ? 'bg-rose-500/15 border-rose-500/40 text-rose-400 animate-pulse'
        : 'bg-rose-50 border-rose-300 text-rose-700 animate-pulse';
      description = 'Critical parameter breach! Rapid divergence detected.';
    } else if (avgScore < 75) {
      status = 'WARNING';
      color = '#f59e0b';
      strokeClass = 'text-amber-500';
      bgClass = isDark
        ? 'bg-amber-500/15 border-amber-500/40 text-amber-400'
        : 'bg-amber-50 border-amber-300 text-amber-800';
      description = 'Elevated operating strain. Approaching warning thresholds.';
    } else if (avgScore < 90) {
      status = 'STABLE';
      color = '#06b6d4';
      strokeClass = 'text-cyan-500';
      bgClass = isDark
        ? 'bg-cyan-500/10 border-cyan-500/30 text-cyan-400'
        : 'bg-cyan-50 border-cyan-200 text-cyan-700';
      description = 'Nominal continuous telemetry with minor stochastic variance.';
    }

    return {
      score: avgScore,
      status,
      color,
      strokeClass,
      bgClass,
      description,
      sensorScores,
    };
  }, [latest, sensors, thresholds, alerts, isDark]);

  const radius = 34;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (healthData.score / 100) * circumference;

  return (
    <div className="bg-slate-800/60 border border-slate-700 light-card rounded-xl p-4 flex flex-col justify-between gap-3 relative overflow-hidden">
      <div
        className="absolute -top-12 -right-12 w-32 h-32 rounded-full blur-3xl opacity-20 pointer-events-none"
        style={{ backgroundColor: healthData.color }}
      />

      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className={`p-1.5 rounded-lg border ${
            isDark ? 'bg-slate-900/60 border-slate-700 text-cyan-400' : 'bg-cyan-50 border-cyan-200 text-cyan-600'
          }`}>
            <Activity size={15} />
          </div>
          <div>
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-200 light-text">
              System Health Score
            </h2>
            <p className="text-[10px] text-slate-400 light-muted truncate max-w-[170px]">
              {activeDevice?.name || 'Primary Machinery'}
            </p>
          </div>
        </div>

        <span
          className={`px-2 py-0.5 rounded-full text-[10px] font-bold tracking-wide border flex items-center gap-1 ${healthData.bgClass}`}
        >
          <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: healthData.color }} />
          {healthData.status}
        </span>
      </div>

      <div className="flex items-center gap-4 py-1">
        {/* Circular Gauge */}
        <div className="relative w-20 h-20 shrink-0 flex items-center justify-center">
          <svg className="w-20 h-20 -rotate-90 transform" viewBox="0 0 80 80">
            <circle
              cx="40"
              cy="40"
              r={radius}
              stroke="currentColor"
              strokeWidth="6"
              className={isDark ? 'text-slate-700/60' : 'text-slate-100'}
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
            <span className={`text-xl font-black tracking-tight ${isDark ? 'text-white' : 'text-slate-900'}`}>
              {healthData.score}
            </span>
            <span className="text-[9px] font-bold text-slate-400 light-muted">/100</span>
          </div>
        </div>

        {/* Sub-breakdown bars */}
        <div className="flex-1 flex flex-col gap-1.5 text-xs">
          {['temperature', 'pressure', 'vibration'].map((key) => {
            const sc = healthData.sensorScores[key] ?? 95;
            const barColor = sc >= 85 ? 'bg-emerald-500' : sc >= 60 ? 'bg-amber-500' : 'bg-rose-500';
            return (
              <div key={key} className="flex flex-col gap-0.5">
                <div className="flex justify-between items-center text-[10px]">
                  <span className={`capitalize font-semibold ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>{key}</span>
                  <span className="text-slate-400 font-bold">{sc}%</span>
                </div>
                <div className={`w-full h-1.5 rounded-full overflow-hidden ${isDark ? 'bg-slate-700/70' : 'bg-slate-100'}`}>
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

      <p className="text-[10px] text-slate-400 light-muted leading-tight border-t border-slate-700/40 light-border pt-2 flex items-center gap-1.5">
        <Zap size={11} className="text-cyan-500 shrink-0" />
        <span className="truncate font-medium">{healthData.description}</span>
      </p>
    </div>
  );
}
