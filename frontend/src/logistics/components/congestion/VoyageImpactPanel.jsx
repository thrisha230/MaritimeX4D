import React from 'react';
import {
  Clock, ShieldAlert, ArrowRight, Truck, Navigation,
  Layers, CheckCircle2, AlertCircle
} from 'lucide-react';

export default function VoyageImpactPanel({ downstreamImpact = [] }) {
  const impacts = downstreamImpact && downstreamImpact.length > 0 ? downstreamImpact : [
    {
      stage: 'Pilotage & Berth Entry',
      delay: '+6h 20m',
      status: 'Critical',
      detail: 'Anchorage waiting time shifts scheduled pilot boarding slot',
      color: '#EF4444'
    },
    {
      stage: 'Gantry Crane Discharging',
      delay: '+7h 10m',
      status: 'High',
      detail: '1,840 TEU crane work window delayed due to previous vessel overrun',
      color: '#F97316'
    },
    {
      stage: 'Feeder Transshipment Connection',
      delay: '+9h 30m',
      status: 'High',
      detail: 'Connecting feeder vessel X-PRESS NILWALA risks missing tide window',
      color: '#F59E0B'
    },
    {
      stage: 'Inland Drayage & Intermodal Rail',
      delay: '+11h 00m',
      status: 'Medium',
      detail: '140 container truck pickup appointments will need rescheduling',
      color: '#38BDF8'
    }
  ];

  return (
    <div className="bg-[#070D1E]/90 backdrop-blur-xl border border-slate-700/80 rounded-xl p-4 shadow-2xl text-slate-100 flex flex-col gap-3 select-none w-full">
      <div className="flex items-center justify-between border-b border-slate-800/80 pb-2">
        <div className="flex items-center gap-2">
          <Clock className="w-4 h-4 text-amber-400" />
          <h3 className="text-xs font-bold uppercase tracking-wider font-mono text-white">
            Downstream Supply Chain Delay Propagation
          </h3>
        </div>
        <span className="text-[10px] font-mono text-red-400 font-bold animate-pulse">
          ● COMPOUNDING LOGISTICS DELAY
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-2.5">
        {impacts.map((item, idx) => (
          <div
            key={idx}
            className="bg-[#0B132B]/60 border border-slate-800/80 p-3 rounded-lg flex flex-col justify-between gap-2 relative overflow-hidden"
          >
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-mono font-bold text-slate-400 uppercase">
                Stage {idx + 1}
              </span>
              <span
                className="px-1.5 py-0.2 rounded text-[9px] font-mono font-bold"
                style={{
                  color: item.color,
                  backgroundColor: `${item.color}15`,
                  border: `1px solid ${item.color}40`
                }}
              >
                {item.status}
              </span>
            </div>

            <div>
              <h4 className="text-xs font-bold font-mono text-white tracking-tight">
                {item.stage}
              </h4>
              <p className="text-[10px] text-slate-300 font-sans mt-1 leading-tight">
                {item.detail}
              </p>
            </div>

            <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between">
              <span className="text-[10px] text-slate-400 font-mono">Accumulated:</span>
              <span className="text-sm font-bold font-mono" style={{ color: item.color }}>
                {item.delay}
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
