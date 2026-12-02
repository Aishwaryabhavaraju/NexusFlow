
import React, { useState } from 'react';
import {
  Bell,
  BellOff,
  Check,
  Trash2,
  ChevronDown,
  ChevronUp,
  Volume2,
  VolumeX,
  SlidersHorizontal,
  Download,
} from 'lucide-react';

import toast from 'react-hot-toast';
import { useAlerts } from '../../context/AlertContext';
import { useTheme } from '../../context/ThemeContext';

const THEME_STYLES = {
  dark: {
    panel: 'bg-slate-800/60 border-slate-700',
    heading: 'text-slate-200',
    muted: 'text-slate-400',
    summary: 'bg-slate-900/50 border-slate-700/70 text-slate-300',
    inactive: 'text-slate-400 hover:bg-slate-700',
    button: 'text-slate-400 hover:text-cyan-400 hover:bg-slate-700',
    empty: 'text-slate-400',
    detail: 'bg-slate-900/60 text-slate-300',
    device: 'bg-cyan-950/50 text-cyan-400 border-cyan-800/40',
    defaultAlert: 'border-l-blue-500 bg-blue-950/20 text-slate-200',
    defaultBadge: 'bg-blue-700 text-blue-100',
  },

  light: {
    panel: 'bg-white border-slate-200 shadow-sm',
    heading: 'text-slate-900',
    muted: 'text-slate-500',
    summary: 'bg-slate-50 border-slate-200 text-slate-700',
    inactive: 'text-slate-500 hover:bg-slate-100',
    button: 'text-slate-500 hover:text-cyan-600 hover:bg-slate-100',
    empty: 'text-slate-400',
    detail: 'bg-white/90 text-slate-700 border border-slate-200',
    device: 'bg-white text-cyan-700 border-cyan-200',
    defaultAlert: 'border-l-blue-500 bg-blue-50/90 text-slate-800 border border-blue-200/80',
    defaultBadge: 'bg-blue-100 text-blue-800',
  },

  midnight: {
    panel: 'bg-[#102642] border-[#25496d] shadow-lg shadow-[#020b18]/20',
    heading: 'text-[#eaf6ff]',
    muted: 'text-[#83a9ca]',
    summary: 'bg-[#0b1b31] border-[#25496d] text-[#c4def4]',
    inactive: 'text-[#83a9ca] hover:bg-[#173454]',
    button: 'text-[#83a9ca] hover:text-sky-300 hover:bg-[#173454]',
    empty: 'text-[#83a9ca]',
    detail: 'bg-[#071426] text-[#c4def4] border border-[#25496d]',
    device: 'bg-[#0b1b31] text-sky-300 border-[#25496d]',
    defaultAlert: 'border-l-sky-400 bg-[#0b1b31] text-[#d9edff]',
    defaultBadge: 'bg-sky-900 text-sky-100',
  },

  emerald: {
    panel: 'bg-[#10382f] border-[#285b4c] shadow-lg shadow-[#00140f]/20',
    heading: 'text-[#e9fff5]',
    muted: 'text-[#83c9aa]',
    summary: 'bg-[#0b2822] border-[#285b4c] text-[#c5f2df]',
    inactive: 'text-[#83c9aa] hover:bg-[#17483c]',
    button: 'text-[#83c9aa] hover:text-emerald-200 hover:bg-[#17483c]',
    empty: 'text-[#83c9aa]',
    detail: 'bg-[#071b17] text-[#c5f2df] border border-[#285b4c]',
    device: 'bg-[#0b2822] text-emerald-300 border-[#285b4c]',
    defaultAlert: 'border-l-emerald-400 bg-[#0b2822] text-[#e0fff0]',
    defaultBadge: 'bg-emerald-900 text-emerald-100',
  },
};

const SEVERITY_STYLES = {
  critical: {
    dark: 'border-l-rose-500 bg-rose-950/35 text-slate-200',
    light: 'border-l-rose-500 bg-rose-50/90 text-slate-900 border border-rose-200/80',
    midnight: 'border-l-rose-400 bg-rose-950/40 text-rose-100',
    emerald: 'border-l-rose-400 bg-rose-950/40 text-rose-100',
    badge: 'bg-rose-700 text-rose-100',
    lightBadge: 'bg-rose-100 text-rose-800',
  },
  warn: {
    dark: 'border-l-amber-500 bg-amber-950/25 text-slate-200',
    light: 'border-l-amber-500 bg-amber-50/90 text-slate-900 border border-amber-200/80',
    midnight: 'border-l-amber-400 bg-amber-950/35 text-amber-100',
    emerald: 'border-l-amber-400 bg-amber-950/35 text-amber-100',
    badge: 'bg-amber-700 text-amber-100',
    lightBadge: 'bg-amber-100 text-amber-800',
  },
};

function AlertRow({ alert, onAck, theme, styles }) {
  const [expanded, setExpanded] = useState(false);

  const severity = SEVERITY_STYLES[alert.severity];

  const alertStyle = severity
    ? severity[theme] || severity.dark
    : styles.defaultAlert;

  const badgeStyle = severity
    ? theme === 'light'
      ? severity.lightBadge
      : severity.badge
    : styles.defaultBadge;

  const isLight = theme === 'light';

  return (
    <div
      className={`border-l-4 rounded-r-xl p-3 transition-all duration-300 shadow-xs ${
        alertStyle
      } ${alert.acknowledged ? 'opacity-50' : ''}`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex-1 min-w-0">

          <div className="flex items-center gap-1.5 flex-wrap">
            <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded ${badgeStyle}`}>
              {(alert.severity ?? 'INFO').toUpperCase()}
            </span>

            <span className="text-xs font-bold capitalize truncate">
              {alert.sensor ?? 'System'}
            </span>

            {alert.deviceName && (
              <span className={`text-[9px] font-mono px-1 rounded border font-medium truncate max-w-[100px] ${styles.device}`}>
                {alert.deviceName}
              </span>
            )}

            <span className={`text-[10px] font-mono ${styles.muted}`}>
              {new Date(alert.timestamp).toLocaleTimeString()}
            </span>
          </div>

          <p className="text-xs mt-1 font-medium leading-relaxed">
            {alert.message}
          </p>

          {expanded && alert.value != null && (
            <div className={`text-[10px] mt-1.5 p-2 rounded-lg ${styles.detail}`}>
              <span>
                Reading: <strong>{Number(alert.value).toFixed(2)}</strong>
              </span>

              {alert.threshold != null && (
                <span className="ml-2">
                  · Limit: <strong>{Number(alert.threshold).toFixed(2)}</strong>
                </span>
              )}
            </div>
          )}
        </div>

        <div className="flex gap-1 shrink-0">
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className={`p-1 rounded transition-colors ${styles.inactive}`}
            title="Toggle Details"
          >
            {expanded ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
          </button>

          {!alert.acknowledged && (
            <button
              type="button"
              onClick={() => onAck(alert.id)}
              className="p-1 rounded transition-colors text-emerald-500 hover:bg-emerald-500/10"
              title="Acknowledge Alert"
            >
              <Check size={13} />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export default function AlertPanel({ onOpenThresholds }) {
  const {
    alerts,
    unreadCount,
    todayCounts,
    soundEnabled,
    toggleSound,
    acknowledge,
    clearAll,
  } = useAlerts();

  const { theme } = useTheme();

  const styles = THEME_STYLES[theme] || THEME_STYLES.dark;
  const isLight = theme === 'light';

  const [filter, setFilter] = useState('all');

  const filtered = alerts.filter((a) => {
    if (filter === 'unread') return !a.acknowledged;
    if (filter === 'critical') return a.severity === 'critical';
    return true;
  });

  const handleExportCSV = () => {
    if (!alerts.length) {
      toast.error('No alerts recorded yet to export.');
      return;
    }

    const headers = [
      'ID',
      'Timestamp',
      'Device',
      'Sensor',
      'Severity',
      'Value',
      'Threshold',
      'Status',
      'Message',
    ];

    const escapeCSV = (v) =>
      `"${String(v ?? '').replace(/"/g, '""')}"`;

    const rows = alerts.map((a) =>
      [
        escapeCSV(a.id),
        escapeCSV(new Date(a.timestamp).toISOString()),
        escapeCSV(a.deviceName || 'Turbine #1'),
        escapeCSV(a.sensor || ''),
        escapeCSV(a.severity || ''),
        escapeCSV(a.value != null ? Number(a.value).toFixed(2) : ''),
        escapeCSV(a.threshold != null ? Number(a.threshold).toFixed(2) : ''),
        escapeCSV(a.acknowledged ? 'ACK' : 'PENDING'),
        escapeCSV(a.message || ''),
      ].join(',')
    );

    const blob = new Blob(
      [[headers.join(','), ...rows].join('\r\n')],
      { type: 'text/csv;charset=utf-8;' }
    );

    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');

    link.href = url;
    link.download = `nexusflow_quick_alerts_${Date.now()}.csv`;
    link.click();

    URL.revokeObjectURL(url);

    toast.success(`Exported ${alerts.length} alerts!`, {
      icon: '📊',
    });
  };

  return (
    <div className={`border rounded-xl p-4 flex flex-col gap-3 h-full transition-colors duration-300 ${styles.panel}`}>

      {/* Header */}

      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          {unreadCount > 0 ? (
            <Bell size={16} className="text-amber-500 animate-pulse shrink-0" />
          ) : (
            <BellOff size={16} className={styles.muted} />
          )}

          <span className={`text-sm font-bold uppercase tracking-wider ${styles.heading}`}>
            Alert Feed
          </span>

          {unreadCount > 0 && (
            <span className="bg-rose-600 text-white text-[10px] font-bold px-1.5 py-0.5 rounded-full">
              {unreadCount}
            </span>
          )}
        </div>

        {/* Action buttons */}

        <div className="flex items-center gap-1.5 shrink-0">
          {onOpenThresholds && (
            <button
              type="button"
              onClick={onOpenThresholds}
              title="Configure Alert Thresholds"
              className={`p-1.5 rounded transition-colors ${styles.button}`}
            >
              <SlidersHorizontal size={13} />
            </button>
          )}

          <button
            type="button"
            onClick={handleExportCSV}
            title="Quick Download CSV"
            className={`p-1.5 rounded transition-colors ${styles.button}`}
          >
            <Download size={13} />
          </button>

          <button
            type="button"
            onClick={toggleSound}
            title={soundEnabled ? 'Mute critical alert audio' : 'Unmute critical alert audio'}
            className={`p-1.5 rounded transition-colors ${
              soundEnabled
                ? 'text-emerald-500 hover:bg-emerald-500/10'
                : styles.button
            }`}
          >
            {soundEnabled ? <Volume2 size={13} /> : <VolumeX size={13} />}
          </button>

          <button
            type="button"
            onClick={clearAll}
            title="Clear all alerts"
            className={`flex items-center gap-1 text-[10px] transition-colors ml-1 ${
              isLight
                ? 'text-slate-500 hover:text-rose-600'
                : `${styles.muted} hover:text-rose-400`
            }`}
          >
            <Trash2 size={12} />
          </button>
        </div>
      </div>

      {/* Summary bar */}

      <div className={`text-[11px] rounded-lg px-3 py-1.5 flex items-center justify-between border ${styles.summary}`}>
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="text-rose-500 font-bold">
            {todayCounts.critical} critical
          </span>

          <span>·</span>

          <span className="text-amber-500 font-bold">
            {todayCounts.warn} warnings today
          </span>
        </div>

        <span className={`text-[10px] font-mono ${styles.muted}`}>
          {alerts.length} logged
        </span>
      </div>

      {/* Filters */}

      <div className="flex gap-1">
        {['all', 'unread', 'critical'].map((f) => (
          <button
            key={f}
            type="button"
            onClick={() => setFilter(f)}
            className={`text-[11px] px-2.5 py-1 rounded-md capitalize transition-colors font-medium cursor-pointer ${
              filter === f
                ? 'bg-emerald-600 text-white font-semibold shadow-sm'
                : styles.inactive
            }`}
          >
            {f}
          </button>
        ))}
      </div>

      {/* Alert list */}

      <div className="flex-1 overflow-y-auto flex flex-col gap-2 pr-1 max-h-80 scrollbar-thin">
        {filtered.length === 0 ? (
          <div className={`flex flex-col items-center justify-center py-10 gap-2 ${styles.empty}`}>
            <BellOff size={28} />
            <span className="text-xs font-medium">
              No active alerts
            </span>
          </div>
        ) : (
          filtered.map((alert) => (
            <AlertRow
              key={alert.id}
              alert={alert}
              onAck={acknowledge}
              theme={theme}
              styles={styles}
            />
          ))
        )}
      </div>
    </div>
  );
}
