import React, { useState } from 'react';
import {
  Anchor, CloudRain, Gauge, Route, HelpCircle,
  TrendingDown, Zap, CheckCircle2, ShieldAlert, ArrowUpRight
} from 'lucide-react';

export default function DelayForecastCard({
  predictedDelay = '+2h 30m',
  delayProbability = 72,
  aiConfidence = 81,
  finalPredictedDelay = '+3h 10m',
  recoverableTime = '+40m',
  expectedRecovery = '+40m if speed increased by 2.0 knots',
  mainFactors = [
    { factor: 'Port Congestion', delay: '+1h 20m', percentage: 48, color: 'text-[#EF4444]', icon: Anchor, bg: 'bg-red-500/10' },
    { factor: 'Adverse Weather', delay: '+40m', percentage: 27, color: 'text-[#F97316]', icon: CloudRain, bg: 'bg-orange-500/10' },
    { factor: 'Speed Reduction', delay: '+20m', percentage: 18, color: 'text-[#F59E0B]', icon: Gauge, bg: 'bg-amber-500/10' },
    { factor: 'Route Deviation', delay: '+10m', percentage: 7, color: 'text-[#00F0FF]', icon: Route, bg: 'bg-cyan-500/10' }
  ],
  onSelectFactor = null,
  activeFactor = null,
  onOpenDetails = null
}) {
  const [showProbTooltip, setShowProbTooltip] = useState(false);
  const [hoveredFactor, setHoveredFactor] = useState(null);

  // Speedometer needle angle (-90deg to +90deg across 180deg semicircle)
  // Normalized value around 72%
  const needleAngle = -90 + (delayProbability / 100) * 180;

  return (
    <div
      className="w-84 bg-[#070D1E]/92 backdrop-blur-2xl border border-[#1E293B] hover:border-cyan-500/40 rounded-2xl p-4 text-xs font-mono shadow-2xl space-y-3 pointer-events-auto select-none transition-all duration-300"
      style={{
        boxShadow: '0 20px 50px rgba(0, 0, 0, 0.85), 0 0 25px rgba(239, 68, 68, 0.12)'
      }}
    >
      {/* ── Card Header: DELAY FORECAST ── */}
      <div className="flex items-center justify-between border-b border-[#1E293B] pb-2">
        <div className="flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-full bg-[#EF4444] shadow-[0_0_8px_rgba(239,68,68,0.8)] animate-pulse" />
          <h3 className="text-xs font-black text-white uppercase tracking-widest flex items-center gap-1.5">
            DELAY FORECAST
          </h3>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="px-2 py-0.5 rounded bg-red-950/80 border border-red-500/50 text-[9px] font-bold text-red-400">
            ● CRITICAL
          </span>
          <span className="px-1.5 py-0.5 rounded bg-purple-950/80 border border-purple-500/40 text-[8px] font-bold text-purple-300">
            AI PREDICTED
          </span>
        </div>
      </div>

      {/* ── Main Predicted Delay Metric ── */}
      <div className="bg-[#0B132B]/80 border border-red-500/20 rounded-xl p-3">
        <div className="flex items-center justify-between">
          <span className="text-[10px] text-slate-400 uppercase tracking-wider font-bold">
            Active Voyage Delay
          </span>
          <span className="text-[9px] text-slate-400">vs Reference ETA</span>
        </div>
        <div className="flex items-baseline justify-between mt-1">
          <span className="text-3xl font-black text-[#EF4444] tracking-tight drop-shadow-[0_0_15px_rgba(239,68,68,0.5)]">
            {predictedDelay}
          </span>
          <div className="text-right">
            <span className="text-[9px] text-slate-400 block">Final Forecast</span>
            <span className="text-xs font-extrabold text-amber-400">{finalPredictedDelay}</span>
          </div>
        </div>

        {/* Recoverable Time Pill */}
        <div className="mt-2.5 pt-2 border-t border-slate-800/80 flex items-center justify-between text-[10px]">
          <span className="text-slate-400 flex items-center gap-1">
            <Zap className="w-3 h-3 text-emerald-400" />
            Recoverable Time:
          </span>
          <span className="font-extrabold text-emerald-400 bg-emerald-950/60 px-2 py-0.5 rounded border border-emerald-500/40">
            {recoverableTime}
          </span>
        </div>
      </div>

      {/* ── Progress Indicators: Delay Probability & AI Confidence ── */}
      <div className="space-y-2.5 pt-0.5">
        {/* Delay Probability */}
        <div className="relative">
          <div className="flex justify-between items-center text-[11px] mb-1">
            <div className="flex items-center gap-1 text-slate-300">
              <span className="font-semibold">Delay Probability</span>
              <button
                type="button"
                onMouseEnter={() => setShowProbTooltip(true)}
                onMouseLeave={() => setShowProbTooltip(false)}
                className="text-slate-500 hover:text-white"
              >
                <HelpCircle className="w-3 h-3" />
              </button>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="px-1.5 py-0.2 rounded bg-red-950 text-red-300 text-[9px] font-bold border border-red-500/30">
                HIGH RISK
              </span>
              <span className="font-extrabold text-white text-xs">{delayProbability}%</span>
            </div>
          </div>
          <div className="w-full h-1.5 bg-[#0B132B] rounded-full overflow-hidden border border-slate-800">
            <div
              className="h-full bg-gradient-to-r from-red-600 via-red-500 to-rose-400 rounded-full transition-all duration-700 shadow-[0_0_10px_rgba(239,68,68,0.6)]"
              style={{ width: `${delayProbability}%` }}
            />
          </div>

          {showProbTooltip && (
            <div className="absolute left-0 top-full mt-1.5 p-2 bg-[#0B132B] border border-cyan-500/50 rounded-lg text-[9px] text-slate-200 z-50 shadow-2xl leading-relaxed max-w-xs">
              Probability that arrival delay exceeds 30 minutes, computed from Colombo berth queue, AIS kinematic deceleration, and Bay of Bengal monsoon swell.
            </div>
          )}
        </div>

        {/* AI Confidence */}
        <div>
          <div className="flex justify-between items-center text-[11px] mb-1">
            <span className="text-slate-300 font-semibold">AI Confidence Score</span>
            <span className="font-extrabold text-[#00F0FF] text-xs">{aiConfidence}%</span>
          </div>
          <div className="w-full h-1.5 bg-[#0B132B] rounded-full overflow-hidden border border-slate-800">
            <div
              className="h-full bg-gradient-to-r from-cyan-600 to-[#00F0FF] rounded-full transition-all duration-700 shadow-[0_0_10px_rgba(0,240,255,0.5)]"
              style={{ width: `${aiConfidence}%` }}
            />
          </div>
        </div>
      </div>

      {/* ── Main Factors Breakdown ── */}
      <div className="pt-2 border-t border-[#1E293B] space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
            DELAY ATTRIBUTION
          </span>
          <span className="text-[9px] text-slate-500 font-medium">Click to filter</span>
        </div>

        {/* Stacked Percentage Bar */}
        <div className="w-full h-2 rounded-full overflow-hidden flex bg-[#0B132B] border border-slate-800">
          <div style={{ width: '48%' }} className="bg-[#EF4444]" title="Port Congestion: 48%" />
          <div style={{ width: '27%' }} className="bg-[#F97316]" title="Weather: 27%" />
          <div style={{ width: '18%' }} className="bg-[#F59E0B]" title="Speed Loss: 18%" />
          <div style={{ width: '7%' }} className="bg-[#00F0FF]" title="Route Deviation: 7%" />
        </div>

        <div className="space-y-1.5">
          {mainFactors.map((item) => {
            const Icon = item.icon || Gauge;
            const isSelected = activeFactor === item.factor;
            const isHovered = hoveredFactor === item.factor;

            return (
              <div
                key={item.factor}
                onClick={() => onSelectFactor && onSelectFactor(item.factor)}
                onMouseEnter={() => setHoveredFactor(item.factor)}
                onMouseLeave={() => setHoveredFactor(null)}
                className={`flex items-center justify-between p-1.5 rounded-lg border transition-all cursor-pointer ${
                  isSelected
                    ? 'bg-cyan-950/60 border-[#00F0FF] shadow-[0_0_10px_rgba(0,240,255,0.2)]'
                    : isHovered
                    ? 'bg-[#0B132B] border-slate-600'
                    : 'bg-[#0B132B]/60 border-transparent hover:border-[#1E293B]'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <div className={`p-1 rounded ${item.bg || 'bg-slate-800'} text-slate-300`}>
                    <Icon className="w-3 h-3" />
                  </div>
                  <span className="text-slate-200 text-[11px] truncate font-semibold">
                    {item.factor}
                  </span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-[10px] text-slate-400 font-bold">{item.percentage}%</span>
                  <span className={`text-[11px] font-extrabold ${item.color || 'text-red-400'}`}>
                    {item.delay}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* ── Expected Recovery + Speedometer Gauge ── */}
      <div className="pt-2 border-t border-[#1E293B] space-y-1.5">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
            RECOVERY POTENTIAL
          </span>
          <span className="text-[9px] text-emerald-400 font-bold">FEASIBLE</span>
        </div>

        <p className="text-[10px] text-emerald-400 font-bold leading-tight flex items-center gap-1.5">
          <Zap className="w-3 h-3 shrink-0" />
          <span>{expectedRecovery}</span>
        </p>

        {/* Semi-circular Speedometer SVG Gauge */}
        <div className="flex flex-col items-center justify-center pt-1">
          <div className="relative w-36 h-20 flex items-end justify-center">
            <svg viewBox="0 0 160 90" className="w-full h-full overflow-visible">
              <defs>
                <linearGradient id="gaugeGradient" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#EF4444" />
                  <stop offset="45%" stopColor="#F59E0B" />
                  <stop offset="75%" stopColor="#10B981" />
                  <stop offset="100%" stopColor="#00F0FF" />
                </linearGradient>
              </defs>

              {/* Background Arch Track */}
              <path
                d="M 20 80 A 60 60 0 0 1 140 80"
                fill="none"
                stroke="#1E293B"
                strokeWidth="10"
                strokeLinecap="round"
              />

              {/* Value Arc */}
              <path
                d="M 20 80 A 60 60 0 0 1 140 80"
                fill="none"
                stroke="url(#gaugeGradient)"
                strokeWidth="10"
                strokeDasharray="188.5"
                strokeDashoffset="48"
                strokeLinecap="round"
              />

              {/* Center Hub */}
              <circle cx="80" cy="80" r="5" fill="#00F0FF" />

              {/* Needle Indicator */}
              <g transform={`rotate(${needleAngle}, 80, 80)`} style={{ transition: 'transform 1s cubic-bezier(0.34, 1.56, 0.64, 1)' }}>
                <line
                  x1="80"
                  y1="80"
                  x2="80"
                  y2="28"
                  stroke="#FFFFFF"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  filter="drop-shadow(0 0 4px rgba(255,255,255,0.8))"
                />
                <polygon points="77,35 83,35 80,24" fill="#00F0FF" />
              </g>
            </svg>

            {/* Gauge Labels */}
            <span className="absolute left-1 bottom-0 text-[8px] text-slate-500 font-bold">0m</span>
            <span className="absolute right-1 bottom-0 text-[8px] text-emerald-400 font-bold">+60m</span>
          </div>
        </div>
      </div>
    </div>
  );
}
