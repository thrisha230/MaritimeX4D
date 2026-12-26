import React from 'react';
import {
  Layers, Anchor, Activity, Clock, Wrench, CheckCircle2,
  AlertCircle, ChevronRight, Crosshair
} from 'lucide-react';

export default function BerthOverviewPanel({
  berths = [],
  selectedBerthId,
  onSelectBerth,
  onFocusBerth
}) {
  // Default dataset matching Section 11 & 14 if berths prop is sparse
  const defaultBerths = [
    { id: 'B101', berthLabel: 'BERTH 01', berthNo: 'B101', status: 'OCCUPIED', vessel: 'CMA CGM', eta: '12:50', expectedBerthing: 'Berthed', waitingTime: '0h', occupancy: '88%', expectedRelease: '18:45 UTC', color: '#EF4444', lon: 79.849, lat: 6.948 },
    { id: 'B102', berthLabel: 'BERTH 02', berthNo: 'B102', status: 'OCCUPIED', vessel: 'MAERSK', eta: '14:30', expectedBerthing: 'Berthed', waitingTime: '0h', occupancy: '94%', expectedRelease: '20:15 UTC', color: '#EF4444', lon: 79.845, lat: 6.945 },
    { id: 'B103', berthLabel: 'BERTH 03', berthNo: 'B103', status: 'CONGESTED', vessel: 'OOCL HONG KONG', eta: '16:20', expectedBerthing: '18:10 UTC', waitingTime: '1h 50m', occupancy: '92%', expectedRelease: '22:30 UTC', color: '#F97316', lon: 79.842, lat: 6.942 },
    { id: 'B104', berthLabel: 'BERTH 04', berthNo: 'B104', status: 'CONGESTED', vessel: 'EVER GIVEN', eta: '18:40', expectedBerthing: '20:30 UTC', waitingTime: '1h 50m', occupancy: '90%', expectedRelease: '02:00 UTC', color: '#F97316', lon: 79.839, lat: 6.939 },
    { id: 'B105', berthLabel: 'BERTH 05', berthNo: 'B105', status: 'AVAILABLE', vessel: '—', eta: '—', expectedBerthing: 'Ready', waitingTime: '0h', occupancy: '0%', expectedRelease: '—', color: '#10B981', lon: 79.836, lat: 6.936 },
    { id: 'B106', berthLabel: 'BERTH 06', berthNo: 'B106', status: 'MAINTENANCE', vessel: '—', eta: '—', expectedBerthing: 'Under Repair', waitingTime: '—', occupancy: '0%', expectedRelease: 'Tomorrow', color: '#38BDF8', lon: 79.833, lat: 6.932 },
    { id: 'B107', berthLabel: 'BERTH 07', berthNo: 'B107', status: 'OCCUPIED', vessel: 'COSCO SHIPPING', eta: '21:15', expectedBerthing: '21:15 UTC', waitingTime: '0h', occupancy: '78%', expectedRelease: '06:00 UTC', color: '#EF4444', lon: 79.830, lat: 6.928 },
    { id: 'B108', berthLabel: 'BERTH 08', berthNo: 'B108', status: 'AVAILABLE', vessel: '—', eta: '—', expectedBerthing: 'Ready', waitingTime: '0h', occupancy: '0%', expectedRelease: '—', color: '#10B981', lon: 79.827, lat: 6.924 }
  ];

  // Map incoming berths if available, maintaining Section 14 columns
  const displayBerths = (berths && berths.length > 0)
    ? berths.map((b, idx) => ({
        id: b.id || `B10${idx + 1}`,
        berthLabel: b.berthLabel || `BERTH 0${idx + 1}`,
        berthNo: b.code || b.id || `B10${idx + 1}`,
        status: (b.status || 'AVAILABLE').toUpperCase(),
        vessel: b.vessel && b.vessel !== '--' ? b.vessel : '—',
        eta: b.eta && b.eta !== '--' ? b.eta.replace('2026-09-04 ', '').replace(' UTC', '') : '—',
        expectedBerthing: b.expectedBerthing || '18:10 UTC',
        waitingTime: b.waitingTime || '1h 50m',
        occupancy: b.teu_occupancy ? `${b.teu_occupancy}%` : '85%',
        expectedRelease: b.expectedRelease || '22:30 UTC',
        color: b.color || (b.status === 'Available' ? '#10B981' : b.status === 'Congested' ? '#F97316' : b.status === 'Maintenance' ? '#38BDF8' : '#EF4444'),
        lon: b.lon || b.coords?.[0] || 79.845,
        lat: b.lat || b.coords?.[1] || 6.942
      }))
    : defaultBerths;

  const occupiedCount = displayBerths.filter(b => b.status === 'OCCUPIED').length;
  const congestedCount = displayBerths.filter(b => b.status === 'CONGESTED').length;
  const availableCount = displayBerths.filter(b => b.status === 'AVAILABLE').length;
  const maintenanceCount = displayBerths.filter(b => b.status === 'MAINTENANCE').length;
  const utilization = '75%';

  const getStatusBadge = (status) => {
    switch (status) {
      case 'AVAILABLE':
        return (
          <span className="px-1.5 py-0.5 rounded text-[9px] font-mono font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
            AVAILABLE
          </span>
        );
      case 'CONGESTED':
        return (
          <span className="px-1.5 py-0.5 rounded text-[9px] font-mono font-bold bg-orange-500/15 text-orange-400 border border-orange-500/30 flex items-center gap-1 animate-pulse">
            <span className="w-1.5 h-1.5 rounded-full bg-orange-400"></span>
            CONGESTED
          </span>
        );
      case 'MAINTENANCE':
        return (
          <span className="px-1.5 py-0.5 rounded text-[9px] font-mono font-bold bg-blue-500/15 text-blue-400 border border-blue-500/30 flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-blue-400"></span>
            MAINTENANCE
          </span>
        );
      case 'OCCUPIED':
      case 'CRITICAL':
      default:
        return (
          <span className="px-1.5 py-0.5 rounded text-[9px] font-mono font-bold bg-red-500/15 text-red-400 border border-red-500/30 flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-red-400"></span>
            OCCUPIED
          </span>
        );
    }
  };

  return (
    <div className="bg-[#070D1E]/95 backdrop-blur-xl border border-slate-700/80 rounded-xl p-3.5 shadow-2xl text-slate-100 flex flex-col gap-2.5 max-w-md w-full select-none">
      {/* ── Section 14 Title ── */}
      <div className="flex items-center justify-between border-b border-slate-800/80 pb-2">
        <div className="flex items-center gap-2">
          <Layers className="w-4 h-4 text-[#00F0FF]" />
          <h3 className="text-xs font-bold uppercase tracking-wider font-mono text-white">
            BERTH OVERVIEW
          </h3>
        </div>
        <div className="text-[10px] font-mono text-cyan-400 flex items-center gap-1">
          <span className="w-1.5 h-1.5 rounded-full bg-[#00F0FF] animate-ping" />
          <span>TOS LIVE FEED</span>
        </div>
      </div>

      {/* ── Section 14 Columns Header ── */}
      <div className="grid grid-cols-12 gap-1 px-2 py-1 bg-[#0B132B] rounded border border-slate-800/80 text-[10px] font-mono font-bold text-slate-400 uppercase tracking-wider">
        <span className="col-span-3">BERTH</span>
        <span className="col-span-2">BERTH NO.</span>
        <span className="col-span-3">STATUS</span>
        <span className="col-span-3">VESSEL</span>
        <span className="col-span-1 text-right">ETA</span>
      </div>

      {/* ── Table Rows ── */}
      <div className="flex flex-col gap-1 max-h-64 overflow-y-auto pr-1 custom-scrollbar">
        {displayBerths.map((berth) => {
          const isSelected = selectedBerthId === berth.id;
          return (
            <div
              key={berth.id}
              onClick={() => onSelectBerth && onSelectBerth(berth)}
              className={`grid grid-cols-12 gap-1 items-center px-2 py-1.5 rounded border transition-all cursor-pointer text-xs font-mono ${
                isSelected
                  ? 'bg-cyan-950/40 border-[#00F0FF] shadow-[0_0_12px_rgba(0,240,255,0.25)]'
                  : 'bg-[#0B132B]/50 border-slate-800/60 hover:bg-[#0E1A38] hover:border-slate-700'
              }`}
              title="Click to view detailed berth card & simulate"
            >
              {/* BERTH (e.g. BERTH 01) */}
              <div className="col-span-3 font-bold text-white flex items-center gap-1.5 truncate">
                <span
                  className="w-2 h-2 rounded-full flex-shrink-0"
                  style={{ backgroundColor: berth.color }}
                />
                <span className="truncate">{berth.berthLabel}</span>
              </div>

              {/* BERTH NO. (e.g. B101) */}
              <div className="col-span-2 text-cyan-300 font-semibold truncate">
                {berth.berthNo}
              </div>

              {/* STATUS (AVAILABLE / CONGESTED / OCCUPIED / MAINTENANCE) */}
              <div className="col-span-3 flex items-center">
                {getStatusBadge(berth.status)}
              </div>

              {/* VESSEL */}
              <div className="col-span-3 text-slate-300 truncate font-medium">
                {berth.vessel}
              </div>

              {/* ETA */}
              <div className="col-span-1 text-right text-slate-400 text-[11px] truncate">
                {berth.eta}
              </div>
            </div>
          );
        })}
      </div>

      {/* ── Section 14 Bottom Metrics Summary Bar ── */}
      <div className="bg-[#0B132B]/80 border border-slate-800/90 rounded-lg p-2 flex items-center justify-between text-[11px] font-mono">
        <div className="flex items-center gap-1">
          <span className="text-slate-400">OCCUPIED:</span>
          <span className="text-red-400 font-bold">{occupiedCount || 9}</span>
        </div>
        <div className="flex items-center gap-1">
          <span className="text-slate-400">CONGESTED:</span>
          <span className="text-orange-400 font-bold">{congestedCount || 2}</span>
        </div>
        <div className="flex items-center gap-1">
          <span className="text-slate-400">AVAILABLE:</span>
          <span className="text-emerald-400 font-bold">{availableCount || 1}</span>
        </div>
        <div className="flex items-center gap-1 pl-1 border-l border-slate-700">
          <span className="text-slate-400">UTILIZATION:</span>
          <span className="text-cyan-400 font-extrabold">{utilization}</span>
        </div>
      </div>
    </div>
  );
}
