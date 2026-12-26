import React from 'react';
import {
  GitBranch, ArrowRight, DollarSign, Clock,
  Truck, Ship, Anchor, AlertTriangle, CheckCircle2
} from 'lucide-react';

export default function DownstreamImpact() {
  const cascadeChain = [
    {
      step: '1',
      title: 'Voyage Arrival Delay',
      subject: 'MSC LONDON',
      impact: '+2h 30m',
      impactColor: 'text-[#EF4444]',
      icon: Ship,
      details: 'Vessel arrived Colombo outer pilot station at 04:40 UTC instead of scheduled 02:10 UTC.'
    },
    {
      step: '2',
      title: 'Berth Window Missed',
      subject: 'Berth LKCMB-04 (CICT)',
      impact: 'Delayed +4h 15m',
      impactColor: 'text-amber-400',
      icon: Anchor,
      details: 'Due to arrival past allocated window, berth reassigned behind CMA CGM MARCO; queue hold enforced.'
    },
    {
      step: '3',
      title: 'Feeder Connection Broken',
      subject: 'X-Press Godavari (Tuticorin)',
      impact: '420 TEU Stranded',
      impactColor: 'text-[#EF4444]',
      icon: Ship,
      details: 'Feeder departed on strict schedule without connecting boxes; cargo must wait 48h for next feeder cycle.'
    },
    {
      step: '4',
      title: 'Intermodal Truck Gate Slots',
      subject: 'Chennai Port Container Gate',
      impact: '118 Trucks Rescheduled',
      impactColor: 'text-amber-400',
      icon: Truck,
      details: 'Inland transport companies notified; gate appointments deferred across 14 logistics operators.'
    }
  ];

  return (
    <div className="w-full bg-[#070D1E]/90 backdrop-blur-xl border border-[#1E293B] rounded-2xl p-4 text-xs font-mono shadow-2xl space-y-4">
      {/* ── Header ── */}
      <div className="flex items-center justify-between border-b border-[#1E293B] pb-2">
        <div className="flex items-center gap-2">
          <GitBranch className="w-4 h-4 text-amber-400" />
          <h3 className="text-xs font-black text-white uppercase tracking-wider">
            DOWNSTREAM SUPPLY CHAIN IMPACT &amp; COST
          </h3>
        </div>
        <div className="flex items-center gap-1.5 px-2.5 py-0.8 rounded-lg bg-red-950/80 border border-red-500/50 text-[#EF4444] font-black text-[11px]">
          <DollarSign className="w-3.5 h-3.5" />
          <span>$34,800 EST. RISK</span>
        </div>
      </div>

      {/* ── Cascade Steps Chain ── */}
      <div className="space-y-2.5">
        {cascadeChain.map((item, idx) => {
          const Icon = item.icon;
          const isLast = idx === cascadeChain.length - 1;

          return (
            <div key={item.step} className="relative">
              <div className="p-3 rounded-xl bg-[#0B132B]/80 border border-slate-800 flex items-start justify-between gap-3">
                <div className="flex items-start gap-3 min-w-0">
                  <div className="w-7 h-7 rounded-lg bg-[#070D1E] border border-slate-700 flex items-center justify-center text-slate-200 shrink-0 font-bold text-xs">
                    {item.step}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h4 className="text-xs font-bold text-white">{item.title}</h4>
                      <span className="text-[9px] text-slate-400 font-medium">({item.subject})</span>
                    </div>
                    <p className="text-[10px] text-slate-300 mt-1 leading-relaxed">
                      {item.details}
                    </p>
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <span className={`text-xs font-black ${item.impactColor}`}>
                    {item.impact}
                  </span>
                </div>
              </div>

              {!isLast && (
                <div className="flex justify-center my-0.5">
                  <span className="text-slate-600 text-xs">↓</span>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* ── Financial Exposure Breakdown ── */}
      <div className="p-3 rounded-xl bg-[#070D1E] border border-slate-800 space-y-2">
        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
          FINANCIAL EXPOSURE ESTIMATE
        </span>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-2 text-[10px]">
          <div className="p-2 rounded bg-[#0B132B] border border-slate-800/80">
            <span className="text-slate-400 block text-[9px]">Anchorage Demurrage</span>
            <span className="text-white font-extrabold text-xs mt-0.5 block">$18,400</span>
            <span className="text-slate-500 text-[8px]">13.8 hrs wait billing</span>
          </div>
          <div className="p-2 rounded bg-[#0B132B] border border-slate-800/80">
            <span className="text-slate-400 block text-[9px]">Feeder Rebooking (420 TEU)</span>
            <span className="text-white font-extrabold text-xs mt-0.5 block">$9,200</span>
            <span className="text-slate-500 text-[8px]">Storage &amp; roll fees</span>
          </div>
          <div className="p-2 rounded bg-[#0B132B] border border-slate-800/80">
            <span className="text-slate-400 block text-[9px]">Trucking SLA Penalties</span>
            <span className="text-white font-extrabold text-xs mt-0.5 block">$7,200</span>
            <span className="text-slate-500 text-[8px]">118 slots rescheduled</span>
          </div>
        </div>
      </div>
    </div>
  );
}
