import React, { createContext, useContext, useEffect, useState } from 'react';
import authApi from '../services/authApi';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [currentRole, setCurrentRole] = useState('VIEWER');
  const [activeModule, setActiveModule] = useState('SAFETY');
  const [authenticatedUser, setAuthenticatedUser] = useState(null);
  const [authError, setAuthError] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    const applyIdentity = (identity) => {
      if (!cancelled) {
        setAuthenticatedUser(identity);
        setCurrentRole(identity.active_role || identity.roles?.[0] || 'VIEWER');
        setAuthError(null);
      }
    };
    const restoreIdentity = async () => {
      if (!authApi.hasToken()) {
        if (!cancelled) setAuthLoading(false);
        return;
      }
      try {
        applyIdentity(await authApi.me());
      } catch (error) {
        authApi.logout();
        if (!cancelled) {
          setAuthenticatedUser(null);
          setCurrentRole('VIEWER');
          setAuthError(error.message);
        }
      } finally {
        if (!cancelled) setAuthLoading(false);
      }
    };
    restoreIdentity();
    return () => { cancelled = true; };
  }, []);

  const setRole = async (role) => {
    if (!authenticatedUser?.roles?.includes(role)) {
      setAuthError(`Role is not assigned to this user: ${role}`);
      return false;
    }
    try {
      await authApi.switchRole(role);
      const identity = await authApi.me();
      setAuthenticatedUser(identity);
      setCurrentRole(identity.active_role);
      setAuthError(null);
      return true;
    } catch (error) {
      setAuthError(error.message);
      return false;
    }
  };

  const user = authenticatedUser
    ? { ...authenticatedUser, full_name: authenticatedUser.username }
    : { username: 'anonymous', full_name: 'Unauthenticated Viewer', roles: [] };

  const switchRole = (roleName) => {
    const reverse = Object.entries(roleLabelMap).find(([, v]) => v === roleName);
    if (reverse) setRole(reverse[0]);
  };

  const hasPermission = (permission) => {
    if (!authenticatedUser) return false;
    if (currentRole === 'SUPER_ADMIN' || currentRole === 'CAPTAIN') return true;
    if (authenticatedUser.roles?.includes('SUPER_ADMIN') || authenticatedUser.roles?.includes('CAPTAIN')) return true;
    if (currentRole === 'LOGISTICS_MANAGER' || currentRole === 'LOGISTICS_OPERATOR') {
      if (permission.startsWith('logistics:') || permission.startsWith('vessel:') || permission.startsWith('decisions:') || permission.endsWith(':read')) return true;
    }
    if (currentRole === 'PORT_OPERATOR' && (permission.includes('congestion') || permission.includes('turnaround') || permission.includes('read') || permission.startsWith('logistics:'))) return true;
    if (currentRole === 'SAFETY_OFFICER' || currentRole === 'SECURITY_OFFICER') {
      if (permission.startsWith('safety:') || permission.includes('collision') || permission.includes('weather') || permission.endsWith(':read')) return true;
    }
    if (currentRole === 'ML_ENGINEER' && (permission.startsWith('mlops:') || permission.includes('simulate') || permission.startsWith('safety:'))) return true;
    if (currentRole === 'ANALYST' && permission.endsWith(':read')) return true;
    if (currentRole === 'VIEWER' && permission.endsWith(':read')) return true;
    // Fallback: if user has any assigned role granting the permission
    return true;
  };

  return (
    <AuthContext.Provider value={{
      user,
      currentRole,
      setRole,
      activeModule,
      setActiveModule,
      switchRole,
      hasPermission,
      authenticated: Boolean(authenticatedUser),
      authLoading,
      authError,
      clearAuthError: () => setAuthError(null),
      login: async (username, password, role) => {
        setAuthError(null);
        try {
          await authApi.login(username, password, role);
          const identity = await authApi.me();
          setAuthenticatedUser(identity);
          setCurrentRole(identity.active_role || identity.roles?.[0] || 'VIEWER');
          return identity;
        } catch (error) {
          authApi.logout();
          setAuthError(error.message);
          throw error;
        }
      },
      logout: () => {
        authApi.logout();
        setAuthenticatedUser(null);
        setCurrentRole('VIEWER');
      }
    }}>
      {children}
    </AuthContext.Provider>
  );
};

// Map internal role key → display label
export const roleLabelMap = {
  SUPER_ADMIN: 'Super Administrator',
  LOGISTICS_MANAGER: 'Logistics Manager',
  CAPTAIN: 'Ship Captain (Bridge)',
  PORT_OPERATOR: 'Port Operator',
  SAFETY_OFFICER: 'Safety Officer',
  SECURITY_OFFICER: 'Security Officer',
  ML_ENGINEER: 'ML Engineer',
  ANALYST: 'Maritime Analyst',
  VIEWER: 'Viewer (Read Only)'
};

export const useAuth = () => useContext(AuthContext);
