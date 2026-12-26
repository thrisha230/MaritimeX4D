import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export const LOGISTICS_ROLES = [
  'SUPER_ADMIN', 'LOGISTICS_MANAGER', 'LOGISTICS_OPERATOR', 'CAPTAIN',
  'PORT_OPERATOR', 'ANALYST', 'VIEWER', 'SAFETY_OFFICER', 'SECURITY_OFFICER', 'ML_ENGINEER'
];
export const SAFETY_ROLES = [
  'SUPER_ADMIN', 'SAFETY_OFFICER', 'CAPTAIN', 'SECURITY_OFFICER',
  'VIEWER', 'ML_ENGINEER', 'LOGISTICS_MANAGER', 'LOGISTICS_OPERATOR', 'PORT_OPERATOR', 'ANALYST'
];
export const ADMIN_ROLES = ['SUPER_ADMIN', 'CAPTAIN', 'LOGISTICS_MANAGER'];

export function landingPageForRole(role) {
  if (role === 'SAFETY_OFFICER' || role === 'SECURITY_OFFICER') return '/safety/command';
  return '/safety/command';
}

function SessionLoading() {
  return (
    <div className="min-h-screen bg-[#040810] flex items-center justify-center text-slate-200">
      <div className="font-mono text-center">
        <div className="w-12 h-12 mx-auto mb-4 rounded-full border-2 border-cyan-400/20 border-t-cyan-400 animate-spin" />
        <p className="text-xs tracking-[0.25em] text-cyan-300">VERIFYING SECURE SESSION</p>
      </div>
    </div>
  );
}

export default function ProtectedRoute({ children, roles }) {
  const { authenticated, authLoading, currentRole, user } = useAuth();
  const location = useLocation();

  if (authLoading) return <SessionLoading />;
  if (!authenticated) return <Navigate to="/login" replace state={{ from: location }} />;
  const isAllowed = !roles || roles.includes(currentRole) || user?.roles?.some(r => roles.includes(r));
  if (!isAllowed) {
    return <Navigate to="/access-denied" replace state={{ from: location.pathname }} />;
  }
  return children;
}
