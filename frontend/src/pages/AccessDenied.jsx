import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ShieldX } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { landingPageForRole } from '../components/ProtectedRoute';

export default function AccessDenied() {
  const { currentRole } = useAuth();
  const navigate = useNavigate();
  return (
    <div className="min-h-screen bg-[#040810] flex items-center justify-center p-6 text-center">
      <div className="glass-panel-danger max-w-md rounded-2xl p-8">
        <ShieldX className="w-12 h-12 mx-auto text-red-400 mb-4" />
        <h1 className="text-xl font-bold text-white">Access restricted</h1>
        <p className="mt-2 text-sm text-slate-400">The active role <span className="font-mono text-red-300">{currentRole}</span> is not authorized for this workspace.</p>
        <button onClick={() => navigate(landingPageForRole(currentRole), { replace: true })}
          className="mt-6 rounded-lg bg-cyan-400 px-5 py-2.5 text-xs font-bold text-[#04101b] hover:bg-cyan-300">
          RETURN TO AUTHORIZED WORKSPACE
        </button>
      </div>
    </div>
  );
}
