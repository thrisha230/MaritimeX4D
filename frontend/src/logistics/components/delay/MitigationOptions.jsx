import React, { useState } from 'react';
import {
  Gauge, Route, ArrowLeftRight, Clock, Play,
  CheckCircle2, RotateCcw, Zap, AlertTriangle, ChevronRight
} from 'lucide-react';

export default function MitigationOptions({
  options = [
    {
      id: 'SPEED',
      option: 'Increase Speed',
      description: 'Increase speed by +2.0 kn',
      etaChange: '-1h 10m',
      delayReduction: '-1h 05m',
      risk: 'High',
      riskColor: 'text-[#EF4444]',
      feasibility: 'Medium',
      feasibilityColor: 'text-amber-400',
      icon: Gauge,
      fuelImpact: '+8.2%',
      simulatedEta: '2025-05-10 21:20 UTC'
    },
    {
      id: 'ROUTE',
      option: 'Change Route',
      description: 'Avoid congestion zone via Route A',
      etaChange: '-50m',
      delayReduction: '-45m',
      risk: 'Medium',
      riskColor: 'text-amber-400',
      feasibility: 'High',
      feasibilityColor: 'text-emerald-400',
      icon: Route,
      fuelImpact: '+3.5%',
      simulatedEta: '2025-05-10 21:40 UTC'
    },
    {
      id: 'SEQUENCE',
      option: 'Change Port Sequence',
      description: 'Skip Colombo, go direct to Chennai',
      etaChange: '-2h 20m',
      delayReduction: '-2h 10m',
      risk: 'High',
      riskColor: 'text-[#EF4444]',
      feasibility: 'Low',
      feasibilityColor: 'text-[#EF4444]',
      icon: ArrowLeftRight,
      fuelImpact: '-4.1%',
      simulatedEta: '2025-05-10 20:10 UTC'
    },
    {
      id: 'WAIT',
      option: 'Wait for Congestion',
      description: 'Wait until port congestion reduces',
      etaChange: '+2h 30m',
      etaColor: 'text-[#EF4444]',
      delayReduction: '-30m',
      risk: 'Low',
      riskColor: 'text-emerald-400',
      feasibility: 'High',
      feasibilityColor: 'text-emerald-400',
      icon: Clock,
      fuelImpact: '-1.8%',
      simulatedEta: '2025-05-11 01:00 UTC'
    }
  ],
  onSimulate = null,
  activeSimulation = null,
  onResetSimulation = null
}) {
  const [loadingOptionId, setLoadingOptionId] = useState(null);

  const handleSimulateClick = (opt) => {
    setLoadingOptionId(opt.id);
    setTimeout(() => {
      setLoadingOptionId(null);
      if (onSimulate) onSimulate(opt);
    }, 450);
  };

  return (
    <div
      className="w-full bg-[#070D1E]/90 backdrop-blur-xl border border-[#1E293B] rounded-2xl p-4 text-xs font-mono shadow-2xl space-y-3 pointer-events-auto select-none transition-all duration-300 hover:border-cyan-500/30 flex flex-col"
      style={{
        boxShadow: '0 20px 50px rgba(0, 0, 0, 0.85), 0 0 20px rgba(0, 240, 255, 0.08)'
      }}
    >
      {/* ── Header ── */}
      <div className="flex items-center justify-between border-b border-[#1E293B] pb-2">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-[#00F0FF]" />
          <h3 className="text-xs font-black text-white uppercase tracking-wider flex items-center gap-1.5">
            MITIGATION OPTIONS
            <span className="text-[10px] text-slate-400 font-normal lowercase tracking-normal">
              (Simulate to see impact)
            </span>
          </h3>
        </div>

        {activeSimulation && (
          <button
            onClick={onResetSimulation}
            className="flex items-center gap-1 px-2 py-0.5 rounded bg-slate-800 text-slate-300 hover:text-white hover:bg-slate-700 text-[10px] transition-colors"
          >
            <RotateCcw className="w-3 h-3" />
            <span>Reset Simulation</span>
          </button>
        )}
      </div>

      {/* ── Table Container ── */}
      <div className="overflow-x-auto custom-scrollbar flex-1">
        <table className="w-full text-left border-collapse text-[11px]">
          <thead>
            <tr className="border-b border-[#1E293B] text-[10px] text-slate-400 font-bold uppercase tracking-wider">
              <th className="py-1.5 px-2 font-bold">OPTION</th>
              <th className="py-1.5 px-2 font-bold">DESCRIPTION</th>
              <th className="py-1.5 px-2 font-bold text-center">ETA CHANGE</th>
              <th className="py-1.5 px-2 font-bold text-center">DELAY REDUCTION</th>
              <th className="py-1.5 px-2 font-bold text-center">RISK</th>
              <th className="py-1.5 px-2 font-bold text-center">FEASIBILITY</th>
              <th className="py-1.5 px-2 font-bold text-right">ACTION</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#1E293B]/60">
            {options.map((opt) => {
              const Icon = opt.icon || Gauge;
              const isSimActive = activeSimulation?.id === opt.id;
              const isLoading = loadingOptionId === opt.id;

              return (
                <tr
                  key={opt.id}
                  className={`transition-colors ${
                    isSimActive
                      ? 'bg-cyan-950/40 border-l-2 border-[#00F0FF]'
                      : 'hover:bg-[#0B132B]/80'
                  }`}
                >
                  {/* OPTION */}
                  <td className="py-2.5 px-2 whitespace-nowrap">
                    <div className="flex items-center gap-2">
                      <div className="p-1 rounded bg-[#0B132B] border border-[#1E293B] text-[#00F0FF]">
                        <Icon className="w-3.5 h-3.5" />
                      </div>
                      <span className="font-bold text-white tracking-wide">
                        {opt.option}
                      </span>
                    </div>
                  </td>

                  {/* DESCRIPTION */}
                  <td className="py-2.5 px-2 text-slate-300 font-medium">
                    {opt.description}
                  </td>

                  {/* ETA CHANGE */}
                  <td className={`py-2.5 px-2 text-center font-black ${opt.etaColor || 'text-emerald-400'}`}>
                    {opt.etaChange}
                  </td>

                  {/* DELAY REDUCTION */}
                  <td className="py-2.5 px-2 text-center font-black text-emerald-400">
                    {opt.delayReduction}
                  </td>

                  {/* RISK */}
                  <td className={`py-2.5 px-2 text-center font-bold ${opt.riskColor}`}>
                    {opt.risk}
                  </td>

                  {/* FEASIBILITY */}
                  <td className={`py-2.5 px-2 text-center font-bold ${opt.feasibilityColor}`}>
                    {opt.feasibility}
                  </td>

                  {/* ACTION */}
                  <td className="py-2.5 px-2 text-right">
                    <button
                      onClick={() => handleSimulateClick(opt)}
                      disabled={isLoading}
                      className={`px-3 py-1 rounded text-[10px] font-black uppercase tracking-wider transition-all shadow-md ${
                        isSimActive
                          ? 'bg-[#00F0FF] text-black border border-cyan-300 shadow-[0_0_12px_rgba(0,240,255,0.4)]'
                          : 'bg-[#0B132B] hover:bg-[#00F0FF]/20 text-[#00F0FF] border border-cyan-500/50 hover:border-[#00F0FF]'
                      }`}
                    >
                      {isLoading ? (
                        <span className="animate-spin inline-block mr-1">⚙</span>
                      ) : isSimActive ? (
                        'ACTIVE'
                      ) : (
                        'SIMULATE'
                      )}
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* ── Active Simulation Banner ── */}
      {activeSimulation && (
        <div className="p-2.5 rounded-xl bg-cyan-950/60 border border-cyan-500/50 flex flex-wrap items-center justify-between gap-3 text-[11px] animate-fade-in">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
            <span className="text-white font-bold">SIMULATION ACTIVE:</span>
            <span className="text-[#00F0FF] font-black">{activeSimulation.option}</span>
            <span className="text-slate-400">|</span>
            <span className="text-slate-300">Simulated ETA: <strong className="text-white">{activeSimulation.simulatedEta}</strong></span>
            <span className="text-slate-400">|</span>
            <span className="text-emerald-400 font-extrabold">Time Saved: {activeSimulation.delayReduction}</span>
            <span className="text-slate-400">|</span>
            <span className="text-amber-400">Fuel Impact: {activeSimulation.fuelImpact}</span>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-[10px] text-emerald-300 font-bold bg-emerald-950/80 px-2 py-0.5 rounded border border-emerald-500/40">
              ✓ Digital Twin Trajectory Rendered
            </span>
          </div>
        </div>
      )}

      {/* ── Footer Note ── */}
      <div className="flex items-center justify-between text-[9px] text-slate-500 pt-1 border-t border-[#1E293B]/60">
        <span>Note: All simulations are based on AI models and live data. Results may vary.</span>
        <div className="flex items-center gap-1 text-slate-400 font-semibold">
          <span>Run time: 4.2 sec</span>
          <Clock className="w-3 h-3 text-slate-500" />
        </div>
      </div>
    </div>
  );
}
