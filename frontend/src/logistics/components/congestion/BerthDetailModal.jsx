import React, { useState } from 'react';
import {
  X, Anchor, Clock, Box, ShieldCheck, Activity,
  AlertTriangle, Navigation, ArrowUpRight, Crosshair,
  CheckCircle2, Calendar, Eye
} from 'lucide-react';

export default function BerthDetailModal({
  berth,
  onClose,
  onFocusBerth,
  onOpenSimulation,
  isAllocated = false,
  allocatedVessel = null,
  onAllocateVessel,
  onDeallocate
}) {
  const [activeTab, setActiveTab] = useState('DETAILS'); // 'DETAILS' | 'SCHEDULE' | 'VESSEL'

  if (!berth) return null;

  const berthLabel = berth.berthLabel || (berth.id ? `BERTH ${berth.id.replace('B10', '0')}` : 'BERTH 03');
  const status = (berth.status || 'CONGESTED').toUpperCase();
  const vesselName = (berth.vessel && berth.vessel !== '--' && berth.vessel !== '—') ? berth.vessel : 'OOCL HONG KONG';
  const eta = berth.eta && berth.eta !== '—' ? (berth.eta.includes('UTC') ? berth.eta : `${berth.eta} UTC`) : '16:20 UTC';
  const expectedBerthing = berth.expectedBerthing || '18:10 UTC';
  const waitingTime = berth.waitingTime || '1h 50m';
  const occupancy = berth.occupancy || (berth.teuOccupancy ? `${berth.teuOccupancy}%` : '92%');
  const expectedRelease = berth.expectedRelease || '22:30 UTC';

  const statusColor = status === 'AVAILABLE' ? '#10B981' : status === 'CONGESTED' ? '#F97316' : status === 'MAINTENANCE' ? '#38BDF8' : '#EF4444';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-md animate-fadeIn select-none">
      <div className="bg-[#070D1E] border-2 border-cyan-500/50 rounded-2xl max-w-md w-full p-5 shadow-[0_0_50px_rgba(0,240,255,0.35)] text-slate-100 flex flex-col gap-4 relative">
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-1.5 rounded-lg bg-slate-800/80 hover:bg-slate-700 text-slate-400 hover:text-white transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        {/* ── Top Header (Section 13) ── */}
        <div className="flex items-center gap-3 border-b border-slate-800 pb-3">
          <div
            className="w-3.5 h-3.5 rounded-full flex-shrink-0 animate-pulse shadow-[0_0_12px]"
            style={{ backgroundColor: statusColor, boxShadow: `0 0 12px ${statusColor}` }}
          />
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xl font-black font-mono tracking-wider text-white">
                {berthLabel}
              </span>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded font-bold uppercase" style={{ backgroundColor: `${statusColor}22`, color: statusColor, border: `1px solid ${statusColor}66` }}>
                {status}
              </span>
            </div>
            <div className="text-[11px] font-mono text-slate-400 mt-0.5 flex items-center gap-2">
              <span>UN/LOCODE: LKCMB</span>
              <span>•</span>
              <span className="text-cyan-400">CICT Super Post-Panamax Quay</span>
            </div>
          </div>
        </div>

        {/* ── Section 13 Floating Card Key Attributes ── */}
        <div className="bg-[#0B132B] border border-slate-800 rounded-xl p-4 flex flex-col gap-2.5 font-mono text-xs">
          {/* VESSEL */}
          <div className="flex items-center justify-between py-1 border-b border-slate-800/80">
            <span className="text-slate-400 font-medium">VESSEL:</span>
            <span className="text-white font-extrabold text-sm tracking-wide flex items-center gap-1.5">
              <Anchor className="w-3.5 h-3.5 text-cyan-400" />
              <span>{vesselName}</span>
            </span>
          </div>

          {/* STATUS */}
          <div className="flex items-center justify-between py-1 border-b border-slate-800/80">
            <span className="text-slate-400 font-medium">STATUS:</span>
            <span className="font-extrabold" style={{ color: statusColor }}>
              {status}
            </span>
          </div>

          {/* ETA */}
          <div className="flex items-center justify-between py-1 border-b border-slate-800/80">
            <span className="text-slate-400 font-medium">ETA:</span>
            <span className="text-cyan-300 font-bold">{eta}</span>
          </div>

          {/* EXPECTED BERTHING */}
          <div className="flex items-center justify-between py-1 border-b border-slate-800/80">
            <span className="text-slate-400 font-medium">EXPECTED BERTHING:</span>
            <span className="text-amber-300 font-bold">{expectedBerthing}</span>
          </div>

          {/* WAITING TIME */}
          <div className="flex items-center justify-between py-1 border-b border-slate-800/80">
            <span className="text-slate-400 font-medium">WAITING TIME:</span>
            <span className="text-orange-400 font-extrabold">{waitingTime}</span>
          </div>

          {/* OCCUPANCY */}
          <div className="flex items-center justify-between py-1 border-b border-slate-800/80">
            <span className="text-slate-400 font-medium">OCCUPANCY:</span>
            <span className="text-white font-extrabold">{occupancy}</span>
          </div>

          {/* EXPECTED RELEASE */}
          <div className="flex items-center justify-between py-1">
            <span className="text-slate-400 font-medium">EXPECTED RELEASE:</span>
            <span className="text-emerald-400 font-bold">{expectedRelease}</span>
          </div>
        </div>

        {/* ── Sub-view conditional toggle (Schedule or Vessel specs) ── */}
        {activeTab === 'SCHEDULE' && (
          <div className="bg-[#0B132B]/80 p-3 rounded-lg border border-slate-800 text-[11px] font-mono flex flex-col gap-1.5 animate-fadeIn">
            <div className="text-slate-400 font-bold uppercase tracking-wider text-[10px] text-cyan-400">
              Upcoming 24h Berth Window
            </div>
            <div className="flex justify-between text-slate-300">
              <span>08:00 - 18:45</span>
              <span className="font-bold text-white">{vesselName} (Current)</span>
            </div>
            <div className="flex justify-between text-slate-400">
              <span>19:30 - 05:00</span>
              <span className="text-amber-300">MAERSK MC-KINNEY (Queue #2)</span>
            </div>
            <div className="flex justify-between text-slate-400">
              <span>06:00 - 14:00</span>
              <span className="text-emerald-400">HAPAG LLOYD NINGBO</span>
            </div>
          </div>
        )}

        {activeTab === 'VESSEL' && (
          <div className="bg-[#0B132B]/80 p-3 rounded-lg border border-slate-800 text-[11px] font-mono flex flex-col gap-1.5 animate-fadeIn">
            <div className="text-slate-400 font-bold uppercase tracking-wider text-[10px] text-cyan-400">
              Vessel Technical Telemetry
            </div>
            <div className="grid grid-cols-2 gap-2 text-slate-300">
              <div>Type: <strong className="text-white">Ultra Large Container</strong></div>
              <div>Length: <strong className="text-white">399m</strong></div>
              <div>Draft: <strong className="text-white">16.0m</strong></div>
              <div>Capacity: <strong className="text-white">21,413 TEU</strong></div>
              <div>Speed: <strong className="text-amber-400">0.2 kn (Anchored)</strong></div>
              <div>Tug Assigned: <strong className="text-emerald-400">SLPA TUG-04</strong></div>
            </div>
          </div>
        )}

        {/* ── 3D Berth Allocation Quick Action Banner ── */}
        {(status === 'AVAILABLE' && !isAllocated) && (
          <div className="bg-emerald-950/90 border border-emerald-500/70 p-3 rounded-xl flex flex-col gap-2 shadow-[0_0_20px_rgba(16,185,129,0.3)]">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-emerald-300 text-xs font-mono font-black">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
                <span>BERTH READY FOR IMMEDIATE DOCKING</span>
              </div>
              <span className="text-[10px] font-mono text-emerald-400 font-bold">0h Wait Time</span>
            </div>
            <button
              onClick={() => {
                if (onAllocateVessel) {
                  onAllocateVessel(berth.id);
                  onClose();
                }
              }}
              className="w-full py-2 px-3 bg-gradient-to-r from-emerald-500 to-teal-400 hover:from-emerald-400 hover:to-teal-300 text-slate-950 text-xs font-mono font-black rounded-lg transition-all flex items-center justify-center gap-1.5 shadow-[0_0_15px_rgba(16,185,129,0.6)] cursor-pointer"
            >
              <Anchor className="w-4 h-4 fill-slate-950" />
              <span>ALLOCATE WAITING VESSEL IN 3D NOW</span>
            </button>
          </div>
        )}

        {isAllocated && (
          <div className="bg-cyan-950/90 border border-cyan-500/70 p-3 rounded-xl flex flex-col gap-2 shadow-[0_0_20px_rgba(0,240,255,0.3)]">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-cyan-300 text-xs font-mono font-black">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                <span>VESSEL MOORED IN 3D TERMINAL</span>
              </div>
              <span className="text-[10px] font-mono text-emerald-400 font-bold">ACTIVE ALLOCATION</span>
            </div>
            <div className="text-xs font-mono text-white flex items-center justify-between bg-[#0B132B] px-2.5 py-1.5 rounded-lg border border-slate-700">
              <span className="text-slate-400">ALLOCATED SHIP:</span>
              <strong className="text-cyan-300">{allocatedVessel?.name || 'KMTC BUSAN'}</strong>
            </div>
            {onDeallocate && (
              <button
                onClick={() => {
                  onDeallocate(berth.id);
                  onClose();
                }}
                className="w-full py-1.5 px-3 bg-slate-800 hover:bg-red-950/80 border border-slate-700 hover:border-red-500/80 text-slate-300 hover:text-red-300 text-[10.5px] font-mono font-bold rounded-lg transition-all flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <span>RELEASE / DEALLOCATE BERTH</span>
              </button>
            )}
          </div>
        )}

        {/* ── Action Buttons: VIEW VESSEL | VIEW SCHEDULE | SIMULATE ── */}
        <div className="grid grid-cols-3 gap-2 pt-1">
          <button
            onClick={() => setActiveTab(prev => prev === 'VESSEL' ? 'DETAILS' : 'VESSEL')}
            className={`py-2 px-2 text-xs font-mono font-bold rounded-lg border transition-all flex items-center justify-center gap-1 cursor-pointer ${
              activeTab === 'VESSEL'
                ? 'bg-cyan-500 text-slate-950 border-cyan-400 shadow-[0_0_10px_rgba(0,240,255,0.4)]'
                : 'bg-slate-800/90 text-slate-200 border-slate-700 hover:border-cyan-400 hover:text-white'
            }`}
          >
            <Eye className="w-3.5 h-3.5" />
            <span>VIEW VESSEL</span>
          </button>

          <button
            onClick={() => setActiveTab(prev => prev === 'SCHEDULE' ? 'DETAILS' : 'SCHEDULE')}
            className={`py-2 px-2 text-xs font-mono font-bold rounded-lg border transition-all flex items-center justify-center gap-1 cursor-pointer ${
              activeTab === 'SCHEDULE'
                ? 'bg-cyan-500 text-slate-950 border-cyan-400 shadow-[0_0_10px_rgba(0,240,255,0.4)]'
                : 'bg-slate-800/90 text-slate-200 border-slate-700 hover:border-cyan-400 hover:text-white'
            }`}
          >
            <Calendar className="w-3.5 h-3.5" />
            <span>VIEW SCHEDULE</span>
          </button>

          <button
            onClick={() => {
              onClose();
              if (onOpenSimulation) onOpenSimulation();
            }}
            className="py-2 px-2 bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-400 hover:to-orange-500 text-slate-950 text-xs font-mono font-extrabold rounded-lg transition-all flex items-center justify-center gap-1 shadow-[0_0_15px_rgba(245,158,11,0.4)] cursor-pointer"
          >
            <Activity className="w-3.5 h-3.5 text-slate-950" />
            <span>SIMULATE</span>
          </button>
        </div>
      </div>
    </div>
  );
}
