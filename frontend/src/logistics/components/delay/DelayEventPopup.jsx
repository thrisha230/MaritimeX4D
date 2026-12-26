import React from 'react';
import {
  AlertTriangle, Wind, Waves, Gauge, ShieldCheck,
  X, ArrowRight, Zap, ExternalLink
} from 'lucide-react';

export default function DelayEventPopup({
  eventTitle = 'Delay event detected',
  cause = 'Voyage delay requires operational review',
  vesselName = 'MSC LONDON',
  location = "06° 12' 44\" N, 80° 04' 18\" E",
  locationName = 'Approach to Port of Colombo (Arabian Sea / Laccadive Sea)',
  duration = '2h 30m',
  speedReduction = '14.2 kn → 8.7 kn',
  weather = 'Heavy wind & monsoon swell',
  wind = '28 kn',
  waves = '4.5 m',
  delayImpact = '+2h 30m',
  confidence = '91%',
  onClose = null,
  onViewEvent = null
}) {
  return (
    <div
      className="absolute top-20 left-1/2 -translate-x-1/2 md:translate-x-0 md:left-24 z-30 w-84 max-w-[92vw] bg-[#070D1E]/95 backdrop-blur-xl border border-red-500/60 rounded-2xl p-4 text-xs font-mono shadow-2xl text-slate-100 select-none animate-scale-in"
      style={{
        boxShadow: '0 25px 60px rgba(0, 0, 0, 0.9), 0 0 30px rgba(239, 68, 68, 0.3)'
      }}
    >
      {/* ── Header ── */}
      <div className="flex items-center justify-between border-b border-[#1E293B] pb-2.5">
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 rounded-lg bg-red-950/80 border border-red-500/50 flex items-center justify-center text-red-400">
            <AlertTriangle className="w-3.5 h-3.5" />
          </div>
          <div>
            <h4 className="text-xs font-black text-white uppercase tracking-wider">
              {eventTitle}
            </h4>
            <span className="text-[9px] text-red-400 font-bold">
              ACTIVE VOYAGE ANOMALY
            </span>
          </div>
        </div>

        {onClose && (
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* ── Key Facts ── */}
      <div className="py-2.5 space-y-2 border-b border-[#1E293B]/70 text-[11px]">
        <div className="rounded-lg border border-amber-500/30 bg-amber-950/25 p-2">
          <span className="block text-[9px] font-black uppercase tracking-wider text-amber-300">Confirmed delay cause</span>
          <span className="mt-1 block text-[10px] leading-relaxed text-slate-200">{cause}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-slate-400">Vessel:</span>
          <span className="text-white font-extrabold">{vesselName}</span>
        </div>

        <div>
          <span className="text-slate-400 block">Location:</span>
          <span className="text-[#00F0FF] font-bold block">{location}</span>
          <span className="text-[9px] text-slate-500 truncate block">{locationName}</span>
        </div>

        <div className="flex justify-between items-center">
          <span className="text-slate-400">Duration:</span>
          <span className="text-white font-bold">{duration}</span>
        </div>

        <div className="flex justify-between items-center">
          <span className="text-slate-400">Speed Reduction:</span>
          <span className="text-amber-400 font-bold">{speedReduction}</span>
        </div>

        <div className="p-2 rounded-lg bg-[#0B132B] border border-[#1E293B] space-y-1">
          <div className="flex justify-between text-[10px]">
            <span className="text-slate-400 flex items-center gap-1">
              <Wind className="w-3 h-3 text-cyan-400" /> Wind:
            </span>
            <span className="text-white font-bold">{wind}</span>
          </div>
          <div className="flex justify-between text-[10px]">
            <span className="text-slate-400 flex items-center gap-1">
              <Waves className="w-3 h-3 text-blue-400" /> Waves:
            </span>
            <span className="text-white font-bold">{waves}</span>
          </div>
        </div>

        <div className="flex justify-between items-center pt-1">
          <span className="text-slate-400">Delay Impact:</span>
          <span className="text-lg font-black text-[#EF4444]">{delayImpact}</span>
        </div>

        <div className="flex justify-between items-center text-[10px]">
          <span className="text-slate-400">Model Confidence:</span>
          <span className="text-emerald-400 font-bold flex items-center gap-1">
            <ShieldCheck className="w-3 h-3" /> {confidence}
          </span>
        </div>
      </div>

      {/* ── Actions ── */}
      <div className="pt-2 flex items-center gap-2">
        <button
          onClick={onViewEvent}
          className="flex-1 py-1.5 px-3 rounded-lg bg-red-600 hover:bg-red-500 text-white text-[10px] font-black uppercase tracking-wider transition-colors shadow-lg flex items-center justify-center gap-1.5"
        >
          <span>VIEW EVENT DETAILS</span>
          <ExternalLink className="w-3 h-3" />
        </button>

        <button
          onClick={onClose}
          className="py-1.5 px-3 rounded-lg bg-[#0B132B] hover:bg-slate-800 text-slate-300 text-[10px] font-bold border border-[#1E293B] transition-colors"
        >
          DISMISS
        </button>
      </div>
    </div>
  );
}
