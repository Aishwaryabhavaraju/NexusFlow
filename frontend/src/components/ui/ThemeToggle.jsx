import React from 'react';
import { Sun, Moon } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';

export default function ThemeToggle({ showLabel = false }) {
  const { isDark, toggle } = useTheme();

  return (
    <button
      onClick={toggle}
      className={`flex items-center gap-2 px-3 py-2 rounded-xl border transition-all duration-300 text-xs font-semibold cursor-pointer shadow-xs ${
        isDark
          ? 'border-slate-700/80 bg-slate-800 text-amber-300 hover:bg-slate-700 hover:border-slate-600'
          : 'border-slate-200 bg-white text-slate-800 hover:bg-slate-50 hover:border-slate-300'
      }`}
      title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      type="button"
    >
      <span className="transition-transform duration-500 flex items-center justify-center" style={{ transform: isDark ? 'rotate(0deg)' : 'rotate(180deg)' }}>
        {isDark ? <Moon size={15} className="text-amber-300" /> : <Sun size={15} className="text-amber-500 fill-amber-500/20" />}
      </span>
      {showLabel && <span className="capitalize">{isDark ? 'Dark Theme' : 'Light Theme'}</span>}
    </button>
  );
}
