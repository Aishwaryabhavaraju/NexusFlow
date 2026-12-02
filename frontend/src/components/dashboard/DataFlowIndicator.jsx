
import React, { useEffect, useRef, useState } from 'react';
import { Radio } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';

const SENSOR_COLORS = {
  temperature: '#f97316',
  pressure: '#0ea5e9',
  vibration: '#8b5cf6',
};

export default function DataFlowIndicator({ latest, sensors }) {
  const { isDark } = useTheme();
  const [packets, setPackets] = useState(0);
  const [drops, setDrops] = useState([]);
  const idRef = useRef(0);

  useEffect(() => {
    if (!latest) return;

    setPackets((p) => p + 1);

    const newDrops = sensors.map((sensor, i) => ({
      id: ++idRef.current,
      sensor,
      x: 0,
      delay: i * 80,
      color: SENSOR_COLORS[sensor] ?? '#64748b',
    }));

    setDrops((prev) => [...prev, ...newDrops].slice(-30));

    const t = setTimeout(() => {
      setDrops((prev) =>
        prev.filter((d) => !newDrops.find((n) => n.id === d.id))
      );
    }, 1800);

    return () => clearTimeout(t);
  }, [latest, sensors]);

  const cardStyle = isDark
    ? 'bg-[#101d30] border-[#24445a] shadow-lg shadow-emerald-950/10'
    : 'bg-white border-emerald-100 shadow-sm hover:border-emerald-200';

  const laneBg = isDark
    ? 'bg-[#091629] border-[#24445a]'
    : 'bg-emerald-50/70 border-emerald-100 shadow-inner';

  const gridLineColor = isDark
    ? 'bg-emerald-900/50'
    : 'bg-emerald-200/70';

  return (
    <div
      className={`rounded-xl border px-4 py-3.5 flex flex-col justify-between gap-2.5 transition-all duration-300 ${cardStyle}`}
    >
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div
            className={`p-1 rounded border ${
              isDark
                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
                : 'bg-emerald-50 border-emerald-200 text-emerald-700'
            }`}
          >
            <Radio size={13} className="animate-pulse" />
          </div>

          <div>
            <span
              className={`text-xs font-bold uppercase tracking-wider block ${
                isDark ? 'text-slate-100' : 'text-slate-800'
              }`}
            >
              Data Flow
            </span>

            <span
              className={`text-[10px] block ${
                isDark ? 'text-emerald-200/70' : 'text-emerald-700/80'
              }`}
            >
              Packet ingestion monitor
            </span>
          </div>
        </div>

        <span
          className={`text-[11px] font-mono font-semibold px-2 py-0.5 rounded ${
            isDark
              ? 'bg-[#091629] text-emerald-300 border border-emerald-900/60'
              : 'bg-emerald-50 text-emerald-800 border border-emerald-100'
          }`}
        >
          {packets.toLocaleString()} pkts
        </span>
      </div>

      {/* Flow lane */}
      <div className={`relative h-10 overflow-hidden rounded-lg border ${laneBg}`}>
        {[25, 50, 75].map((p) => (
          <div
            key={p}
            className={`absolute top-0 bottom-0 w-px ${gridLineColor}`}
            style={{ left: `${p}%` }}
          />
        ))}

        {/* Animated packets */}
        {drops.map((drop) => (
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

        {/* Sensor indicators */}
        <div className="absolute right-2.5 top-1/2 -translate-y-1/2 flex gap-1.5">
          {sensors.map((s) => (
            <div
              key={s}
              className="w-2.5 h-2.5 rounded-full"
              style={{
                backgroundColor: SENSOR_COLORS[s] ?? '#64748b',
                boxShadow: `0 0 6px ${SENSOR_COLORS[s] ?? '#64748b'}`,
              }}
              title={s}
            />
          ))}
        </div>
      </div>

      {/* Per-sensor rate pills */}
      <div className="flex gap-2.5 flex-wrap pt-0.5">
        {sensors.map((s) => (
          <div
            key={s}
            className={`flex items-center gap-1.5 text-[10px] font-medium ${
              isDark ? 'text-emerald-100/80' : 'text-emerald-800/80'
            }`}
          >
            <span
              className="w-2 h-2 rounded-full"
              style={{ backgroundColor: SENSOR_COLORS[s] ?? '#64748b' }}
            />
            <span className="capitalize">{s}</span>
            <span className={isDark ? 'text-slate-500' : 'text-slate-400'}>
              1 Hz
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
