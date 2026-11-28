import React, { useState, useMemo } from 'react';
import {
  ArrowLeft,
  Search,
  Filter,
  Download,
  Calendar,
  Clock,
  RotateCcw,
  Cpu,
  FileSpreadsheet,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { useAlerts } from '../context/AlertContext';
import { useTheme } from '../context/ThemeContext';
import { MOCK_DEVICES } from '../constants/devices';

const TIME_PRESETS = [
  { id: 'all',    label: 'All Time' },
  { id: '15m',    label: 'Last 15m' },
  { id: '1h',     label: 'Last 1h' },
  { id: '24h',    label: 'Last 24h' },
  { id: 'today',  label: 'Today' },
  { id: 'custom', label: 'Custom Range' },
];

export default function AlertHistory({ onBack }) {
  const { alerts, todayCounts } = useAlerts();
  const { isDark } = useTheme();

  const [search, setSearch]             = useState('');
  const [severity, setSeverity]         = useState('all');
  const [timePreset, setTimePreset]     = useState('all');
  const [deviceFilter, setDeviceFilter] = useState('all');
  const [startDate, setStartDate]       = useState('');
  const [endDate, setEndDate]           = useState('');

  const filtered = useMemo(() => {
    const now = Date.now();

    return alerts.filter((a) => {
      if (severity !== 'all' && a.severity !== severity) return false;
      if (deviceFilter !== 'all' && a.deviceId && a.deviceId !== deviceFilter) return false;

      if (search) {
        const q = search.toLowerCase();
        const msg = (a.message || '').toLowerCase();
        const sensor = (a.sensor || '').toLowerCase();
        const devName = (a.deviceName || '').toLowerCase();
        if (!msg.includes(q) && !sensor.includes(q) && !devName.includes(q)) {
          return false;
        }
      }

      const alertTime = new Date(a.timestamp).getTime();

      if (timePreset === '15m') {
        if (now - alertTime > 15 * 60 * 1000) return false;
      } else if (timePreset === '1h') {
        if (now - alertTime > 60 * 60 * 1000) return false;
      } else if (timePreset === '24h') {
        if (now - alertTime > 24 * 60 * 60 * 1000) return false;
      } else if (timePreset === 'today') {
        const d = new Date(alertTime);
        const today = new Date();
        const isSameDay =
          d.getFullYear() === today.getFullYear() &&
          d.getMonth() === today.getMonth() &&
          d.getDate() === today.getDate();
        if (!isSameDay) return false;
      } else if (timePreset === 'custom') {
        if (startDate) {
          const sTime = new Date(startDate).getTime();
          if (alertTime < sTime) return false;
        }
        if (endDate) {
          const eTime = new Date(endDate).getTime();
          if (alertTime > eTime) return false;
        }
      }

      return true;
    });
  }, [alerts, search, severity, deviceFilter, timePreset, startDate, endDate]);

  const handleExportCSV = () => {
    if (!filtered || filtered.length === 0) {
      toast.error('No alerts available to export with current filters.');
      return;
    }

    try {
      const headers = [
        'Alert ID',
        'ISO Timestamp',
        'Formatted Date',
        'Formatted Time',
        'Device ID',
        'Device Name',
        'Sensor',
        'Severity',
        'Value',
        'Threshold',
        'Status',
        'Message',
      ];

      const escapeCSV = (val) => {
        if (val == null) return '""';
        const str = String(val).replace(/"/g, '""');
        return `"${str}"`;
      };

      const rows = filtered.map((a) => {
        const dateObj = new Date(a.timestamp);
        return [
          escapeCSV(a.id),
          escapeCSV(a.timestamp),
          escapeCSV(dateObj.toLocaleDateString()),
          escapeCSV(dateObj.toLocaleTimeString()),
          escapeCSV(a.deviceId || 'turbine-01'),
          escapeCSV(a.deviceName || 'Primary Machinery'),
          escapeCSV(a.sensor || 'System'),
          escapeCSV(a.severity || 'info'),
          escapeCSV(a.value != null ? Number(a.value).toFixed(2) : ''),
          escapeCSV(a.threshold != null ? Number(a.threshold).toFixed(2) : ''),
          escapeCSV(a.acknowledged ? 'ACKNOWLEDGED' : 'PENDING'),
          escapeCSV(a.message || ''),
        ].join(',');
      });

      const csvContent = [headers.join(','), ...rows].join('\r\n');
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');

      const timestampStr = new Date().toISOString().replace(/[:.]/g, '-');
      link.setAttribute('href', url);
      link.setAttribute('download', `nexusflow_alerts_${timestampStr}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      toast.success(`Exported ${filtered.length} alert records to CSV!`, { icon: '📊' });
    } catch {
      toast.error('Failed to export alerts to CSV.');
    }
  };

  const handleResetFilters = () => {
    setSearch('');
    setSeverity('all');
    setTimePreset('all');
    setDeviceFilter('all');
    setStartDate('');
    setEndDate('');
    toast('Filters reset to default.', { icon: '🔄' });
  };

  const isCustomTime = timePreset === 'custom';
  const hasActiveFilters =
    search || severity !== 'all' || timePreset !== 'all' || deviceFilter !== 'all' || startDate || endDate;

  const inputStyle = isDark
    ? 'bg-slate-900/80 border-slate-700 text-slate-200 placeholder:text-slate-500'
    : 'bg-white border-slate-300 text-slate-800 placeholder:text-slate-400 shadow-xs';

  return (
    <div className={`min-h-screen p-4 md:p-6 flex flex-col gap-5 ${isDark ? 'bg-slate-950 text-white' : 'bg-slate-50 text-slate-900'}`}>
      {/* ── Top Header ── */}
      <header className="flex items-center justify-between gap-4 flex-wrap">
        <div className="flex items-center gap-4">
          <button
            onClick={onBack}
            className={`p-2 rounded-xl transition-colors border cursor-pointer ${
              isDark
                ? 'bg-slate-800/80 hover:bg-slate-700 text-slate-300 hover:text-white border-slate-700'
                : 'bg-white hover:bg-slate-100 text-slate-600 hover:text-slate-900 border-slate-200 shadow-xs'
            }`}
            title="Return to Dashboard"
          >
            <ArrowLeft size={18} />
          </button>
          <div>
            <h1 className={`text-xl font-bold flex items-center gap-2 ${isDark ? 'text-white' : 'text-slate-900'}`}>
              Alert History
            </h1>
            <p className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
              Auditing, date range analysis & CSV download ({filtered.length} of {alerts.length} matches)
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          <div className={`flex items-center gap-1.5 text-xs border rounded-full px-3.5 py-1.5 ${
            isDark ? 'bg-slate-800/80 border-slate-700 text-slate-300' : 'bg-white border-slate-200 text-slate-700 shadow-xs'
          }`}>
            <span className="text-rose-500 font-bold">{todayCounts.critical} critical</span>
            <span>·</span>
            <span className="text-amber-500 font-bold">{todayCounts.warn} warnings today</span>
          </div>

          <button
            onClick={handleExportCSV}
            className="flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-xs transition-colors shadow-sm cursor-pointer"
          >
            <Download size={14} />
            <span>Export CSV ({filtered.length})</span>
          </button>
        </div>
      </header>

      {/* ── Filter Controls Container ── */}
      <div className={`border rounded-xl p-4 flex flex-col gap-3.5 shadow-sm ${
        isDark ? 'bg-slate-800/60 border-slate-700/80' : 'bg-white border-slate-200/90'
      }`}>
        {/* Row 1: Search + Device Selector + Reset */}
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              className={`w-full border rounded-xl pl-9 pr-3 py-2 text-xs focus:outline-none focus:border-cyan-500 transition-colors ${inputStyle}`}
              placeholder="Search by keyword, sensor name, device, message…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          {/* Device Filter */}
          <div className="flex items-center gap-1.5">
            <Cpu size={14} className={isDark ? 'text-slate-400' : 'text-slate-500'} />
            <select
              value={deviceFilter}
              onChange={(e) => setDeviceFilter(e.target.value)}
              className={`border rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-cyan-500 font-medium transition-colors cursor-pointer ${inputStyle}`}
            >
              <option value="all">All Monitored Devices</option>
              {MOCK_DEVICES.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name} ({d.tag})
                </option>
              ))}
            </select>
          </div>

          {/* Reset Filters */}
          {hasActiveFilters && (
            <button
              onClick={handleResetFilters}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer border ${
                isDark
                  ? 'bg-slate-700/60 hover:bg-slate-700 text-slate-300 border-slate-600'
                  : 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200'
              }`}
              title="Reset all filters"
            >
              <RotateCcw size={12} />
              <span>Reset</span>
            </button>
          )}
        </div>

        {/* Row 2: Severity Tabs + Time Preset Tabs */}
        <div className={`flex flex-wrap items-center justify-between gap-3 pt-2.5 border-t ${
          isDark ? 'border-slate-700/50' : 'border-slate-100'
        }`}>
          {/* Severity filter */}
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className={`text-[10px] uppercase font-bold flex items-center gap-1 mr-1 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
              <Filter size={11} /> Severity:
            </span>
            {['all', 'critical', 'warn', 'info'].map((s) => (
              <button
                key={s}
                onClick={() => setSeverity(s)}
                className={`text-[11px] px-2.5 py-1 rounded-lg capitalize transition-colors font-medium cursor-pointer ${
                  severity === s
                    ? 'bg-cyan-600 text-white font-bold shadow-xs'
                    : isDark ? 'text-slate-400 hover:bg-slate-700/60' : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                {s}
              </button>
            ))}
          </div>

          {/* Time Preset filter */}
          <div className="flex items-center gap-1 flex-wrap">
            <span className={`text-[10px] uppercase font-bold flex items-center gap-1 mr-1 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
              <Clock size={11} /> Range:
            </span>
            {TIME_PRESETS.map((p) => (
              <button
                key={p.id}
                onClick={() => setTimePreset(p.id)}
                className={`text-[11px] px-2.5 py-1 rounded-lg transition-colors font-medium cursor-pointer ${
                  timePreset === p.id
                    ? 'bg-cyan-600 text-white font-bold shadow-xs'
                    : isDark ? 'text-slate-400 hover:bg-slate-700/60' : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        {/* Row 3: Custom Date/Time Inputs */}
        {isCustomTime && (
          <div className={`flex flex-wrap items-center gap-3 pt-2.5 border-t p-3 rounded-xl ${
            isDark ? 'border-slate-700/60 bg-slate-900/50' : 'border-slate-200 bg-slate-50'
          }`}>
            <span className={`text-xs font-bold flex items-center gap-1.5 ${isDark ? 'text-slate-200' : 'text-slate-700'}`}>
              <Calendar size={14} className="text-cyan-500" />
              Custom Range:
            </span>

            <div className="flex items-center gap-1.5 text-xs text-slate-500">
              <span className="font-medium">From:</span>
              <input
                type="datetime-local"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className={`border rounded-lg px-2.5 py-1 text-xs focus:outline-none focus:border-cyan-500 font-mono ${inputStyle}`}
              />
            </div>

            <div className="flex items-center gap-1.5 text-xs text-slate-500">
              <span className="font-medium">To:</span>
              <input
                type="datetime-local"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className={`border rounded-lg px-2.5 py-1 text-xs focus:outline-none focus:border-cyan-500 font-mono ${inputStyle}`}
              />
            </div>

            {(startDate || endDate) && (
              <button
                onClick={() => {
                  setStartDate('');
                  setEndDate('');
                }}
                className="text-xs text-cyan-500 hover:underline font-medium cursor-pointer ml-auto"
              >
                Clear custom dates
              </button>
            )}
          </div>
        )}
      </div>

      {/* ── Table Container ── */}
      <div className={`overflow-x-auto rounded-xl border shadow-sm ${
        isDark ? 'bg-slate-900/60 border-slate-700/80' : 'bg-white border-slate-200'
      }`}>
        <table className="w-full text-sm">
          <thead className={`text-xs uppercase tracking-wider font-semibold ${
            isDark ? 'bg-slate-800/80 text-slate-400' : 'bg-slate-100 text-slate-600 border-b border-slate-200'
          }`}>
            <tr>
              <th className="px-4 py-3 text-left">Timestamp</th>
              <th className="px-4 py-3 text-left">Device</th>
              <th className="px-4 py-3 text-left">Sensor</th>
              <th className="px-4 py-3 text-left">Severity</th>
              <th className="px-4 py-3 text-left">Reading / Threshold</th>
              <th className="px-4 py-3 text-left">Message</th>
              <th className="px-4 py-3 text-left">Status</th>
            </tr>
          </thead>
          <tbody className={`divide-y ${isDark ? 'divide-slate-800' : 'divide-slate-100'}`}>
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-14 text-center">
                  <div className="flex flex-col items-center justify-center gap-2">
                    <FileSpreadsheet size={34} className={isDark ? 'text-slate-600' : 'text-slate-300'} />
                    <p className={`font-bold text-sm ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                      No alerts match your filter criteria.
                    </p>
                    <p className="text-xs text-slate-400">
                      Try widening your date/time range or resetting search filters.
                    </p>
                  </div>
                </td>
              </tr>
            ) : (
              filtered.map((a) => {
                const dateObj = new Date(a.timestamp);
                let badgeClass = isDark
                  ? 'bg-blue-900/30 border-blue-700 text-blue-300'
                  : 'bg-blue-50 border-blue-200 text-blue-700';

                if (a.severity === 'critical') {
                  badgeClass = isDark
                    ? 'bg-rose-900/30 border-rose-700 text-rose-300'
                    : 'bg-rose-50 border-rose-200 text-rose-700';
                } else if (a.severity === 'warn') {
                  badgeClass = isDark
                    ? 'bg-amber-900/20 border-amber-700 text-amber-300'
                    : 'bg-amber-50 border-amber-200 text-amber-700';
                }

                return (
                  <tr
                    key={a.id}
                    className={`transition-colors ${isDark ? 'hover:bg-slate-800/50' : 'hover:bg-slate-50'}`}
                  >
                    <td className="px-4 py-3 whitespace-nowrap text-xs text-slate-400 font-mono">
                      <div className={isDark ? 'text-slate-300' : 'text-slate-700 font-medium'}>
                        {dateObj.toLocaleDateString()}
                      </div>
                      <div className="text-[10px] text-slate-400">{dateObj.toLocaleTimeString()}</div>
                    </td>
                    <td className="px-4 py-3 text-xs font-semibold">
                      <span className={`truncate block max-w-[140px] ${isDark ? 'text-slate-200' : 'text-slate-800'}`} title={a.deviceName}>
                        {a.deviceName || 'Turbine #1'}
                      </span>
                    </td>
                    <td className={`px-4 py-3 capitalize font-bold text-xs ${isDark ? 'text-slate-200' : 'text-slate-800'}`}>
                      {a.sensor ?? '—'}
                    </td>
                    <td className="px-4 py-3">
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded border ${badgeClass}`}>
                        {(a.severity ?? 'info').toUpperCase()}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs tabular-nums font-mono">
                      {a.value != null ? (
                        <span>
                          <strong className={isDark ? 'text-white' : 'text-slate-900'}>
                            {Number(a.value).toFixed(2)}
                          </strong>
                          {a.threshold != null && (
                            <span className="text-slate-400 ml-1">/ {Number(a.threshold).toFixed(1)}</span>
                          )}
                        </span>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className={`px-4 py-3 text-xs max-w-xs leading-relaxed ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                      {a.message}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span className={`text-[10px] font-bold ${
                        a.acknowledged
                          ? 'text-emerald-500'
                          : isDark ? 'text-amber-400' : 'text-amber-600'
                      }`}>
                        {a.acknowledged ? '✓ Acknowledged' : '● Pending'}
                      </span>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
