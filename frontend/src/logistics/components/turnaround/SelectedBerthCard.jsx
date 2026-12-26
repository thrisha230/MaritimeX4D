import React from 'react';
import { Anchor, Clock, ArrowRight, Activity, Sparkles, Layers, CheckCircle2 } from 'lucide-react';

export default function SelectedBerthCard({
  berth = null,
  vesselName = 'MSC LONDON',
  onViewBerth = () => {},
  className = ''
}) {
  const defaultBerth = {
    id: 'B103',
    name: 'BERTH B103',
    terminal: 'CICT Terminal (Colombo)',
    vessel: 'MSC LONDON',
    berthingTime: '10:45 UTC',
    expectedDeparture: '18:20 UTC',
    turnaround: '7h 35m',
    utilization: '91%',
    cranes: 4,
    status: 'Occupied'
  };

  const data = berth || defaultBerth;

  return (
    <div className={`bg-[#070D1E]/95 backdrop-blur-md border border-[#00F0FF]/40 rounded-xl p-3.5 shadow-[0_0_25px_rgba(0,240,255,0.2)] font-mono text-xs select-none space-y-2.5 ${className}`}>
      {/* Header */}
      <div className="flex items-center justify-between border-b border-[#1E293B] pb-2">
        <div className="flex items-center gap-2">
          <Anchor className="w-4 h-4 text-[#00F0FF]" />
          <div>
            <span className="font-extrabold text-white text-[12px] tracking-wider block">
              {data.name || data.id}
            </span>
            <span className="text-[8.5px] text-slate-400">{data.terminal || 'Container Terminal'}</span>
          </div>
        </div>
        <span className="px-2 py-0.5 rounded-full bg-cyan-950 border border-cyan-500/50 text-[#00F0FF] text-[8.5px] font-bold">
          ASSIGNED BERTH
        </span>
      </div>

      {/* Telemetry Rows */}
      <div className="space-y-1.5 text-[10.5px]">
        <div className="flex justify-between items-center">
          <span className="text-slate-400">VESSEL:</span>
          <span className="text-white font-extrabold">{vesselName || data.vessel}</span>
        </div>

        <div className="flex justify-between items-center">
          <span className="text-slate-400">BERTHING:</span>
          <span className="text-slate-200 font-bold">{data.berthingTime || '10:45 UTC'}</span>
        </div>

        <div className="flex justify-between items-center">
          <span className="text-slate-400">EXPECTED DEPARTURE:</span>
          <span className="text-amber-400 font-bold">{data.expectedDeparture || '18:20 UTC'}</span>
        </div>

        <div className="flex justify-between items-center">
          <span className="text-slate-400">ESTIMATED TURNAROUND:</span>
          <span className="text-[#00F0FF] font-extrabold">{data.turnaround || '7h 35m'}</span>
        </div>

        <div className="flex justify-between items-center pt-1 border-t border-[#1E293B]">
          <span className="text-slate-400">BERTH UTILIZATION:</span>
          <span className="text-red-400 font-extrabold">{data.utilization || '91%'}</span>
        </div>
      </div>

      {/* Action Button */}
      <button
        onClick={() => onViewBerth(data)}
        className="w-full py-1.5 rounded-lg bg-cyan-950/80 hover:bg-[#00F0FF] text-[#00F0FF] hover:text-slate-950 border border-cyan-500/40 text-[9.5px] font-extrabold tracking-wider uppercase transition-all flex items-center justify-center gap-1.5 shadow-sm"
      >
        <span>VIEW BERTH DETAILS</span>
        <ArrowRight className="w-3 h-3" />
      </button>
    </div>
  );
}
