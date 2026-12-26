import React, { useState } from 'react';
import {
  HelpCircle, AlertTriangle, Layers, Wrench, Waves,
  Box, Truck, Anchor, Info, ChevronDown, ChevronUp
} from 'lucide-react';

export default function RootCauseAnalysisCard({ rootCauses = [] }) {
  const [expandedFactor, setExpandedFactor] = useState(null);

  // Section 32 exact factors
  const factors = [
    {
      id: 'BERTH_OCCUPANCY',
      label: 'BERTH OCCUPANCY',
      percentage: 35,
      impact: '+35%',
      color: '#EF4444',
      icon: Layers,
      evidence: '7 of 8 quays actively occupied; JCT-2 & SAGT-1 vessel dwell times exceeding target turnaround by +4.2 hours due to deep-draft bunkering.'
    },
    {
      id: 'VESSEL_ARRIVALS',
      label: 'VESSEL ARRIVALS',
      percentage: 20,
      impact: '+20%',
      color: '#F97316',
      icon: Anchor,
      evidence: 'Vessel arrival bunching: 4 ultra-large container vessels (ULCV) arrived within a 6-hour window ahead of Bay of Bengal seasonal squalls.'
    },
    {
      id: 'YARD_UTILIZATION',
      label: 'YARD UTILIZATION',
      percentage: 15,
      impact: '+15%',
      color: '#F59E0B',
      icon: Box,
      evidence: 'Transshipment container yard reached 84% operational density, triggering gantry re-handling cycles and slowing container discharge to stacks.'
    },
    {
      id: 'GATE_CONGESTION',
      label: 'GATE CONGESTION',
      percentage: 10,
      impact: '+10%',
      color: '#A855F7',
      icon: Truck,
      evidence: 'Inland container depot (ICD) gate processing queues peaked at 38 minutes per drayage truck, causing terminal ingress congestion.'
    },
    {
      id: 'WEATHER',
      label: 'WEATHER',
      percentage: 8,
      impact: '+8%',
      color: '#00F0FF',
      icon: Waves,
      evidence: '28 kn south-westerly wind and 4.5m sea swell delayed pilot launch boardings and restricted tug mooring maneuvers at outer harbour entrance.'
    },
    {
      id: 'EQUIPMENT_AVAILABILITY',
      label: 'EQUIPMENT AVAILABILITY',
      percentage: 7,
      impact: '+7%',
      color: '#64748B',
      icon: Wrench,
      evidence: 'Super post-panamax STS crane #3 at Berth B102 experienced electrical hoist motor maintenance, reducing gross moves to 21/hr.'
    }
  ];

  return (
    <div className="bg-[#070D1E]/95 backdrop-blur-xl border border-slate-700/80 rounded-xl p-3.5 shadow-2xl text-slate-100 flex flex-col gap-2.5 select-none w-full">
      {/* ── Title (Section 32) ── */}
      <div className="flex items-center justify-between border-b border-slate-800/80 pb-2">
        <div className="flex items-center gap-2">
          <HelpCircle className="w-4 h-4 text-amber-400" />
          <h3 className="text-xs font-bold uppercase tracking-wider font-mono text-white">
            WHY IS THE PORT CONGESTED?
          </h3>
        </div>
        <span className="text-[10px] font-mono text-cyan-400 font-semibold flex items-center gap-1">
          <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-pulse" />
          <span>STATIC FACTOR EXAMPLE · SHAP UNAVAILABLE</span>
        </span>
      </div>

      <p className="text-[10px] font-mono text-slate-400">
        Click any factor to expand telemetry evidence and operational attribution:
      </p>

      {/* ── Horizontal Contribution Bars ── */}
      <div className="flex flex-col gap-2">
        {factors.map((f) => {
          const isExpanded = expandedFactor === f.id;
          const IconComponent = f.icon;
          return (
            <div
              key={f.id}
              onClick={() => setExpandedFactor(isExpanded ? null : f.id)}
              className="bg-[#0B132B]/70 border border-slate-800/90 rounded-lg p-2 flex flex-col gap-1.5 hover:border-slate-600 transition-all cursor-pointer group"
            >
              {/* Factor Header & Percentage */}
              <div className="flex items-center justify-between font-mono text-xs">
                <div className="flex items-center gap-2">
                  <IconComponent className="w-3.5 h-3.5" style={{ color: f.color }} />
                  <span className="font-bold text-white tracking-tight text-[11px] group-hover:text-cyan-300 transition-colors">
                    {f.label}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span
                    className="px-1.5 py-0.2 rounded text-[10px] font-extrabold"
                    style={{
                      color: f.color,
                      backgroundColor: `${f.color}15`,
                      border: `1px solid ${f.color}40`
                    }}
                  >
                    {f.impact}
                  </span>
                  {isExpanded ? (
                    <ChevronUp className="w-3.5 h-3.5 text-slate-400" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5 text-slate-400 group-hover:text-white" />
                  )}
                </div>
              </div>

              {/* Horizontal Contribution Bar */}
              <div className="w-full bg-slate-800 h-1.5 rounded-full overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-700"
                  style={{
                    width: `${f.percentage * 2.5}%`,
                    backgroundColor: f.color,
                    boxShadow: `0 0 8px ${f.color}88`
                  }}
                />
              </div>

              {/* Expanded Telemetry Evidence */}
              {isExpanded && (
                <div className="mt-1 pt-1.5 border-t border-slate-800 text-[11px] font-sans text-slate-300 leading-relaxed bg-[#070D1E]/60 p-2 rounded animate-fadeIn">
                  <div className="flex items-center gap-1 text-[10px] font-mono font-bold text-cyan-400 mb-0.5">
                    <Info className="w-3 h-3 text-cyan-400" />
                    <span>OPERATIONAL EVIDENCE & AUDIT:</span>
                  </div>
                  {f.evidence}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
