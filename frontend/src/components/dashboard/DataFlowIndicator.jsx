import React, { useEffect, useRef, useState } from 'react';
import { Radio } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';

const SENSOR_COLORS = {
  temperature: '#f97316',
  pressure:    '#0ea5e9',
  vibration:   '#8b5cf6',
};

export default function DataFlowIndicator({ latest, sensors }) {
  const { isDark } = useTheme();
  const [packets, setPackets] = useState(0);
  const [drops, setDrops]     = useState([]);
  const idRef = useRef(0);

  useEffect(() => {
    if (!latest) return;
    setPackets(p => p + 1);

    const newDrops = sensors.map((sensor, i) => ({
      id:     ++idRef.current,
      sensor,
      x:      0,
      delay:  i * 80,
      color:  SENSOR_COLORS[sensor] ?? '#64748b',
    }));
    setDrops(prev => [...prev, ...newDrops].slice(-30));

    const t = setTimeout(() => {
      setDrops(prev => prev.filter(d => !newDrops.find(n => n.id === d.id)));
    }, 1800);
    return () => clearTimeout(t);
  }, [latest, sensors]);

  const laneBg = isDark
    ? 'bg-slate-900/70 border-slate-700/80'
    : 'bg-slate-100/90 border-slate-200/90 shadow-inner';
  const gridLineColor = isDark ? 'bg-slate-700/50' : 'bg-slate-200';

  return (
    <div className="bg-slate-800/60 border border-slate-700 light-card rounded-xl px-4 py-3.5 flex flex-col justify-between gap-2.5">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="p-1 rounded bg-cyan-500/10 border border-cyan-500/30 text-cyan-400">
            <Radio size={13} className="animate-pulse" />
          </div>
          <div>
            <span className="text-xs font-bold text-slate-200 light-text uppercase tracking-wider block">
              Data Flow
            </span>
            <span className="text-[10px] text-slate-400 light-muted block">
              Packet ingestion monitor
            </span>
          </div>
        </div>
        <span className={`text-[11px] font-mono font-semibold px-2 py-0.5 rounded ${
          isDark ? 'bg-slate-900/60 text-slate-300' : 'bg-slate-100 text-slate-700'
        }`}>
          {packets.toLocaleString()} pkts
        </span>
      </div>

      {/* Flow lane */}
      <div className={`relative h-10 overflow-hidden rounded-lg border ${laneBg}`}>
        {[25, 50, 75].map(p => (
          <div key={p} className={`absolute top-0 bottom-0 w-px ${gridLineColor}`} style={{ left: `${p}%` }} />
        ))}

        {/* animated packets */}
        {drops.map(drop => (
          <div
            key={drop.id}
            className="absolute top-1/2 -translate-y-1/2 rounded-full"
            style={{
              width: 8,
              height: 8,
              backgroundColor: drop.color,
              boxShadow: `0 0 8px 2px ${drop.color}88`,
              animation: `flowRight 1.6s ${drop.delay}ms ease-in forwards`,
            }}
          />
        ))}

        {/* sensor indicators */}
        <div className="absolute right-2.5 top-1/2 -translate-y-1/2 flex gap-1.5">
          {sensors.map(s => (
            <div
              key={s}
              className="w-2.5 h-2.5 rounded-full"
              style={{ backgroundColor: SENSOR_COLORS[s] ?? '#64748b', boxShadow: `0 0 5px ${SENSOR_COLORS[s] ?? '#64748b'}` }}
              title={s}
            />
          ))}
        </div>
      </div>

      {/* per-sensor rate pills */}
      <div className="flex gap-2.5 flex-wrap pt-0.5">
        {sensors.map(s => (
          <div key={s} className="flex items-center gap-1.5 text-[10px] text-slate-400 light-muted font-medium">
            <span className="w-2 h-2 rounded-full" style={{ backgroundColor: SENSOR_COLORS[s] }} />
            <span className="capitalize">{s}</span>
            <span className={isDark ? 'text-slate-500' : 'text-slate-400'}>1 Hz</span>
          </div>
        ))}
      </div>
    </div>
  );
}
