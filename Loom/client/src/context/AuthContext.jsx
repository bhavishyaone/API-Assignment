import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import api from '../api/axios';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [workspaces, setWorkspaces] = useState([]);
  const [activeWorkspace, setActiveWorkspace] = useState(null);
  const [loading, setLoading] = useState(true);

  const fetchMe = useCallback(async () => {
    try {
      const { data } = await api.get('/auth/me');
      setUser(data.user);
      setWorkspaces(data.workspaces || []);
      if (data.workspaces?.length > 0 && !activeWorkspace) {
        setActiveWorkspace(data.workspaces[0]);
      }
    } catch {
      localStorage.removeItem('accessToken');
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, [activeWorkspace]);

  useEffect(() => {
    const token = localStorage.getItem('accessToken');
    if (token) {
      fetchMe();
    } else {
      setLoading(false);
    }
  }, []);

  const login = async (email, password) => {
    const { data } = await api.post('/auth/login', { email, password });
    localStorage.setItem('accessToken', data.token);
    setUser(data.user);
    setWorkspaces(data.workspaces || []);
    if (data.workspaces?.length > 0) {
      setActiveWorkspace(data.workspaces[0]);
    }
    return data;
  };

  const register = async (name, email, password) => {
    const { data } = await api.post('/auth/register', { name, email, password });
    localStorage.setItem('accessToken', data.token);
    setUser(data.user);
    const ws = { id: data.workspace.id, name: data.workspace.name, slug: data.workspace.slug, role: 'OWNER' };
    setWorkspaces([ws]);
    setActiveWorkspace(ws);
    return data;
  };

  const logout = () => {
    localStorage.removeItem('accessToken');
    setUser(null);
    setWorkspaces([]);
    setActiveWorkspace(null);
  };

  return (
    <AuthContext.Provider value={{
      user, workspaces, activeWorkspace, setActiveWorkspace,
      login, register, logout, loading, refetchMe: fetchMe,
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
};
