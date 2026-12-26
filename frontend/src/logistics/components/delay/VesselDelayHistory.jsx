import React from 'react';
import { History, Award, CheckCircle2, Clock, AlertTriangle, ShieldCheck } from 'lucide-react';

export default function VesselDelayHistory({
  vesselName = 'MSC LONDON',
  mmsi = '235059000',
  onTimeRate = 88.4,
  fleetAvgRate = 82.1,
  avgCorridorDelay = '+42 min',
  totalVoyages = 34,
  recentVoyages = [
    { voyage: 'VOY-2505', date: 'Apr 2025', route: 'SIN ➔ CMB ➔ MAA', delay: '+15m', status: 'ON TIME', statusStyle: 'text-emerald-400 bg-emerald-950/80 border-emerald-500/40' },
    { voyage: 'VOY-2504', date: 'Apr 2025', route: 'SIN ➔ CMB ➔ MAA', delay: '+35m', status: 'MINOR', statusStyle: 'text-amber-400 bg-amber-950/80 border-amber-500/40' },
    { voyage: 'VOY-2503', date: 'Mar 2025', route: 'SIN ➔ CMB ➔ MAA', delay: '+2h 10m', status: 'DELAYED', statusStyle: 'text-red-400 bg-red-950/80 border-red-500/40' },
    { voyage: 'VOY-2502', date: 'Mar 2025', route: 'SIN ➔ CMB ➔ MAA', delay: '-10m', status: 'EARLY', statusStyle: 'text-cyan-400 bg-cyan-950/80 border-cyan-500/40' },
    { voyage: 'VOY-2501', date: 'Feb 2025', route: 'SIN ➔ CMB ➔ MAA', delay: '+55m', status: 'MODERATE', statusStyle: 'text-amber-400 bg-amber-950/80 border-amber-500/40' }
  ]
}) {
  return (
    <div className="w-full bg-[#070D1E]/90 backdrop-blur-xl border border-[#1E293B] rounded-2xl p-4 text-xs font-mono shadow-2xl space-y-3.5">
      {/* ── Header ── */}
      <div className="flex items-center justify-between border-b border-[#1E293B] pb-2">
        <div className="flex items-center gap-2">
          <History className="w-4 h-4 text-[#00F0FF]" />
          <div>
            <h3 className="text-xs font-black text-white uppercase tracking-wider">
              {vesselName} HISTORICAL RELIABILITY
            </h3>
            <span className="text-[9px] text-slate-400">MMSI: {mmsi} • {totalVoyages} Recorded Voyages</span>
          </div>
        </div>
        <div className="flex items-center gap-1.5 px-2 py-0.5 rounded bg-emerald-950/80 border border-emerald-500/50 text-emerald-300 text-[10px] font-bold">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
          <span>GRADE A</span>
        </div>
      </div>

      {/* ── Summary Cards ── */}
      <div className="grid grid-cols-3 gap-2.5">
        <div className="p-2.5 rounded-xl bg-[#0B132B]/80 border border-slate-800 text-center">
          <span className="text-slate-400 text-[9px] block uppercase">On-Time Performance</span>
          <span className="text-xl font-black text-emerald-400 mt-0.5 block">{onTimeRate}%</span>
          <span className="text-slate-500 text-[8px]">Fleet Avg: {fleetAvgRate}%</span>
        </div>

        <div className="p-2.5 rounded-xl bg-[#0B132B]/80 border border-slate-800 text-center">
          <span className="text-slate-400 text-[9px] block uppercase">Mean Route Delay</span>
          <span className="text-xl font-black text-amber-400 mt-0.5 block">{avgCorridorDelay}</span>
          <span className="text-slate-500 text-[8px]">Same Corridor</span>
        </div>

        <div className="p-2.5 rounded-xl bg-[#0B132B]/80 border border-slate-800 text-center">
          <span className="text-slate-400 text-[9px] block uppercase">Weather Resilience</span>
          <span className="text-xl font-black text-cyan-400 mt-0.5 block">8.4 / 10</span>
          <span className="text-slate-500 text-[8px]">Heavy Sea Score</span>
        </div>
      </div>

      {/* ── Recent Voyages Table ── */}
      <div className="space-y-1.5 pt-1">
        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
          LAST 5 VOYAGES ON MALACCA-COLOMBO CORRIDOR
        </span>
        <div className="space-y-1">
          {recentVoyages.map((voy, idx) => (
            <div
              key={idx}
              className="flex items-center justify-between p-2 rounded-lg bg-[#0B132B]/50 border border-slate-800/60 text-[10px]"
            >
              <div className="flex items-center gap-3">
                <span className="font-bold text-white">{voy.voyage}</span>
                <span className="text-slate-400 text-[9px]">{voy.date}</span>
                <span className="text-slate-300 font-medium hidden md:inline">{voy.route}</span>
              </div>

              <div className="flex items-center gap-2">
                <span className={`px-2 py-0.2 rounded border text-[8px] font-bold ${voy.statusStyle}`}>
                  {voy.status}
                </span>
                <span className="font-extrabold text-white text-[11px] w-12 text-right">
                  {voy.delay}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
