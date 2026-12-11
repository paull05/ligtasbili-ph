import React, { createContext, useContext, useEffect, useState } from 'react';
import { apiRequest, setAccessToken } from '../lib/api';

export interface StaffUser {
  id: string;
  email: string;
  fullName: string;
  role: 'ADMIN' | 'MODERATOR';
}

interface AuthValue {
  user: StaffUser | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<StaffUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    fetch('/api/v1/auth/refresh', { method: 'POST', credentials: 'include' })
      .then(async (r) => {
        if (r.ok && active) {
          const json = await r.json();
          if (json?.data?.accessToken && json?.data?.user) {
            setAccessToken(json.data.accessToken);
            setUser(json.data.user);
          }
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const login = async (email: string, password: string) => {
    const data = await apiRequest<{ user: StaffUser; accessToken: string }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    setAccessToken(data.accessToken);
    setUser(data.user);
  };

  const logout = async () => {
    try {
      await apiRequest('/auth/logout', { method: 'POST' }, false);
    } finally {
      setAccessToken(null);
      setUser(null);
    }
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, logout }}>{children}</AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth inside AuthProvider');
  return ctx;
}
