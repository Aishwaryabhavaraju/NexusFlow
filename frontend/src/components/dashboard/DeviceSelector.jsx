import React, { useState, useRef, useEffect } from 'react';
import { ChevronDown, Cpu, Check, MapPin } from 'lucide-react';
import { useDevice } from '../../context/DeviceContext';
import { useTheme } from '../../context/ThemeContext';

const STATUS_CONFIG = {
  online: {
    color: 'bg-emerald-500',
    badgeDark: 'border-emerald-500/30 text-emerald-400 bg-emerald-500/10',
    badgeLight: 'border-emerald-300 text-emerald-700 bg-emerald-50',
  },
  warning: {
    color: 'bg-amber-500',
    badgeDark: 'border-amber-500/30 text-amber-400 bg-amber-500/10',
    badgeLight: 'border-amber-300 text-amber-800 bg-amber-50',
  },
  critical: {
    color: 'bg-rose-500',
    badgeDark: 'border-rose-500/30 text-rose-400 bg-rose-500/10',
    badgeLight: 'border-rose-300 text-rose-800 bg-rose-50',
  },
};

export default function DeviceSelector() {
  const { devices, selectedDevice, selectedDeviceId, setSelectedDeviceId } = useDevice();
  const { isDark } = useTheme();
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef(null);

  useEffect(() => {
    function handleClickOutside(e) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const activeStatus = STATUS_CONFIG[selectedDevice.status] || STATUS_CONFIG.online;
  const badgeStyle = isDark ? activeStatus.badgeDark : activeStatus.badgeLight;

  return (
    <div className="relative inline-block text-left" ref={dropdownRef}>
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className={`flex items-center gap-2.5 px-3 py-2 rounded-xl border transition-all text-xs font-medium cursor-pointer shadow-sm ${
          isDark
            ? 'bg-slate-800/80 hover:bg-slate-800 border-slate-700/80 text-slate-200'
            : 'bg-white hover:bg-slate-50 border-slate-200/90 text-slate-800'
        }`}
      >
        <div className={`p-1.5 rounded-lg border ${
          isDark ? 'bg-cyan-500/10 border-cyan-500/30 text-cyan-400' : 'bg-cyan-50 border-cyan-200 text-cyan-600'
        }`}>
          <Cpu size={14} />
        </div>

        <div className="flex flex-col text-left">
          <div className="flex items-center gap-2">
            <span className={`font-bold text-xs leading-none ${isDark ? 'text-white' : 'text-slate-900'}`}>
              {selectedDevice.name}
            </span>
            <span className="text-[10px] text-cyan-500 font-mono font-semibold">[{selectedDevice.tag}]</span>
          </div>
          <span className={`text-[10px] truncate max-w-[150px] mt-0.5 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
            {selectedDevice.location}
          </span>
        </div>

        <span className={`ml-1 px-1.5 py-0.5 rounded text-[9px] font-bold border flex items-center gap-1 ${badgeStyle}`}>
          <span className={`w-1.5 h-1.5 rounded-full ${activeStatus.color}`} />
          {selectedDevice.statusLabel}
        </span>

        <ChevronDown
          size={14}
          className={`text-slate-400 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`}
        />
      </button>

      {/* Dropdown Menu */}
      {isOpen && (
        <div className={`absolute left-0 mt-2 w-76 rounded-2xl border shadow-2xl z-50 overflow-hidden divide-y animate-in fade-in zoom-in-95 duration-150 ${
          isDark
            ? 'bg-slate-900 border-slate-700 divide-slate-800 text-white'
            : 'bg-white border-slate-200 divide-slate-100 text-slate-900'
        }`}>
          <div className={`px-3.5 py-2.5 ${isDark ? 'bg-slate-800/60' : 'bg-slate-50'}`}>
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Select Monitored Machine
            </p>
          </div>

          <div className="p-1.5 flex flex-col gap-1 max-h-68 overflow-y-auto scrollbar-thin">
            {devices.map((device) => {
              const isSelected = device.id === selectedDeviceId;
              const statusCfg = STATUS_CONFIG[device.status] || STATUS_CONFIG.online;
              const devBadge = isDark ? statusCfg.badgeDark : statusCfg.badgeLight;

              return (
                <button
                  key={device.id}
                  type="button"
                  onClick={() => {
                    setSelectedDeviceId(device.id);
                    setIsOpen(false);
                  }}
                  className={`w-full text-left p-2.5 rounded-xl transition-all flex items-center justify-between cursor-pointer ${
                    isSelected
                      ? isDark
                        ? 'bg-cyan-500/15 border border-cyan-500/40 text-white'
                        : 'bg-cyan-50 border border-cyan-200 text-cyan-950 font-medium'
                      : isDark
                      ? 'hover:bg-slate-800/80 text-slate-300'
                      : 'hover:bg-slate-50 text-slate-700'
                  }`}
                >
                  <div className="flex flex-col gap-0.5 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-xs truncate">{device.name}</span>
                      <span className="text-[9px] font-mono text-cyan-500 font-bold">[{device.tag}]</span>
                    </div>

                    <div className="flex items-center gap-1 text-[10px] text-slate-400">
                      <MapPin size={10} className="shrink-0" />
                      <span className="truncate">{device.location}</span>
                    </div>

                    <div className="flex items-center gap-2 text-[9px] text-slate-400 font-mono mt-0.5">
                      <span>{device.baseline.temperature}°C</span>
                      <span>·</span>
                      <span>{device.baseline.pressure} bar</span>
                      <span>·</span>
                      <span>{device.baseline.vibration} mm/s</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 ml-2 shrink-0">
                    <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold border ${devBadge}`}>
                      {device.statusLabel}
                    </span>
                    {isSelected && <Check size={14} className="text-cyan-500" />}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
