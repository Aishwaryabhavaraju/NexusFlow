
import React, { useMemo, useState } from 'react';

import {
  Bell,
  Search,
  CheckCheck,
  Trash2,
  AlertTriangle,
  ShieldAlert,
  Info,
  Clock,
  Check,
  X,
  Filter,
} from 'lucide-react';

import { useAlerts } from '../context/AlertContext';

const FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'critical', label: 'Critical' },
  { id: 'warn', label: 'Warning' },
  { id: 'info', label: 'Info' },
];

const SEVERITY_CONFIG = {
  critical: {
    label: 'Critical',
    icon: ShieldAlert,
    color: 'text-red-500',
    background: 'bg-red-500/10',
    border: 'border-red-500/20',
  },
  warn: {
    label: 'Warning',
    icon: AlertTriangle,
    color: 'text-amber-500',
    background: 'bg-amber-500/10',
    border: 'border-amber-500/20',
  },
  info: {
    label: 'Info',
    icon: Info,
    color: 'text-blue-500',
    background: 'bg-blue-500/10',
    border: 'border-blue-500/20',
  },
};

function formatTimestamp(timestamp) {
  if (!timestamp) return 'Unknown time';

  const date = new Date(timestamp);

  if (Number.isNaN(date.getTime())) {
    return 'Unknown time';
  }

  return date.toLocaleString([], {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

export default function Notifications() {
  const {
    alerts,
    unreadCount,
    acknowledge,
    deleteAlert,
    clearAll,
  } = useAlerts();

  const [activeFilter, setActiveFilter] = useState('all');
  const [search, setSearch] = useState('');

  // Filter and search notifications
  const filteredAlerts = useMemo(() => {
    return alerts.filter((alert) => {
      const matchesFilter =
        activeFilter === 'all' ||
        alert.severity === activeFilter;

      const searchText = search.toLowerCase();

      const message = (
        alert.message ||
        `${alert.sensor || 'Sensor'} alert: ${alert.value ?? ''}`
      ).toLowerCase();

      const device = (
        alert.deviceName ||
        alert.deviceId ||
        alert.sensor ||
        ''
      ).toLowerCase();

      const matchesSearch =
        message.includes(searchText) ||
        device.includes(searchText);

      return matchesFilter && matchesSearch;
    });
  }, [alerts, activeFilter, search]);

  // Mark all notifications as read
  const handleMarkAllRead = () => {
    alerts.forEach((alert) => {
      if (!alert.acknowledged) {
        acknowledge(alert.id);
      }
    });
  };

  // Clear all notifications
  const handleClearAll = () => {
    if (alerts.length === 0) return;

    if (
      window.confirm(
        'Are you sure you want to clear all notifications?'
      )
    ) {
      clearAll();
    }
  };

  return (
    <div className="min-h-full space-y-6 p-4 sm:p-6 lg:p-8">

      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-blue-500/10 p-3">
            <Bell className="h-6 w-6 text-blue-500" />
          </div>

          <div>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
              Notification Center
            </h1>

            <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
              Stay updated with your device alerts and notifications
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            onClick={handleMarkAllRead}
            disabled={unreadCount === 0}
            className="inline-flex items-center gap-2 rounded-lg border border-gray-200 px-4 py-2 text-sm font-medium text-gray-700 transition hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-40 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-gray-800"
          >
            <CheckCheck size={16} />
            Mark all read
          </button>

          <button
            onClick={handleClearAll}
            disabled={alerts.length === 0}
            className="inline-flex items-center gap-2 rounded-lg border border-red-200 px-4 py-2 text-sm font-medium text-red-600 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-40 dark:border-red-900/50 dark:hover:bg-red-950/30"
          >
            <Trash2 size={16} />
            Clear all
          </button>
        </div>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <SummaryCard
          label="Total notifications"
          value={alerts.length}
          icon={Bell}
          color="text-blue-500"
          background="bg-blue-500/10"
        />

        <SummaryCard
          label="Unread notifications"
          value={unreadCount}
          icon={Clock}
          color="text-amber-500"
          background="bg-amber-500/10"
        />

        <SummaryCard
          label="Critical alerts"
          value={
            alerts.filter(
              (a) => a.severity === 'critical'
            ).length
          }
          icon={ShieldAlert}
          color="text-red-500"
          background="bg-red-500/10"
        />
      </div>

      {/* Search and filters */}
      <div className="rounded-xl border border-gray-200 bg-white p-4 dark:border-gray-800 dark:bg-gray-900">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">

          {/* Search */}
          <div className="relative w-full lg:max-w-md">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />

            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search notifications or devices..."
              className="w-full rounded-lg border border-gray-200 bg-gray-50 py-2.5 pl-10 pr-10 text-sm text-gray-900 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500/10 dark:border-gray-700 dark:bg-gray-800 dark:text-white"
            />

            {search && (
              <button
                onClick={() => setSearch('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-700 dark:hover:text-white"
                aria-label="Clear search"
              >
                <X size={16} />
              </button>
            )}
          </div>

          {/* Filters */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="mr-1 flex items-center gap-1 text-sm text-gray-500 dark:text-gray-400">
              <Filter size={15} />
              Filter:
            </span>

            {FILTERS.map((filter) => (
              <button
                key={filter.id}
                onClick={() => setActiveFilter(filter.id)}
                className={`rounded-lg px-3 py-2 text-sm font-medium transition ${
                  activeFilter === filter.id
                    ? 'bg-blue-600 text-white'
                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200 dark:bg-gray-800 dark:text-gray-300 dark:hover:bg-gray-700'
                }`}
              >
                {filter.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Notifications list */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-gray-900 dark:text-white">
            Recent notifications
          </h2>

          <span className="text-sm text-gray-500 dark:text-gray-400">
            {filteredAlerts.length} result
            {filteredAlerts.length !== 1 ? 's' : ''}
          </span>
        </div>

        {filteredAlerts.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-gray-300 bg-white px-6 py-16 text-center dark:border-gray-700 dark:bg-gray-900">
            <div className="mb-4 rounded-full bg-gray-100 p-4 dark:bg-gray-800">
              <Bell className="h-8 w-8 text-gray-400" />
            </div>

            <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
              {alerts.length === 0
                ? 'No notifications yet'
                : 'No matching notifications'}
            </h3>

            <p className="mt-2 max-w-sm text-sm text-gray-500 dark:text-gray-400">
              {alerts.length === 0
                ? 'Device alerts and updates will appear here when they are generated.'
                : 'Try changing your search or selecting a different filter.'}
            </p>
          </div>
        ) : (
          filteredAlerts.map((alert) => {
            const config =
              SEVERITY_CONFIG[alert.severity] ||
              SEVERITY_CONFIG.info;

            const SeverityIcon = config.icon;

            const message =
              alert.message ||
              `${alert.sensor || 'Sensor'} alert: ${alert.value ?? ''}`;

            const device =
              alert.deviceName ||
              alert.deviceId ||
              alert.sensor ||
              'Unknown device';

            return (
              <div
                key={alert.id}
                className={`group rounded-xl border bg-white p-4 transition hover:shadow-sm dark:bg-gray-900 ${
                  alert.acknowledged
                    ? 'border-gray-200 dark:border-gray-800'
                    : 'border-blue-200 dark:border-blue-900/60'
                }`}
              >
                <div className="flex items-start gap-3">

                  {/* Severity icon */}
                  <div
                    className={`mt-1 rounded-lg p-2 ${config.background} ${config.color}`}
                  >
                    <SeverityIcon size={20} />
                  </div>

                  {/* Notification details */}
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded-md border px-2 py-1 text-xs font-semibold ${config.color} ${config.background} ${config.border}`}
                      >
                        {config.label}
                      </span>

                      {!alert.acknowledged && (
                        <span className="flex items-center gap-1 text-xs font-medium text-blue-600 dark:text-blue-400">
                          <span className="h-1.5 w-1.5 rounded-full bg-blue-500" />
                          Unread
                        </span>
                      )}

                      {alert.acknowledged && (
                        <span className="flex items-center gap-1 text-xs text-gray-400">
                          <Check size={13} />
                          Read
                        </span>
                      )}
                    </div>

                    <p className="mt-2 break-words text-sm font-semibold text-gray-900 dark:text-white">
                      {message}
                    </p>

                    <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-gray-500 dark:text-gray-400">
                      <span>{device}</span>

                      <span className="flex items-center gap-1">
                        <Clock size={12} />
                        {formatTimestamp(alert.timestamp)}
                      </span>
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex shrink-0 items-center gap-1">
                    {!alert.acknowledged && (
                      <button
                        onClick={() => acknowledge(alert.id)}
                        title="Mark as read"
                        aria-label="Mark notification as read"
                        className="rounded-lg p-2 text-gray-400 transition hover:bg-blue-50 hover:text-blue-600 dark:hover:bg-blue-950/30 dark:hover:text-blue-400"
                      >
                        <CheckCheck size={17} />
                      </button>
                    )}

                    <button
                      onClick={() => deleteAlert(alert.id)}
                      title="Delete notification"
                      aria-label="Delete notification"
                      className="rounded-lg p-2 text-gray-400 transition hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/30 dark:hover:text-red-400"
                    >
                      <Trash2 size={17} />
                    </button>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}

// Reusable summary card
function SummaryCard({
  label,
  value,
  icon: Icon,
  color,
  background,
}) {
  return (
    <div className="rounded-xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-gray-900">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            {label}
          </p>

          <p className="mt-2 text-2xl font-bold text-gray-900 dark:text-white">
            {value}
          </p>
        </div>

        <div className={`rounded-xl p-3 ${background} ${color}`}>
          <Icon size={22} />
        </div>
      </div>
    </div>
  );
}
