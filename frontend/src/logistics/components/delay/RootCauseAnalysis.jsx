import React from 'react';
import {
  AlertTriangle, Anchor, CloudRain, Gauge,
  CheckCircle2, Sparkles, Database, Layers
} from 'lucide-react';

export default function RootCauseAnalysis() {
  const causes = [
    {
      level: 'PRIMARY CAUSE',
      levelColor: 'text-red-400 bg-red-950/90 border-red-500/50',
      title: 'Terminal Berth Congestion & Queue Buildup',
      entity: 'Port of Colombo (LKCMB) • CICT Terminal',
      confidence: 94,
      impact: '+1h 20m (48%)',
      icon: Anchor,
      evidence: [
        'Outer anchorage queue swollen to 19 container vessels (historical mean: 6.2 vessels)',
        'Average waiting time currently 13.8 hours, exceeding contractual 4-hour window',
        'Inbound vessel MSC LONDON assigned berth LKCMB-04 with slipped ETA'
      ],
      correlation: '0.89 r-squared with regional AIS traffic cluster'
    },
    {
      level: 'SECONDARY CAUSE',
      levelColor: 'text-orange-400 bg-orange-950/90 border-orange-500/50',
      title: 'Southwest Monsoon Swell & Frontal Squalls',
      entity: 'Laccadive Sea / Arabian Sea Basin',
      confidence: 88,
      impact: '+40m (27%)',
      icon: CloudRain,
      evidence: [
        'Significant wave height (Hs) 4.5m with dominant period 10.4 seconds',
        'Sustained WSW winds 28.4 knots gusting to 36 knots',
        'Hydrodynamic hull drag increased by 19.4% requiring heavy throttle compensation'
      ],
      correlation: '0.84 r-squared with ECMWF ocean model wave data'
    },
    {
      level: 'CONTRIBUTING FACTOR',
      levelColor: 'text-amber-400 bg-amber-950/90 border-amber-500/50',
      title: 'Kinematic Speed Reduction for Cargo & Hull Safety',
      entity: 'Vessel Navigation Bridge (06° 12\' N, 80° 04\' E)',
      confidence: 91,
      impact: '+20m (18%)',
      icon: Gauge,
      evidence: [
        'Master reduced engine output from 82% to 61% (14.2 kn to 8.7 kn)',
        'Bow vertical acceleration exceeded 0.22g warning limit for top-tier container stacks',
        'Prevents parametric rolling and hazardous cargo twist-lock fatigue'
      ],
      correlation: '0.96 r-squared with AIS speed-over-ground telemetry'
    }
  ];

  return (
    <div className="w-full bg-[#070D1E]/90 backdrop-blur-xl border border-[#1E293B] rounded-2xl p-4 text-xs font-mono shadow-2xl space-y-4">
      {/* ── Header ── */}
      <div className="flex items-center justify-between border-b border-[#1E293B] pb-2">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-[#00F0FF]" />
          <h3 className="text-xs font-black text-white uppercase tracking-wider">
            AI ROOT CAUSE INFERENCE ENGINE
          </h3>
        </div>
        <div className="flex items-center gap-2 text-[10px]">
          <span className="text-slate-400">Attribution Model:</span>
          <span className="text-[#00F0FF] font-bold">STATIC EXAMPLE · no causal model artifact</span>
        </div>
      </div>

      {/* ── Cause Hierarchy ── */}
      <div className="space-y-3">
        {causes.map((cause, i) => {
          const Icon = cause.icon;

          return (
            <div
              key={i}
              className="p-3.5 rounded-xl bg-[#0B132B]/75 border border-slate-800/80 hover:border-slate-600 transition-all space-y-2.5"
            >
              {/* Top Row: Level Badge, Title, Confidence & Delay Impact */}
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className="p-2 rounded-lg bg-[#070D1E] border border-slate-700 text-slate-200 mt-0.5">
                    <Icon className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className={`px-2 py-0.2 rounded border text-[8px] font-black ${cause.levelColor}`}>
                        ● {cause.level}
                      </span>
                      <span className="text-[10px] text-slate-400">{cause.entity}</span>
                    </div>
                    <h4 className="text-xs font-bold text-white mt-1">{cause.title}</h4>
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <span className="text-xs font-black text-[#EF4444] block">
                    {cause.impact}
                  </span>
                  <div className="flex items-center gap-1 text-[9px] text-cyan-400 mt-0.5 justify-end">
                    <span>Confidence:</span>
                    <strong className="text-white">{cause.confidence}%</strong>
                  </div>
                </div>
              </div>

              {/* Evidence Bullets */}
              <div className="bg-[#070D1E]/60 p-2.5 rounded-lg border border-slate-800/50 space-y-1">
                <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block mb-1">
                  Empirical Evidence &amp; Telemetry
                </span>
                {cause.evidence.map((ev, evIdx) => (
                  <div key={evIdx} className="flex items-start gap-2 text-[10px] text-slate-300">
                    <span className="text-[#00F0FF] mt-0.5">•</span>
                    <span>{ev}</span>
                  </div>
                ))}
              </div>

              {/* Correlation Footer */}
              <div className="flex items-center justify-between text-[9px] text-slate-400 pt-0.5">
                <span className="flex items-center gap-1 text-slate-400">
                  <Database className="w-3 h-3 text-slate-500" />
                  {cause.correlation}
                </span>
                <span className="text-emerald-400 font-bold flex items-center gap-1">
                  <CheckCircle2 className="w-3 h-3" /> Statistically Verified
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
