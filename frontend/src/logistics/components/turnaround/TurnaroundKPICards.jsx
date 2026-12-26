import React from 'react';
import { Clock, Anchor, Activity, FileText, ShieldCheck, LogOut, CheckCircle2, AlertTriangle } from 'lucide-react';

export default function TurnaroundKPICards({
  kpis = null,
  selectedPhase = null,
  onSelectPhase = () => {},
  className = ''
}) {
  const defaultKPIs = [
    {
      id: 'arrival',
      label: 'ARRIVAL WAIT',
      icon: Clock,
      actual: '1h 20m',
      expected: '45m',
      difference: '+35m',
      isDelayed: true,
      status: 'Delayed'
    },
    {
      id: 'berthing',
      label: 'BERTHING',
      icon: Anchor,
      actual: '35m',
      expected: '30m',
      difference: '+5m',
      isDelayed: false,
      status: 'On Target'
    },
    {
      id: 'cargo',
      label: 'CARGO OPERATIONS',
      icon: Activity,
      actual: '6h 10m',
      expected: '5h 20m',
      difference: '+50m',
      isDelayed: true,
      status: 'Critical Delay'
    },
    {
      id: 'documentation',
      label: 'DOCUMENTATION',
      icon: FileText,
      actual: '25m',
      expected: '25m',
      difference: '0m',
      isDelayed: false,
      status: 'Optimal'
    },
    {
      id: 'inspection',
      label: 'INSPECTION',
      icon: ShieldCheck,
      actual: '20m',
      expected: '20m',
      difference: '0m',
      isDelayed: false,
      status: 'Cleared'
    },
    {
      id: 'departure',
      label: 'DEPARTURE PREP',
      icon: LogOut,
      actual: '30m',
      expected: '30m',
      difference: '0m',
      isDelayed: false,
      status: 'Scheduled'
    },
    {
      id: 'total',
      label: 'TOTAL TURNAROUND',
      icon: CheckCircle2,
      actual: '10h 20m',
      expected: '12h 45m',
      difference: '-2h 25m',
      isDelayed: false,
      isTotal: true,
      status: 'AI Optimized'
    }
  ];

  const items = kpis || defaultKPIs;

  return (
    <div className={`grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2 font-mono select-none ${className}`}>
      {items.map((kpi) => {
        const Icon = kpi.icon;
        const isSelected = selectedPhase === kpi.id;

        return (
          <div
            key={kpi.id}
            onClick={() => onSelectPhase(kpi.id)}
            className={`cursor-pointer rounded-xl p-2.5 transition-all border ${
              kpi.isTotal
                ? 'bg-gradient-to-b from-cyan-950/60 to-[#070D1E] border-cyan-500/50 shadow-[0_0_15px_rgba(0,240,255,0.2)]'
                : isSelected
                ? 'bg-[#0B1528] border-[#00F0FF] shadow-[0_0_12px_rgba(0,240,255,0.3)] scale-[1.02]'
                : 'bg-[#070D1E]/90 hover:bg-[#0B132B] border-[#1E293B] hover:border-slate-600'
            }`}
          >
            {/* Header */}
            <div className="flex items-center justify-between mb-1.5">
              <span className={`text-[8.5px] font-bold tracking-wider uppercase truncate ${
                kpi.isTotal ? 'text-[#00F0FF]' : 'text-slate-400'
              }`}>
                {kpi.label}
              </span>
              <Icon className={`w-3.5 h-3.5 shrink-0 ${
                kpi.isTotal
                  ? 'text-[#00F0FF]'
                  : kpi.isDelayed
                  ? 'text-amber-400'
                  : 'text-slate-400'
              }`} />
            </div>

            {/* Actual Duration Large Value */}
            <div className={`text-base font-extrabold tracking-tight mb-1 ${
              kpi.isTotal
                ? 'text-[#00F0FF]'
                : kpi.isDelayed
                ? 'text-amber-300'
                : 'text-white'
            }`}>
              {kpi.actual}
            </div>

            {/* Expected & Difference Breakdown */}
            <div className="flex items-center justify-between text-[9px] border-t border-[#1E293B] pt-1">
              <span className="text-slate-500">Exp: {kpi.expected}</span>
              <span
                className={`font-bold px-1 rounded ${
                  kpi.difference.startsWith('+')
                    ? 'text-red-400 bg-red-950/50'
                    : kpi.difference.startsWith('-')
                    ? 'text-emerald-400 bg-emerald-950/50'
                    : 'text-slate-400 bg-slate-800/50'
                }`}
              >
                {kpi.difference}
              </span>
            </div>
          </div>
        );
      })}
    </div>
  );
}
