import React, { useState } from 'react';
import {
  X, Activity, ArrowRight, ShieldCheck, CheckCircle2,
  AlertTriangle, Fuel, Clock, DollarSign, Leaf, Sparkles, Navigation,
  FileText, Sliders, CheckSquare, Download, Edit3
} from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';

export default function PortSimulationModal({
  targetOption,
  portData,
  activeVessel,
  onClose,
  onSubmitPlan
}) {
  const { currentRole, user } = useAuth();

  // Section 30 Parameters state
  const [speedKnots, setSpeedKnots] = useState(16.5);
  const [timeShiftHours, setTimeShiftHours] = useState(0);
  const [berthAllocation, setBerthAllocation] = useState('Berth 02');
  const [diversionPort, setDiversionPort] = useState(targetOption?.name || 'Port of Galle (LKGAQ)');

  // Section 31 state
  const [planApproved, setPlanApproved] = useState(false);
  const [isModifying, setIsModifying] = useState(false);
  const [customPlanItems, setCustomPlanItems] = useState([
    '1. Divert vessel to Port of Galle',
    '2. Maintain speed at 16.5 knots',
    '3. Secure Berth 02 reservation',
    '4. Pre-clear customs documentation',
    '5. Notify inland logistics providers'
  ]);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState(null);
  const [submittedPlan, setSubmittedPlan] = useState(null);
  const [pdfExported, setPdfExported] = useState(false);

  // Dynamic simulation outputs calculation
  const baseFuelCost = diversionPort.includes('Hambantota') ? 12760 : diversionPort.includes('Colombo') ? 0 : 8420;
  const speedDiff = speedKnots - 16.5;
  const simulatedFuelCost = Math.max(0, Math.round(baseFuelCost + speedDiff * 1150));
  const waitingTimeSaved = diversionPort.includes('Colombo') ? '0h' : '-5h 15m';
  const emissionImpact = diversionPort.includes('Colombo') ? '+0 MT CO2' : `+${(18.2 + speedDiff * 2.1).toFixed(1)} MT CO2`;
  const demurrageAvoided = diversionPort.includes('Colombo') ? 0 : 22620;
  const netCostImpact = demurrageAvoided > 0 ? `-$${(demurrageAvoided - simulatedFuelCost).toLocaleString()}` : `+$${simulatedFuelCost.toLocaleString()}`;
  const newEta = diversionPort.includes('Colombo') ? 'Tomorrow 08:30 UTC' : 'Tomorrow 04:35 UTC';

  const handleApprovePlan = async () => {
    setSubmitting(true);
    setSubmitError(null);
    try {
      const planPayload = {
        vessel_id: activeVessel?.id || 'VESSEL-001',
        vessel_name: activeVessel?.name || 'OOCL HONG KONG',
        original_port: portData?.port_name || 'Port of Colombo',
        target_port: diversionPort,
        speed_knots: speedKnots,
        berth: berthAllocation,
        waiting_savings: waitingTimeSaved,
        fuel_cost: `$${simulatedFuelCost.toLocaleString()}`,
        net_impact: netCostImpact,
        action_plan: customPlanItems
      };

      if (onSubmitPlan) {
        const result = await onSubmitPlan(planPayload);
        setSubmittedPlan(result);
      }
      setPlanApproved(true);
    } catch (e) {
      setSubmitError(e.message || 'OPERATIONAL PLAN COULD NOT BE GENERATED');
      setPlanApproved(false);
    } finally {
      setSubmitting(false);
    }
  };

  const handleExportPdf = () => {
    setPdfExported(true);
    setTimeout(() => setPdfExported(false), 3000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fadeIn select-none">
      <div className="bg-[#070D1E] border-2 border-cyan-500/50 rounded-2xl max-w-3xl w-full p-6 shadow-[0_0_60px_rgba(0,240,255,0.35)] text-slate-100 flex flex-col gap-4 relative max-h-[90vh] overflow-y-auto custom-scrollbar">
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        {/* ── Section 30 Header ── */}
        <div className="flex items-center gap-3 border-b border-slate-800 pb-3">
          <div className="p-2.5 rounded-xl bg-cyan-500/10 border border-cyan-500/30 text-[#00F0FF]">
            <Activity className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-cyan-950 text-[#00F0FF] border border-cyan-800/60">
                PORT SIMULATION ENGINE
              </span>
              <span className="text-xs font-mono text-slate-400">
                Discrete Event Port Logistics What-If
              </span>
            </div>
            <h2 className="text-xl font-extrabold text-white tracking-wide mt-0.5 font-mono">
              VESSEL CONGESTION DIVERSION SIMULATOR
            </h2>
          </div>
        </div>

        {planApproved ? (
          /* ── Approved Confirmation View ── */
          <div className="py-8 flex flex-col items-center text-center gap-3 animate-fadeIn font-mono">
            <div className="w-14 h-14 rounded-full bg-emerald-500/20 border-2 border-emerald-500 flex items-center justify-center text-emerald-400 shadow-[0_0_20px_rgba(16,185,129,0.4)]">
              <CheckCircle2 className="w-8 h-8" />
            </div>
            <h3 className="text-xl font-black text-white uppercase tracking-wide">
              OPERATIONAL PLAN SUBMITTED FOR HUMAN REVIEW
            </h3>
            <div className="px-3 py-1 bg-[#0B132B] border border-cyan-500/40 rounded text-xs text-cyan-300">
              CASE REF: <strong>{submittedPlan?.id || 'BACKEND CASE'}</strong>
            </div>
            <p className="text-xs text-slate-300 max-w-lg leading-relaxed">
              No action was executed automatically. The proposal for <strong>{activeVessel?.name || 'the selected vessel'}</strong> is pending authorized review.
            </p>
            <div className="flex items-center gap-3 mt-3">
              <button
                onClick={handleExportPdf}
                className="py-2 px-4 rounded-lg bg-slate-800 border border-slate-700 hover:border-cyan-400 text-cyan-300 text-xs font-bold transition-all flex items-center gap-2 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>{pdfExported ? 'DOWNLOADING PDF...' : 'EXPORT VOYAGE PDF'}</span>
              </button>
              <button
                onClick={onClose}
                className="py-2 px-6 rounded-lg bg-gradient-to-r from-cyan-400 to-blue-500 text-slate-950 text-xs font-extrabold transition-all cursor-pointer shadow-md"
              >
                CLOSE SIMULATOR
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* ── Section 30 Parameters Grid ── */}
            <div className="bg-[#0B132B]/80 border border-slate-800 rounded-xl p-4 flex flex-col gap-3 font-mono">
              <div className="text-[11px] font-bold text-cyan-400 uppercase tracking-wider flex items-center gap-1.5">
                <Sliders className="w-3.5 h-3.5" />
                <span>SIMULATION PARAMETERS</span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                {/* 1. VESSEL SPEED ADJUSTMENT */}
                <div className="bg-[#070D1E]/80 p-3 rounded-lg border border-slate-800 flex flex-col gap-1.5">
                  <div className="flex justify-between items-center">
                    <span className="text-slate-400">VESSEL SPEED ADJUSTMENT</span>
                    <span className="text-cyan-300 font-extrabold text-sm">{speedKnots.toFixed(1)} kn</span>
                  </div>
                  <input
                    type="range"
                    min="12.0"
                    max="22.0"
                    step="0.5"
                    value={speedKnots}
                    onChange={(e) => setSpeedKnots(parseFloat(e.target.value))}
                    className="w-full accent-cyan-400 cursor-pointer"
                  />
                  <div className="flex justify-between text-[10px] text-slate-500">
                    <span>12.0 kn (Eco slow)</span>
                    <span>16.5 kn (Standard)</span>
                    <span>22.0 kn (Max sprint)</span>
                  </div>
                </div>

                {/* 2. ARRIVAL TIME SHIFT */}
                <div className="bg-[#070D1E]/80 p-3 rounded-lg border border-slate-800 flex flex-col gap-1.5">
                  <div className="flex justify-between items-center">
                    <span className="text-slate-400">ARRIVAL TIME SHIFT</span>
                    <span className="text-amber-300 font-extrabold text-sm">
                      {timeShiftHours > 0 ? `+${timeShiftHours}h` : timeShiftHours < 0 ? `${timeShiftHours}h` : '0h (On Time)'}
                    </span>
                  </div>
                  <input
                    type="range"
                    min="-4"
                    max="8"
                    step="1"
                    value={timeShiftHours}
                    onChange={(e) => setTimeShiftHours(parseInt(e.target.value))}
                    className="w-full accent-amber-400 cursor-pointer"
                  />
                  <div className="flex justify-between text-[10px] text-slate-500">
                    <span>-4h (Advance)</span>
                    <span>0h (Standard)</span>
                    <span>+8h (Delay)</span>
                  </div>
                </div>

                {/* 3. BERTH ALLOCATION */}
                <div className="bg-[#070D1E]/80 p-3 rounded-lg border border-slate-800 flex flex-col gap-1.5">
                  <span className="text-slate-400">BERTH ALLOCATION</span>
                  <select
                    value={berthAllocation}
                    onChange={(e) => setBerthAllocation(e.target.value)}
                    className="bg-[#0B132B] border border-slate-700 text-white rounded p-1.5 text-xs outline-none focus:border-cyan-400"
                  >
                    <option value="Berth 02">Berth 02 (Deep Draft Container Quay)</option>
                    <option value="Berth 01">Berth 01 (Feeder Terminal)</option>
                    <option value="Berth 05">Berth 05 (Available Fast-Turn Quay)</option>
                    <option value="Outer Anchorage">Outer Anchorage (Hold in Queue)</option>
                  </select>
                </div>

                {/* 4. DIVERSION PORT */}
                <div className="bg-[#070D1E]/80 p-3 rounded-lg border border-slate-800 flex flex-col gap-1.5">
                  <span className="text-slate-400">DIVERSION PORT</span>
                  <select
                    value={diversionPort}
                    onChange={(e) => setDiversionPort(e.target.value)}
                    className="bg-[#0B132B] border border-slate-700 text-white rounded p-1.5 text-xs outline-none focus:border-cyan-400"
                  >
                    <option value="Port of Galle (LKGAQ)">GALLE, SRI LANKA (Best Option)</option>
                    <option value="Hambantota International Port (LKHRI)">HAMBANTOTA, SRI LANKA (Good Option)</option>
                    <option value="Port of Trincomalee (LKTRR)">TRINCOMALEE, SRI LANKA</option>
                    <option value="Port of Colombo (LKCMB)">COLOMBO (Hold Current Plan)</option>
                  </select>
                </div>
              </div>
            </div>

            {/* ── Section 30 Simulation Outputs ── */}
            <div className="bg-[#070D1E] border border-slate-800 rounded-xl p-3 grid grid-cols-2 md:grid-cols-5 gap-2 text-center text-xs font-mono">
              <div className="p-2 bg-[#0B132B]/70 rounded-lg border border-slate-800">
                <span className="text-[10px] text-slate-400 block uppercase">NEW ETA</span>
                <span className="text-sm font-black text-cyan-300 mt-1 block truncate">{newEta}</span>
              </div>
              <div className="p-2 bg-[#0B132B]/70 rounded-lg border border-slate-800">
                <span className="text-[10px] text-slate-400 block uppercase">WAITING SAVINGS</span>
                <span className="text-sm font-black text-emerald-400 mt-1 block">{waitingTimeSaved}</span>
              </div>
              <div className="p-2 bg-[#0B132B]/70 rounded-lg border border-slate-800">
                <span className="text-[10px] text-slate-400 block uppercase">FUEL COST IMPACT</span>
                <span className="text-sm font-black text-amber-300 mt-1 block">+${simulatedFuelCost.toLocaleString()}</span>
              </div>
              <div className="p-2 bg-[#0B132B]/70 rounded-lg border border-slate-800">
                <span className="text-[10px] text-slate-400 block uppercase">EMISSION IMPACT</span>
                <span className="text-sm font-black text-blue-300 mt-1 block">{emissionImpact}</span>
              </div>
              <div className="p-2 bg-[#0B132B]/70 rounded-lg border border-slate-800">
                <span className="text-[10px] text-slate-400 block uppercase">OVERALL COST IMPACT</span>
                <span className="text-sm font-black text-emerald-300 mt-1 block">{netCostImpact}</span>
              </div>
            </div>

            {/* ── Section 31 Operational Action Plan ── */}
            <div className="bg-[#0B132B]/90 border border-cyan-500/40 rounded-xl p-4 flex flex-col gap-2 font-mono text-xs">
              <div className="flex items-center justify-between border-b border-slate-800 pb-2">
              <div className="flex items-center gap-2">
                  {submitError && (
                    <span className="text-[10px] font-bold text-red-300">BACKEND UNAVAILABLE: {submitError}</span>
                  )}
                  <FileText className="w-4 h-4 text-amber-400" />
                  <h3 className="font-extrabold text-white text-sm tracking-wide">
                    ACTION PLAN:
                  </h3>
                </div>
                <button
                  onClick={() => setIsModifying(!isModifying)}
                  className="text-[10px] text-cyan-400 hover:text-cyan-300 flex items-center gap-1 font-bold cursor-pointer"
                >
                  <Edit3 className="w-3 h-3" />
                  <span>{isModifying ? 'DONE EDITING' : 'MODIFY PLAN'}</span>
                </button>
              </div>

              {/* 5 Checklist Items */}
              <div className="flex flex-col gap-1.5 py-1">
                {customPlanItems.map((item, idx) => (
                  <div
                    key={idx}
                    className="flex items-center gap-2 p-2 bg-[#070D1E]/70 rounded border border-slate-800/80 text-slate-200"
                  >
                    <CheckSquare className="w-4 h-4 text-emerald-400 flex-shrink-0" />
                    {isModifying ? (
                      <input
                        type="text"
                        value={item}
                        onChange={(e) => {
                          const updated = [...customPlanItems];
                          updated[idx] = e.target.value;
                          setCustomPlanItems(updated);
                        }}
                        className="bg-[#0B132B] text-white px-2 py-0.5 rounded border border-slate-700 w-full text-xs font-mono"
                      />
                    ) : (
                      <span className="font-medium">{item}</span>
                    )}
                  </div>
                ))}
              </div>

              {/* Exact Section 31 Buttons: APPROVE PLAN | MODIFY PLAN | EXPORT PDF */}
              <div className="flex items-center justify-between gap-3 pt-3 border-t border-slate-800 mt-1">
                <button
                  onClick={() => setIsModifying(!isModifying)}
                  className="py-2 px-4 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 font-bold transition-colors cursor-pointer flex items-center gap-1.5"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>{isModifying ? 'SAVE MODIFICATIONS' : 'MODIFY PLAN'}</span>
                </button>

                <div className="flex items-center gap-2">
                  <button
                    onClick={handleExportPdf}
                    className="py-2 px-4 rounded-lg bg-slate-800 hover:bg-slate-700 border border-cyan-500/40 text-cyan-300 font-bold transition-colors cursor-pointer flex items-center gap-1.5"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>{pdfExported ? 'EXPORTED PDF!' : 'EXPORT PDF'}</span>
                  </button>

                  <button
                    onClick={handleApprovePlan}
                    disabled={submitting}
                    className="py-2 px-5 rounded-lg bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 text-slate-950 font-black tracking-wider transition-all cursor-pointer shadow-[0_0_15px_rgba(16,185,129,0.4)] flex items-center gap-1.5 disabled:opacity-50"
                  >
                    <CheckCircle2 className="w-4 h-4 text-slate-950" />
                    <span>{submitting ? 'APPROVING...' : 'APPROVE PLAN'}</span>
                  </button>
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
