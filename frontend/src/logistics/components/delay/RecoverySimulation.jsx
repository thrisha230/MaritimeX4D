import React, { useState, useMemo } from 'react';
import {
  Sliders, Play, RotateCcw, Zap, CheckCircle2,
  AlertTriangle, DollarSign, Clock, Fuel, ShieldCheck
} from 'lucide-react';

export default function RecoverySimulation({
  onApplySimulation = null,
  onResetSimulation = null,
  activeSimulation = null
}) {
  // Simulation parameter sliders
  const [speedDelta, setSpeedDelta] = useState(2.0); // knots (-2.0 to +4.0)
  const [portBufferHours, setPortBufferHours] = useState(2.0); // hours (0 to 6)
  const [routeOffsetNm, setRouteOffsetNm] = useState(18); // NM (0 to 60)

  // Real-time kinematic recalculation
  const simResults = useMemo(() => {
    // Baseline delay = 150 min (2h 30m)
    // Speed delta impact: +1 kn ~ -35 min saved on remaining 420 NM voyage
    const speedTimeSavedMin = Math.round(speedDelta * 35);
    // Port buffer saving: if buffer >= 2h, reduces queue risk by up to 25 min
    const portTimeSavedMin = Math.round((portBufferHours / 6) * 30);
    // Route offset: clears swell (+20 min) but adds distance (-10 min)
    const routeTimeSavedMin = Math.round(Math.max(0, (routeOffsetNm / 20) * 15));

    const totalSavedMin = Math.max(0, speedTimeSavedMin + portTimeSavedMin + routeTimeSavedMin);
    const newDelayMin = Math.max(0, 150 - totalSavedMin);

    // Fuel calculation: speed increase scales exponentially ~ V^3
    const baseFuelRate = 42; // MT/day
    const fuelDeltaPercent = (Math.pow((14.2 + speedDelta) / 14.2, 3) - 1) * 100;
    const additionalFuelCost = Math.round(Math.max(0, (fuelDeltaPercent / 100) * 18.5 * 680)); // $680/MT VLSFO

    const feasibilityScore = speedDelta > 3.0 ? 62 : (speedDelta > 2.0 ? 84 : 94);

    const formatTime = (mins) => {
      const h = Math.floor(mins / 60);
      const m = mins % 60;
      return `${h > 0 ? h + 'h ' : ''}${m}m`;
    };

    return {
      timeSaved: formatTime(totalSavedMin),
      timeSavedMin: totalSavedMin,
      newDelay: formatTime(newDelayMin),
      fuelDeltaPercent: fuelDeltaPercent.toFixed(1),
      additionalFuelCost,
      feasibilityScore
    };
  }, [speedDelta, portBufferHours, routeOffsetNm]);

  const handleRunSimulation = () => {
    if (onApplySimulation) {
      onApplySimulation({
        id: 'DIGITAL_TWIN_CUSTOM',
        option: `Custom Digital Twin (${speedDelta >= 0 ? '+' : ''}${speedDelta} kn, +${routeOffsetNm} NM)`,
        etaChange: `-${simResults.timeSaved}`,
        delayReduction: `-${simResults.timeSaved}`,
        newDelay: simResults.newDelay,
        fuelImpact: `${simResults.fuelDeltaPercent >= 0 ? '+' : ''}${simResults.fuelDeltaPercent}% (+$${simResults.additionalFuelCost.toLocaleString()})`,
        feasibility: simResults.feasibilityScore > 75 ? 'High' : 'Medium',
        waypoints: [
          [103.852, 1.290],
          [96.100, 5.800],
          [88.200, 6.200],
          [81.500, 5.600 - (routeOffsetNm / 60) * 0.4],
          [79.845, 6.942],
          [80.278, 13.082]
        ]
      });
    }
  };

  return (
    <div className="w-full bg-[#070D1E]/90 backdrop-blur-xl border border-[#1E293B] rounded-2xl p-4 text-xs font-mono shadow-2xl space-y-4">
      {/* ── Header ── */}
      <div className="flex items-center justify-between border-b border-[#1E293B] pb-2">
        <div className="flex items-center gap-2">
          <Sliders className="w-4 h-4 text-[#00F0FF]" />
          <h3 className="text-xs font-black text-white uppercase tracking-wider">
            DIGITAL TWIN RECOVERY SANDBOX
          </h3>
        </div>
        <span className="px-2 py-0.5 rounded bg-cyan-950/80 border border-cyan-500/40 text-[9px] font-bold text-[#00F0FF]">
          ● WHAT-IF ENGINE READY
        </span>
      </div>

      {/* ── Parameter Sliders ── */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 bg-[#0B132B]/70 p-3 rounded-xl border border-slate-800">
        {/* Slider 1: Speed Delta */}
        <div className="space-y-1.5">
          <div className="flex justify-between items-center text-[10px]">
            <span className="text-slate-300 font-bold">Speed Delta:</span>
            <span className="text-emerald-400 font-extrabold">{speedDelta >= 0 ? `+${speedDelta}` : speedDelta} kn</span>
          </div>
          <input
            type="range"
            min="-2.0"
            max="4.0"
            step="0.5"
            value={speedDelta}
            onChange={(e) => setSpeedDelta(parseFloat(e.target.value))}
            className="w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-[#00F0FF]"
          />
          <div className="flex justify-between text-[8px] text-slate-500 font-bold">
            <span>-2.0 kn</span>
            <span>0 kn</span>
            <span>+4.0 kn</span>
          </div>
        </div>

        {/* Slider 2: Port Buffer Time */}
        <div className="space-y-1.5">
          <div className="flex justify-between items-center text-[10px]">
            <span className="text-slate-300 font-bold">Berth Buffer:</span>
            <span className="text-[#00F0FF] font-extrabold">+{portBufferHours} hrs</span>
          </div>
          <input
            type="range"
            min="0"
            max="6.0"
            step="0.5"
            value={portBufferHours}
            onChange={(e) => setPortBufferHours(parseFloat(e.target.value))}
            className="w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-[#00F0FF]"
          />
          <div className="flex justify-between text-[8px] text-slate-500 font-bold">
            <span>0h (Tight)</span>
            <span>3h</span>
            <span>6h (Flexible)</span>
          </div>
        </div>

        {/* Slider 3: Route Offset */}
        <div className="space-y-1.5">
          <div className="flex justify-between items-center text-[10px]">
            <span className="text-slate-300 font-bold">South Swell Offset:</span>
            <span className="text-amber-400 font-extrabold">{routeOffsetNm} NM</span>
          </div>
          <input
            type="range"
            min="0"
            max="60"
            step="5"
            value={routeOffsetNm}
            onChange={(e) => setRouteOffsetNm(parseInt(e.target.value, 10))}
            className="w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-[#00F0FF]"
          />
          <div className="flex justify-between text-[8px] text-slate-500 font-bold">
            <span>0 NM (Direct)</span>
            <span>30 NM</span>
            <span>60 NM (Bypass)</span>
          </div>
        </div>
      </div>

      {/* ── Dynamic Simulation Output Cards ── */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5">
        {/* Time Recovered */}
        <div className="p-2.5 rounded-xl bg-[#0B132B]/80 border border-emerald-500/30">
          <span className="text-[9px] text-slate-400 block font-bold">TIME RECOVERED</span>
          <span className="text-xl font-black text-emerald-400 mt-0.5 block">
            +{simResults.timeSaved}
          </span>
          <span className="text-[8px] text-slate-400 mt-0.5 block">Delay reduction</span>
        </div>

        {/* New Net Delay */}
        <div className="p-2.5 rounded-xl bg-[#0B132B]/80 border border-amber-500/30">
          <span className="text-[9px] text-slate-400 block font-bold">NEW NET DELAY</span>
          <span className="text-xl font-black text-amber-400 mt-0.5 block">
            +{simResults.newDelay}
          </span>
          <span className="text-[8px] text-slate-400 mt-0.5 block">was +2h 30m</span>
        </div>

        {/* Additional Fuel Cost */}
        <div className="p-2.5 rounded-xl bg-[#0B132B]/80 border border-slate-700/80">
          <span className="text-[9px] text-slate-400 block font-bold">FUEL IMPACT</span>
          <span className="text-lg font-black text-white mt-0.5 block">
            +${simResults.additionalFuelCost.toLocaleString()}
          </span>
          <span className="text-[8px] text-slate-400 mt-0.5 block">{simResults.fuelDeltaPercent}% burn rate</span>
        </div>

        {/* Feasibility Score */}
        <div className="p-2.5 rounded-xl bg-[#0B132B]/80 border border-cyan-500/30">
          <span className="text-[9px] text-slate-400 block font-bold">FEASIBILITY</span>
          <span className="text-lg font-black text-[#00F0FF] mt-0.5 block">
            {simResults.feasibilityScore}%
          </span>
          <span className="text-[8px] text-emerald-400 mt-0.5 block font-bold">PARETO OPTIMAL</span>
        </div>
      </div>

      {/* ── Control Buttons ── */}
      <div className="flex items-center gap-3 pt-1">
        <button
          onClick={handleRunSimulation}
          className="flex-1 py-2.5 px-4 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-500 hover:from-emerald-500 hover:to-teal-400 text-white font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg shadow-emerald-950/60 transition-all cursor-pointer"
        >
          <Play className="w-3.5 h-3.5 fill-white" />
          <span>RUN DIGITAL TWIN SIMULATION</span>
        </button>

        {activeSimulation && (
          <button
            onClick={onResetSimulation}
            className="py-2.5 px-3 rounded-xl bg-[#0B132B] hover:bg-red-950/70 border border-red-500/40 text-red-300 font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 transition-all cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" />
            <span>RESET</span>
          </button>
        )}
      </div>
    </div>
  );
}
