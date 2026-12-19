import { createContext, useContext, useEffect, useState } from 'react';
import api from '../services/api';
import { connectSocket, disconnectSocket } from '../services/socket';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => localStorage.getItem('telecure_token'));
  const [user, setUser] = useState(() => {
    try {
      const raw = localStorage.getItem('telecure_user');
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  });
  const [loading, setLoading] = useState(Boolean(localStorage.getItem('telecure_token')));

  useEffect(() => {
    if (!token) {
      disconnectSocket();
      setLoading(false);
      return;
    }

    connectSocket(token);

    api
      .get('/auth/me')
      .then((res) => {
        setUser(res.data.user);
        localStorage.setItem('telecure_user', JSON.stringify(res.data.user));
      })
      .catch(() => {
        localStorage.removeItem('telecure_token');
        localStorage.removeItem('telecure_user');
        setToken(null);
        setUser(null);
        disconnectSocket();
      })
      .finally(() => setLoading(false));
  }, [token]);

  const login = async (email, password) => {
    const res = await api.post('/auth/login', { email, password });
    localStorage.setItem('telecure_token', res.data.token);
    localStorage.setItem('telecure_user', JSON.stringify(res.data.user));
    setToken(res.data.token);
    setUser(res.data.user);
    connectSocket(res.data.token);
    return res.data.user;
  };

  const loginWithGoogle = async (credential) => {
    const res = await api.post('/auth/google', { credential });
    if (res.data.user?.role !== 'patient') {
      throw new Error('Google Sign-In is only available for patient accounts.');
    }
    localStorage.setItem('telecure_token', res.data.token);
    localStorage.setItem('telecure_user', JSON.stringify(res.data.user));
    setToken(res.data.token);
    setUser(res.data.user);
    connectSocket(res.data.token);
    return res.data.user;
  };

  const register = async (payload) => {
    const res = await api.post('/auth/register', payload);
    localStorage.setItem('telecure_token', res.data.token);
    localStorage.setItem('telecure_user', JSON.stringify(res.data.user));
    setToken(res.data.token);
    setUser(res.data.user);
    connectSocket(res.data.token);
    return res.data.user;
  };

  const refreshUser = async () => {
    if (!token) return null;
    const res = await api.get('/auth/me');
    setUser(res.data.user);
    localStorage.setItem('telecure_user', JSON.stringify(res.data.user));
    return res.data.user;
  };

  const logout = () => {
    localStorage.removeItem('telecure_token');
    localStorage.removeItem('telecure_user');
    setToken(null);
    setUser(null);
    disconnectSocket();
  };

  return (
    <AuthContext.Provider
      value={{ token, user, setUser, loading, login, loginWithGoogle, register, logout, refreshUser }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
