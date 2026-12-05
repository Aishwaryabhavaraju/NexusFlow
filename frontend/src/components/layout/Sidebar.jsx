
import React, { useState } from 'react';

import {
  Activity,
  History,
  ClipboardList,
  MessageCircle,
  Bell,
  ChevronLeft,
  ChevronRight,
  Cpu,
  Menu,
  X,
  LogOut,
  Palette,
  Check,
  ChevronDown,
} from 'lucide-react';

import { useAlerts } from '../../context/AlertContext';
import { useTheme } from '../../context/ThemeContext';

const NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', icon: Activity },
  { id: 'history', label: 'Alert History', icon: History },
  { id: 'activity', label: 'Activity Log', icon: ClipboardList },
  { id: 'notifications', label: 'Notification Center', icon: Bell },
  { id: 'chat', label: 'Team Chat', icon: MessageCircle },
];

function ThemeSelector({ collapsed = false }) {
  const { theme, changeTheme, themes, isDark } = useTheme();
  const [open, setOpen] = useState(false);

  const currentTheme = themes.find(item => item.id === theme);

  const colors = {
    dark: '#6366f1',
    light: '#2563eb',
    midnight: '#38bdf8',
    emerald: '#2dd4bf',
  };

  return (
    <div className="relative">
      <button
        onClick={() => setOpen(value => !value)}
        title="Change theme"
        className={`flex items-center gap-3 w-full px-3 py-2.5 rounded-xl transition-colors cursor-pointer ${
          isDark
            ? 'text-slate-300 hover:bg-slate-800'
            : 'text-slate-700 hover:bg-slate-100'
        } ${collapsed ? 'justify-center' : ''}`}
      >
        <Palette size={18} className="shrink-0" />

        {!collapsed && (
          <>
            <span className="text-sm font-medium flex-1 text-left">
              {currentTheme?.name || 'Choose Theme'}
            </span>
            <ChevronDown
              size={15}
              className={`transition-transform ${open ? 'rotate-180' : ''}`}
            />
          </>
        )}
      </button>

      {open && (
        <div
          className={`absolute bottom-full mb-2 left-0 w-56 p-2 rounded-xl border shadow-xl z-50 ${
            isDark
              ? 'bg-slate-900 border-slate-700'
              : 'bg-white border-slate-200'
          } ${collapsed ? 'left-full ml-2 bottom-0' : ''}`}
        >
          <p className={`px-2 py-2 text-xs font-semibold uppercase tracking-wider ${
            isDark ? 'text-slate-500' : 'text-slate-400'
          }`}>
            Choose appearance
          </p>

          {themes.map(item => (
            <button
              key={item.id}
              onClick={() => {
                changeTheme(item.id);
                setOpen(false);
              }}
              className={`flex items-center gap-3 w-full p-2.5 rounded-lg text-left transition-colors cursor-pointer ${
                theme === item.id
                  ? isDark
                    ? 'bg-slate-800'
                    : 'bg-slate-100'
                  : isDark
                    ? 'hover:bg-slate-800/70'
                    : 'hover:bg-slate-50'
              }`}
            >
              <span
                className="w-4 h-4 rounded-full shrink-0 border border-black/10"
                style={{ backgroundColor: colors[item.id] || item.accent }}
              />

              <span className={`text-sm flex-1 ${
                isDark ? 'text-slate-200' : 'text-slate-700'
              }`}>
                {item.name}
              </span>

              {theme === item.id && (
                <Check size={15} className="text-cyan-500" />
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export default function Sidebar({ activePage, onNavigate, onLogout }) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const { unreadCount } = useAlerts();
  const { isDark } = useTheme();

  const bg = isDark
    ? 'bg-slate-900 border-slate-800'
    : 'bg-white border-slate-200/90 shadow-xs';

  const text = isDark
    ? 'text-slate-200'
    : 'text-slate-800';

  const hover = isDark
    ? 'hover:bg-slate-800/80'
    : 'hover:bg-slate-100/90';

  const active = isDark
    ? 'bg-cyan-900/40 text-cyan-400 border-cyan-500 font-semibold'
    : 'bg-cyan-50/90 text-cyan-900 border-cyan-400 font-bold shadow-xs';

  const inactive = isDark
    ? `text-slate-300 border-transparent ${hover}`
    : `text-slate-600 border-transparent hover:text-slate-900 ${hover}`;

  const NavContent = () => (
    <nav className="flex flex-col gap-1.5 flex-1">
      {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
        const showBadge =
          (id === 'notifications' || id === 'history') &&
          unreadCount > 0;

        return (
          <button
            key={id}
            onClick={() => {
              onNavigate(id);
              setMobileOpen(false);
            }}
            title={collapsed ? label : undefined}
            className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl border transition-all text-left cursor-pointer ${
              activePage === id ? active : inactive
            }`}
          >
            <div className="relative shrink-0">
              <Icon size={18} />

              {showBadge && (
                <span className="absolute -top-1.5 -right-1.5 bg-rose-500 text-white text-[9px] font-bold rounded-full min-w-4 h-4 px-1 flex items-center justify-center animate-pulse">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </div>

            {!collapsed && (
              <span className="text-sm tracking-tight truncate">
                {label}
              </span>
            )}
          </button>
        );
      })}
    </nav>
  );

  const LogoutButton = ({ mobile = false }) => (
    <button
      onClick={() => {
        if (mobile) setMobileOpen(false);
        onLogout?.();
      }}
      title="Logout"
      className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl
        text-rose-500 hover:bg-rose-500/10 transition-all
        cursor-pointer w-full ${mobile ? '' : 'text-left'}`}
    >
      <LogOut size={18} className="shrink-0" />

      {(mobile || !collapsed) && (
        <span className="text-sm font-medium">
          Logout
        </span>
      )}
    </button>
  );

  return (
    <>
      {/* Mobile top bar */}
      <div className={`lg:hidden fixed top-0 left-0 right-0 z-40 flex items-center justify-between px-4 py-3 border-b ${bg}`}>
        <div className="flex items-center gap-2">
          <div className="bg-cyan-500/20 p-1.5 rounded-lg border border-cyan-500/30">
            <Cpu size={16} className="text-cyan-500" />
          </div>

          <span className={`font-black text-sm tracking-tight ${text}`}>
            NexusFlow
          </span>
        </div>

        <button
          onClick={() => setMobileOpen(value => !value)}
          className={`p-2 rounded-lg cursor-pointer ${hover} ${text}`}
          aria-label="Toggle navigation"
        >
          {mobileOpen ? <X size={18} /> : <Menu size={18} />}
        </button>
      </div>

      {/* Mobile drawer overlay */}
      {mobileOpen && (
        <div
          className="lg:hidden fixed inset-0 z-30 bg-black/50 backdrop-blur-xs"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Mobile drawer */}
      <aside
        className={`lg:hidden fixed top-0 left-0 h-full z-40 w-64 flex flex-col border-r transition-transform duration-300 ${bg}
        ${mobileOpen ? 'translate-x-0' : '-translate-x-full'}`}
      >
        <div className="p-4 pt-16 flex flex-col h-full">
          <NavContent />

          <div className={`mt-4 pt-4 border-t ${
            isDark ? 'border-slate-800' : 'border-slate-200'
          }`}>
            <ThemeSelector />

            <div className="mt-3">
              <LogoutButton mobile />
            </div>
          </div>
        </div>
      </aside>

      {/* Desktop sidebar */}
      <aside
        className={`hidden lg:flex flex-col border-r transition-all duration-300 ${bg} ${
          collapsed ? 'w-16' : 'w-56'
        }`}
      >
        {/* Logo */}
        <div
          className={`flex items-center gap-2.5 p-4 border-b ${
            isDark ? 'border-slate-800' : 'border-slate-200/90'
          }`}
        >
          <div className="bg-cyan-500/20 p-1.5 rounded-xl border border-cyan-500/30 shrink-0">
            <Cpu size={17} className="text-cyan-500" />
          </div>

          {!collapsed && (
            <span className={`font-black text-sm tracking-tight ${text}`}>
              NexusFlow
            </span>
          )}
        </div>

        <div className="flex flex-col flex-1 p-3 gap-4">
          <NavContent />

          <div
            className={`mt-auto pt-3 border-t ${
              isDark ? 'border-slate-800' : 'border-slate-200'
            } flex flex-col gap-2`}
          >
            <ThemeSelector collapsed={collapsed} />
            <LogoutButton />
          </div>
        </div>

        {/* Collapse toggle */}
        <button
          onClick={() => setCollapsed(value => !value)}
          className={`flex items-center justify-center p-3 border-t text-xs font-semibold gap-1.5 transition-colors cursor-pointer ${
            isDark
              ? 'border-slate-800 text-slate-500 hover:text-slate-200'
              : 'border-slate-200 text-slate-500 hover:text-slate-900 hover:bg-slate-50'
          }`}
        >
          {collapsed ? (
            <ChevronRight size={14} />
          ) : (
            <>
              <ChevronLeft size={14} />
              <span>Collapse</span>
            </>
          )}
        </button>
      </aside>
    </>
  );
}
