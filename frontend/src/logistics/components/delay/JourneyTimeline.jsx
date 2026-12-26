import React, { useState } from 'react';
import {
  Ship, Anchor, Clock, AlertTriangle, CheckCircle2,
  Box, ArrowRight, CornerRightDown, Navigation, Wind
} from 'lucide-react';

export default function JourneyTimeline({
  stages = [
    {
      id: 'DEP',
      title: 'SINGAPORE',
      sub: 'Port Departure',
      time: '07 May 22:30 UTC',
      status: 'On Time',
      statusColor: 'text-emerald-400',
      icon: Ship,
      ringColor: 'border-emerald-500 text-emerald-300 bg-emerald-950/80',
      lineColor: 'bg-emerald-500',
      coords: [103.852, 1.290]
    },
    {
      id: 'MALACCA',
      title: 'MALACCA STRAIT',
      sub: 'TSS Transit',
      time: '08 May 14:15 UTC',
      status: 'Traffic (+10m)',
      statusColor: 'text-amber-400',
      icon: Navigation,
      ringColor: 'border-amber-500 text-amber-300 bg-amber-950/80',
      lineColor: 'bg-amber-500',
      coords: [98.000, 4.500]
    },
    {
      id: 'BENGAL',
      title: 'BAY OF BENGAL',
      sub: 'Open Ocean Leg',
      time: '09 May 08:00 UTC',
      status: 'Swell (+30m)',
      statusColor: 'text-orange-400',
      icon: Wind,
      ringColor: 'border-orange-500 text-orange-300 bg-orange-950/80',
      lineColor: 'bg-orange-500',
      coords: [88.500, 7.200]
    },
    {
      id: 'DELAY_EVENT',
      title: 'COLOMBO APPR.',
      sub: 'Speed Drop 8.7 kn',
      time: '10 May 02:10 UTC',
      status: 'Incident (+1h 20m)',
      statusColor: 'text-[#EF4444]',
      icon: AlertTriangle,
      ringColor: 'border-[#EF4444] text-[#EF4444] bg-red-950/90 shadow-[0_0_15px_rgba(239,68,68,0.7)] animate-pulse',
      lineColor: 'bg-[#EF4444]',
      coords: [80.071, 6.212]
    },
    {
      id: 'COLOMBO_PORT',
      title: 'COLOMBO PORT',
      sub: 'Berth 02 (CICT)',
      time: '10 May 16:45 UTC',
      status: 'Congested (+30m)',
      statusColor: 'text-[#EF4444]',
      icon: Anchor,
      ringColor: 'border-[#EF4444] text-[#EF4444] bg-red-950/80',
      lineColor: 'bg-slate-700',
      coords: [79.845, 6.942]
    },
    {
      id: 'CHENNAI',
      title: 'CHENNAI DEST.',
      sub: 'Final Berth Window',
      time: '11 May 22:30 UTC',
      status: 'ETA (+2h 30m)',
      statusColor: 'text-cyan-400',
      icon: Ship,
      ringColor: 'border-cyan-500 text-cyan-300 bg-[#0B132B]',
      lineColor: '',
      coords: [80.271, 13.083]
    }
  ],
  onSelectStage = null,
  activeStage = null
}) {
  const [hoveredStage, setHoveredStage] = useState(null);

  return (
    <div
      className="w-full bg-[#070D1E]/92 backdrop-blur-2xl border border-[#1E293B] rounded-2xl p-4 text-xs font-mono shadow-2xl space-y-3 pointer-events-auto select-none transition-all duration-300 hover:border-cyan-500/30"
      style={{
        boxShadow: '0 20px 50px rgba(0, 0, 0, 0.85), 0 0 20px rgba(0, 240, 255, 0.08)'
      }}
    >
      {/* ── Header ── */}
      <div className="flex items-center justify-between border-b border-[#1E293B] pb-2">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-[#00F0FF] animate-pulse" />
          <h3 className="text-xs font-black text-white uppercase tracking-widest flex items-center gap-2">
            VOYAGE JOURNEY TIMELINE
            <span className="text-[10px] text-slate-400 font-normal lowercase tracking-normal">
              (click stage to focus camera)
            </span>
          </h3>
        </div>
        <div className="flex items-center gap-3 text-[10px] text-slate-400 font-semibold">
          <span className="flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" /> Completed
          </span>
          <span className="flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-[#EF4444] animate-pulse" /> Delay Anomaly
          </span>
          <span className="flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-[#00F0FF]" /> Predicted Arrival
          </span>
        </div>
      </div>

      {/* ── Horizontal Milestone Pipeline ── */}
      <div className="pt-2 px-2 overflow-x-auto custom-scrollbar">
        <div className="flex items-center justify-between min-w-[760px] relative">
          {stages.map((st, idx) => {
            const Icon = st.icon || Ship;
            const isLast = idx === stages.length - 1;
            const isHovered = hoveredStage === st.id;
            const isSelected = activeStage === st.id;

            return (
              <React.Fragment key={st.id}>
                {/* Milestone Node */}
                <div
                  onClick={() => onSelectStage && onSelectStage(st)}
                  onMouseEnter={() => setHoveredStage(st.id)}
                  onMouseLeave={() => setHoveredStage(null)}
                  className={`flex flex-col items-center cursor-pointer transition-all duration-200 group relative ${
                    isSelected ? 'scale-105' : ''
                  }`}
                  style={{ width: '120px' }}
                >
                  {/* Stage Title */}
                  <span className="text-[10px] font-black text-white tracking-wider mb-1 text-center truncate w-full uppercase">
                    {st.title}
                  </span>
                  <span className="text-[8px] text-slate-400 truncate w-full text-center mb-2">
                    {st.sub}
                  </span>

                  {/* Icon Ring */}
                  <div
                    className={`w-9 h-9 rounded-full border-2 flex items-center justify-center transition-all duration-300 shadow-lg ${
                      st.ringColor
                    } ${isHovered || isSelected ? 'ring-4 ring-cyan-400/40 scale-110' : ''}`}
                  >
                    <Icon className="w-4 h-4" />
                  </div>

                  {/* Time & Status Info */}
                  <div className="mt-2 text-center flex flex-col items-center space-y-0.5 w-full">
                    <span className="text-[9px] text-slate-300 font-semibold truncate w-full">
                      {st.time}
                    </span>
                    <span className={`text-[10px] font-black tracking-wide ${st.statusColor}`}>
                      {st.status}
                    </span>
                  </div>
                </div>

                {/* Connecting Line between nodes */}
                {!isLast && (
                  <div className="flex-1 h-0.5 mx-1 -mt-7 relative">
                    <div className={`w-full h-full ${st.lineColor || 'bg-slate-700'}`} />
                  </div>
                )}
              </React.Fragment>
            );
          })}
        </div>
      </div>
    </div>
  );
}
