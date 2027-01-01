import { createContext, useContext, useEffect, useState } from 'react';
import { api } from './api';
import { borrowSession } from './tabSession';

const Ctx = createContext(null);
export const useAuth = () => useContext(Ctx);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const restore = async () => {
      if (!sessionStorage.getItem('token') && !await borrowSession()) return;
      await api('/auth/me').then(setUser).catch(() => sessionStorage.removeItem('token'));
    };
    void restore().finally(() => setLoading(false));
  }, []);

  const login = async (username, password) => {
    const r = await api('/auth/login', { method: 'POST', body: { username, password } });
    sessionStorage.setItem('token', r.token);
    sessionStorage.removeItem('loggedOut');
    setUser(r.user);
  };

  const loginSso = async (username) => {
    const r = await api('/auth/sso-mock', { method: 'POST', body: { username } });
    sessionStorage.setItem('token', r.token);
    sessionStorage.removeItem('loggedOut');
    setUser(r.user);
  };

  const logout = async () => {
    try {
      await api('/auth/logout', { method: 'POST' });
    } finally {
      sessionStorage.removeItem('token');
      sessionStorage.setItem('loggedOut', '1');
      setUser(null);
    }
  };

  const changePassword = async (currentPassword, newPassword) => {
    const r = await api('/auth/password', { method: 'POST', body: { currentPassword, newPassword } });
    sessionStorage.setItem('token', r.token);
  };

  // Chỉ cần một trong các quyền.
  const can = (...permissions) => !!user && permissions.some((p) => user.permissions?.includes(p));

  return <Ctx.Provider value={{ user, loading, login, loginSso, logout, changePassword, can }}>{children}</Ctx.Provider>;
}
