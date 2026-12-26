import React from 'react';
import {
  AlertTriangle, Clock, Anchor, Box, ArrowUpRight,
  TrendingUp, ShieldAlert, CheckCircle2, ChevronRight,
  Activity, Layers, Radio, Wind, Waves, Eye
} from 'lucide-react';

export default function PortCongestionSummaryCard({
  portData,
  selectedPortCode,
  onSelectPortCode,
  allPorts = [],
  onOpenSimulation,
  onViewQueue
}) {
  const congestionScore = portData?.congestion_score ?? 82;
  const isCritical = congestionScore >= 81;
  const isHigh = congestionScore >= 61 && congestionScore < 81;
  const isMedium = congestionScore >= 31 && congestionScore < 61;
  const isLow = congestionScore <= 30;

  const severityColor = isCritical ? '#EF4444' : isHigh ? '#F97316' : isMedium ? '#F59E0B' : '#10B981';
  const severityLabel = isCritical ? 'CRITICAL' : isHigh ? 'HIGH' : isMedium ? 'MEDIUM' : 'LOW';

  // SVG Gauge calculations
  const radius = 42;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (congestionScore / 100) * circumference;

  const portName = portData?.short_name || 'COLOMBO';
  const country = portData?.country || 'Sri Lanka';
  const locode = portData?.port_code || 'LKCMB';
  const avgWait = portData?.avg_waiting_time || '6h 20m';
  const queueCount = portData?.vessel_queue_count ?? 24;
  const berthUtil = portData?.berth_utilization || '86%';
  const throughputTeu = portData?.teu_throughput_24h ? portData.teu_throughput_24h.toLocaleString() : '18,540';
  const delayImpact = portData?.delay_impact || '+1h 20m';

  // Weather Telemetry
  const weather = portData?.weather || {
    wind_speed_knots: 28.0,
    wave_height_m: 4.5,
    visibility_nm: 6.0,
    risk: 'MEDIUM',
    eta_impact_min: 18
  };

  return (
    <div className="bg-[#070D1E]/95 backdrop-blur-xl border border-slate-700/80 rounded-xl p-4 shadow-2xl text-slate-100 flex flex-col gap-3 max-w-sm w-full select-none">
      {/* ── Title Section ── */}
      <div className="flex items-start justify-between border-b border-slate-800/80 pb-2.5">
        <div>
          <div className="text-[10px] font-mono tracking-wider uppercase text-cyan-400 font-bold flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-[#00F0FF] animate-ping" />
            <span>PORT CONGESTION SUMMARY</span>
          </div>
          <h2 className="text-xl font-extrabold tracking-wide text-white uppercase mt-0.5 font-mono">
            {portName}
          </h2>
          <div className="text-xs font-mono text-slate-300 flex items-center gap-2 mt-0.5">
            <span>{country}</span>
            <span className="text-slate-500">•</span>
            <span className="text-cyan-300 font-bold px-1 py-0.2 bg-cyan-950/80 rounded border border-cyan-800/60">
              UN/LOCODE: {locode}
            </span>
          </div>
        </div>

        {/* Port Switcher Dropdown */}
        <select
          value={selectedPortCode}
          onChange={(e) => onSelectPortCode(e.target.value)}
          className="bg-[#0B132B] border border-slate-700 text-[11px] text-slate-200 rounded px-2 py-1 outline-none hover:border-[#00F0FF] focus:border-[#00F0FF] transition-colors cursor-pointer font-mono"
        >
          {allPorts.map(p => (
            <option key={p.code} value={p.code}>
              {p.name} ({p.code})
            </option>
          ))}
        </select>
      </div>

      {/* ── Current Congestion & Visual Gauge ── */}
      <div className="bg-[#0B132B]/80 p-3 rounded-lg border border-slate-800 flex items-center justify-between">
        {/* Radial Gauge */}
        <div className="relative flex items-center justify-center w-24 h-24 flex-shrink-0">
          <svg className="w-24 h-24 transform -rotate-90">
            <circle
              cx="48"
              cy="48"
              r={radius}
              stroke="#1E293B"
              strokeWidth="7"
              fill="transparent"
            />
            <circle
              cx="48"
              cy="48"
              r={radius}
              stroke={severityColor}
              strokeWidth="7"
              strokeDasharray={circumference}
              strokeDashoffset={strokeDashoffset}
              strokeLinecap="round"
              fill="transparent"
              style={{
                filter: `drop-shadow(0 0 6px ${severityColor})`,
                transition: 'stroke-dashoffset 0.8s ease-in-out'
              }}
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-2xl font-black font-mono tracking-tight" style={{ color: severityColor }}>
              {congestionScore}
            </span>
            <span className="text-[9px] font-mono text-slate-400 uppercase tracking-widest">/ 100</span>
          </div>
        </div>

        {/* State Classification & Subtitle */}
        <div className="flex-1 pl-3.5 flex flex-col justify-center gap-1 font-mono">
          <div className="text-[10px] text-slate-400 uppercase tracking-wider font-semibold">
            CURRENT CONGESTION
          </div>
          <div className="text-base font-black tracking-wider flex items-center gap-1.5" style={{ color: severityColor }}>
            <span className="w-2 h-2 rounded-full animate-ping" style={{ backgroundColor: severityColor }} />
            <span>{severityLabel}</span>
          </div>
          <div className="text-[9px] text-slate-400 mt-1 leading-tight flex flex-col gap-0.5 border-t border-slate-800/80 pt-1">
            <div className="flex items-center justify-between">
              <span>0–30: LOW</span>
              <span className={isLow ? 'text-emerald-400 font-bold' : 'text-slate-600'}>●</span>
            </div>
            <div className="flex items-center justify-between">
              <span>31–60: MEDIUM</span>
              <span className={isMedium ? 'text-amber-400 font-bold' : 'text-slate-600'}>●</span>
            </div>
            <div className="flex items-center justify-between">
              <span>61–80: HIGH</span>
              <span className={isHigh ? 'text-orange-400 font-bold' : 'text-slate-600'}>●</span>
            </div>
            <div className="flex items-center justify-between">
              <span>81–100: CRITICAL</span>
              <span className={isCritical ? 'text-red-400 font-bold' : 'text-slate-600'}>●</span>
            </div>
          </div>
        </div>
      </div>

      {/* ── Key Operational Metrics Grid (Exact Match) ── */}
      <div className="grid grid-cols-2 gap-2 font-mono">
        {/* Average Waiting Time */}
        <div className="bg-[#0B132B]/60 border border-slate-800/90 p-2.5 rounded-lg flex flex-col">
          <span className="text-[10px] text-slate-400 uppercase flex items-center justify-between">
            <span>AVG WAITING TIME</span>
            <Clock className="w-3.5 h-3.5 text-amber-400" />
          </span>
          <span className="text-lg font-extrabold text-amber-300 mt-1">
            {avgWait}
          </span>
          <span className="text-[9px] text-red-400 mt-0.5">
            ▲ +1h 10m baseline
          </span>
        </div>

        {/* Vessels in Queue */}
        <div
          onClick={onViewQueue}
          className="bg-[#0B132B]/60 border border-slate-800/90 p-2.5 rounded-lg flex flex-col hover:border-red-500/50 transition-colors cursor-pointer group"
          title="Click to inspect waiting vessels in anchorage"
        >
          <span className="text-[10px] text-slate-400 uppercase flex items-center justify-between">
            <span>VESSELS IN QUEUE</span>
            <Anchor className="w-3.5 h-3.5 text-red-400 group-hover:animate-bounce" />
          </span>
          <span className="text-lg font-extrabold text-white mt-1 flex items-baseline gap-1">
            <span>{queueCount}</span>
            <span className="text-[10px] text-slate-400 font-normal">vessels</span>
          </span>
          <span className="text-[9px] text-red-400 font-semibold mt-0.5 flex items-center gap-1">
            <span>Outer Anchorage</span>
            <ChevronRight className="w-2.5 h-2.5 text-red-400" />
          </span>
        </div>

        {/* Berth Utilization */}
        <div className="bg-[#0B132B]/60 border border-slate-800/90 p-2.5 rounded-lg flex flex-col">
          <span className="text-[10px] text-slate-400 uppercase flex items-center justify-between">
            <span>BERTH UTILIZATION</span>
            <Layers className="w-3.5 h-3.5 text-cyan-400" />
          </span>
          <span className="text-lg font-extrabold text-white mt-1">
            {berthUtil}
          </span>
          <div className="w-full bg-slate-800 h-1.5 rounded-full mt-1.5 overflow-hidden">
            <div
              className="h-full rounded-full bg-red-500"
              style={{ width: berthUtil }}
            />
          </div>
        </div>

        {/* Expected Delay Impact */}
        <div className="bg-[#0B132B]/60 border border-slate-800/90 p-2.5 rounded-lg flex flex-col">
          <span className="text-[10px] text-slate-400 uppercase flex items-center justify-between">
            <span>EXP DELAY IMPACT</span>
            <AlertTriangle className="w-3.5 h-3.5 text-orange-400" />
          </span>
          <span className="text-lg font-extrabold text-orange-400 mt-1">
            {delayImpact}
          </span>
          <span className="text-[9px] text-slate-400 mt-0.5">
            Compounding turn
          </span>
        </div>
      </div>

      {/* ── Section 34: Port Throughput ── */}
      <div className="bg-[#0B132B]/60 border border-slate-800/90 p-2.5 rounded-lg flex items-center justify-between font-mono">
        <div className="flex items-center gap-2">
          <div className="p-1.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
            <Box className="w-4 h-4" />
          </div>
          <div>
            <span className="text-[10px] text-slate-400 block uppercase">
              PORT THROUGHPUT: TEU / 24H
            </span>
            <div className="flex items-center gap-2">
              <span className="text-base font-bold text-white">{throughputTeu}</span>
              <span className="text-[10px] text-slate-400">/ 24,000 TEU Cap</span>
            </div>
          </div>
        </div>
        <div className="text-right">
          <span className="text-xs font-bold text-emerald-400">77% Util</span>
          <span className="text-[9px] text-slate-400 block font-normal flex items-center gap-0.5 justify-end">
            <TrendingUp className="w-3 h-3 text-emerald-400" />
            +4.2% DoD
          </span>
        </div>
      </div>

      {/* ── Section 35: Weather Impact Telemetry ── */}
      <div className="bg-[#0B132B]/50 border border-slate-800/80 p-2 rounded-lg flex items-center justify-between text-[10px] font-mono text-slate-300">
        <div className="flex items-center gap-1">
          <Wind className="w-3 h-3 text-cyan-400" />
          <span>WIND {weather.wind_speed_knots || 28} kn</span>
        </div>
        <div className="flex items-center gap-1">
          <Waves className="w-3 h-3 text-blue-400" />
          <span>WAVES {weather.wave_height_m || 4.5} m</span>
        </div>
        <div className="flex items-center gap-1 text-amber-300 font-bold">
          <span>RISK: {weather.risk || 'MEDIUM'}</span>
        </div>
        <div className="text-red-400 font-semibold">
          +{weather.eta_impact_min || 18}m ETA
        </div>
      </div>

      {/* ── Action CTA Button ── */}
      <button
        onClick={onOpenSimulation}
        className="w-full py-2 px-3 bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-slate-950 font-extrabold font-mono text-xs rounded-lg transition-all flex items-center justify-center gap-2 shadow-[0_0_15px_rgba(0,240,255,0.3)] cursor-pointer"
      >
        <Activity className="w-4 h-4 text-slate-950" />
        <span>EVALUATE DIVERSION ALTERNATIVES</span>
        <ChevronRight className="w-3.5 h-3.5 text-slate-950" />
      </button>
    </div>
  );
}
