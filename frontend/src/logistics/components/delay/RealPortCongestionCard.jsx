import React from 'react';
import { Anchor, Clock, AlertTriangle, CheckCircle2, ShieldAlert } from 'lucide-react';

export default function RealPortCongestionCard({
  portCode = 'LKCMB',
  portName = 'Port of Colombo',
  congestionRate = 84,
  vesselsAtAnchorage = 19,
  avgWaitHours = 13.8,
  craneMovePerHour = 24.2,
  berthsOccupied = '6 / 6',
  pilotWaitHours = 2.4
}) {
  return (
    <div className="w-full bg-[#070D1E]/90 backdrop-blur-xl border border-[#1E293B] rounded-2xl p-4 text-xs font-mono shadow-2xl space-y-3">
      {/* ── Header ── */}
      <div className="flex items-center justify-between border-b border-[#1E293B] pb-2">
        <div className="flex items-center gap-2">
          <Anchor className="w-4 h-4 text-amber-400" />
          <div>
            <h3 className="text-xs font-black text-white uppercase tracking-wider">
              {portName} ({portCode})
            </h3>
            <span className="text-[9px] text-amber-400 font-bold">LIVE PORT TELEMETRY</span>
          </div>
        </div>
        <span className="px-2 py-0.5 rounded bg-red-950/80 border border-red-500/50 text-[9px] font-bold text-red-400">
          ● 84% CONGESTED
        </span>
      </div>

      {/* ── Congestion Gauge Bar ── */}
      <div>
        <div className="flex justify-between items-center text-[10px] mb-1">
          <span className="text-slate-400 font-bold">Terminal Berth Utilization</span>
          <span className="text-[#EF4444] font-black">{congestionRate}%</span>
        </div>
        <div className="w-full h-2 bg-[#0B132B] rounded-full overflow-hidden border border-slate-800">
          <div
            className="h-full bg-gradient-to-r from-amber-500 to-red-500 rounded-full"
            style={{ width: `${congestionRate}%` }}
          />
        </div>
      </div>

      {/* ── Key Operational Metrics ── */}
      <div className="grid grid-cols-2 md:grid-cols-3 gap-2 text-[10px]">
        <div className="p-2 rounded-lg bg-[#0B132B]/80 border border-slate-800">
          <span className="text-slate-400 text-[9px] block">Anchorage Queue</span>
          <span className="text-white font-black text-xs mt-0.5 block">{vesselsAtAnchorage} Vessels</span>
          <span className="text-red-400 text-[8px]">+8 vs normal</span>
        </div>

        <div className="p-2 rounded-lg bg-[#0B132B]/80 border border-slate-800">
          <span className="text-slate-400 text-[9px] block">Avg Waiting Time</span>
          <span className="text-[#EF4444] font-black text-xs mt-0.5 block">{avgWaitHours} hrs</span>
          <span className="text-slate-500 text-[8px]">Contract: &lt;4h</span>
        </div>

        <div className="p-2 rounded-lg bg-[#0B132B]/80 border border-slate-800">
          <span className="text-slate-400 text-[9px] block">Active Berths</span>
          <span className="text-amber-400 font-black text-xs mt-0.5 block">{berthsOccupied}</span>
          <span className="text-slate-500 text-[8px]">100% capacity</span>
        </div>

        <div className="p-2 rounded-lg bg-[#0B132B]/80 border border-slate-800">
          <span className="text-slate-400 text-[9px] block">Crane Moves</span>
          <span className="text-white font-black text-xs mt-0.5 block">{craneMovePerHour} /hr</span>
          <span className="text-emerald-400 text-[8px]">Normal pace</span>
        </div>

        <div className="p-2 rounded-lg bg-[#0B132B]/80 border border-slate-800 col-span-2">
          <span className="text-slate-400 text-[9px] block">Assigned Berthing Window</span>
          <span className="text-[#00F0FF] font-black text-xs mt-0.5 block">LKCMB-04 • 10 May 16:45 UTC</span>
          <span className="text-amber-400 text-[8px]">Deferred from 12:30 UTC</span>
        </div>
      </div>
    </div>
  );
}
