import React, { useState, useEffect } from 'react';
import { X, RotateCcw, SlidersHorizontal, Save } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAlerts, DEFAULT_THRESHOLDS } from '../../context/AlertContext';
import { useTheme } from '../../context/ThemeContext';

const SENSOR_META = {
  temperature: { label: 'Temperature', unit: '°C', step: '1' },
  pressure:    { label: 'Pressure',    unit: 'bar', step: '0.1' },
  vibration:   { label: 'Vibration',   unit: 'mm/s', step: '0.1' },
};

export default function ThresholdEditorModal({ open, onClose }) {
  const { thresholds, updateThresholds, resetThresholds } = useAlerts();
  const { isDark } = useTheme();
  const [draft, setDraft] = useState(thresholds);
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setDraft(
        Object.fromEntries(
          Object.entries(thresholds).map(([k, v]) => [k, { warn: String(v.warn), critical: String(v.critical) }])
        )
      );
      setError('');
    }
  }, [open, thresholds]);

  if (!open) return null;

  const handleChange = (sensor, field, value) => {
    setDraft((prev) => ({
      ...prev,
      [sensor]: { ...prev[sensor], [field]: value },
    }));
    setError('');
  };

  const handleSave = (e) => {
    e.preventDefault();
    const parsed = {};
    for (const sensor of Object.keys(SENSOR_META)) {
      const warn = Number(draft[sensor]?.warn);
      const critical = Number(draft[sensor]?.critical);
      if (!Number.isFinite(warn) || !Number.isFinite(critical) || warn < 0 || critical <= 0) {
        setError(`Please enter valid positive numbers for ${SENSOR_META[sensor].label}.`);
        return;
      }
      if (warn >= critical) {
        setError(`${SENSOR_META[sensor].label}: warning threshold must be less than critical threshold.`);
        return;
      }
      parsed[sensor] = { warn, critical };
    }
    updateThresholds(parsed);
    toast.success('Alert thresholds updated');
    onClose();
  };

  const handleReset = () => {
    resetThresholds();
    setDraft(
      Object.fromEntries(
        Object.entries(DEFAULT_THRESHOLDS).map(([k, v]) => [k, { warn: String(v.warn), critical: String(v.critical) }])
      )
    );
    setError('');
    toast.success('Thresholds reset to defaults');
  };

  const modalBg = isDark
    ? 'bg-slate-900 border-slate-700 text-white shadow-2xl'
    : 'bg-white border-slate-200 text-slate-900 shadow-2xl';
  const groupBg = isDark
    ? 'bg-slate-800/50 border-slate-700/80'
    : 'bg-slate-50 border-slate-200';
  const inputBg = isDark
    ? 'bg-slate-900 border-slate-700 text-white'
    : 'bg-white border-slate-300 text-slate-900 shadow-xs';
  const divider = isDark ? 'border-slate-800' : 'border-slate-200';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in duration-200">
      <div className={`w-full max-w-md border rounded-2xl overflow-hidden ${modalBg}`}>
        <div className={`flex items-center justify-between px-5 py-4 border-b ${divider}`}>
          <div className="flex items-center gap-2.5">
            <div className="p-1.5 rounded-lg bg-cyan-500/15 border border-cyan-500/30 text-cyan-500">
              <SlidersHorizontal size={16} />
            </div>
            <div>
              <h2 className="text-sm font-bold">Alert Thresholds</h2>
              <p className="text-[11px] text-slate-400">Configure safety and warning trip levels</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
              isDark ? 'text-slate-400 hover:text-white hover:bg-slate-800' : 'text-slate-400 hover:text-slate-700 hover:bg-slate-100'
            }`}
            aria-label="Close thresholds editor"
          >
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleSave} className="p-5 flex flex-col gap-4">
          {Object.entries(SENSOR_META).map(([sensor, meta]) => (
            <div key={sensor} className={`border rounded-xl p-3.5 flex flex-col gap-2.5 ${groupBg}`}>
              <div className="flex items-center justify-between">
                <span className={`text-xs font-bold uppercase tracking-wider ${isDark ? 'text-slate-200' : 'text-slate-700'}`}>
                  {meta.label}
                </span>
                <span className="text-[11px] text-slate-400 font-mono">Unit: {meta.unit}</span>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <label className="flex flex-col gap-1">
                  <span className="text-[11px] text-amber-500 font-bold">Warning ({meta.unit})</span>
                  <input
                    type="number"
                    step={meta.step}
                    min="0"
                    value={draft[sensor]?.warn ?? ''}
                    onChange={(e) => handleChange(sensor, 'warn', e.target.value)}
                    className={`border rounded-lg px-2.5 py-1.5 text-sm font-mono font-bold focus:outline-none focus:border-amber-500 tabular-nums ${inputBg}`}
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-[11px] text-rose-500 font-bold">Critical ({meta.unit})</span>
                  <input
                    type="number"
                    step={meta.step}
                    min="0"
                    value={draft[sensor]?.critical ?? ''}
                    onChange={(e) => handleChange(sensor, 'critical', e.target.value)}
                    className={`border rounded-lg px-2.5 py-1.5 text-sm font-mono font-bold focus:outline-none focus:border-rose-500 tabular-nums ${inputBg}`}
                  />
                </label>
              </div>
            </div>
          ))}

          {error && (
            <p className="text-xs text-rose-500 bg-rose-500/10 border border-rose-500/30 rounded-lg px-3 py-2 font-medium">
              {error}
            </p>
          )}

          <div className={`flex items-center justify-between pt-2 border-t ${divider}`}>
            <button
              type="button"
              onClick={handleReset}
              className={`flex items-center gap-1.5 text-xs font-medium px-2.5 py-1.5 rounded-lg transition-colors cursor-pointer ${
                isDark ? 'text-slate-400 hover:text-slate-200 hover:bg-slate-800' : 'text-slate-500 hover:text-slate-800 hover:bg-slate-100'
              }`}
            >
              <RotateCcw size={13} /> Reset defaults
            </button>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className={`text-xs font-medium px-3 py-1.5 rounded-lg border transition-colors cursor-pointer ${
                  isDark ? 'text-slate-300 hover:text-white border-slate-700 hover:bg-slate-800' : 'text-slate-600 hover:text-slate-900 border-slate-300 hover:bg-slate-100'
                }`}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="flex items-center gap-1.5 text-xs font-bold bg-cyan-600 hover:bg-cyan-500 text-white px-3.5 py-1.5 rounded-lg transition-colors cursor-pointer shadow-sm"
              >
                <Save size={13} /> Save Changes
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
