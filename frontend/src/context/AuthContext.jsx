import React, { createContext, useContext, useState, useCallback } from 'react';

const SESSION_STORAGE_KEY = 'nexusflow_auth_session';
const USERS_STORAGE_KEY = 'nexusflow_registered_users';

const DEFAULT_DEMO_USERS = [
  {
    id: 'usr-demo-01',
    name: 'Alex Mercer',
    email: 'operator@nexusflow.io',
    password: 'password123',
    role: 'Control Engineer',
    createdAt: '2026-11-12T09:00:00.000Z'
  }
];

function loadRegisteredUsers() {
  try {
    const raw = localStorage.getItem(USERS_STORAGE_KEY);
    if (!raw) {
      localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(DEFAULT_DEMO_USERS));
      return DEFAULT_DEMO_USERS;
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : DEFAULT_DEMO_USERS;
  } catch {
    return DEFAULT_DEMO_USERS;
  }
}

function loadSavedSession() {
  try {
    const raw = localStorage.getItem(SESSION_STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => loadSavedSession());

  const persistSession = useCallback((sessionUser) => {
    setUser(sessionUser);
    try {
      if (sessionUser) {
        localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(sessionUser));
      } else {
        localStorage.removeItem(SESSION_STORAGE_KEY);
      }
    } catch {
      // Ignore storage quota errors in restricted environments
    }
  }, []);

  const login = useCallback(
    ({ email, password }) => {
      const normalizedEmail = (email || '').trim().toLowerCase();
      if (!normalizedEmail || !password) {
        return { success: false, error: 'Please enter both email and password.' };
      }

      const users = loadRegisteredUsers();
      const matched = users.find(
        (u) => u.email.toLowerCase() === normalizedEmail && u.password === password
      );

      if (!matched) {
        return {
          success: false,
          error: 'Invalid email or password. Try operator@nexusflow.io / password123 or continue as Guest.'
        };
      }

      const sessionUser = {
        id: matched.id,
        name: matched.name,
        email: matched.email,
        role: matched.role || 'Control Engineer',
        isGuest: false,
        loggedInAt: new Date().toISOString()
      };

      persistSession(sessionUser);
      return { success: true, user: sessionUser };
    },
    [persistSession]
  );

  const register = useCallback(
    ({ name, email, password, role }) => {
      const trimmedName = (name || '').trim();
      const normalizedEmail = (email || '').trim().toLowerCase();

      if (!trimmedName || !normalizedEmail || !password) {
        return { success: false, error: 'All required fields must be filled.' };
      }

      const users = loadRegisteredUsers();
      const exists = users.some((u) => u.email.toLowerCase() === normalizedEmail);
      if (exists) {
        return {
          success: false,
          error: 'An account with this email already exists. Please sign in instead.'
        };
      }

      const newUserRecord = {
        id: `usr-${Date.now().toString(36)}`,
        name: trimmedName,
        email: normalizedEmail,
        password,
        role: role || 'Control Engineer',
        createdAt: new Date().toISOString()
      };

      try {
        localStorage.setItem(
          USERS_STORAGE_KEY,
          JSON.stringify([...users, newUserRecord])
        );
      } catch {
        // Proceed with session even if user list persistence fails
      }

      const sessionUser = {
        id: newUserRecord.id,
        name: newUserRecord.name,
        email: newUserRecord.email,
        role: newUserRecord.role,
        isGuest: false,
        loggedInAt: new Date().toISOString()
      };

      persistSession(sessionUser);
      return { success: true, user: sessionUser };
    },
    [persistSession]
  );

  const loginAsGuest = useCallback(() => {
    const guestSession = {
      id: 'usr-guest',
      name: 'Guest Engineer',
      email: 'guest@nexusflow.io',
      role: 'Guest Access',
      isGuest: true,
      loggedInAt: new Date().toISOString()
    };
    persistSession(guestSession);
    return { success: true, user: guestSession };
  }, [persistSession]);

  const logout = useCallback(() => {
    persistSession(null);
  }, [persistSession]);

  const value = {
    user,
    isAuthenticated: Boolean(user),
    isGuest: Boolean(user?.isGuest),
    login,
    register,
    loginAsGuest,
    logout
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
