import React from 'react';
import { Wifi, WifiOff, AlertCircle, Loader } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';

const CONFIG = {
  connected: {
    icon: Wifi,
    darkStyle: 'bg-emerald-950/40 border-emerald-700/70 text-emerald-400',
    lightStyle: 'bg-emerald-50 border-emerald-300 text-emerald-700',
    dotColor: 'bg-emerald-500',
    label: 'Live Stream',
  },
  connecting: {
    icon: Loader,
    darkStyle: 'bg-amber-950/40 border-amber-700/70 text-amber-400',
    lightStyle: 'bg-amber-50 border-amber-300 text-amber-700',
    dotColor: 'bg-amber-500',
    label: 'Connecting…',
  },
  disconnected: {
    icon: WifiOff,
    darkStyle: 'bg-slate-800/80 border-slate-700 text-slate-400',
    lightStyle: 'bg-white border-slate-200 text-slate-600 shadow-xs',
    dotColor: 'bg-slate-400',
    label: 'Offline (Simulated)',
  },
  error: {
    icon: AlertCircle,
    darkStyle: 'bg-rose-950/40 border-rose-700/70 text-rose-400',
    lightStyle: 'bg-rose-50 border-rose-300 text-rose-700',
    dotColor: 'bg-rose-500',
    label: 'Stream Error',
  },
};

export default function ConnectionStatus({ status }) {
  const { isDark } = useTheme();
  const cfg = CONFIG[status] ?? CONFIG.disconnected;
  const Icon = cfg.icon;
  const style = isDark ? cfg.darkStyle : cfg.lightStyle;

  return (
    <div className={`flex items-center gap-2 px-3 py-1.5 rounded-full border text-xs font-semibold shadow-xs ${style}`}>
      <Icon size={13} className={status === 'connecting' ? 'animate-spin' : ''} />
      <span>{cfg.label}</span>
      {status === 'connected' && <span className={`ml-0.5 w-2 h-2 rounded-full ${cfg.dotColor} animate-pulse`} />}
    </div>
  );
}
