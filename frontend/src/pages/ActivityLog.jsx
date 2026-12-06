
import React, { useMemo, useState } from 'react';
import {
  Activity,
  Bell,
  Cpu,
  Settings,
  User,
  Search,
  Filter,
  Clock,
  Trash2,
  ChevronDown,
  ChevronUp,
  Info,
  AlertTriangle,
  ShieldAlert,
  RefreshCw,
  CalendarDays,
  X,
} from 'lucide-react';

import { useActivity } from '../context/ActivityContext';
import { useTheme } from '../context/ThemeContext';

const CATEGORY_CONFIG = {
  device: {
    label: 'Device',
    icon: Cpu,
    color: 'text-cyan-500',
    bg: 'bg-cyan-500/10',
  },
  alert: {
    label: 'Alert',
    icon: Bell,
    color: 'text-amber-500',
    bg: 'bg-amber-500/10',
  },
  system: {
    label: 'System',
    icon: Settings,
    color: 'text-violet-500',
    bg: 'bg-violet-500/10',
  },
  user: {
    label: 'User',
    icon: User,
    color: 'text-emerald-500',
    bg: 'bg-emerald-500/10',
  },
};

const SEVERITY_CONFIG = {
  info: {
    label: 'Info',
    icon: Info,
    color: 'text-blue-500',
    bg: 'bg-blue-500/10',
  },
  warning: {
    label: 'Warning',
    icon: AlertTriangle,
    color: 'text-amber-500',
    bg: 'bg-amber-500/10',
  },
  critical: {
    label: 'Critical',
    icon: ShieldAlert,
    color: 'text-rose-500',
    bg: 'bg-rose-500/10',
  },
};

function formatTimestamp(timestamp) {
  const date = new Date(timestamp);

  if (Number.isNaN(date.getTime())) return 'Unknown date';

  return date.toLocaleString([], {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function getRelativeTime(timestamp) {
  const date = new Date(timestamp);
  const difference = Date.now() - date.getTime();

  if (Number.isNaN(difference) || difference < 0) {
    return 'Just now';
  }

  const minutes = Math.floor(difference / 60000);

  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes}m ago`;

  const hours = Math.floor(minutes / 60);

  if (hours < 24) return `${hours}h ago`;

  const days = Math.floor(hours / 24);

  if (days === 1) return 'Yesterday';
  if (days < 7) return `${days} days ago`;

  return formatTimestamp(timestamp);
}

function StatCard({ title, value, icon: Icon, color, bg, isDark }) {
  return (
    <div className={`rounded-2xl border p-5 transition-colors ${
      isDark
        ? 'bg-slate-900/80 border-slate-800'
        : 'bg-white border-slate-200'
    }`}>
      <div className="flex items-center justify-between">
        <div>
          <p className={`text-sm font-medium ${
            isDark ? 'text-slate-400' : 'text-slate-500'
          }`}>
            {title}
          </p>

          <h3 className={`text-2xl font-bold mt-2 ${
            isDark ? 'text-white' : 'text-slate-900'
          }`}>
            {value}
          </h3>
        </div>

        <div className={`p-3 rounded-xl ${bg} ${color}`}>
          <Icon size={21} />
        </div>
      </div>
    </div>
  );
}

export default function ActivityLog() {
  const { activities, clearActivities } = useActivity();
  const { isDark } = useTheme();

  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('all');
  const [severity, setSeverity] = useState('all');
  const [expandedId, setExpandedId] = useState(null);
  const [showFilters, setShowFilters] = useState(false);
  const [showClearConfirm, setShowClearConfirm] = useState(false);

  const panel = isDark
    ? 'bg-slate-900 border-slate-800'
    : 'bg-white border-slate-200';

  const heading = isDark
    ? 'text-white'
    : 'text-slate-900';

  const muted = isDark
    ? 'text-slate-400'
    : 'text-slate-500';

  const inputStyle = isDark
    ? 'bg-slate-950 border-slate-700 text-slate-200 placeholder:text-slate-500'
    : 'bg-slate-50 border-slate-200 text-slate-800 placeholder:text-slate-400';

  const stats = useMemo(() => ({
    total: activities.length,
    devices: activities.filter(item => item.type === 'device').length,
    alerts: activities.filter(item => item.type === 'alert').length,
    system: activities.filter(item => item.type === 'system').length,
  }), [activities]);

  const filteredActivities = useMemo(() => {
    return activities.filter(item => {
      const matchesCategory =
        category === 'all' || item.type === category;

      const matchesSeverity =
        severity === 'all' || item.severity === severity;

      const query = search.trim().toLowerCase();

      const matchesSearch =
        !query ||
        item.title?.toLowerCase().includes(query) ||
        item.description?.toLowerCase().includes(query) ||
        item.deviceName?.toLowerCase().includes(query) ||
        item.actor?.toLowerCase().includes(query);

      return matchesCategory && matchesSeverity && matchesSearch;
    });
  }, [activities, category, severity, search]);

  const categories = [
    { id: 'all', label: 'All Activities' },
    { id: 'device', label: 'Devices' },
    { id: 'alert', label: 'Alerts' },
    { id: 'system', label: 'System' },
    { id: 'user', label: 'Users' },
  ];

  const handleClear = () => {
    clearActivities();
    setShowClearConfirm(false);
    setExpandedId(null);
  };

  return (
    <div className={`min-h-full p-4 pt-20 lg:pt-7 lg:p-7 transition-colors ${
      isDark ? 'bg-slate-950' : 'bg-slate-50'
    }`}>

      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-7">
        <div>
          <div className="flex items-center gap-2 mb-2">
            <div className="p-2 rounded-xl bg-cyan-500/10 text-cyan-500">
              <Activity size={21} />
            </div>

            <span className="text-xs font-bold tracking-widest uppercase text-cyan-500">
              System Monitoring
            </span>
          </div>

          <h1 className={`text-2xl md:text-3xl font-black ${heading}`}>
            Activity Log
          </h1>

          <p className={`text-sm mt-1 ${muted}`}>
            Track and review important events across NexusFlow.
          </p>
        </div>

        <button
          onClick={() => setShowClearConfirm(true)}
          disabled={activities.length === 0}
          className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-rose-500/30 text-rose-500 hover:bg-rose-500/10 transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
        >
          <Trash2 size={16} />
          <span className="text-sm font-semibold">Clear Log</span>
        </button>
      </div>

      {/* Statistics */}
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-4 mb-7">
        <StatCard
          title="Total Activities"
          value={stats.total}
          icon={Activity}
          color="text-cyan-500"
          bg="bg-cyan-500/10"
          isDark={isDark}
        />

        <StatCard
          title="Device Events"
          value={stats.devices}
          icon={Cpu}
          color="text-blue-500"
          bg="bg-blue-500/10"
          isDark={isDark}
        />

        <StatCard
          title="Alert Events"
          value={stats.alerts}
          icon={Bell}
          color="text-amber-500"
          bg="bg-amber-500/10"
          isDark={isDark}
        />

        <StatCard
          title="System Events"
          value={stats.system}
          icon={Settings}
          color="text-violet-500"
          bg="bg-violet-500/10"
          isDark={isDark}
        />
      </div>

      {/* Filters */}
      <div className={`rounded-2xl border p-4 mb-6 ${panel}`}>
        <div className="flex flex-col lg:flex-row gap-3">
          <div className="relative flex-1">
            <Search
              size={17}
              className={`absolute left-3 top-1/2 -translate-y-1/2 ${muted}`}
            />

            <input
              value={search}
              onChange={event => setSearch(event.target.value)}
              placeholder="Search activities, devices, or users..."
              className={`w-full pl-10 pr-4 py-3 rounded-xl border outline-none focus:ring-2 focus:ring-cyan-500/30 text-sm ${inputStyle}`}
            />
          </div>

          <button
            onClick={() => setShowFilters(value => !value)}
            className={`flex items-center justify-center gap-2 px-4 py-3 rounded-xl border text-sm font-medium cursor-pointer ${
              isDark
                ? 'border-slate-700 text-slate-300 hover:bg-slate-800'
                : 'border-slate-200 text-slate-700 hover:bg-slate-50'
            }`}
          >
            <Filter size={16} />
            Filters
            <ChevronDown
              size={15}
              className={`transition-transform ${showFilters ? 'rotate-180' : ''}`}
            />
          </button>

          <button
            onClick={() => {
              setSearch('');
              setCategory('all');
              setSeverity('all');
            }}
            className={`flex items-center justify-center gap-2 px-4 py-3 rounded-xl text-sm font-medium cursor-pointer ${
              isDark
                ? 'text-slate-400 hover:text-white'
                : 'text-slate-500 hover:text-slate-900'
            }`}
          >
            <RefreshCw size={15} />
            Reset
          </button>
        </div>

        {showFilters && (
          <div className={`grid grid-cols-1 md:grid-cols-2 gap-5 mt-5 pt-5 border-t ${
            isDark ? 'border-slate-800' : 'border-slate-200'
          }`}>
            <div>
              <label className={`block text-xs font-bold uppercase tracking-wider mb-2 ${muted}`}>
                Activity Category
              </label>

              <select
                value={category}
                onChange={event => setCategory(event.target.value)}
                className={`w-full p-3 rounded-xl border outline-none text-sm ${inputStyle}`}
              >
                {categories.map(item => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className={`block text-xs font-bold uppercase tracking-wider mb-2 ${muted}`}>
                Severity Level
              </label>

              <select
                value={severity}
                onChange={event => setSeverity(event.target.value)}
                className={`w-full p-3 rounded-xl border outline-none text-sm ${inputStyle}`}
              >
                <option value="all">All Severities</option>
                <option value="info">Info</option>
                <option value="warning">Warning</option>
                <option value="critical">Critical</option>
              </select>
            </div>
          </div>
        )}

        {/* Category tabs */}
        <div className="flex gap-2 overflow-x-auto mt-5 pb-1">
          {categories.map(item => (
            <button
              key={item.id}
              onClick={() => setCategory(item.id)}
              className={`px-4 py-2 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                category === item.id
                  ? 'bg-cyan-500 text-white'
                  : isDark
                    ? 'bg-slate-800 text-slate-400 hover:text-white'
                    : 'bg-slate-100 text-slate-600 hover:text-slate-900'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* Activity timeline */}
      <div className={`rounded-2xl border p-5 md:p-6 ${panel}`}>
        <div className="flex items-center justify-between mb-6">
          <div>
            <h2 className={`text-lg font-bold ${heading}`}>
              Recent Activities
            </h2>
            <p className={`text-xs mt-1 ${muted}`}>
              Showing {filteredActivities.length} of {activities.length} events
            </p>
          </div>

          <div className={`flex items-center gap-2 text-xs ${muted}`}>
            <Clock size={14} />
            Newest first
          </div>
        </div>

        {filteredActivities.length === 0 ? (
          <div className="py-16 text-center">
            <div className={`w-14 h-14 mx-auto rounded-2xl flex items-center justify-center mb-4 ${
              isDark ? 'bg-slate-800' : 'bg-slate-100'
            }`}>
              <Activity size={25} className={muted} />
            </div>

            <h3 className={`font-bold ${heading}`}>
              No activities found
            </h3>

            <p className={`text-sm mt-1 ${muted}`}>
              Try changing your search or filters.
            </p>
          </div>
        ) : (
          <div className="relative">
            <div className={`absolute left-[17px] top-3 bottom-3 w-px ${
              isDark ? 'bg-slate-700' : 'bg-slate-200'
            }`} />

            <div className="space-y-5">
              {filteredActivities.map(item => {
                const categoryConfig =
                  CATEGORY_CONFIG[item.type] || CATEGORY_CONFIG.system;

                const severityConfig =
                  SEVERITY_CONFIG[item.severity] || SEVERITY_CONFIG.info;

                const CategoryIcon = categoryConfig.icon;
                const SeverityIcon = severityConfig.icon;

                const expanded = expandedId === item.id;

                return (
                  <div key={item.id} className="relative pl-12">
                    <div className={`absolute left-0 top-1 w-9 h-9 rounded-xl flex items-center justify-center border-4 ${
                      isDark
                        ? 'bg-slate-900 border-slate-800'
                        : 'bg-white border-slate-100'
                    }`}>
                      <CategoryIcon
                        size={15}
                        className={categoryConfig.color}
                      />
                    </div>

                    <div className={`rounded-xl border transition-colors ${
                      isDark
                        ? 'bg-slate-950/60 border-slate-800 hover:border-slate-700'
                        : 'bg-slate-50 border-slate-200 hover:border-slate-300'
                    }`}>
                      <button
                        onClick={() => setExpandedId(
                          expanded ? null : item.id
                        )}
                        className="w-full text-left p-4 cursor-pointer"
                      >
                        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2 mb-2">
                              <span className={`text-sm font-bold ${heading}`}>
                                {item.title}
                              </span>

                              <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase ${categoryConfig.bg} ${categoryConfig.color}`}>
                                {categoryConfig.label}
                              </span>
                            </div>

                            <p className={`text-sm leading-relaxed ${muted}`}>
                              {item.description}
                            </p>
                          </div>

                          <div className="flex sm:flex-col sm:items-end items-center justify-between gap-2 shrink-0">
                            <span className={`flex items-center gap-1.5 text-[11px] font-semibold ${severityConfig.color}`}>
                              <SeverityIcon size={13} />
                              {severityConfig.label}
                            </span>

                            <span className={`text-[11px] ${muted}`}>
                              {getRelativeTime(item.timestamp)}
                            </span>
                          </div>
                        </div>

                        <div className={`flex items-center justify-between mt-3 pt-3 border-t ${
                          isDark ? 'border-slate-800' : 'border-slate-200'
                        }`}>
                          <div className={`flex items-center gap-3 text-xs ${muted}`}>
                            {item.deviceName && (
                              <span className="flex items-center gap-1">
                                <Cpu size={12} />
                                {item.deviceName}
                              </span>
                            )}

                            <span className="flex items-center gap-1">
                              <User size={12} />
                              {item.actor || 'System'}
                            </span>
                          </div>

                          <span className={`flex items-center gap-1 text-xs ${muted}`}>
                            Details
                            {expanded
                              ? <ChevronUp size={14} />
                              : <ChevronDown size={14} />
                            }
                          </span>
                        </div>
                      </button>

                      {expanded && (
                        <div className={`px-4 pb-4 pt-1 border-t ${
                          isDark ? 'border-slate-800' : 'border-slate-200'
                        }`}>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3">
                            <div>
                              <p className={`text-[10px] font-bold uppercase tracking-wider mb-1 ${muted}`}>
                                Full Timestamp
                              </p>
                              <p className={`text-xs ${heading}`}>
                                {formatTimestamp(item.timestamp)}
                              </p>
                            </div>

                            <div>
                              <p className={`text-[10px] font-bold uppercase tracking-wider mb-1 ${muted}`}>
                                Activity ID
                              </p>
                              <p className={`text-xs break-all ${heading}`}>
                                {item.id}
                              </p>
                            </div>

                            <div>
                              <p className={`text-[10px] font-bold uppercase tracking-wider mb-1 ${muted}`}>
                                Category
                              </p>
                              <p className={`text-xs ${heading}`}>
                                {categoryConfig.label}
                              </p>
                            </div>

                            <div>
                              <p className={`text-[10px] font-bold uppercase tracking-wider mb-1 ${muted}`}>
                                Severity
                              </p>
                              <p className={`text-xs ${severityConfig.color}`}>
                                {severityConfig.label}
                              </p>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Clear confirmation modal */}
      {showClearConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className={`w-full max-w-sm rounded-2xl border p-6 shadow-2xl ${
            isDark
              ? 'bg-slate-900 border-slate-700'
              : 'bg-white border-slate-200'
          }`}>
            <div className="flex items-center justify-between mb-4">
              <div className="p-3 rounded-xl bg-rose-500/10 text-rose-500">
                <Trash2 size={22} />
              </div>

              <button
                onClick={() => setShowClearConfirm(false)}
                className={`p-2 rounded-lg cursor-pointer ${muted}`}
                aria-label="Close confirmation"
              >
                <X size={18} />
              </button>
            </div>

            <h3 className={`text-lg font-bold ${heading}`}>
              Clear activity log?
            </h3>

            <p className={`text-sm mt-2 ${muted}`}>
              This will permanently remove all {activities.length} recorded activities from this browser's local storage.
            </p>

            <div className="flex gap-3 mt-6">
              <button
                onClick={() => setShowClearConfirm(false)}
                className={`flex-1 py-2.5 rounded-xl border text-sm font-semibold cursor-pointer ${
                  isDark
                    ? 'border-slate-700 text-slate-300 hover:bg-slate-800'
                    : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                Cancel
              </button>

              <button
                onClick={handleClear}
                className="flex-1 py-2.5 rounded-xl bg-rose-500 hover:bg-rose-600 text-white text-sm font-semibold cursor-pointer"
              >
                Clear All
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
