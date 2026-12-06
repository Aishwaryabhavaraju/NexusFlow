
import React, { useState, useCallback } from 'react';
import { Toaster } from 'react-hot-toast';

import { AlertProvider, useAlerts } from './context/AlertContext';
import { TelemetryProvider } from './context/TelemetryContext';
import { ThemeProvider, useTheme } from './context/ThemeContext';
import { DeviceProvider } from './context/DeviceContext';

import Sidebar from './components/layout/Sidebar';

import Dashboard from './pages/Dashboard';
import AlertHistory from './pages/AlertHistory';
import Notifications from './pages/Notifications';
import Chat from './pages/Chat';

import Login from './pages/Login';
import Register from './pages/Register';
import { ActivityProvider } from './context/ActivityContext';
import ActivityLog from './pages/ActivityLog';

function AppShell({ user, onLogout }) {
  const [page, setPage] = useState('dashboard');

  const { addAlert } = useAlerts();
  const { isDark } = useTheme();

  const handleAlert = useCallback((data) => {
    addAlert({
      sensor: data.sensor,
      value: data.value,
      threshold: data.threshold,
      severity: data.severity ?? 'warn',
      message: data.message,
      deviceId: data.deviceId,
      deviceName: data.deviceName,
    });
  }, [addAlert]);

  const bgBase = isDark ? 'bg-slate-950' : 'bg-slate-50';

  const toastStyle = isDark
    ? {
        background: '#1e293b',
        color: '#e2e8f0',
        border: '1px solid #334155',
      }
    : {
        background: '#ffffff',
        color: '#1e293b',
        border: '1px solid #e2e8f0',
      };

  return (
    <TelemetryProvider onAlert={handleAlert}>
      <Toaster
        position="top-right"
        toastOptions={{ style: toastStyle }}
      />

      <div className={`flex h-screen overflow-hidden ${bgBase} transition-colors duration-300`}>
        <Sidebar
          activePage={page}
          onNavigate={setPage}
          user={user}
          onLogout={onLogout}
        />

        <main className="flex-1 overflow-y-auto scrollbar-thin">

          {/* Dashboard */}
          {page === 'dashboard' && (
            <Dashboard
              onViewHistory={() => setPage('history')}
            />
          )}

          {/* Alert History */}
          {page === 'history' && (
            <AlertHistory
              onBack={() => setPage('dashboard')}
            />
          )}

          {/* Notification Center */}
          {page === 'notifications' && (
            <Notifications />
          )}
          
          {/* Activity Log */}
          {page === 'activity' && (
            <ActivityLog />
          )}

          {/* Team Chat */}
          {page === 'chat' && (
            <Chat user={user} />
          )}

        </main>
      </div>
    </TelemetryProvider>
  );
}

export default function App() {
  const [screen, setScreen] = useState(
    () => localStorage.getItem('nexusflow_current_user')
      ? 'dashboard'
      : 'login'
  );

  const [user, setUser] = useState(() => {
    try {
      return JSON.parse(
        localStorage.getItem('nexusflow_current_user')
      ) || null;
    } catch {
      return null;
    }
  });

  const handleRegister = (newUser) => {
    const accounts = JSON.parse(
      localStorage.getItem('nexusflow_accounts') || '[]'
    );

    const existingUser = accounts.find(
      (account) => account.email === newUser.email
    );

    if (existingUser) {
      alert('An account with this email already exists.');
      return;
    }

    const updatedAccounts = [...accounts, newUser];

    localStorage.setItem(
      'nexusflow_accounts',
      JSON.stringify(updatedAccounts)
    );

    setUser({
      name: newUser.name,
      email: newUser.email,
    });

    localStorage.setItem(
      'nexusflow_current_user',
      JSON.stringify({
        name: newUser.name,
        email: newUser.email,
      })
    );

    setScreen('dashboard');
  };

  const handleLogin = (email, password, rememberMe) => {
    const accounts = JSON.parse(
      localStorage.getItem('nexusflow_accounts') || '[]'
    );

    const account = accounts.find(
      (item) =>
        item.email === email.trim().toLowerCase()
    );

    if (!account || account.password !== password) {
      alert('Invalid email or password.');
      return;
    }

    const loggedInUser = {
      name: account.name,
      email: account.email,
    };

    setUser(loggedInUser);

    if (rememberMe) {
      localStorage.setItem(
        'nexusflow_current_user',
        JSON.stringify(loggedInUser)
      );
    } else {
      sessionStorage.setItem(
        'nexusflow_current_user',
        JSON.stringify(loggedInUser)
      );
    }

    setScreen('dashboard');
  };

  const handleLogout = () => {
    localStorage.removeItem('nexusflow_current_user');
    sessionStorage.removeItem('nexusflow_current_user');

    setUser(null);
    setScreen('login');
  };

  if (screen === 'login') {
    return (
      <Login
        onLogin={handleLogin}
        onCreateAccount={() => setScreen('register')}
      />
    );
  }

  if (screen === 'register') {
    return (
      <Register
        onRegister={handleRegister}
        onBackToLogin={() => setScreen('login')}
      />
    );
  }

  return (
  <ThemeProvider>
    <ActivityProvider>
      <AlertProvider>
        <DeviceProvider>
          <AppShell
            user={user}
            onLogout={handleLogout}
          />
        </DeviceProvider>
      </AlertProvider>
    </ActivityProvider>
  </ThemeProvider>
);
}
