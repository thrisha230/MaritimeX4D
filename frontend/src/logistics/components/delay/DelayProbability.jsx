import React from 'react';
import { AlertTriangle, ShieldCheck, ShieldAlert, Info, HelpCircle } from 'lucide-react';

export default function DelayProbability({
  probability = 72,
  confidenceInterval = [64, 80],
  riskTier = 'HIGH', // 'LOW' | 'MEDIUM' | 'HIGH'
  riskContributors = [
    { name: 'Port Berth Congestion (LKCMB)', risk: 85, weight: 'Heavy' },
    { name: 'Arabian Sea Significant Wave Height (>4m)', risk: 78, weight: 'High' },
    { name: 'AIS Speed Deceleration (<10 kn)', risk: 65, weight: 'Moderate' },
    { name: 'Shipping Lane Traffic Density', risk: 38, weight: 'Low' }
  ]
}) {
  const getTierColor = (tier) => {
    switch (tier) {
      case 'LOW':
        return { text: 'text-emerald-400', bg: 'bg-emerald-950/80', border: 'border-emerald-500/40', badge: 'bg-emerald-500' };
      case 'MEDIUM':
        return { text: 'text-amber-400', bg: 'bg-amber-950/80', border: 'border-amber-500/40', badge: 'bg-amber-500' };
      default:
        return { text: 'text-[#EF4444]', bg: 'bg-red-950/80', border: 'border-red-500/40', badge: 'bg-[#EF4444]' };
    }
  };

  const tierStyle = getTierColor(riskTier);

  return (
    <div className="w-full bg-[#070D1E]/90 backdrop-blur-xl border border-[#1E293B] rounded-2xl p-4 text-xs font-mono shadow-2xl space-y-3.5">
      {/* ── Header ── */}
      <div className="flex items-center justify-between border-b border-[#1E293B] pb-2">
        <div className="flex items-center gap-2">
          <ShieldAlert className="w-4 h-4 text-[#EF4444]" />
          <h3 className="text-xs font-black text-white uppercase tracking-wider">
            DELAY PROBABILITY ANALYSIS
          </h3>
        </div>
        <span className={`px-2 py-0.5 rounded text-[10px] font-extrabold ${tierStyle.bg} ${tierStyle.text} border ${tierStyle.border} shadow`}>
          ● {riskTier} RISK TIER
        </span>
      </div>

      {/* ── Main Score & Semicircle Dial / Visual Indicator ── */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center bg-[#0B132B]/70 border border-slate-800/80 rounded-xl p-3">
        {/* Left: Score */}
        <div>
          <span className="text-[10px] text-slate-400 uppercase font-semibold">Probability of Delay &gt; 30m</span>
          <div className="flex items-baseline gap-2 mt-1">
            <span className="text-3xl font-black text-[#EF4444] drop-shadow-[0_0_12px_rgba(239,68,68,0.4)]">
              {probability}%
            </span>
            <span className="text-[11px] text-slate-400 font-bold">
              CI: [{confidenceInterval[0]}% – {confidenceInterval[1]}%]
            </span>
          </div>
          <p className="text-[10px] text-slate-300 mt-1 leading-relaxed">
            STATIC EXAMPLE visualization. The active Delay Action service is a deterministic operational rule, not a Bayesian probability model.
          </p>
        </div>

        {/* Right: Qualitative Bands Scale */}
        <div className="space-y-2">
          <div className="flex justify-between text-[9px] font-bold text-slate-400 uppercase">
            <span>Low (0-30%)</span>
            <span>Medium (31-70%)</span>
            <span>High (71-100%)</span>
          </div>
          <div className="w-full h-3 bg-[#070D1E] rounded-full overflow-hidden p-0.5 border border-slate-700 flex gap-0.5">
            <div className="h-full bg-emerald-500/80 rounded-l-full" style={{ width: '30%' }} title="Low Risk Zone" />
            <div className="h-full bg-amber-500/80" style={{ width: '40%' }} title="Medium Risk Zone" />
            <div className="h-full bg-rose-500 rounded-r-full relative" style={{ width: '30%' }} title="High Risk Zone">
              {/* Marker pin on current value */}
              <div
                className="absolute top-1/2 -translate-y-1/2 w-2 h-4 bg-white border border-black rounded-sm shadow-md"
                style={{ left: `${((probability - 70) / 30) * 100}%` }}
              />
            </div>
          </div>
          <div className="flex items-center justify-between text-[9px] text-slate-400">
            <span>Calm transit</span>
            <span className="text-[#EF4444] font-bold">Current: {probability}%</span>
            <span>Critical bottleneck</span>
          </div>
        </div>
      </div>

      {/* ── Key Risk Contributors ── */}
      <div className="space-y-2 pt-1">
        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
          KEY RISK CONTRIBUTORS
        </span>
        <div className="space-y-1.5">
          {riskContributors.map((c, i) => (
            <div key={i} className="flex items-center justify-between p-2 rounded-lg bg-[#0B132B]/50 border border-slate-800/60 text-[11px]">
              <div className="flex items-center gap-2 min-w-0">
                <span className="w-1.5 h-1.5 rounded-full bg-red-400 shrink-0" />
                <span className="text-slate-200 truncate">{c.name}</span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className="text-[9px] text-slate-400 bg-slate-800 px-1.5 py-0.2 rounded">
                  {c.weight}
                </span>
                <span className="font-extrabold text-[#EF4444]">{c.risk}%</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
