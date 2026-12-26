import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useMaritime } from '../context/MaritimeContext';
import { hasValidVesselPosition } from '../utils/maritimeGeo';
import { NavLink, useLocation } from 'react-router-dom';
import {
  Compass, Shield, AlertTriangle, Clock, CloudSun,
  ChevronDown, LayoutGrid, Maximize2, ShieldCheck, User,
  Wind, Waves, Bell, Settings, LogOut
} from 'lucide-react';

export default function MasterTopBar({ currentVesselsCount }) {
  const { currentRole, setRole, user, logout } = useAuth();
  const { vessels = [] } = useMaritime();
  const location = useLocation();
  const isSafetyPage = location.pathname.startsWith('/safety');
  const isPortCongestionPage = location.pathname === '/logistics/congestion';
  const isDelayPage = location.pathname === '/logistics/delay' || location.pathname === '/logistics/congestion';
  const [utcTime, setUtcTime] = useState('2025-05-09 12:45:36');
  const [isRoleDropdownOpen, setIsRoleDropdownOpen] = useState(false);
  const positionedVessels = vessels.filter(hasValidVesselPosition);
  const activeVesselsCount = currentVesselsCount ?? positionedVessels.length;
  const movingVesselsCount = positionedVessels.filter(vessel => Number(vessel.speed ?? vessel.sog_knots ?? 0) > 0.1).length;
  const delayedVesselsCount = positionedVessels.filter(vessel => String(vessel.etaDeviation || '').trim().startsWith('+')).length;
  const atRiskVesselsCount = positionedVessels.filter(vessel => ['CRITICAL', 'HIGH'].includes(String(vessel.riskStatus || '').toUpperCase())).length;

  useEffect(() => {
    const timer = setInterval(() => {
      const now = new Date();
      const datePart = now.toISOString().slice(0, 10);
      const timePart = now.toTimeString().slice(0, 8);
      setUtcTime(`${datePart} ${timePart}`);
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const roleCatalog = [
    { id: 'SUPER_ADMIN', label: 'Super Admin' },
    { id: 'LOGISTICS_MANAGER', label: 'Logistics Manager' },
    { id: 'CAPTAIN', label: 'Ship Captain' },
    { id: 'PORT_OPERATOR', label: 'Port Operator' },
    { id: 'SAFETY_OFFICER', label: 'Safety Officer' },
    { id: 'SECURITY_OFFICER', label: 'Security Officer' },
    { id: 'ML_ENGINEER', label: 'ML Engineer' },
    { id: 'ANALYST', label: 'Analyst' },
    { id: 'VIEWER', label: 'Viewer' }
  ];
  const roles = roleCatalog.filter(role => user.roles?.includes(role.id));

  const currentRoleObj = roleCatalog.find(r => r.id === currentRole) || { label: currentRole };

  // The congestion workspace owns the full reference-style maritime header.
  // Keeping the universal bar here would render two competing header rows.
  if (isPortCongestionPage) return null;

  return (
    <header className="w-full bg-[#070D1E] border-b border-[#1E293B] px-4 py-2 flex flex-wrap items-center justify-between gap-3 text-xs font-mono select-none z-30 shadow-xl">
      {/* Left Title & System Badge */}
      <div className="flex items-center gap-3 shrink-0">
        <div className="flex flex-col">
          <span className="text-[13px] font-extrabold tracking-wider text-white uppercase leading-none font-sans">
            MARITIME AI
          </span>
          <span className="text-[9px] font-bold text-[#00F0FF] tracking-widest uppercase leading-tight">
            {isSafetyPage ? 'PASSENGER SAFETY AI' : 'LOGISTICS INTELLIGENCE'}
          </span>
        </div>
      </div>

      {/* Center: If on Delay Analysis page, render exact telemetry from reference image */}
      {isDelayPage ? (
        <div className="flex items-center gap-4 text-xs font-mono text-slate-300 shrink-0">
          {/* Live AIS Pill */}
          <div className="flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-950/90 border border-emerald-500/50 text-emerald-400 font-bold text-[10px]">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
            <span>LIVE AIS</span>
          </div>

          {/* UTC Timestamp */}
          <div className="flex items-center gap-1.5">
            <span className="text-slate-400">UTC</span>
            <span className="text-white font-bold">{utcTime}</span>
          </div>

          {/* Temperature */}
          <div className="flex items-center gap-1.5">
            <CloudSun className="w-3.5 h-3.5 text-cyan-400" />
            <span className="text-white font-bold">21°C</span>
          </div>

          {/* Wind */}
          <div className="flex items-center gap-1.5">
            <Wind className="w-3.5 h-3.5 text-slate-300" />
            <span className="text-white font-bold">Wind 28 kn</span>
          </div>

          {/* Waves */}
          <div className="flex items-center gap-1.5">
            <Waves className="w-3.5 h-3.5 text-blue-400" />
            <span className="text-white font-bold">Waves 4.5 m</span>
          </div>
        </div>
      ) : isSafetyPage ? (
        <div className="flex items-center gap-2 rounded border border-emerald-500/30 bg-emerald-950/20 px-3 py-1 text-[10px] font-bold text-emerald-300">
          <ShieldCheck className="h-3.5 w-3.5" /> PERSISTED SAFETY OPERATIONS
        </div>
      ) : (
        /* Center 6 KPI Metrics Boxes for Master Overview */
        <div className="flex items-center gap-1.5 overflow-x-auto custom-scrollbar shrink-0 py-0.5">
          {/* 1. Active Vessels */}
          <div className="bg-[#0B132B] border border-[#1E293B] rounded px-2.5 py-1 text-center min-w-[76px] hover:border-cyan-500/30 transition-colors">
            <span className="text-[8px] text-[#64748B] block uppercase tracking-wider font-semibold">ACTIVE VESSELS</span>
            <span className="text-[13px] font-bold text-white leading-tight">{activeVesselsCount}</span>
          </div>

          {/* 2. Moving */}
          <div className="bg-[#0B132B] border border-[#1E293B] rounded px-2.5 py-1 text-center min-w-[64px] hover:border-cyan-500/30 transition-colors">
            <span className="text-[8px] text-[#64748B] block uppercase tracking-wider font-semibold">MOVING</span>
            <span className="text-[13px] font-bold text-[#38BDF8] leading-tight">{movingVesselsCount}</span>
          </div>

          {/* 3. Delayed */}
          <div className="bg-[#0B132B] border border-[#1E293B] rounded px-2.5 py-1 text-center min-w-[64px] hover:border-amber-500/30 transition-colors">
            <span className="text-[8px] text-[#64748B] block uppercase tracking-wider font-semibold">DELAYED</span>
            <span className="text-[13px] font-bold text-[#F59E0B] leading-tight">{delayedVesselsCount}</span>
          </div>

          {/* 4. At Risk */}
          <div className="bg-[#0B132B] border border-[#1E293B] rounded px-2.5 py-1 text-center min-w-[64px] hover:border-red-500/30 transition-colors">
            <span className="text-[8px] text-[#64748B] block uppercase tracking-wider font-semibold">AT RISK</span>
            <span className="text-[13px] font-bold text-[#F43F5E] leading-tight">{atRiskVesselsCount}</span>
          </div>

          {/* 5. Port Congestion */}
          <div className="bg-[#0B132B] border border-[#1E293B] rounded px-2.5 py-1 text-center min-w-[90px] hover:border-red-500/30 transition-colors">
            <span className="text-[8px] text-[#64748B] block uppercase tracking-wider font-semibold">PORT CONGESTION</span>
            <span className="text-[13px] font-bold text-[#EF4444] leading-tight">High</span>
          </div>

          {/* 6. Weather Alerts */}
          <div className="bg-[#0B132B] border border-[#1E293B] rounded px-2.5 py-1 text-center min-w-[82px] hover:border-purple-500/30 transition-colors">
            <span className="text-[8px] text-[#64748B] block uppercase tracking-wider font-semibold">WEATHER ALERTS</span>
            <span className="text-[13px] font-bold text-[#A855F7] leading-tight">3</span>
          </div>
        </div>
      )}

      {/* Right Toolbar */}
      <div className="flex items-center gap-3 shrink-0">
        {isDelayPage ? (
          <>
            {/* Notification Bell with Red Badge 7 */}
            <div className="relative p-1.5 rounded-lg bg-[#0B132B] border border-[#1E293B] text-slate-300 hover:text-white cursor-pointer transition-colors">
              <Bell className="w-3.5 h-3.5" />
              <span className="absolute -top-1 -right-1 w-3.5 h-3.5 rounded-full bg-red-600 text-white text-[8px] font-black flex items-center justify-center">
                7
              </span>
            </div>

            {/* Profile Avatar & Logistics Manager */}
            <div className="flex items-center gap-2 bg-[#0B132B] border border-[#1E293B] px-2.5 py-1 rounded cursor-pointer hover:border-slate-600 transition-colors">
              <div className="w-5 h-5 rounded-full bg-cyan-600/30 border border-cyan-400 flex items-center justify-center text-[10px] text-cyan-300 font-bold">
                👤
              </div>
              <span className="text-white font-bold text-[11px]">Logistics Manager</span>
              <ChevronDown className="w-3 h-3 text-slate-400" />
            </div>

            {/* Settings Gear */}
            <div className="p-1.5 rounded-lg bg-[#0B132B] border border-[#1E293B] text-slate-400 hover:text-white cursor-pointer transition-colors">
              <Settings className="w-3.5 h-3.5" />
            </div>
          </>
        ) : (
          <>
            {/* Master 13-Panel View Toggle */}
            {!isSafetyPage && <NavLink
              to="/logistics/master-overview"
              className={({ isActive }) =>
                `flex items-center gap-1.5 px-2.5 py-1 rounded border text-[10px] font-bold transition-all ${
                  isActive
                    ? 'bg-cyan-500/20 text-[#00F0FF] border-[#00F0FF] shadow-[0_0_12px_rgba(0,240,255,0.3)]'
                    : 'bg-[#0B132B] text-slate-300 border-[#1E293B] hover:border-cyan-500/50 hover:text-white'
                }`
              }
              title="Switch to 13-Panel Master Overview Grid (exact match to master screenshot)"
            >
              <LayoutGrid className="w-3.5 h-3.5 text-[#00F0FF]" />
              <span>MASTER 13-PANEL VIEW</span>
            </NavLink>}

            {/* Live Indicator */}
            <div className="flex items-center gap-1.5 bg-[#0B132B] border border-[#1E293B] px-2 py-1 rounded">
              <span className="w-2 h-2 rounded-full bg-[#10B981] animate-pulse" />
              <span className="text-[10px] font-bold text-[#10B981] tracking-wider">LIVE</span>
            </div>

            {/* UTC Timestamp */}
            <div className="bg-[#0B132B] border border-[#1E293B] px-2.5 py-1 rounded text-slate-300 text-[11px]">
              <span className="text-slate-400">UTC </span>
              <span className="text-white font-bold">{utcTime}</span>
            </div>

            {/* Weather */}
            <div className="flex items-center gap-1.5 bg-[#0B132B] border border-[#1E293B] px-2.5 py-1 rounded text-slate-300 text-[11px]">
              <CloudSun className="w-3.5 h-3.5 text-[#38BDF8]" />
              <span className="font-bold text-white">21°C</span>
            </div>

            {/* Role Selector Dropdown */}
            <div className="relative">
              <button
                onClick={() => setIsRoleDropdownOpen(prev => !prev)}
                className="flex items-center gap-2 bg-[#0B132B] hover:bg-[#1E293B] border border-[#1E293B] hover:border-[#38BDF8]/50 px-2.5 py-1 rounded transition-colors text-[11px]"
              >
                <div className="w-4 h-4 rounded-full bg-cyan-500/20 border border-cyan-400 flex items-center justify-center text-[9px] text-[#00F0FF] font-bold">
                  👤
                </div>
                <span className="text-white font-bold">{currentRoleObj.label}</span>
                <ChevronDown className={`w-3 h-3 text-slate-400 transition-transform ${isRoleDropdownOpen ? 'rotate-180' : ''}`} />
              </button>
            </div>
          </>
        )}

          {isRoleDropdownOpen && (
            <div className="absolute right-0 top-full mt-1 w-48 bg-[#0B132B] border border-[#1E293B] rounded-lg shadow-2xl p-1 z-50 animate-scale-in">
              <div className="px-2 py-1 text-[9px] text-slate-400 uppercase tracking-wider border-b border-[#1E293B] mb-1 font-bold">
                Switch RBAC Role
              </div>
              {roles.map(r => (
                <button
                  key={r.id}
                  onClick={async () => {
                    if (await setRole(r.id)) setIsRoleDropdownOpen(false);
                  }}
                  className={`w-full text-left px-2.5 py-1.5 rounded text-[11px] font-bold flex items-center justify-between transition-colors ${
                    currentRole === r.id
                      ? 'bg-[#00F0FF]/15 text-[#00F0FF]'
                      : 'text-slate-300 hover:bg-[#1E293B] hover:text-white'
                  }`}
                >
                  <span>{r.label}</span>
                  {currentRole === r.id && <span className="text-[10px]">✓</span>}
                </button>
              ))}
              <div className="border-t border-[#1E293B] mt-1 pt-1">
                <button
                  onClick={logout}
                  className="w-full px-2.5 py-1.5 rounded text-[11px] font-bold flex items-center gap-2 text-red-300 hover:bg-red-500/10 transition-colors"
                >
                  <LogOut className="w-3.5 h-3.5" /> Sign out
                </button>
              </div>
            </div>
          )}
        </div>
      </header>
    );
  }
