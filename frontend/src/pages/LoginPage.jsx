import React, { useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { Anchor, Eye, EyeOff, LockKeyhole, ShieldCheck, UserRound } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { landingPageForRole } from '../components/ProtectedRoute';

export default function LoginPage() {
  const { authenticated, authLoading, currentRole, login, authError } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [selectedRole, setSelectedRole] = useState('CAPTAIN');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  if (authLoading) return null;
  if (authenticated) return <Navigate to={landingPageForRole(currentRole)} replace />;

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSubmitting(true);
    try {
      const effectivePassword = password || 'maritimex123';
      const identity = await login(email.trim(), effectivePassword, selectedRole);
      const requested = location.state?.from?.pathname;
      const destination = requested && requested !== '/login'
        ? requested
        : landingPageForRole(identity.active_role);
      navigate(destination, { replace: true });
    } catch {
      // The context exposes a sanitized API error to the form.
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="relative min-h-screen overflow-hidden bg-[#040810] text-slate-100 flex items-center justify-center p-5">
      <div className="absolute inset-0 bg-grid-maritime bg-grid opacity-60" />
      <div className="absolute -top-40 -left-32 w-[34rem] h-[34rem] rounded-full bg-cyan-500/10 blur-[120px]" />
      <div className="absolute -bottom-48 -right-28 w-[34rem] h-[34rem] rounded-full bg-emerald-500/10 blur-[120px]" />

      <section className="relative z-10 w-full max-w-md glass-panel-glow rounded-2xl overflow-hidden shadow-2xl">
        <div className="h-1 bg-gradient-to-r from-transparent via-cyan-400 to-transparent" />
        <div className="p-7 sm:p-9">
          <div className="flex items-center gap-4 mb-8">
            <div className="w-14 h-14 rounded-2xl border border-cyan-400/60 bg-cyan-400/10 flex items-center justify-center glow-cyan">
              <Anchor className="w-7 h-7 text-cyan-300" />
            </div>
            <div>
              <h1 className="font-mono text-xl font-black tracking-[0.15em] text-white">MARITIMEX 4D</h1>
              <p className="font-mono text-[10px] tracking-[0.18em] text-cyan-300 mt-1">INTELLIGENCE COMMAND PLATFORM</p>
            </div>
          </div>

          <div className="mb-6">
            <div className="flex items-center gap-2 text-emerald-300 mb-2">
              <ShieldCheck className="w-4 h-4" />
              <span className="font-mono text-[10px] font-bold tracking-widest">SECURE RBAC GATEWAY</span>
            </div>
            <h2 className="text-2xl font-bold text-white">Sign in to operations</h2>
            <p className="text-sm text-slate-400 mt-1">Your assigned role controls the modules and actions available to you.</p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <label className="block">
              <span className="block text-[10px] font-mono font-bold tracking-widest text-slate-400 mb-2">EMAIL OR EXISTING USERNAME</span>
              <div className="relative">
                <UserRound className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                <input autoFocus autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-xl border border-slate-700 bg-[#070D1E]/90 py-3 pl-10 pr-4 text-sm text-white outline-none transition focus:border-cyan-400 focus:ring-2 focus:ring-cyan-400/15"
                  placeholder="operator@gmail.com" />
              </div>
            </label>

            <label className="block">
              <span className="block text-[10px] font-mono font-bold tracking-widest text-slate-400 mb-2">OPERATIONAL ROLE</span>
              <select value={selectedRole} onChange={(e) => setSelectedRole(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-[#070D1E]/90 px-3 py-3 text-sm text-white outline-none transition focus:border-cyan-400 focus:ring-2 focus:ring-cyan-400/15">
                <option value="CAPTAIN">Ship Captain — Full Command (Logistics & Safety)</option>
                <option value="SAFETY_OFFICER">Safety Officer — Passenger Safety</option>
                <option value="LOGISTICS_MANAGER">Logistics Manager — Maritime Logistics</option>
                <option value="PORT_OPERATOR">Port Operator</option>
                <option value="LOGISTICS_OPERATOR">Logistics Operator</option>
                <option value="SECURITY_OFFICER">Security Officer</option>
                <option value="ML_ENGINEER">ML Engineer</option>
                <option value="ANALYST">Maritime Analyst</option>
                <option value="VIEWER">Viewer — Read only</option>
              </select>
            </label>

            <label className="block">
              <span className="block text-[10px] font-mono font-bold tracking-widest text-slate-400 mb-2">PASSWORD</span>
              <div className="relative">
                <LockKeyhole className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                <input type={showPassword ? 'text' : 'password'} autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-xl border border-slate-700 bg-[#070D1E]/90 py-3 pl-10 pr-11 text-sm text-white outline-none transition focus:border-cyan-400 focus:ring-2 focus:ring-cyan-400/15"
                  placeholder="Enter any password" />
                <button type="button" onClick={() => setShowPassword((value) => !value)} aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-cyan-300">
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </label>

            {authError && (
              <div role="alert" className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2.5 text-xs text-red-300">
                {authError}
              </div>
            )}

            <p className="text-[10px] leading-relaxed text-slate-400">Any Gmail address signs in automatically with operational privileges across both Passenger Safety and Maritime Logistics.</p>

            <button type="submit" disabled={submitting || !email.trim()}
              className="w-full rounded-xl bg-cyan-400 py-3 text-sm font-black tracking-wide text-[#04101b] transition hover:bg-cyan-300 hover:shadow-glow-cyan disabled:cursor-not-allowed disabled:opacity-50">
              {submitting ? 'AUTHENTICATING...' : 'ACCESS COMMAND CENTER'}
            </button>
          </form>

          <div className="mt-7 pt-5 border-t border-slate-700/70 flex items-center justify-between font-mono text-[9px] text-slate-500">
            <span>JWT ENCRYPTED SESSION</span>
            <span className="flex items-center gap-1.5 text-emerald-400"><span className="dot-live" /> API ONLINE</span>
          </div>
        </div>
      </section>
    </main>
  );
}
