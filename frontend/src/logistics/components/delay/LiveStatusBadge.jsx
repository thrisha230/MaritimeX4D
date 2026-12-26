import React from 'react';
import { Radio, CloudRain, Anchor, Sparkles, Cpu, PlayCircle } from 'lucide-react';

export const BADGE_TYPES = {
  AIS: {
    label: 'LIVE AIS',
    color: 'text-emerald-400',
    bg: 'bg-emerald-950/80',
    border: 'border-emerald-500/40',
    dot: 'bg-emerald-400 animate-pulse',
    icon: Radio,
    subtext: 'Satellite Telemetry'
  },
  WEATHER: {
    label: 'LIVE WEATHER',
    color: 'text-cyan-400',
    bg: 'bg-cyan-950/80',
    border: 'border-cyan-500/40',
    dot: 'bg-cyan-400 animate-pulse',
    icon: CloudRain,
    subtext: 'ECMWF Ocean Model'
  },
  PORT: {
    label: 'LIVE PORT DATA',
    color: 'text-amber-400',
    bg: 'bg-amber-950/80',
    border: 'border-amber-500/40',
    dot: 'bg-amber-400 animate-pulse',
    icon: Anchor,
    subtext: 'SLPA Port Authority'
  },
  PREDICTION: {
    label: 'AI PREDICTION',
    color: 'text-purple-400',
    bg: 'bg-purple-950/80',
    border: 'border-purple-500/40',
    dot: 'bg-purple-400 animate-pulse',
    icon: Sparkles,
    subtext: 'STATIC EXAMPLE'
  },
  SIMULATION: {
    label: 'DIGITAL TWIN SIM',
    color: 'text-rose-400',
    bg: 'bg-rose-950/80',
    border: 'border-rose-500/40',
    dot: 'bg-rose-400 animate-pulse',
    icon: Cpu,
    subtext: 'Kinematic Sandbox'
  },
  DEMO: {
    label: 'DEMO MODE',
    color: 'text-slate-400',
    bg: 'bg-slate-900/80',
    border: 'border-slate-600/40',
    dot: 'bg-slate-400',
    icon: PlayCircle,
    subtext: 'Synthetic Cache'
  }
};

export default function LiveStatusBadge({
  type = 'AIS',
  timestamp = '12s ago',
  showSubtext = false,
  className = ''
}) {
  const config = BADGE_TYPES[type] || BADGE_TYPES.AIS;
  const Icon = config.icon;

  return (
    <div
      className={`inline-flex items-center gap-2 px-2.5 py-1 rounded-lg ${config.bg} border ${config.border} font-mono select-none ${className}`}
      title={`${config.label} - ${config.subtext}`}
    >
      <span className={`w-2 h-2 rounded-full ${config.dot}`} />
      <Icon className={`w-3 h-3 ${config.color}`} />
      <div className="flex flex-col">
        <div className="flex items-center gap-1.5 leading-none">
          <span className={`text-[10px] font-black tracking-wider uppercase ${config.color}`}>
            {config.label}
          </span>
          {timestamp && (
            <span className="text-[9px] text-slate-400 font-medium">({timestamp})</span>
          )}
        </div>
        {showSubtext && (
          <span className="text-[8px] text-slate-400 tracking-tight leading-tight mt-0.5">
            {config.subtext}
          </span>
        )}
      </div>
    </div>
  );
}
