import React from 'react';
import { AlertTriangle, Sparkles, ChevronRight, ShieldAlert, ArrowRight, Gauge, CheckCircle2 } from 'lucide-react';

export default function OperationalBottlenecksPanel({
  bottlenecks = null,
  selectedBottleneckId = null,
  onSelectBottleneck = () => {},
  onSimulate = () => {},
  className = ''
}) {
  const defaultBottlenecks = [
    {
      id: 'crane_availability',
      rank: 1,
      name: 'CRANE AVAILABILITY',
      impact: '+45 min',
      impactMin: 45,
      severity: 'HIGH',
      confidence: 93,
      recommendedAction: 'ALLOCATE ADDITIONAL CRANE',
      potentialSaving: '35 min',
      description: 'Cargo discharging rate limited by 4 active cranes; Crane #3 operating at 24 moves/h below target 32 moves/h.',
      operationStage: 'CARGO OPERATIONS'
    },
    {
      id: 'yard_congestion',
      rank: 2,
      name: 'YARD CONGESTION',
      impact: '+30 min',
      impactMin: 30,
      severity: 'MEDIUM',
      confidence: 88,
      recommendedAction: 'ROUTE TO BLOCK 4 BUFFER YARD',
      potentialSaving: '20 min',
      description: 'Block 2 import stacks at 91% capacity resulting in secondary RTG repositioning moves.',
      operationStage: 'CARGO DISCHARGE'
    },
    {
      id: 'truck_availability',
      rank: 3,
      name: 'TRUCK AVAILABILITY',
      impact: '+20 min',
      impactMin: 20,
      severity: 'MEDIUM',
      confidence: 85,
      recommendedAction: 'DISPATCH 6 STANDBY INTERNAL TRACTORS',
      potentialSaving: '15 min',
      description: 'Quay-to-yard internal haulage turnaround increased from 14 to 22 minutes.',
      operationStage: 'HAULAGE'
    },
    {
      id: 'documentation',
      rank: 4,
      name: 'DOCUMENTATION',
      impact: '+10 min',
      impactMin: 10,
      severity: 'LOW',
      confidence: 96,
      recommendedAction: 'PRE-CLEAR CUSTOMS MANIFEST EDI',
      potentialSaving: '10 min',
      description: 'Automated electronic manifest validation completed; awaiting terminal gate pass clearance.',
      operationStage: 'ADMIN'
    }
  ];

  const items = bottlenecks || defaultBottlenecks;
  const primary = items[0];

  const getSeverityStyle = (severity) => {
    switch (severity) {
      case 'HIGH':
        return {
          badge: 'bg-red-950/80 border-red-500/60 text-red-400',
          border: 'border-red-500/40 hover:border-red-400',
          dot: 'bg-red-400'
        };
      case 'MEDIUM':
        return {
          badge: 'bg-amber-950/80 border-amber-500/60 text-amber-400',
          border: 'border-amber-500/40 hover:border-amber-400',
          dot: 'bg-amber-400'
        };
      default:
        return {
          badge: 'bg-blue-950/80 border-blue-500/60 text-blue-400',
          border: 'border-blue-500/40 hover:border-blue-400',
          dot: 'bg-blue-400'
        };
    }
  };

  return (
    <div className={`bg-[#070D1E]/95 backdrop-blur-md border border-[#1E293B] rounded-xl p-3.5 shadow-2xl font-mono text-xs select-none space-y-3 ${className}`}>
      {/* Panel Header */}
      <div className="flex items-center justify-between border-b border-[#1E293B] pb-2">
        <div className="flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-amber-400" />
          <span className="font-extrabold text-white text-[11.5px] tracking-wider uppercase">
            OPERATIONAL BOTTLENECKS
          </span>
        </div>
        <span className="text-[9px] text-slate-400 font-bold">
          Ranked by Turnaround Impact
        </span>
      </div>

      {/* AI Bottleneck Detection Spotlight Card */}
      <div className="bg-gradient-to-br from-red-950/40 via-[#0B132B] to-[#070D1E] border border-red-500/50 rounded-lg p-3 shadow-lg">
        <div className="flex items-center justify-between border-b border-red-900/40 pb-2 mb-2">
          <span className="text-[9px] font-bold text-red-300 uppercase tracking-wider flex items-center gap-1.5">
            <Sparkles className="w-3 h-3 text-[#00F0FF]" />
            AI BOTTLENECK ANALYSIS
          </span>
          <span className="px-1.5 py-0.2 rounded bg-cyan-950 border border-cyan-500/40 text-[#00F0FF] text-[8.5px] font-bold">
            Confidence: {primary.confidence}%
          </span>
        </div>

        <div className="space-y-1.5 mb-2.5 text-[10.5px]">
          <div className="flex justify-between items-baseline">
            <span className="text-slate-400">Primary Bottleneck:</span>
            <span className="text-white font-extrabold">{primary.name}</span>
          </div>
          <div className="flex justify-between items-baseline">
            <span className="text-slate-400">Expected Impact:</span>
            <span className="text-red-400 font-bold">{primary.impact}</span>
          </div>
          <div className="flex justify-between items-baseline">
            <span className="text-slate-400">Recommended Action:</span>
            <span className="text-emerald-400 font-bold">{primary.recommendedAction}</span>
          </div>
          <div className="flex justify-between items-baseline">
            <span className="text-slate-400">Potential Saving:</span>
            <span className="text-emerald-300 font-extrabold text-xs">-{primary.potentialSaving}</span>
          </div>
        </div>

        <button
          onClick={() => onSimulate(primary)}
          className="w-full py-1.5 rounded-lg bg-gradient-to-r from-cyan-500 to-[#00F0FF] hover:from-cyan-400 hover:to-cyan-200 text-slate-950 font-extrabold text-[10px] tracking-wider uppercase transition-all shadow-[0_0_12px_rgba(0,240,255,0.4)] flex items-center justify-center gap-1.5"
        >
          <Sparkles className="w-3 h-3" />
          SIMULATE CRANE ALLOCATION
        </button>
      </div>

      {/* Ranked Bottlenecks Interactive List */}
      <div className="space-y-1.5">
        {items.map((b) => {
          const style = getSeverityStyle(b.severity);
          const isSelected = selectedBottleneckId === b.id;

          return (
            <div
              key={b.id}
              onClick={() => onSelectBottleneck(b)}
              className={`p-2.5 rounded-lg border cursor-pointer transition-all ${
                isSelected
                  ? 'bg-[#0B1528] border-[#00F0FF] shadow-[0_0_12px_rgba(0,240,255,0.3)]'
                  : `bg-[#0B132B]/80 ${style.border}`
              }`}
            >
              <div className="flex items-center justify-between mb-1">
                <div className="flex items-center gap-2">
                  <span className="w-4 h-4 rounded-full bg-slate-900 border border-slate-700 text-[9px] font-bold text-slate-300 flex items-center justify-center">
                    {b.rank}
                  </span>
                  <span className="font-extrabold text-white text-[10.5px]">
                    {b.name}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="text-red-400 font-extrabold text-[10px]">
                    {b.impact}
                  </span>
                  <span className={`px-1.5 py-0.2 rounded border text-[8px] font-bold ${style.badge}`}>
                    {b.severity}
                  </span>
                </div>
              </div>

              <p className="text-[9px] text-slate-400 line-clamp-1 pl-6">
                {b.description}
              </p>

              <div className="flex items-center justify-between pl-6 mt-1 text-[8.5px] text-slate-500">
                <span>Operation: <strong className="text-slate-300">{b.operationStage}</strong></span>
                <span className="text-emerald-400 font-bold">Save: {b.potentialSaving}</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
