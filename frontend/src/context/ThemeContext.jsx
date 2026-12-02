
import React, { createContext, useContext, useEffect, useState } from 'react';

const ThemeContext = createContext(null);

export const THEMES = [
  {
    id: 'dark',
    name: 'Classic Dark',
    description: 'The original dark appearance',
    background: '#020617',
    accent: '#6366f1',
  },
  {
    id: 'light',
    name: 'Clean Light',
    description: 'A bright and clean appearance',
    background: '#f8fafc',
    accent: '#2563eb',
  },
  {
    id: 'midnight',
    name: 'Midnight Blue',
    description: 'Deep navy with electric blue accents',
    background: '#0f172a',
    accent: '#38bdf8',
  },
  {
    id: 'emerald',
    name: 'Emerald',
    description: 'Deep green with teal accents',
    background: '#052e2b',
    accent: '#2dd4bf',
  },
];

export function ThemeProvider({ children }) {
  const [theme, setTheme] = useState(() => {
    const savedTheme = localStorage.getItem('nf-theme');

    return THEMES.some(item => item.id === savedTheme)
      ? savedTheme
      : 'dark';
  });

  useEffect(() => {
    const root = document.documentElement;

    root.classList.remove('dark', 'light', 'midnight', 'emerald');
    root.classList.add(theme);

    localStorage.setItem('nf-theme', theme);
  }, [theme]);

  const toggle = () => {
    setTheme(current => current === 'dark' ? 'light' : 'dark');
  };

  const changeTheme = (newTheme) => {
    if (THEMES.some(item => item.id === newTheme)) {
      setTheme(newTheme);
    }
  };

  return (
    <ThemeContext.Provider
      value={{
        theme,
        toggle,
        changeTheme,
        themes: THEMES,
        isDark: theme !== 'light',
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);

  if (!ctx) {
    throw new Error('useTheme must be inside <ThemeProvider>');
  }

  return ctx;
}
