import React, { useState } from 'react';
import {
  Clock, TrendingUp, AlertTriangle, Sparkles, CheckCircle2,
  ArrowRight, Gauge, Activity, ShieldCheck, ChevronDown, ChevronUp, Layers
} from 'lucide-react';

export default function TurnaroundStatusPanel({
  turnaroundData = null,
  onOpenSimulation = () => {},
  className = ''
}) {
  const [showBreakdown, setShowBreakdown] = useState(false);

  const defaultData = {
    vesselName: 'CMA CGM MARCO POLO',
    berth: 'BERTH B102 (JCT-2)',
    currentTurnaround: '12h 45m',
    expectedTurnaround: '10h 20m',
    timeRemaining: '5h 10m',
    primaryBottleneck: 'Crane QC-03 Degraded Hoist',
    efficiencyScore: 82,
    historicalAverage: '12h 45m',
    aiPredicted: '10h 20m',
    potentialSaving: '2h 25m',
    forecastDeparture: '18:45 UTC',
    aiOptimizedDeparture: '18:00 UTC',
    status: 'OPTIMIZING',
    isSimulation: false
  };

  const data = turnaroundData || defaultData;

  // Section 39 Turnaround Efficiency Score (82/100) Factors
  const efficiencyFactors = [
    {
      name: 'Berthing Efficiency',
      score: 88,
      weight: '20%',
      metric: '35m Pilot-to-Fast',
      benchmark: '42m Port Avg',
      status: 'EXCELLENT',
      color: 'text-emerald-400',
      barColor: 'bg-emerald-400'
    },
    {
      name: 'Cargo Productivity',
      score: 74,
      weight: '35%',
      metric: '24.6 moves/h (QC-03 -35%)',
      benchmark: '28.0 moves/h target',
      status: 'DEGRADED',
      color: 'text-amber-400',
      barColor: 'bg-amber-400'
    },
    {
      name: 'Documentation & Clearance',
      score: 94,
      weight: '15%',
      metric: '100% EDI Pre-Clearance',
      benchmark: '90% Target',
      status: 'SUPERIOR',
      color: 'text-[#00F0FF]',
      barColor: 'bg-[#00F0FF]'
    },
    {
      name: 'Resource Utilization',
      score: 80,
      weight: '15%',
      metric: '4/5 Cranes + 91% Yard Density',
      benchmark: '85% Optimal',
      status: 'GOOD',
      color: 'text-cyan-300',
      barColor: 'bg-cyan-400'
    },
    {
      name: 'Departure Readiness',
      score: 86,
      weight: '15%',
      metric: 'Pilot on 18:00 Standby',
      benchmark: 'On Schedule',
      status: 'ON_TRACK',
      color: 'text-emerald-300',
      barColor: 'bg-emerald-300'
    }
  ];

  return (
    <div className={`bg-[#070D1E]/95 backdrop-blur-md border border-[#1E293B] rounded-xl p-4 shadow-2xl font-mono text-xs select-none ${className}`}>
      {/* Panel Header */}
      <div className="flex items-center justify-between border-b border-[#1E293B] pb-2.5 mb-3">
        <div className="flex items-center gap-2">
          <div className="w-2 h-2 rounded-full bg-[#00F0FF] animate-pulse" />
          <span className="font-extrabold text-white text-[12px] tracking-wider uppercase">
            TURNAROUND STATUS
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          {data.isSimulation ? (
            <span className="px-2 py-0.5 rounded-full bg-amber-950/80 border border-amber-500/50 text-amber-300 text-[9px] font-bold animate-pulse">
              ● SIMULATION
            </span>
          ) : (
            <>
              <span className="px-2 py-0.5 rounded-full bg-cyan-950/80 border border-cyan-500/40 text-[#00F0FF] text-[9px] font-bold">
                ● LIVE AIS
              </span>
              <span className="px-2 py-0.5 rounded-full bg-purple-950/80 border border-purple-500/40 text-purple-300 text-[9px] font-bold">
                ● AI PREDICTION
              </span>
            </>
          )}
        </div>
      </div>

      {/* Main Large Numbers Grid */}
      <div className="grid grid-cols-2 gap-2.5 mb-3">
        {/* Current Turnaround */}
        <div className="bg-[#0B132B]/80 border border-[#1E293B] rounded-lg p-2.5 hover:border-slate-600 transition-colors">
          <span className="text-[9px] text-slate-400 uppercase tracking-wider block mb-0.5 font-semibold">
            CURRENT TURNAROUND
          </span>
          <div className="text-xl font-extrabold text-white tracking-tight">
            {data.currentTurnaround}
          </div>
          <span className="text-[9px] text-slate-500">Elapsed from arrival</span>
        </div>

        {/* Expected Turnaround */}
        <div className="bg-[#0B132B]/80 border border-cyan-500/30 rounded-lg p-2.5 hover:border-cyan-400/50 transition-colors">
          <span className="text-[9px] text-cyan-400 uppercase tracking-wider block mb-0.5 font-semibold flex items-center justify-between">
            EXPECTED TURNAROUND
            <Sparkles className="w-2.5 h-2.5 text-cyan-400" />
          </span>
          <div className="text-xl font-extrabold text-[#00F0FF] tracking-tight">
            {data.expectedTurnaround}
          </div>
          <span className="text-[9px] text-emerald-400 font-bold">
            {data.potentialSaving ? `-${data.potentialSaving} potential saving` : 'AI Optimized'}
          </span>
        </div>

        {/* Time Remaining */}
        <div className="bg-[#0B132B]/80 border border-[#1E293B] rounded-lg p-2.5 hover:border-slate-600 transition-colors">
          <span className="text-[9px] text-slate-400 uppercase tracking-wider block mb-0.5 font-semibold">
            TIME REMAINING
          </span>
          <div className="text-lg font-extrabold text-amber-400 tracking-tight">
            {data.timeRemaining}
          </div>
          <span className="text-[9px] text-slate-500">Until unmooring</span>
        </div>

        {/* Section 39 Efficiency Score */}
        <div
          onClick={() => setShowBreakdown(!showBreakdown)}
          className="bg-[#0B132B]/80 border border-[#1E293B] hover:border-cyan-500/50 rounded-lg p-2.5 cursor-pointer transition-all flex items-center justify-between group"
          title="Click to toggle Section 39 5-Factor Score Breakdown"
        >
          <div>
            <span className="text-[9px] text-slate-400 group-hover:text-cyan-300 uppercase tracking-wider block mb-0.5 font-semibold flex items-center gap-1">
              EFFICIENCY
              {showBreakdown ? <ChevronUp className="w-2.5 h-2.5" /> : <ChevronDown className="w-2.5 h-2.5" />}
            </span>
            <div className="text-xl font-extrabold text-emerald-400 tracking-tight">
              {data.efficiencyScore}%
            </div>
            <span className="text-[9px] text-slate-500">Score: {data.efficiencyScore} / 100</span>
          </div>
          <div className="w-9 h-9 rounded-full border-2 border-emerald-500/30 border-t-emerald-400 flex items-center justify-center text-[11px] font-bold text-emerald-400 bg-emerald-950/20 group-hover:scale-105 transition-transform">
            {data.efficiencyScore}
          </div>
        </div>
      </div>

      {/* Section 39 Collapsible Efficiency Breakdown */}
      {showBreakdown && (
        <div className="bg-[#081024] border border-cyan-500/40 rounded-lg p-3 mb-3 animate-in fade-in zoom-in duration-150 space-y-2">
          <div className="flex items-center justify-between border-b border-slate-800 pb-1.5">
            <span className="text-[9.5px] font-extrabold text-cyan-400 uppercase tracking-wider flex items-center gap-1.5">
              <Layers className="w-3 h-3 text-[#00F0FF]" />
              SCORE BREAKDOWN (SECTION 39)
            </span>
            <span className="text-[8.5px] text-slate-400">Port Benchmark: 78%</span>
          </div>

          <div className="space-y-1.5 text-[9px]">
            {efficiencyFactors.map(factor => (
              <div key={factor.name} className="space-y-0.5">
                <div className="flex justify-between items-center">
                  <span className="text-slate-300 font-bold">{factor.name} ({factor.weight})</span>
                  <span className={`font-extrabold ${factor.color}`}>{factor.score}/100</span>
                </div>
                <div className="w-full bg-slate-900 rounded-full h-1.5 overflow-hidden">
                  <div
                    className={`${factor.barColor} h-1.5 rounded-full transition-all duration-300`}
                    style={{ width: `${factor.score}%` }}
                  />
                </div>
                <div className="flex justify-between text-[7.5px] text-slate-500">
                  <span>{factor.metric}</span>
                  <span>Bench: {factor.benchmark}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Identified Bottleneck Callout */}
      <div className="bg-red-950/30 border border-red-500/40 rounded-lg p-2.5 mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 rounded bg-red-900/50 border border-red-500/50 flex items-center justify-center text-red-400">
            <AlertTriangle className="w-3.5 h-3.5" />
          </div>
          <div>
            <span className="text-[8px] text-red-300 font-bold uppercase tracking-wider block">
              PRIMARY BOTTLENECK
            </span>
            <span className="text-white font-extrabold text-[11px]">
              {data.primaryBottleneck}
            </span>
          </div>
        </div>
        <span className="px-2 py-0.5 rounded bg-red-500/20 border border-red-500/40 text-red-300 font-bold text-[9px]">
          +45 min impact
        </span>
      </div>

      {/* Comparison: Historical vs AI Predicted vs Saving */}
      <div className="bg-[#0B132B] border border-[#1E293B] rounded-lg p-2.5 mb-3 space-y-1.5 text-[10px]">
        <div className="flex justify-between items-center text-slate-400">
          <span>Historical Average:</span>
          <span className="text-slate-200 font-bold">{data.historicalAverage}</span>
        </div>
        <div className="flex justify-between items-center text-slate-400">
          <span>AI Predicted Turnaround:</span>
          <span className="text-[#00F0FF] font-bold">{data.aiPredicted}</span>
        </div>
        <div className="flex justify-between items-center pt-1 border-t border-[#1E293B]">
          <span className="text-emerald-400 font-bold">Potential Turnaround Saving:</span>
          <span className="text-emerald-400 font-extrabold text-[11px]">+{data.potentialSaving}</span>
        </div>
      </div>

      {/* Predicted Departure Forecast */}
      <div className="bg-gradient-to-r from-cyan-950/40 to-slate-900/60 border border-cyan-500/30 rounded-lg p-2.5 mb-3 flex items-center justify-between">
        <div>
          <span className="text-[8px] text-cyan-300 font-bold uppercase tracking-wider block">
            EXPECTED DEPARTURE
          </span>
          <span className="text-white font-extrabold text-sm">
            {data.forecastDeparture}
          </span>
          <div className="text-[9px] text-slate-400 mt-0.5">
            Optimized: <span className="text-cyan-400 font-bold">{data.aiOptimizedDeparture}</span> (-45m)
          </div>
        </div>
        <button
          onClick={onOpenSimulation}
          className="px-3 py-1.5 rounded-lg bg-[#00F0FF] hover:bg-cyan-300 text-slate-950 font-extrabold text-[10px] tracking-wider uppercase transition-all shadow-[0_0_12px_rgba(0,240,255,0.4)] hover:shadow-[0_0_18px_rgba(0,240,255,0.7)] flex items-center gap-1.5"
        >
          <Sparkles className="w-3 h-3" />
          SIMULATE
        </button>
      </div>

      {/* Footer Tag */}
      <div className="flex items-center justify-between text-[9px] text-slate-500 pt-1">
        <span>Berth: <strong className="text-slate-300">{data.berth}</strong></span>
        <span>Target: <strong className="text-white">{data.vesselName}</strong></span>
      </div>
    </div>
  );
}
