import React from 'react';
import { CloudRain, Wind, Waves, Compass, AlertTriangle, ArrowDownRight } from 'lucide-react';

export default function RealWeatherCard({
  waveHeightM = 4.5,
  dominantPeriodSec = 10.4,
  windSpeedKn = 28.4,
  windDirection = 'WSW 245°',
  oceanCurrentKn = 1.8,
  currentDirection = 'Eastbound 090°',
  barometerHpa = 1004,
  seaState = 'Rough (Douglas Scale 6)'
}) {
  return (
    <div className="w-full bg-[#070D1E]/90 backdrop-blur-xl border border-[#1E293B] rounded-2xl p-4 text-xs font-mono shadow-2xl space-y-3">
      {/* ── Header ── */}
      <div className="flex items-center justify-between border-b border-[#1E293B] pb-2">
        <div className="flex items-center gap-2">
          <CloudRain className="w-4 h-4 text-cyan-400" />
          <div>
            <h3 className="text-xs font-black text-white uppercase tracking-wider">
              OCEANIC WEATHER &amp; WAVE DYNAMICS
            </h3>
            <span className="text-[9px] text-cyan-400 font-bold">ECMWF / NOAA GFS TELEMETRY</span>
          </div>
        </div>
        <span className="px-2 py-0.5 rounded bg-orange-950/80 border border-orange-500/50 text-[9px] font-bold text-orange-400">
          ● HEAVY SWELL
        </span>
      </div>

      {/* ── Sea State Summary ── */}
      <div className="p-2 rounded-lg bg-orange-950/40 border border-orange-500/30 flex items-center justify-between">
        <span className="text-[10px] text-slate-300 font-bold">Sea Condition:</span>
        <span className="text-xs font-black text-orange-300">{seaState}</span>
      </div>

      {/* ── Grid of Environmental Parameters ── */}
      <div className="grid grid-cols-2 md:grid-cols-3 gap-2 text-[10px]">
        {/* Wave Height */}
        <div className="p-2 rounded-lg bg-[#0B132B]/80 border border-slate-800">
          <div className="flex items-center gap-1.5 text-slate-400 text-[9px]">
            <Waves className="w-3 h-3 text-cyan-400" />
            <span>Wave Height (Hs)</span>
          </div>
          <span className="text-xl font-black text-[#EF4444] mt-0.5 block">{waveHeightM} m</span>
          <span className="text-slate-500 text-[8px]">Period: {dominantPeriodSec}s</span>
        </div>

        {/* Wind Speed */}
        <div className="p-2 rounded-lg bg-[#0B132B]/80 border border-slate-800">
          <div className="flex items-center gap-1.5 text-slate-400 text-[9px]">
            <Wind className="w-3 h-3 text-cyan-400" />
            <span>Wind Velocity</span>
          </div>
          <span className="text-xl font-black text-orange-400 mt-0.5 block">{windSpeedKn} kn</span>
          <span className="text-slate-500 text-[8px]">{windDirection}</span>
        </div>

        {/* Current */}
        <div className="p-2 rounded-lg bg-[#0B132B]/80 border border-slate-800">
          <div className="flex items-center gap-1.5 text-slate-400 text-[9px]">
            <Compass className="w-3 h-3 text-cyan-400" />
            <span>Ocean Current</span>
          </div>
          <span className="text-xl font-black text-amber-400 mt-0.5 block">{oceanCurrentKn} kn</span>
          <span className="text-slate-500 text-[8px]">Opposing Course</span>
        </div>

        {/* Barometer */}
        <div className="p-2 rounded-lg bg-[#0B132B]/80 border border-slate-800">
          <span className="text-slate-400 text-[9px] block">Barometric Pressure</span>
          <span className="text-white font-bold text-xs mt-0.5 block">{barometerHpa} hPa</span>
          <span className="text-slate-500 text-[8px]">Low pressure trough</span>
        </div>

        {/* Slamming Index */}
        <div className="p-2 rounded-lg bg-[#0B132B]/80 border border-slate-800 col-span-2">
          <span className="text-slate-400 text-[9px] block">Bow Slamming Vulnerability</span>
          <span className="text-[#EF4444] font-black text-xs mt-0.5 block">0.24g Acceleration (HIGH)</span>
          <span className="text-slate-400 text-[8px]">Enforces maximum 9.0 kn speed limit</span>
        </div>
      </div>
    </div>
  );
}
