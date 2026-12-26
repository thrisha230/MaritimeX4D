import React, { useState, useMemo } from 'react';
import {
  X, Sparkles, Sliders, CheckCircle2, AlertTriangle, ArrowRight,
  TrendingDown, ShieldAlert, DollarSign, Fuel, Clock, Activity, Anchor
} from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';

export default function TurnaroundSimulationModal({
  isOpen = false,
  onClose = () => {},
  onApplySimulation = () => {},
  initialOption = null
}) {
  const { currentRole } = useAuth();

  // Simulation Parameters
  const [cranesCount, setCranesCount] = useState(5);
  const [sequenceMode, setSequenceMode] = useState('DUAL_CYCLE'); // 'SEQUENTIAL' | 'PARALLEL' | 'DUAL_CYCLE'
  const [assignedBerth, setAssignedBerth] = useState('B103'); // 'B101' | 'B102' | 'B103' | 'B105'
  const [truckAllocation, setTruckAllocation] = useState(18); // 10 to 25
  const [priorityDeparture, setPriorityDeparture] = useState(true);

  // Dynamic calculations based on user adjustments
  const simulationResults = useMemo(() => {
    // Baseline: 4 cranes = 10h 20m (620 min), Departure 18:20 UTC
    let baseMinutes = 620;

    // Crane adjustment: baseline is 4 cranes. Each crane +/- adds/saves ~45 min
    const craneDelta = (cranesCount - 4) * -45;

    // Sequence adjustment
    const seqDelta = sequenceMode === 'DUAL_CYCLE' ? -25 : sequenceMode === 'PARALLEL' ? -15 : 0;

    // Truck adjustment: baseline 12 trucks. Each extra truck saves ~2 min
    const truckDelta = (truckAllocation - 12) * -2;

    // Berth adjustment
    const berthDelta = assignedBerth === 'B105' ? -15 : assignedBerth === 'B102' ? 10 : 0;

    const totalSavedMin = Math.max(0, -(craneDelta + seqDelta + truckDelta + berthDelta));
    const simulatedTotalMin = Math.max(480, baseMinutes - totalSavedMin);

    const simHours = Math.floor(simulatedTotalMin / 60);
    const simMinutes = simulatedTotalMin % 60;
    const simTurnaroundStr = `${simHours}h ${String(simMinutes).padStart(2, '0')}m`;

    // Departure time calc (18:20 baseline minus saved minutes)
    // 18:20 minus totalSavedMin
    const baseDepHour = 18;
    const baseDepMin = 20;
    const totalDepMinutes = (baseDepHour * 60 + baseDepMin) - totalSavedMin;
    const newDepHour = Math.floor(totalDepMinutes / 60);
    const newDepMin = totalDepMinutes % 60;
    const simDepartureStr = `${String(newDepHour).padStart(2, '0')}:${String(newDepMin).padStart(2, '0')} UTC`;

    // Economic & operational metrics
    const craneCost = (cranesCount - 4) * 1850;
    const truckCost = (truckAllocation - 12) * 120;
    const totalAdditionalCost = Math.max(0, craneCost + truckCost);
    const demurrageSaved = Math.round((totalSavedMin / 60) * 4800);
    const netSavingsUsd = demurrageSaved - totalAdditionalCost;
    const fuelSavedTons = ((totalSavedMin / 60) * 0.45).toFixed(1);

    return {
      currentTurnaround: '10h 20m',
      currentDeparture: '18:20 UTC',
      simulatedTurnaround: simTurnaroundStr,
      simulatedDeparture: simDepartureStr,
      timeSavedMin: totalSavedMin,
      timeSavedStr: `${Math.floor(totalSavedMin / 60)}h ${totalSavedMin % 60}m`,
      totalAdditionalCost,
      demurrageSaved,
      netSavingsUsd,
      fuelSavedTons,
      risk: cranesCount > 5 ? 'MEDIUM' : 'LOW',
      feasibility: cranesCount === 6 ? 'MEDIUM' : 'HIGH'
    };
  }, [cranesCount, sequenceMode, assignedBerth, truckAllocation, priorityDeparture]);

  if (!isOpen) return null;

  const handleApply = () => {
    onApplySimulation({
      cranesCount,
      sequenceMode,
      assignedBerth,
      truckAllocation,
      results: simulationResults
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4 font-mono select-none">
      <div className="bg-[#070D1E] border border-cyan-500/50 rounded-2xl w-full max-w-3xl shadow-[0_0_50px_rgba(0,240,255,0.25)] flex flex-col overflow-hidden animate-in fade-in zoom-in duration-200">
        {/* Modal Header */}
        <div className="p-4 border-b border-[#1E293B] flex items-center justify-between bg-gradient-to-r from-cyan-950/60 to-[#070D1E]">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#00F0FF]/20 border border-[#00F0FF] flex items-center justify-center text-[#00F0FF]">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-extrabold text-white text-sm tracking-wider uppercase">
                WHAT-IF TURNAROUND DIGITAL TWIN SIMULATION
              </h3>
              <span className="text-[10px] text-cyan-400">
                Prescriptive optimization without modifying live vessel AIS telemetry
              </span>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg bg-slate-800/80 hover:bg-slate-700 text-slate-400 hover:text-white transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-5 space-y-4 overflow-y-auto max-h-[75vh] custom-scrollbar text-xs">
          {/* Comparison Banner: CURRENT vs SIMULATED */}
          <div className="grid grid-cols-2 gap-3 p-3.5 rounded-xl bg-[#0B132B] border border-[#1E293B]">
            {/* Current Baseline */}
            <div className="space-y-1">
              <span className="text-[9px] text-slate-400 uppercase font-semibold block flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-cyan-400" />
                CURRENT BASELINE (CYAN ROUTE)
              </span>
              <div className="text-xl font-extrabold text-white">
                {simulationResults.currentTurnaround}
              </div>
              <div className="text-[10px] text-slate-400">
                Departure: <strong className="text-slate-200">{simulationResults.currentDeparture}</strong>
              </div>
              <span className="text-[9px] text-slate-500">4 Cranes • Sequential Discharge</span>
            </div>

            {/* Simulated Digital Twin */}
            <div className="space-y-1 pl-3 border-l border-[#1E293B]">
              <span className="text-[9px] text-amber-400 uppercase font-semibold block flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
                SIMULATED DIGITAL TWIN (YELLOW ROUTE)
              </span>
              <div className="text-xl font-extrabold text-amber-300">
                {simulationResults.simulatedTurnaround}
              </div>
              <div className="text-[10px] text-emerald-400 font-bold">
                Simulated Departure: <strong className="text-emerald-300">{simulationResults.simulatedDeparture}</strong>
              </div>
              <span className="text-[9.5px] text-emerald-400 font-extrabold">
                ★ TIME SAVED: {simulationResults.timeSavedMin} MINUTES
              </span>
            </div>
          </div>

          {/* Interactive Parameter Controls */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Crane Allocation Slider */}
            <div className="bg-[#0B132B]/80 border border-[#1E293B] rounded-xl p-3.5 space-y-2">
              <div className="flex justify-between items-center">
                <span className="font-bold text-white text-[11px]">Number of Cranes</span>
                <span className="px-2 py-0.5 rounded bg-cyan-950 border border-cyan-500/40 text-[#00F0FF] font-bold">
                  {cranesCount} Cranes (Standby #5 Deployed)
                </span>
              </div>
              <input
                type="range"
                min="3"
                max="6"
                step="1"
                value={cranesCount}
                onChange={(e) => setCranesCount(parseInt(e.target.value))}
                className="w-full accent-[#00F0FF] cursor-pointer"
              />
              <div className="flex justify-between text-[8px] text-slate-500">
                <span>3 Cranes (-1)</span>
                <span>4 Cranes (Baseline)</span>
                <span className="text-cyan-400 font-bold">5 Cranes (+1)</span>
                <span>6 Cranes (+2)</span>
              </div>
            </div>

            {/* Truck Allocation Slider */}
            <div className="bg-[#0B132B]/80 border border-[#1E293B] rounded-xl p-3.5 space-y-2">
              <div className="flex justify-between items-center">
                <span className="font-bold text-white text-[11px]">Internal Haulage Trucks</span>
                <span className="px-2 py-0.5 rounded bg-cyan-950 border border-cyan-500/40 text-[#00F0FF] font-bold">
                  {truckAllocation} Tractors
                </span>
              </div>
              <input
                type="range"
                min="10"
                max="24"
                step="2"
                value={truckAllocation}
                onChange={(e) => setTruckAllocation(parseInt(e.target.value))}
                className="w-full accent-[#00F0FF] cursor-pointer"
              />
              <div className="flex justify-between text-[8px] text-slate-500">
                <span>10 Trucks</span>
                <span>12 Trucks (Normal)</span>
                <span className="text-cyan-400 font-bold">18 Trucks</span>
                <span>24 Trucks</span>
              </div>
            </div>

            {/* Cargo Sequence Selector */}
            <div className="bg-[#0B132B]/80 border border-[#1E293B] rounded-xl p-3.5 space-y-2">
              <span className="font-bold text-white text-[11px] block">Cargo Handling Sequence</span>
              <div className="grid grid-cols-3 gap-1.5 text-[9.5px]">
                {[
                  { id: 'SEQUENTIAL', label: 'Sequential', desc: 'Baseline' },
                  { id: 'PARALLEL', label: 'Parallel', desc: '-15 min' },
                  { id: 'DUAL_CYCLE', label: 'Dual-Cycle', desc: '-25 min' }
                ].map((m) => (
                  <button
                    key={m.id}
                    onClick={() => setSequenceMode(m.id)}
                    className={`py-1.5 px-2 rounded-lg border text-center transition-all ${
                      sequenceMode === m.id
                        ? 'bg-cyan-950 border-[#00F0FF] text-[#00F0FF] font-bold'
                        : 'bg-black/30 border-[#1E293B] text-slate-400 hover:text-white'
                    }`}
                  >
                    <span className="block">{m.label}</span>
                    <span className="text-[8px] opacity-75">{m.desc}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Berth Assignment Selector */}
            <div className="bg-[#0B132B]/80 border border-[#1E293B] rounded-xl p-3.5 space-y-2">
              <span className="font-bold text-white text-[11px] block">Target Berth Assignment</span>
              <div className="grid grid-cols-3 gap-1.5 text-[9.5px]">
                {[
                  { id: 'B103', label: 'B103 (CICT)', desc: 'Current Berth' },
                  { id: 'B102', label: 'B102 (JCT)', desc: '+10 min delay' },
                  { id: 'B105', label: 'B105 (SAGT)', desc: '-15 min shift' }
                ].map((b) => (
                  <button
                    key={b.id}
                    onClick={() => setAssignedBerth(b.id)}
                    className={`py-1.5 px-2 rounded-lg border text-center transition-all ${
                      assignedBerth === b.id
                        ? 'bg-cyan-950 border-[#00F0FF] text-[#00F0FF] font-bold'
                        : 'bg-black/30 border-[#1E293B] text-slate-400 hover:text-white'
                    }`}
                  >
                    <span className="block">{b.label}</span>
                    <span className="text-[8px] opacity-75">{b.desc}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Operational Impact & Cost Breakdown */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="p-2.5 rounded-xl bg-[#0B132B] border border-[#1E293B]">
              <span className="text-[8px] text-slate-400 uppercase block font-semibold">NET BENEFIT</span>
              <span className="text-base font-extrabold text-emerald-400">
                +${simulationResults.netSavingsUsd.toLocaleString()}
              </span>
              <span className="text-[8px] text-slate-500 block mt-0.5">Demurrage avoidance</span>
            </div>

            <div className="p-2.5 rounded-xl bg-[#0B132B] border border-[#1E293B]">
              <span className="text-[8px] text-slate-400 uppercase block font-semibold">FUEL SAVED</span>
              <span className="text-base font-extrabold text-cyan-400">
                {simulationResults.fuelSavedTons} MT
              </span>
              <span className="text-[8px] text-slate-500 block mt-0.5">Aux engine reduction</span>
            </div>

            <div className="p-2.5 rounded-xl bg-[#0B132B] border border-[#1E293B]">
              <span className="text-[8px] text-slate-400 uppercase block font-semibold">OPERATIONAL RISK</span>
              <span className="text-base font-extrabold text-emerald-400">
                {simulationResults.risk}
              </span>
              <span className="text-[8px] text-slate-500 block mt-0.5">Weather window safe</span>
            </div>

            <div className="p-2.5 rounded-xl bg-[#0B132B] border border-[#1E293B]">
              <span className="text-[8px] text-slate-400 uppercase block font-semibold">FEASIBILITY</span>
              <span className="text-base font-extrabold text-[#00F0FF]">
                {simulationResults.feasibility}
              </span>
              <span className="text-[8px] text-slate-500 block mt-0.5">Gang ready on pier</span>
            </div>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="p-4 border-t border-[#1E293B] bg-[#070D1E] flex items-center justify-between">
          <div className="text-[10px] text-slate-400">
            Current Role: <strong className="text-white">{currentRole}</strong> • Non-actuating digital twin
          </div>
          <div className="flex items-center gap-2.5">
            <button
              onClick={onClose}
              className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={handleApply}
              className="px-5 py-2 rounded-lg bg-[#00F0FF] hover:bg-cyan-300 text-slate-950 font-extrabold text-xs tracking-wider uppercase transition-all shadow-[0_0_15px_rgba(0,240,255,0.4)] flex items-center gap-2"
            >
              <CheckCircle2 className="w-4 h-4" />
              APPLY SIMULATION TO MAP
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
