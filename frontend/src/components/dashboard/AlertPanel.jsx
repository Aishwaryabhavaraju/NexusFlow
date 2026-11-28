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

function AlertRow({ alert, onAck, isDark }) {
  const [expanded, setExpanded] = useState(false);

  let style = isDark
    ? 'border-l-blue-500 bg-blue-950/20 text-slate-200'
    : 'border-l-blue-500 bg-blue-50/90 text-slate-800 border border-blue-200/80';
  let badge = isDark ? 'bg-blue-700 text-blue-100' : 'bg-blue-100 text-blue-800';

  if (alert.severity === 'critical') {
    style = isDark
      ? 'border-l-rose-500 bg-rose-950/35 text-slate-200'
      : 'border-l-rose-500 bg-rose-50/90 text-slate-900 border border-rose-200/80';
    badge = isDark ? 'bg-rose-700 text-rose-100' : 'bg-rose-100 text-rose-800';
  } else if (alert.severity === 'warn') {
    style = isDark
      ? 'border-l-amber-500 bg-amber-950/25 text-slate-200'
      : 'border-l-amber-500 bg-amber-50/90 text-slate-900 border border-amber-200/80';
    badge = isDark ? 'bg-amber-700 text-amber-100' : 'bg-amber-100 text-amber-800';
  }

  return (
    <div className={`border-l-4 rounded-r-xl p-3 transition-opacity duration-300 shadow-xs ${style} ${alert.acknowledged ? 'opacity-50' : ''}`}>
      <div className="flex items-start justify-between gap-2">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded ${badge}`}>
              {(alert.severity ?? 'INFO').toUpperCase()}
            </span>
            <span className="text-xs font-bold capitalize truncate">
              {alert.sensor ?? 'System'}
            </span>
            {alert.deviceName && (
              <span className={`text-[9px] font-mono px-1 rounded border font-medium truncate max-w-[100px] ${
                isDark ? 'bg-cyan-950/50 text-cyan-400 border-cyan-800/40' : 'bg-white text-cyan-700 border-cyan-200'
              }`}>
                {alert.deviceName}
              </span>
            )}
            <span className="text-[10px] text-slate-400 font-mono">
              {new Date(alert.timestamp).toLocaleTimeString()}
            </span>
          </div>

          <p className="text-xs mt-1 font-medium leading-relaxed">{alert.message}</p>

          {expanded && alert.value != null && (
            <div className={`text-[10px] mt-1.5 p-2 rounded-lg ${
              isDark ? 'bg-slate-900/60 text-slate-300' : 'bg-white/90 text-slate-700 border border-slate-200'
            }`}>
              <span>Reading: <strong>{Number(alert.value).toFixed(2)}</strong></span>
              {alert.threshold != null && (
                <span className="ml-2">· Limit: <strong>{Number(alert.threshold).toFixed(2)}</strong></span>
              )}
            </div>
          )}
        </div>

        <div className="flex gap-1 shrink-0">
          <button
            onClick={() => setExpanded((v) => !v)}
            className={`p-1 rounded transition-colors ${
              isDark ? 'hover:bg-slate-700 text-slate-400' : 'hover:bg-slate-200/60 text-slate-500'
            }`}
            title="Toggle Details"
          >
            {expanded ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
          </button>
          {!alert.acknowledged && (
            <button
              onClick={() => onAck(alert.id)}
              className={`p-1 rounded transition-colors ${
                isDark ? 'hover:bg-emerald-800 text-emerald-400' : 'hover:bg-emerald-100 text-emerald-600'
              }`}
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
  const { alerts, unreadCount, todayCounts, soundEnabled, toggleSound, acknowledge, clearAll } = useAlerts();
  const { isDark } = useTheme();
  const [filter, setFilter] = useState('all');

  const filtered = alerts.filter((a) => {
    if (filter === 'unread')   return !a.acknowledged;
    if (filter === 'critical') return a.severity === 'critical';
    return true;
  });

  const handleExportCSV = () => {
    if (!alerts.length) {
      toast.error('No alerts recorded yet to export.');
      return;
    }
    const headers = ['ID', 'Timestamp', 'Device', 'Sensor', 'Severity', 'Value', 'Threshold', 'Status', 'Message'];
    const escapeCSV = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const rows = alerts.map((a) => [
      escapeCSV(a.id),
      escapeCSV(new Date(a.timestamp).toISOString()),
      escapeCSV(a.deviceName || 'Turbine #1'),
      escapeCSV(a.sensor || ''),
      escapeCSV(a.severity || ''),
      escapeCSV(a.value != null ? Number(a.value).toFixed(2) : ''),
      escapeCSV(a.threshold != null ? Number(a.threshold).toFixed(2) : ''),
      escapeCSV(a.acknowledged ? 'ACK' : 'PENDING'),
      escapeCSV(a.message || ''),
    ].join(','));

    const blob = new Blob([[headers.join(','), ...rows].join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `nexusflow_quick_alerts_${Date.now()}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    toast.success(`Exported ${alerts.length} alerts!`, { icon: '📊' });
  };

  return (
    <div className="bg-slate-800/60 border border-slate-700 light-card rounded-xl p-4 flex flex-col gap-3 h-full">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          {unreadCount > 0 ? (
            <Bell size={16} className="text-amber-500 animate-pulse" />
          ) : (
            <BellOff size={16} className={isDark ? 'text-slate-500' : 'text-slate-400'} />
          )}
          <span className="text-sm font-bold text-slate-200 light-text uppercase tracking-wider">
            Alert Feed
          </span>
          {unreadCount > 0 && (
            <span className="bg-rose-600 text-white text-[10px] font-bold px-1.5 py-0.5 rounded-full">
              {unreadCount}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          {onOpenThresholds && (
            <button
              onClick={onOpenThresholds}
              title="Configure Alert Thresholds"
              className={`p-1.5 rounded transition-colors ${
                isDark ? 'text-slate-400 hover:text-cyan-400 hover:bg-slate-700' : 'text-slate-500 hover:text-cyan-600 hover:bg-slate-100'
              }`}
            >
              <SlidersHorizontal size={13} />
            </button>
          )}

          <button
            onClick={handleExportCSV}
            title="Quick Download CSV"
            className={`p-1.5 rounded transition-colors ${
              isDark ? 'text-slate-400 hover:text-cyan-400 hover:bg-slate-700' : 'text-slate-500 hover:text-cyan-600 hover:bg-slate-100'
            }`}
          >
            <Download size={13} />
          </button>

          <button
            onClick={toggleSound}
            title={soundEnabled ? 'Mute critical alert audio' : 'Unmute critical alert audio'}
            className={`p-1.5 rounded transition-colors ${
              soundEnabled
                ? 'text-cyan-500 hover:bg-slate-700'
                : isDark ? 'text-slate-500 hover:text-slate-300 hover:bg-slate-700' : 'text-slate-400 hover:text-slate-600 hover:bg-slate-100'
            }`}
          >
            {soundEnabled ? <Volume2 size={13} /> : <VolumeX size={13} />}
          </button>

          <button
            onClick={clearAll}
            title="Clear all alerts"
            className={`flex items-center gap-1 text-[10px] transition-colors ml-1 ${
              isDark ? 'text-slate-400 hover:text-rose-400' : 'text-slate-500 hover:text-rose-600'
            }`}
          >
            <Trash2 size={12} />
          </button>
        </div>
      </div>

      <div className={`text-[11px] rounded-lg px-3 py-1.5 flex items-center justify-between border ${
        isDark ? 'bg-slate-900/50 border-slate-700/70 text-slate-300' : 'bg-slate-50 border-slate-200 text-slate-700'
      }`}>
        <div className="flex items-center gap-1.5">
          <span className="text-rose-500 font-bold">{todayCounts.critical} critical</span>
          <span>·</span>
          <span className="text-amber-500 font-bold">{todayCounts.warn} warnings today</span>
        </div>
        <span className="text-[10px] text-slate-400 font-mono">{alerts.length} logged</span>
      </div>

      <div className="flex gap-1">
        {['all', 'unread', 'critical'].map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`text-[11px] px-2.5 py-1 rounded-md capitalize transition-colors font-medium cursor-pointer ${
              filter === f
                ? 'bg-cyan-600 text-white font-semibold shadow-xs'
                : isDark ? 'text-slate-400 hover:bg-slate-700' : 'text-slate-500 hover:bg-slate-100'
            }`}
          >
            {f}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto flex flex-col gap-2 pr-1 max-h-80 scrollbar-thin">
        {filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-10 text-slate-400 gap-2">
            <BellOff size={28} />
            <span className="text-xs font-medium">No active alerts</span>
          </div>
        ) : (
          filtered.map((alert) => (
            <AlertRow key={alert.id} alert={alert} onAck={acknowledge} isDark={isDark} />
          ))
        )}
      </div>
    </div>
  );
}
