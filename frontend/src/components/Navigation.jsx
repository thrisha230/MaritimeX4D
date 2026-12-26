import React, { useState, useEffect } from 'react';
import { NavLink, useNavigate, useLocation } from 'react-router-dom';
import { useAuth, roleLabelMap } from '../context/AuthContext';
import VesselDetailsModal from '../logistics/components/delay/VesselDetailsModal';
import passengerSafetyApi from '../services/passengerSafetyApi';
import {
  Compass, Shield, AlertTriangle, LifeBuoy, Flame, Users,
  Clock, Navigation as NavIcon, Cpu, Sliders, Anchor,
  Route, Activity, FileText, CheckSquare,
  Settings, UserCheck, PlayCircle, Video, UserX, Eye, Zap,
  Sparkles, ShieldCheck, LayoutGrid, Database, Lock, LogOut
} from 'lucide-react';

export default function Navigation() {
  const { currentRole, setRole, activeModule, setActiveModule, user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [utcTime, setUtcTime] = useState('');
  const [alertCount, setAlertCount] = useState(0);
  const [safetyStats, setSafetyStats] = useState(null);
  const [isVesselModalOpen, setIsVesselModalOpen] = useState(false);

  // Live UTC clock
  useEffect(() => {
    const id = setInterval(() => {
      setUtcTime(new Date().toLocaleTimeString('en-US', { hour12: false, timeZone: 'UTC' }) + ' UTC');
    }, 1000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (!location.pathname.startsWith('/safety')) return undefined;
    let active = true;
    const controller = new AbortController();
    const refresh = () => passengerSafetyApi.commandCenter(controller.signal).then(payload => {
      if (!active) return;
      setSafetyStats(payload.stats);
      setAlertCount(payload.stats.active_alerts || 0);
    }).catch(() => {});
    refresh();
    const timer = setInterval(refresh, 30000);
    return () => { active = false; clearInterval(timer); controller.abort(); };
  }, [location.pathname]);

  const handleRoleChange = async (e) => {
    const newRole = e.target.value;
    const changed = await setRole(newRole);
    if (!changed) return;
    if (['LOGISTICS_MANAGER', 'PORT_OPERATOR', 'ANALYST'].includes(newRole)) {
      setActiveModule('LOGISTICS');
      if (location.pathname.startsWith('/safety')) navigate('/logistics/command');
    } else if (['SAFETY_OFFICER', 'SECURITY_OFFICER', 'CAPTAIN'].includes(newRole)) {
      setActiveModule('SAFETY');
      if (location.pathname.startsWith('/logistics')) navigate('/safety/command');
    }
  };

  const isLogisticsAllowed = true;
  const isSafetyAllowed    = true;

  // Keep the visible navigation module aligned with direct URLs, refreshes,
  // browser history, and links opened outside the sidebar.
  useEffect(() => {
    if (location.pathname.startsWith('/logistics') && activeModule !== 'LOGISTICS') {
      setActiveModule('LOGISTICS');
    } else if (location.pathname.startsWith('/safety') && activeModule !== 'SAFETY') {
      setActiveModule('SAFETY');
    }
  }, [activeModule, location.pathname, setActiveModule]);

  const allLogisticsLinks = [
    { to: '/logistics/command',       label: 'Command Center',         icon: Compass },
    { to: '/logistics/eta',           label: 'ETA Prediction',         icon: Clock },
    { to: '/logistics/delay',         label: 'Delay Analysis',         icon: AlertTriangle },
    { to: '/logistics/congestion',    label: 'Port Congestion',        icon: Anchor },
    { to: '/logistics/collision',     label: 'Collision Risk',         icon: NavIcon },
    { to: '/logistics/weather',       label: 'Weather Risk',           icon: Sliders },
    { to: '/logistics/routes',        label: 'Route Optimization',     icon: Route },
    { to: '/logistics/decisions',     label: 'Decision Center',       icon: CheckSquare },
  ];

  const allSafetyLinks = [
    { to: '/safety/command',      label: 'Safety Command Center',   icon: Shield },
    { to: '/safety/lifejacket',   label: 'Life-Jacket Compliance',  icon: LifeBuoy },
    { to: '/safety/fire',         label: 'Fire & Smoke Detection',  icon: Flame },
    { to: '/safety/evacuation',   label: 'Evacuation Routes',       icon: Route },
    { to: '/safety/incidents',    label: 'Incident History',        icon: FileText },
  ];

  const filteredLogisticsLinks = allLogisticsLinks;
  const filteredSafetyLinks    = allSafetyLinks;

  const routeModule = location.pathname.startsWith('/logistics')
    ? 'LOGISTICS'
    : location.pathname.startsWith('/safety')
      ? 'SAFETY'
      : activeModule;
  const isLogistics = routeModule === 'LOGISTICS';

  return (
    <div className="w-64 border-r border-maritime-border flex flex-col h-screen shrink-0 bg-maritime-dark font-sans select-none">
      
      {/* ── Brand Header ── */}
      <div className="p-3.5 border-b border-maritime-border flex items-center gap-3 bg-gradient-to-b from-cyan-950/20 to-transparent">
        <div className="w-9 h-9 rounded-xl border-2 border-maritime-accent flex items-center justify-center text-maritime-accent text-lg glow-cyan bg-cyan-950/30">
          ⚓
        </div>
        <div>
          <h1 className="font-bold text-xs text-white tracking-widest font-mono text-glow-cyan">MARITIMEX 4D</h1>
          <span className="text-[9px] text-maritime-accent font-mono block tracking-wider">
            {isLogistics ? 'LOGISTICS INTELLIGENCE' : 'PASSENGER SAFETY AI'}
          </span>
        </div>
      </div>

      {/* ── Live Clock + Alert Counter ── */}
      <div className="px-3 py-2 border-b border-maritime-border flex items-center justify-between bg-maritime-darker/60 font-mono">
        <div className="flex items-center gap-1.5 text-[9px] text-slate-400">
          <Clock className="w-3 h-3 text-maritime-accent" />
          <span className="text-maritime-accent font-bold">{utcTime}</span>
        </div>
        <div className="flex items-center gap-1.5 px-2 py-0.5 bg-red-950/60 border border-red-500/30 rounded text-[9px] text-red-400 font-bold">
          <span className="dot-danger w-1.5 h-1.5" />
          {alertCount} ALERTS
        </div>
      </div>

      {/* ── Role Switcher (RBAC) ── */}
      <div className="p-3 border-b border-maritime-border font-mono">
        <div className="flex items-center justify-between text-[9px] text-slate-400 mb-1.5">
          <span className="flex items-center gap-1"><UserCheck className="w-3 h-3 text-maritime-accent" /> ACTIVE ROLE:</span>
          <span className="px-1.5 py-0.2 rounded bg-cyan-950 text-maritime-accent font-bold border border-maritime-accent/30 text-[8px]">
            RBAC
          </span>
        </div>
        <select
          value={currentRole}
          onChange={handleRoleChange}
          className="w-full bg-maritime-card border border-maritime-border text-white text-[11px] font-mono rounded-lg px-2 py-1.5 focus:outline-none focus:border-maritime-accent cursor-pointer transition-colors"
        >
          {Object.entries(roleLabelMap)
            .filter(([role]) => user.roles?.includes(role))
            .map(([role, label]) => <option key={role} value={role}>{label}</option>)}
        </select>
        <button
          type="button"
          onClick={logout}
          className="mt-2 flex w-full items-center justify-center gap-2 rounded-lg border border-red-500/40 bg-red-950/30 px-2 py-1.5 text-[10px] font-bold text-red-300 transition-colors hover:border-red-400 hover:bg-red-500/15 hover:text-red-200"
        >
          <LogOut className="h-3.5 w-3.5" /> LOGOUT
        </button>
      </div>

      {/* ── Module Switcher ── */}
      <div className="p-2.5 border-b border-maritime-border">
        <div className="grid grid-cols-2 gap-1 p-1 bg-maritime-darker rounded-xl border border-maritime-border font-mono">
          {isLogisticsAllowed && (
            <button
              onClick={() => { setActiveModule('LOGISTICS'); navigate('/logistics/command'); }}
              className={`py-1.5 px-1 rounded-lg text-[10px] font-bold transition-all flex items-center justify-center gap-1.5 ${
                isLogistics
                  ? 'bg-maritime-accent text-maritime-dark shadow-md glow-cyan'
                  : 'text-slate-400 hover:text-white hover:bg-maritime-card'
              }`}
            >
              <Compass className="w-3.5 h-3.5" /> LOGISTICS
            </button>
          )}
          {isSafetyAllowed && (
            <button
              onClick={() => { setActiveModule('SAFETY'); navigate('/safety/command'); }}
              className={`py-1.5 px-1 rounded-lg text-[10px] font-bold transition-all flex items-center justify-center gap-1.5 ${
                !isLogistics
                  ? 'bg-emerald-400 text-maritime-dark shadow-md glow-emerald'
                  : 'text-slate-400 hover:text-white hover:bg-maritime-card'
              }`}
            >
              <Shield className="w-3.5 h-3.5" /> SAFETY
            </button>
          )}
        </div>
      </div>

      {/* ── Nav Links ── */}
      <div className="flex-1 overflow-y-auto p-2 space-y-0.5 custom-scrollbar font-mono text-xs">
        <div className="text-[9px] font-bold text-slate-500 px-3 py-1 uppercase tracking-wider">
          {isLogistics ? '⚓ Logistics Command Center' : '🛡️ Safety Operations'}
        </div>

        {isLogistics && filteredLogisticsLinks.map((link) => {
          const Icon = link.icon;
          const isActive = location.pathname === link.to;
          const isDelayPage = link.to === '/logistics/delay';

          return (
            <NavLink
              key={link.to}
              to={link.to}
              className={`flex items-center justify-between px-3 py-2 rounded-lg text-[11px] transition-all ${
                isActive
                  ? (isDelayPage
                      ? 'bg-red-950/90 text-white font-black border border-red-500/80 shadow-[0_0_15px_rgba(239,68,68,0.5)]'
                      : 'bg-maritime-accent text-maritime-dark font-bold shadow-md glow-cyan')
                  : 'text-slate-300 hover:text-white hover:bg-maritime-card'
              }`}
            >
              <div className="flex items-center gap-2.5 truncate">
                <Icon className={`w-3.5 h-3.5 shrink-0 ${isDelayPage ? 'text-[#EF4444]' : ''}`} />
                <span className="truncate">{link.label}</span>
              </div>
              {isDelayPage && (
                <span className="px-1.5 py-0.2 rounded bg-red-500/20 text-[#EF4444] border border-red-500/40 text-[8px] font-black animate-pulse shrink-0">
                  +2h 30m
                </span>
              )}
            </NavLink>
          );
        })}

        {!isLogistics && filteredSafetyLinks.map((link) => {
          const Icon = link.icon;
          const isActive = location.pathname === link.to;
          return (
            <NavLink
              key={link.to}
              to={link.to}
              className={`flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-[11px] transition-all ${
                isActive
                  ? 'bg-emerald-400 text-maritime-dark font-bold shadow-md glow-emerald'
                  : 'text-slate-300 hover:text-white hover:bg-maritime-card'
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{link.label}</span>
            </NavLink>
          );
        })}

        {/* Admin Section */}
        <div className="text-[9px] font-bold text-slate-500 px-3 pt-2.5 pb-0.5 uppercase tracking-wider">
          🛡️ Admin & Audit
        </div>
        {currentRole === 'SUPER_ADMIN' && (
          <NavLink
            to="/admin/audit"
            className={`flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-[11px] transition-all ${
              location.pathname === '/admin/audit'
                ? 'bg-maritime-accent text-maritime-dark font-bold'
                : 'text-slate-300 hover:text-white hover:bg-maritime-card'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">Audit Trail & RBAC</span>
          </NavLink>
        )}
      </div>

      {/* ── Vessel Quick Details Card (matching reference image) ── */}
      {isLogistics ? (
        <div className="p-3 border-t border-maritime-border bg-[#0B132B]/90 font-mono text-slate-300 shrink-0">
          <div className="p-2.5 rounded-xl bg-[#070D1E] border border-[#1E293B] space-y-2 shadow-inner">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <span className="text-cyan-400 text-xs">✦</span>
                <span className="text-xs font-black text-white tracking-wider">MSC LONDON</span>
              </div>
            </div>

            {/* Container Ship Isometric Graphic */}
            <div className="relative w-full h-12 flex flex-col items-end justify-center my-0.5 bg-[#050914] rounded-lg border border-[#1E293B]/60 px-2 overflow-hidden">
              <svg viewBox="0 0 160 38" className="w-full h-full max-w-[140px]">
                {/* Hull */}
                <path d="M 10 26 L 140 26 L 152 16 L 140 16 L 18 16 Z" fill="#0B132B" stroke="#00F0FF" strokeWidth="1.2" />
                <path d="M 18 16 L 140 16 L 132 10 L 26 10 Z" fill="#1E293B" />
                {/* Containers Stacked */}
                <rect x="32" y="5" width="11" height="5" fill="#EF4444" rx="0.5" />
                <rect x="44" y="5" width="11" height="5" fill="#38BDF8" rx="0.5" />
                <rect x="56" y="5" width="11" height="5" fill="#F59E0B" rx="0.5" />
                <rect x="68" y="5" width="11" height="5" fill="#10B981" rx="0.5" />
                <rect x="80" y="5" width="11" height="5" fill="#00F0FF" rx="0.5" />
                <rect x="92" y="5" width="11" height="5" fill="#EF4444" rx="0.5" />
                <rect x="38" y="0.5" width="11" height="4.5" fill="#38BDF8" rx="0.5" />
                <rect x="50" y="0.5" width="11" height="4.5" fill="#F59E0B" rx="0.5" />
                <rect x="62" y="0.5" width="11" height="4.5" fill="#10B981" rx="0.5" />
                <rect x="74" y="0.5" width="11" height="4.5" fill="#00F0FF" rx="0.5" />
                <rect x="86" y="0.5" width="11" height="4.5" fill="#EF4444" rx="0.5" />
                {/* Superstructure Bridge */}
                <rect x="108" y="1.5" width="10" height="9" fill="#F8FAFC" stroke="#94A3B8" strokeWidth="0.5" rx="1" />
                <line x1="110" y1="4.5" x2="116" y2="4.5" stroke="#00F0FF" strokeWidth="0.8" />
                <rect x="112" y="0" width="2" height="1.5" fill="#EF4444" />
              </svg>
              <span className="text-[8px] text-slate-400 font-bold -mt-1">Container Ship</span>
            </div>

            {/* Key Specs */}
            <div className="space-y-0.5 text-[9px]">
              <div className="flex justify-between">
                <span className="text-slate-400">MMSI</span>
                <span className="font-bold text-white">235059000</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">IMO</span>
                <span className="font-bold text-white">9833297</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Length</span>
                <span className="font-bold text-white">399.9 m</span>
              </div>
              <div className="flex justify-between items-center pt-0.5">
                <span className="text-slate-400">AIS Status</span>
                <span className="text-emerald-400 font-bold flex items-center gap-1 text-[9px]">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" /> LIVE
                </span>
              </div>
            </div>

            <button
              onClick={() => setIsVesselModalOpen(true)}
              className="w-full py-1.5 mt-1 rounded-lg bg-transparent hover:bg-cyan-500/15 border border-cyan-500/50 hover:border-[#00F0FF] text-[#00F0FF] text-[10px] font-black uppercase tracking-wider transition-all"
            >
              VIEW DETAILS
            </button>
          </div>
        </div>
      ) : (
        <div className="p-3 border-t border-maritime-border bg-[#0B132B]/90 font-mono text-slate-300 shrink-0">
          <div className="p-2.5 rounded-xl bg-[#070D1E] border border-[#1E293B] space-y-2 shadow-inner">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <span className="text-emerald-400 text-xs">✦</span>
                <span className="text-xs font-black text-white tracking-wider">SAFETY OPERATIONS</span>
              </div>
              <span className="px-1.5 py-0.2 rounded bg-emerald-950 text-emerald-400 text-[8px] font-bold border border-emerald-500/30">
                DATABASE
              </span>
            </div>

            <div className="space-y-0.5 text-[9px]">
              <div className="flex justify-between">
                <span className="text-slate-400">Videos</span>
                <span className="font-bold text-white">{safetyStats?.total_videos ?? '—'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Processing</span>
                <span className="font-bold text-amber-300">{safetyStats?.pending_jobs ?? '—'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Active Alerts</span>
                <span className="font-bold text-red-400">{safetyStats?.active_alerts ?? '—'}</span>
              </div>
              <div className="flex justify-between items-center pt-0.5">
                <span className="text-slate-400">Compliance</span>
                <span className="text-emerald-400 font-bold text-[9px]">
                  {safetyStats?.compliance_pct == null ? 'NO DATA' : `${safetyStats.compliance_pct}%`}
                </span>
              </div>
            </div>

            <button
              onClick={() => navigate('/safety/lifejacket')}
              className="w-full py-1.5 mt-1 rounded-lg bg-emerald-500/15 border border-emerald-500/50 hover:border-emerald-400 text-emerald-300 text-[10px] font-black uppercase tracking-wider transition-all"
            >
              PROCESS JACKET VIDEO
            </button>
          </div>
        </div>
      )}

      {/* Vessel Details Modal */}
      <VesselDetailsModal
        isOpen={isVesselModalOpen}
        onClose={() => setIsVesselModalOpen(false)}
      />
    </div>
  );
}
