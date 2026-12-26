import React, { useState } from 'react';
import {
  AlertTriangle, Navigation, Clock, Activity, Crosshair,
  ChevronDown, ChevronUp, Sparkles, ShieldAlert, Eye
} from 'lucide-react';

const CAUSES = [
  { key: 'WEATHER', label: 'Weather Avoidance', pct: 42, color: 'bg-amber-400' },
  { key: 'TRAFFIC', label: 'Traffic Avoidance', pct: 31, color: 'bg-cyan-400' },
  { key: 'ROUTE',   label: 'Route Change',       pct: 17, color: 'bg-purple-400' },
  { key: 'UNKNOWN', label: 'Unknown',             pct: 10, color: 'bg-slate-500' },
];

export default function AnomalyInvestigationPanel({
  vessel = {},
  anomalyData = {},
  onInvestigate = () => {},
  onSimulate = () => {},
  className = ''
}) {
  const [showRootCause, setShowRootCause] = useState(true);

  const {
    score = 78,
    confidence = 94,
    routeDeviation = '2.4 NM',
    headingDeviation = '18°',
    speedDeviation = '+3.2 kn',
    timeDeviation = '+21 min',
    status = 'INVESTIGATION REQUIRED',
    detectedAt = '12:30 UTC',
    course = '271°',
    expectedCourse = '289°',
    speed = '14.2 kn',
    expectedSpeed = '12.5 kn',
    location = '07° 12.3\' N, 79° 45.4\' E',
    isInvestigating = false,
  } = anomalyData;

  const riskColor = score >= 80 ? 'text-red-400' : score >= 60 ? 'text-amber-400' : 'text-emerald-400';
  const riskBg    = score >= 80 ? 'bg-red-950/60 border-red-500/50' : score >= 60 ? 'bg-amber-950/60 border-amber-500/50' : 'bg-emerald-950/60 border-emerald-500/50';
  const riskLabel = score >= 80 ? 'HIGH' : score >= 60 ? 'MEDIUM' : 'LOW';

  return (
    <div className={`bg-[#070D1E]/95 backdrop-blur-md border border-[#1E293B] rounded-xl p-3.5 shadow-2xl font-mono text-xs select-none space-y-3 ${className}`}>
      {/* Header */}
      <div className="flex items-center justify-between border-b border-[#1E293B] pb-2">
        <div className="flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-red-400" />
          <span className="font-extrabold text-white text-[12px] tracking-wider uppercase">ANOMALY INVESTIGATION</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className={`px-2 py-0.5 rounded-full font-bold text-[9px] border ${riskBg} ${riskColor}`}>
            {riskLabel}
          </span>
          <span className="px-2 py-0.5 rounded-full bg-cyan-950/80 border border-cyan-500/40 text-[#00F0FF] text-[9px] font-bold">
            ● LIVE AIS
          </span>
        </div>
      </div>

      {/* Score */}
      <div className="grid grid-cols-2 gap-2">
        <div className="bg-[#0B132B] border border-red-500/30 rounded-lg p-2.5">
          <div className="text-[9px] text-red-300 uppercase tracking-wider font-semibold mb-0.5">ANOMALY SCORE</div>
          <div className="text-2xl font-extrabold text-red-400">{score}<span className="text-sm text-slate-500">/100</span></div>
          <div className="text-[8px] text-slate-400">Confidence: <strong className="text-white">{confidence}%</strong></div>
        </div>
        <div className="bg-[#0B132B] border border-[#1E293B] rounded-lg p-2.5 space-y-1">
          <div className="text-[9px] text-slate-400 uppercase tracking-wider font-semibold">DEVIATIONS</div>
          <div className="flex justify-between text-[10px]"><span className="text-slate-400">Route</span><span className="text-red-400 font-bold">{routeDeviation}</span></div>
          <div className="flex justify-between text-[10px]"><span className="text-slate-400">Heading</span><span className="text-amber-400 font-bold">{headingDeviation}</span></div>
          <div className="flex justify-between text-[10px]"><span className="text-slate-400">Speed</span><span className="text-amber-400 font-bold">{speedDeviation}</span></div>
        </div>
      </div>

      {/* Telemetry */}
      <div className="bg-[#0B132B]/80 border border-[#1E293B] rounded-lg p-2.5 space-y-1 text-[11px]">
        <div className="text-[9px] text-slate-400 uppercase font-bold mb-1">VESSEL TELEMETRY</div>
        {[
          ['Vessel',          vessel.name || 'MSC LONDON',         'text-white'],
          ['Detection Time',  detectedAt,                           'text-slate-300'],
          ['Location',        location,                             'text-[#00F0FF]'],
          ['Course',          course,                               'text-white'],
          ['Expected Course', expectedCourse,                       'text-cyan-400'],
          ['Speed',           speed,                                'text-white'],
          ['Expected Speed',  expectedSpeed,                        'text-cyan-400'],
          ['Time Impact',     timeDeviation,                        'text-amber-400'],
        ].map(([label, value, vClass]) => (
          <div key={label} className="flex justify-between">
            <span className="text-slate-400">{label}</span>
            <span className={`font-bold ${vClass}`}>{value}</span>
          </div>
        ))}
        <div className="flex justify-between pt-1.5 border-t border-[#1E293B]">
          <span className="text-slate-400">Status</span>
          <span className="text-amber-400 font-extrabold text-[10px]">{status}</span>
        </div>
      </div>

      {/* AI Root Cause */}
      <div className="border border-[#1E293B] rounded-lg overflow-hidden">
        <button
          onClick={() => setShowRootCause(p => !p)}
          className="w-full flex items-center justify-between px-3 py-2 bg-[#0B132B]/80 hover:bg-[#0B132B] transition-colors cursor-pointer"
        >
          <span className="flex items-center gap-1.5 text-[10px] font-bold text-white uppercase tracking-wider">
            <Sparkles className="w-3 h-3 text-[#00F0FF]" />
            AI ROOT CAUSE ANALYSIS
          </span>
          {showRootCause ? <ChevronUp className="w-3.5 h-3.5 text-slate-400" /> : <ChevronDown className="w-3.5 h-3.5 text-slate-400" />}
        </button>
        {showRootCause && (
          <div className="p-3 space-y-2 bg-[#070D1E]/60">
            <div className="text-[9px] text-slate-400 italic">LIKELY CAUSE — not a definitive determination</div>
            {CAUSES.map(c => (
              <div key={c.key} className="space-y-0.5">
                <div className="flex justify-between text-[10px]">
                  <span className="text-slate-300 font-bold">{c.label}</span>
                  <span className="text-white font-extrabold">{c.pct}%</span>
                </div>
                <div className="w-full bg-slate-900 rounded-full h-1.5">
                  <div className={`${c.color} h-1.5 rounded-full transition-all`} style={{ width: `${c.pct}%` }} />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* AI Recommendation */}
      <div className="bg-cyan-950/20 border border-cyan-500/30 rounded-lg p-2.5 space-y-2">
        <div className="flex items-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5 text-[#00F0FF]" />
          <span className="text-[10px] font-extrabold text-[#00F0FF] uppercase tracking-wider">AI RECOMMENDATION</span>
        </div>
        <p className="text-[10px] text-slate-300">Return to expected trajectory. Current deviation is <strong className="text-red-400">{routeDeviation}</strong> outside planned corridor.</p>
        <div className="flex justify-between text-[10px]">
          <span className="text-slate-400">ETA Recovery</span>
          <span className="text-emerald-400 font-bold">~13 min</span>
        </div>
        <div className="flex justify-between text-[10px]">
          <span className="text-slate-400">Risk</span>
          <span className="text-emerald-400 font-bold">LOW</span>
        </div>
        <div className="flex justify-between text-[10px]">
          <span className="text-slate-400">Confidence</span>
          <span className="text-white font-bold">91%</span>
        </div>
      </div>

      {/* Action Buttons */}
      <div className="flex gap-2 pt-1">
        <button
          onClick={onSimulate}
          className="flex-1 py-1.5 rounded-lg bg-[#00F0FF]/15 hover:bg-[#00F0FF]/30 border border-[#00F0FF]/40 text-[#00F0FF] font-bold text-[10px] uppercase tracking-wider transition-all"
        >
          SIMULATE
        </button>
        <button
          onClick={onInvestigate}
          className={`flex-1 py-1.5 rounded-lg font-bold text-[10px] uppercase tracking-wider border transition-all ${
            isInvestigating
              ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-300'
              : 'bg-red-500/15 hover:bg-red-500/30 border-red-500/40 text-red-300'
          }`}
        >
          {isInvestigating ? '✓ DISPATCHED' : 'INVESTIGATE'}
        </button>
        <button
          className="flex-1 py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/30 border border-amber-500/40 text-amber-300 font-bold text-[10px] uppercase tracking-wider transition-all"
        >
          ESCALATE
        </button>
      </div>
    </div>
  );
}
