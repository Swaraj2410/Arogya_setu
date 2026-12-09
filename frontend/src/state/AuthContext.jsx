import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { loginApi, meApi, registerApi } from '../api/auth';
import { setAuthToken } from '../api/client';

const AuthContext = createContext();

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    const cached = localStorage.getItem('shr-user');
    try { return cached ? JSON.parse(cached) : null; } catch { return null; }
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const init = async () => {
      const token = localStorage.getItem('shr-token');
      if (!token) {
        setLoading(false);
        return;
      }
      try {
        const me = await meApi();
        setUser(me);
      } catch (_) {
        setAuthToken(null);
        setUser(null);
      } finally {
        setLoading(false);
      }
    };
    init();
  }, []);

  useEffect(() => {
    const handleUnauthorized = () => {
      setUser(null);
    };
    window.addEventListener('arogya:unauthorized', handleUnauthorized);
    return () => window.removeEventListener('arogya:unauthorized', handleUnauthorized);
  }, []);

  // Keep every open tab in step with the others: the "storage" event fires in the OTHER tabs when one tab logs out
  // (token removed) or logs in as someone else (token replaced).
  useEffect(() => {
    const handleStorage = (event) => {
      if (event.key !== 'shr-token' && event.key !== null) return; // null = localStorage.clear()
      const token = localStorage.getItem('shr-token');
      if (!token) {
        setAuthToken(null);
        setUser(null);
        return;
      }
      setAuthToken(token);
      meApi().then(setUser).catch(() => { setAuthToken(null); setUser(null); });
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  useEffect(() => {
    if (user) localStorage.setItem('shr-user', JSON.stringify(user));
    else localStorage.removeItem('shr-user');
  }, [user]);

  const login = async (email, password) => {
    const u = await loginApi(email, password);
    setUser(u);
    return u;
  };

  const register = async (payload) => {
    const u = await registerApi(payload);
    setUser(u);
    return u;
  };

  const refreshUser = async () => { const updated = await meApi(); setUser(updated); return updated; };
  const logout = () => {
    setAuthToken(null);
    setUser(null);
  };

  const value = useMemo(
    () => ({
      user,
      loading,
      login,
      register,
      logout,
      refreshUser,
      isAuthenticated: Boolean(user)
    }),
    [user, loading]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
