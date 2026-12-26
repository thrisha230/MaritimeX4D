import React, { useState } from 'react';
import {
  Sparkles, CheckCircle2, AlertTriangle, ArrowRight, ShieldCheck,
  Play, Sliders, Activity, Clock, ShieldAlert, Award, Loader2
} from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import logisticsApi from '../../../services/logisticsApi';

export default function TurnaroundSolutionEngine({
  onOpenSimulation = () => {},
  onApproveDecision = () => {},
  onEscalate = () => {},
  className = ''
}) {
  const { currentRole, user } = useAuth();
  const [selectedOptionId, setSelectedOptionId] = useState('OPTION_A');
  const [approvedPlan, setApprovedPlan] = useState(null);
  const [submitError, setSubmitError] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const options = [
    {
      id: 'OPTION_A',
      title: 'Allocate Additional Crane (Crane 5)',
      rank: 1,
      isRecommended: true,
      saving: '45 min',
      savingHours: 0.75,
      risk: 'LOW',
      feasibility: 'HIGH',
      cost: '+$1,850',
      netBenefit: '+$3,000',
      reason: 'Discharging operation currently limited by crane QC-03 degradation. Crane 5 on Standby at JCT-1 can be deployed immediately with Gang E1 to recover 45 minutes.',
      confidence: 94
    },
    {
      id: 'OPTION_B',
      title: 'Change Cargo Sequence (Dual-Cycle Handling)',
      rank: 2,
      isRecommended: false,
      saving: '30 min',
      savingHours: 0.50,
      risk: 'LOW',
      feasibility: 'HIGH',
      cost: '$0',
      netBenefit: '+$3,100',
      reason: 'Shift crane work order to dual-cycle discharge/load to prevent empty crane return cycles.',
      confidence: 89
    },
    {
      id: 'OPTION_C',
      title: 'Priority EDI Pre-Clearance & Early Gangway',
      rank: 3,
      isRecommended: false,
      saving: '20 min',
      savingHours: 0.33,
      risk: 'LOW',
      feasibility: 'MAXIMUM',
      cost: '+$250',
      netBenefit: '+$1,700',
      reason: 'Advance signoff on customs and lash verification, permitting line release immediately after final container stow.',
      confidence: 96
    },
    {
      id: 'OPTION_D',
      title: 'Continue Current Operational Sequence',
      rank: 4,
      isRecommended: false,
      saving: '0 min',
      savingHours: 0,
      risk: 'LOW',
      feasibility: 'MAXIMUM',
      cost: '$0',
      netBenefit: '$0',
      reason: 'Maintain existing 4 cranes; accept 45 min delay with risk of delayed departure into monsoon squall.',
      confidence: 98
    }
  ];

  const adjustments = [
    { name: 'Change Crane Allocation', current: '4 Cranes Active', proposed: '5 Cranes (Deploy #5)', impact: '-45 min', risk: 'LOW', feasibility: 'HIGH' },
    { name: 'Adjust Berth Assignment', current: 'Berth B102', proposed: 'Berth B105', impact: '-50 min', risk: 'MED', feasibility: 'MED' },
    { name: 'Optimize Cargo Sequence', current: 'Sequential Mode', proposed: 'Dual-Cycle Mode', impact: '-30 min', risk: 'LOW', feasibility: 'HIGH' },
    { name: 'Truck Dispatch Scheduling', current: '12 Trucks Active', proposed: '18 Internal Trucks', impact: '-18 min', risk: 'LOW', feasibility: 'HIGH' },
    { name: 'Customs Manifest Clearance', current: 'Standard Queue', proposed: 'Pre-Cleared EDI', impact: '-20 min', risk: 'LOW', feasibility: 'HIGH' },
    { name: 'Departure Pilot Window', current: '18:45 UTC', proposed: '18:00 UTC Priority', impact: '-45 min', risk: 'LOW', feasibility: 'HIGH' }
  ];

  const handleApprove = async (opt) => {
    setIsSubmitting(true);
    setSubmitError(null);
    try {
      const payload = {
        action: 'APPROVE',
        option_id: opt.id,
        plan_title: opt.title,
        vessel_id: 'VESSEL-003',
        vessel_name: 'CMA CGM MARCO POLO',
        time_saved: opt.saving,
        cost_usd: opt.cost
      };

      const resData = await logisticsApi.submitTurnaroundDecision(payload);

      const plan = {
        action: opt.title,
        optionId: opt.id,
        saving: opt.saving,
        timestamp: resData?.timestamp || new Date().toISOString(),
        role: currentRole || 'Logistics Lead',
        status: resData?.approval_status || resData?.decision_status || 'AUTHORIZED',
        caseId: resData?.decision_id || resData?.case_id || 'DEC-TRN-LOCAL-001',
        authCode: resData?.decision_id || 'AUTH-TRN-849120'
      };

      setApprovedPlan(plan);
      onApproveDecision(plan);
    } catch (err) {
      console.warn('Backend turnaround plan failure:', err);
      setSubmitError(err.message || 'OPERATIONAL PLAN COULD NOT BE GENERATED · BACKEND UNAVAILABLE');
      setApprovedPlan(null);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className={`bg-[#070D1E]/95 backdrop-blur-md border border-[#1E293B] rounded-xl p-3.5 shadow-2xl font-mono text-xs select-none space-y-3.5 ${className}`}>
      {/* Header */}
      <div className="flex items-center justify-between border-b border-[#1E293B] pb-2">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-[#00F0FF]" />
          <span className="font-extrabold text-white text-[12px] tracking-wider uppercase">
            AI SOLUTION ENGINE & DECISION SUPPORT
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span className="px-2 py-0.5 rounded-full bg-cyan-950 border border-cyan-500/40 text-[#00F0FF] text-[9px] font-bold">
            CONFIDENCE: 94%
          </span>
        </div>
      </div>

      {/* Prominent AI Recommendation Card */}
      <div className="bg-gradient-to-br from-cyan-950/60 via-[#0B132B] to-[#070D1E] border border-cyan-500/50 rounded-xl p-3.5 shadow-[0_0_20px_rgba(0,240,255,0.15)] relative overflow-hidden">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-2">
            <span className="px-2 py-0.5 rounded bg-[#00F0FF] text-slate-950 font-extrabold text-[9px] tracking-wider">
              ★ AI RECOMMENDED ACTION
            </span>
            <span className="text-[10px] text-cyan-300 font-bold">OPTION A</span>
          </div>
          <span className="text-emerald-400 font-extrabold text-xs">
            -45 MIN SAVING
          </span>
        </div>

        <h4 className="text-sm font-extrabold text-white mb-1">
          ALLOCATE CRANE 5 TO VESSEL CMA CGM MARCO POLO
        </h4>
        <p className="text-[10px] text-slate-300 mb-3 leading-relaxed">
          Cargo discharging operation is currently limited by QC-03 hoist degradation. Activating standby Crane 5 restores average gross moves to 28.5 moves/hour, recovering 45 minutes and securing the 18:00 UTC tidal departure window.
        </p>

        {/* Supporting Evidence Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-3 text-[9.5px]">
          <div className="p-2 rounded bg-black/40 border border-slate-700/60">
            <span className="text-slate-400 block text-[8px]">CRANE PRODUCTIVITY</span>
            <span className="font-extrabold text-amber-400">18.2 vs 28.0 mph</span>
          </div>
          <div className="p-2 rounded bg-black/40 border border-slate-700/60">
            <span className="text-slate-400 block text-[8px]">TIME RECOVERED</span>
            <span className="font-extrabold text-[#00F0FF]">+45 minutes</span>
          </div>
          <div className="p-2 rounded bg-black/40 border border-slate-700/60">
            <span className="text-slate-400 block text-[8px]">NET BENEFIT</span>
            <span className="font-extrabold text-emerald-400">+$3,000 USD</span>
          </div>
          <div className="p-2 rounded bg-black/40 border border-slate-700/60">
            <span className="text-slate-400 block text-[8px]">OPERATIONAL RISK</span>
            <span className="font-extrabold text-emerald-400">LOW (Feasible)</span>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-2 pt-1 border-t border-cyan-500/20">
          <button
            onClick={() => onOpenSimulation(options[0])}
            className="flex-1 py-2 rounded-lg bg-cyan-950 hover:bg-cyan-900 border border-cyan-500/50 text-[#00F0FF] font-extrabold text-[10px] tracking-wider uppercase transition-all flex items-center justify-center gap-1.5"
          >
            <Sliders className="w-3.5 h-3.5" />
            SIMULATE
          </button>

          <button
            onClick={() => handleApprove(options[0])}
            disabled={isSubmitting}
            className="flex-1 py-2 rounded-lg bg-[#00F0FF] hover:bg-cyan-300 text-slate-950 font-extrabold text-[10px] tracking-wider uppercase transition-all shadow-[0_0_12px_rgba(0,240,255,0.4)] flex items-center justify-center gap-1.5 disabled:opacity-50"
          >
            {isSubmitting ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <CheckCircle2 className="w-3.5 h-3.5" />
            )}
            APPROVE PLAN
          </button>

          <button
            onClick={onEscalate}
            className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-[10px] transition-colors"
          >
            ESCALATE
          </button>
        </div>

        {/* Approved Notice with Audit Case & Auth Token */}
        {approvedPlan && (
          <div className="mt-2.5 p-2.5 rounded-lg bg-emerald-950/70 border border-emerald-500/70 text-emerald-300 text-[9.5px] space-y-1">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                <span className="font-extrabold text-white">
                  Plan Authorized & Dispatched to TOS
                </span>
              </div>
              <span className="px-1.5 py-0.2 rounded bg-emerald-500/30 text-emerald-300 font-extrabold text-[8px]">
                {approvedPlan.authCode}
              </span>
            </div>
            <p className="text-slate-300 text-[8.5px]">
              Case <strong>{approvedPlan.caseId}</strong> authorized by <strong>{approvedPlan.role}</strong>. Work order forwarded to Colombo Port Operations & Terminal Rail dispatch.
            </p>
          </div>
        )}

        {submitError && (
          <div className="mt-2.5 p-2.5 rounded-lg bg-red-950/70 border border-red-500/70 text-red-300 text-[9.5px] space-y-1">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
              <span className="font-extrabold text-white">OPERATIONAL PLAN COULD NOT BE GENERATED</span>
            </div>
            <p className="text-slate-300 text-[8.5px]">{submitError}</p>
          </div>
        )}
      </div>

      {/* Solution Engine Ranked Options */}
      <div>
        <span className="text-[9.5px] font-bold text-slate-400 uppercase tracking-wider block mb-1.5">
          AVAILABLE AI SOLUTIONS (RANKED)
        </span>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {options.map((opt) => (
            <div
              key={opt.id}
              onClick={() => setSelectedOptionId(opt.id)}
              className={`p-2.5 rounded-lg border cursor-pointer transition-all ${
                selectedOptionId === opt.id
                  ? 'bg-[#0B1528] border-[#00F0FF] shadow-[0_0_12px_rgba(0,240,255,0.2)]'
                  : 'bg-[#0B132B]/70 border-[#1E293B] hover:border-slate-600'
              }`}
            >
              <div className="flex items-center justify-between mb-1">
                <span className={`text-[10px] font-extrabold ${opt.isRecommended ? 'text-[#00F0FF]' : 'text-white'}`}>
                  {opt.title}
                </span>
                <span className="text-emerald-400 font-extrabold text-[10px]">
                  -{opt.saving}
                </span>
              </div>
              <p className="text-[8.5px] text-slate-400 line-clamp-2 mb-1.5">
                {opt.reason}
              </p>
              <div className="flex items-center justify-between text-[8px] text-slate-400 pt-1 border-t border-[#1E293B]">
                <span>Risk: <strong className={opt.risk === 'LOW' ? 'text-emerald-400' : 'text-amber-400'}>{opt.risk}</strong></span>
                <span>Net Benefit: <strong className="text-white">{opt.netBenefit}</strong></span>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    onOpenSimulation(opt);
                  }}
                  className="text-cyan-400 hover:underline font-bold"
                >
                  SIMULATE →
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Operational Adjustments Matrix */}
      <div>
        <span className="text-[9.5px] font-bold text-slate-400 uppercase tracking-wider block mb-1.5">
          OPERATIONAL ADJUSTMENTS MATRIX
        </span>
        <div className="overflow-x-auto custom-scrollbar">
          <table className="w-full text-[9px] text-left border-collapse">
            <thead>
              <tr className="border-b border-[#1E293B] text-slate-400 uppercase">
                <th className="py-1 px-2">Adjustment</th>
                <th className="py-1 px-2">Current</th>
                <th className="py-1 px-2">Proposed</th>
                <th className="py-1 px-2">Impact</th>
                <th className="py-1 px-2">Feasibility</th>
                <th className="py-1 px-2 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1E293B]/60 text-slate-200">
              {adjustments.map((adj) => (
                <tr key={adj.name} className="hover:bg-[#0B132B]/50 transition-colors">
                  <td className="py-1.5 px-2 font-bold text-white">{adj.name}</td>
                  <td className="py-1.5 px-2 text-slate-400">{adj.current}</td>
                  <td className="py-1.5 px-2 text-[#00F0FF]">{adj.proposed}</td>
                  <td className="py-1.5 px-2 text-emerald-400 font-bold">{adj.impact}</td>
                  <td className="py-1.5 px-2">
                    <span className="px-1.5 py-0.2 rounded bg-emerald-950/60 text-emerald-300 border border-emerald-500/30 text-[8px] font-bold">
                      {adj.feasibility}
                    </span>
                  </td>
                  <td className="py-1.5 px-2 text-right">
                    <button
                      onClick={() => onOpenSimulation(adj)}
                      className="px-2 py-0.5 rounded bg-cyan-950 hover:bg-[#00F0FF] text-[#00F0FF] hover:text-black border border-cyan-500/40 text-[8px] font-bold transition-colors"
                    >
                      SIMULATE
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
