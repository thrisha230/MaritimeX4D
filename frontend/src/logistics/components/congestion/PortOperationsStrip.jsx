import React from 'react';
import {
  Navigation, Anchor, Layers, ArrowUpRight, Box,
  Truck, TrendingUp, TrendingDown, Minus, ShieldAlert
} from 'lucide-react';

export default function PortOperationsStrip({ operationsStrip, portData }) {
  const ops = operationsStrip || portData?.operations_strip || {
    arriving_count: 18,
    at_anchor_count: 14,
    berthing_count: 6,
    departing_count: 9,
    anchorage_utilization_pct: 78,
    yard_utilization_pct: 84,
    gate_congestion: 'HIGH'
  };

  const arriving = ops.arriving_count ?? 18;
  const atAnchor = ops.at_anchor_count ?? 14;
  const berthing = ops.berthing_count ?? 6;
  const departing = ops.departing_count ?? 9;
  const anchorageUtil = ops.anchorage_utilization_pct ?? 78;
  const yardUtil = ops.yard_occupancy_pct ?? ops.yard_utilization_pct ?? 84;
  const gateCongestion = ops.gate_congestion || 'HIGH';

  return (
    <div className="bg-[#070D1E]/95 backdrop-blur-xl border border-slate-700/80 rounded-xl p-2 shadow-2xl text-slate-100 flex items-center justify-between gap-2 overflow-x-auto select-none w-full custom-scrollbar font-mono text-xs">
      {/* 1. ARRIVING VESSELS */}
      <div className="flex items-center gap-2 px-2.5 py-1.5 bg-[#0B132B]/80 rounded-lg border border-slate-800 flex-1 min-w-[140px]">
        <div className="p-1.5 rounded bg-blue-500/10 text-blue-400 border border-blue-500/30">
          <Navigation className="w-3.5 h-3.5" />
        </div>
        <div className="flex-1">
          <span className="text-[9px] text-slate-400 uppercase tracking-wider block">ARRIVING VESSELS</span>
          <div className="flex items-center justify-between mt-0.5">
            <span className="text-base font-extrabold text-white">{arriving}</span>
            <span className="text-[10px] text-blue-400 font-bold flex items-center gap-0.5">
              <TrendingUp className="w-3 h-3" />
              <span>+2</span>
            </span>
          </div>
        </div>
      </div>

      {/* 2. AT ANCHOR */}
      <div className="flex items-center gap-2 px-2.5 py-1.5 bg-[#0B132B]/80 rounded-lg border border-slate-800 flex-1 min-w-[140px]">
        <div className="p-1.5 rounded bg-red-500/10 text-red-400 border border-red-500/30">
          <Anchor className="w-3.5 h-3.5" />
        </div>
        <div className="flex-1">
          <span className="text-[9px] text-slate-400 uppercase tracking-wider block">AT ANCHOR</span>
          <div className="flex items-center justify-between mt-0.5">
            <span className="text-base font-extrabold text-red-400">{atAnchor}</span>
            <span className="text-[10px] text-red-400 font-bold flex items-center gap-0.5 animate-pulse">
              <TrendingUp className="w-3 h-3" />
              <span>+3</span>
            </span>
          </div>
        </div>
      </div>

      {/* 3. BERTHING */}
      <div className="flex items-center gap-2 px-2.5 py-1.5 bg-[#0B132B]/80 rounded-lg border border-slate-800 flex-1 min-w-[140px]">
        <div className="p-1.5 rounded bg-cyan-500/10 text-[#00F0FF] border border-[#00F0FF]/30">
          <Layers className="w-3.5 h-3.5" />
        </div>
        <div className="flex-1">
          <span className="text-[9px] text-slate-400 uppercase tracking-wider block">BERTHING</span>
          <div className="flex items-center justify-between mt-0.5">
            <span className="text-base font-extrabold text-white">{berthing}</span>
            <span className="text-[10px] text-slate-400 font-bold flex items-center gap-0.5">
              <Minus className="w-3 h-3" />
              <span>STABLE</span>
            </span>
          </div>
        </div>
      </div>

      {/* 4. DEPARTING */}
      <div className="flex items-center gap-2 px-2.5 py-1.5 bg-[#0B132B]/80 rounded-lg border border-slate-800 flex-1 min-w-[140px]">
        <div className="p-1.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
          <ArrowUpRight className="w-3.5 h-3.5" />
        </div>
        <div className="flex-1">
          <span className="text-[9px] text-slate-400 uppercase tracking-wider block">DEPARTING</span>
          <div className="flex items-center justify-between mt-0.5">
            <span className="text-base font-extrabold text-white">{departing}</span>
            <span className="text-[10px] text-emerald-400 font-bold flex items-center gap-0.5">
              <TrendingDown className="w-3 h-3" />
              <span>-1</span>
            </span>
          </div>
        </div>
      </div>

      {/* 5. ANCHORAGE UTILIZATION */}
      <div className="flex items-center gap-2 px-2.5 py-1.5 bg-[#0B132B]/80 rounded-lg border border-slate-800 flex-1 min-w-[160px]">
        <div className="p-1.5 rounded bg-amber-500/10 text-amber-400 border border-amber-500/30">
          <Anchor className="w-3.5 h-3.5" />
        </div>
        <div className="flex-1">
          <span className="text-[9px] text-slate-400 uppercase tracking-wider block">ANCHORAGE UTILIZATION</span>
          <div className="flex items-center justify-between mt-0.5">
            <span className="text-base font-extrabold text-amber-300">{anchorageUtil}%</span>
            <span className="text-[10px] text-red-400 font-bold flex items-center gap-0.5">
              <TrendingUp className="w-3 h-3" />
              <span>+5%</span>
            </span>
          </div>
        </div>
      </div>

      {/* 6. YARD UTILIZATION */}
      <div className="flex items-center gap-2 px-2.5 py-1.5 bg-[#0B132B]/80 rounded-lg border border-slate-800 flex-1 min-w-[150px]">
        <div className="p-1.5 rounded bg-purple-500/10 text-purple-400 border border-purple-500/30">
          <Box className="w-3.5 h-3.5" />
        </div>
        <div className="flex-1">
          <span className="text-[9px] text-slate-400 uppercase tracking-wider block">YARD UTILIZATION</span>
          <div className="flex items-center justify-between mt-0.5">
            <span className="text-base font-extrabold text-white">{yardUtil}%</span>
            <span className="text-[10px] text-purple-400 font-bold flex items-center gap-0.5">
              <TrendingUp className="w-3 h-3" />
              <span>+4%</span>
            </span>
          </div>
        </div>
      </div>

      {/* 7. GATE CONGESTION */}
      <div className="flex items-center gap-2 px-2.5 py-1.5 bg-[#0B132B]/80 rounded-lg border border-slate-800 flex-1 min-w-[150px]">
        <div className="p-1.5 rounded bg-orange-500/10 text-orange-400 border border-orange-500/30">
          <Truck className="w-3.5 h-3.5" />
        </div>
        <div className="flex-1">
          <span className="text-[9px] text-slate-400 uppercase tracking-wider block">GATE CONGESTION</span>
          <div className="flex items-center justify-between mt-0.5">
            <span className="text-base font-extrabold text-orange-400">{gateCongestion}</span>
            <span className="text-[10px] text-orange-400 font-bold flex items-center gap-0.5 animate-pulse">
              <TrendingUp className="w-3 h-3" />
              <span>+8%</span>
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
