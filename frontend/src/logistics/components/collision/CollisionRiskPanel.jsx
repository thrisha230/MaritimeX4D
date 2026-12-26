import React, { useState } from 'react';
import {
  ShieldAlert, AlertTriangle, Navigation, Crosshair,
  Sparkles, Activity, CheckCircle2, RotateCcw, ShieldCheck, MapPin, Compass, Clock, ArrowRight, Play
} from 'lucide-react';

const RISK_PAIRS = [
  {
    id: 'P1',
    risk: 'CRITICAL',
    cpa: '0.42',
    tcpa: '5',
    distance: '1.1',
    relSpeed: '18.4',
    bearing: '042°',
    vesselA: 'MSC LONDON',
    vesselB: 'MAERSK HOUSTON',
    vesselASpeed: '14.2 kn',
    vesselACourse: '042°',
    vesselBSpeed: '11.8 kn',
    vesselBCourse: '220°',
    courseDiff: '38°',
    riskScore: 92,
    location: "06° 57' 00\" N, 079° 45' 36\" E",
    sector: 'Colombo Western TSS Approach (5.2 NM Offshore)',
    waters: 'Open Deepwater Sea · 45m Depth',
    colregsRule: 'RULE 15 · CROSSING (GIVE-WAY)',
    solutionCpa: '1.48',
    solutionTcpa: '14',
    solutionAction: 'Alter course +24° Starboard (042° → 066°) to pass safely under stern',
    slowSteamCpa: '1.42',
    slowSteamAction: 'Reduce speed to 11.5 kn (-2.7 kn) so target vessel crosses safely ahead'
  },
  {
    id: 'P2',
    risk: 'HIGH',
    cpa: '0.68',
    tcpa: '9',
    distance: '2.3',
    relSpeed: '12.1',
    bearing: '128°',
    vesselA: 'EVER GIVEN',
    vesselB: 'OOCL HONG KONG',
    vesselASpeed: '13.1 kn',
    vesselACourse: '185°',
    vesselBSpeed: '12.4 kn',
    vesselBCourse: '087°',
    courseDiff: '82°',
    riskScore: 78,
    location: "06° 46' 48\" N, 079° 42' 36\" E",
    sector: 'Southwest Deepwater Corridor (10 NM Offshore)',
    waters: 'Open Ocean Corridor · 60m Depth',
    colregsRule: 'RULE 15 · OBLIQUE CROSSING',
    solutionCpa: '1.62',
    solutionTcpa: '16',
    solutionAction: 'Reduce speed -2.6 kn & alter heading +15° Starboard',
    slowSteamCpa: '1.50',
    slowSteamAction: 'Ease speed to 10.5 kn (-2.6 kn)'
  },
  {
    id: 'P3',
    risk: 'MEDIUM',
    cpa: '1.21',
    tcpa: '18',
    distance: '3.8',
    relSpeed: '8.6',
    bearing: '215°',
    vesselA: 'CMA CGM MARCO POLO',
    vesselB: 'COSCO GALAXY',
    vesselASpeed: '11.5 kn',
    vesselACourse: '095°',
    vesselBSpeed: '10.2 kn',
    vesselBCourse: '142°',
    courseDiff: '47°',
    riskScore: 55,
    location: "06° 58' 12\" N, 079° 46' 48\" E",
    sector: 'Fairway Pilot Outer Station (3.8 NM Offshore)',
    waters: 'Fairway Inbound Waters · 35m Depth',
    colregsRule: 'RULE 14 · INBOUND FAIRWAY TRAFFIC',
    solutionCpa: '1.85',
    solutionTcpa: '22',
    solutionAction: 'Minor heading trim +5° Starboard to expand separation buffer',
    slowSteamCpa: '1.65',
    slowSteamAction: 'Trim speed to 9.8 kn'
  },
];

export default function CollisionRiskPanel({
  selectedPairId = 'P1',
  onSelectPair = () => {},
  isManeuverEngaged = false,
  selectedManeuver = 'ALTER_STB',
  onToggleManeuver = () => {},
  onResetManeuver = () => {},
  onLocateImpact = () => {},
  onSimulateManeuver = () => {},
  simulationActive = false,
  className = ''
}) {
  const pair = RISK_PAIRS.find(p => p.id === selectedPairId) || RISK_PAIRS[0];

  const currentCpa = isManeuverEngaged
    ? (selectedManeuver === 'ALTER_STB' ? pair.solutionCpa : pair.slowSteamCpa)
    : pair.cpa;

  const currentTcpa = isManeuverEngaged
    ? (selectedManeuver === 'ALTER_STB' ? pair.solutionTcpa : '10')
    : pair.tcpa;

  return (
    <div className={`space-y-2.5 font-mono text-xs select-none ${className}`}>
      {/* ── Card 1: Encounter Status & Proximity HUD ── */}
      <div className={`bg-[#070D1E]/95 backdrop-blur-md border rounded-xl p-3 shadow-xl space-y-2.5 transition-all ${
        isManeuverEngaged ? 'border-emerald-500/50 shadow-[0_0_15px_rgba(16,185,129,0.15)]' : 'border-[#1E293B]'
      }`}>
        {/* Top title & status badge */}
        <div className="flex items-center justify-between border-b border-[#1E293B] pb-2">
          <div className="flex items-center gap-1.5">
            <ShieldAlert className={`w-4 h-4 ${isManeuverEngaged ? 'text-emerald-400' : 'text-red-400'}`} />
            <span className="font-extrabold text-white text-[11px] tracking-wider uppercase">
              {pair.id}: {pair.vesselA.split(' ')[0]} ↔ {pair.vesselB.split(' ')[0]}
            </span>
          </div>
          <span className={`px-2 py-0.5 rounded text-[8.5px] font-black border tracking-wider ${
            isManeuverEngaged
              ? 'bg-emerald-950/90 text-emerald-300 border-emerald-500/50 shadow-[0_0_8px_rgba(16,185,129,0.3)]'
              : 'bg-red-950/80 text-red-300 border-red-500/50 animate-pulse'
          }`}>
            {isManeuverEngaged ? 'SAFE CLEARANCE' : pair.risk}
          </span>
        </div>

        {/* Dual Large Metrics: CPA & TCPA */}
        <div className="grid grid-cols-2 gap-2">
          <div className={`border rounded-lg p-2 ${
            isManeuverEngaged ? 'bg-emerald-950/30 border-emerald-500/40' : 'bg-red-950/30 border-red-500/40'
          }`}>
            <div className="text-[7.5px] text-slate-400 uppercase font-bold tracking-wider">MINIMUM CPA</div>
            <div className={`text-xl font-black ${isManeuverEngaged ? 'text-emerald-300' : 'text-red-400'}`}>
              {currentCpa} <span className="text-[10px] text-slate-400 font-normal">NM</span>
            </div>
            <div className={`text-[7.5px] font-semibold ${isManeuverEngaged ? 'text-emerald-400' : 'text-red-300'}`}>
              {isManeuverEngaged ? '✓ Buffer > 1.0 NM' : '⚠️ Violates 1.0 NM limit'}
            </div>
          </div>

          <div className={`border rounded-lg p-2 ${
            isManeuverEngaged ? 'bg-emerald-950/30 border-emerald-500/40' : 'bg-red-950/30 border-red-500/40'
          }`}>
            <div className="text-[7.5px] text-slate-400 uppercase font-bold tracking-wider">TIME TO IMPACT</div>
            <div className={`text-xl font-black ${isManeuverEngaged ? 'text-cyan-300' : 'text-red-400'}`}>
              {currentTcpa} <span className="text-[10px] text-slate-400 font-normal">min</span>
            </div>
            <div className="text-[7.5px] text-slate-400 font-semibold">
              {isManeuverEngaged ? 'Clear passage window' : 'Converging vectors'}
            </div>
          </div>
        </div>

        {/* Offshore Location Pill */}
        <div className="bg-[#0B132B] rounded-lg p-2 border border-slate-800 space-y-1">
          <div className="flex items-center justify-between text-[8px] font-bold text-slate-400 uppercase">
            <span className="flex items-center gap-1 text-amber-300">
              <MapPin className="w-3 h-3 text-red-400" />
              OFFSHORE ENCOUNTER POINT
            </span>
            <button
              onClick={onLocateImpact}
              className="text-cyan-400 hover:text-white underline cursor-pointer"
            >
              FOCUS MAP
            </button>
          </div>
          <div className="text-[9.5px] text-white font-bold">{pair.location}</div>
          <div className="text-[8px] text-slate-400 flex items-center justify-between">
            <span>{pair.sector}</span>
            <span className="text-cyan-400 font-semibold">45m Depth</span>
          </div>
        </div>
      </div>

      {/* ── Card 2: Vessel Telemetry Comparison ── */}
      <div className="bg-[#070D1E]/95 backdrop-blur-md border border-[#1E293B] rounded-xl p-3 shadow-xl space-y-2">
        <div className="text-[9px] text-slate-400 font-bold uppercase tracking-wider flex items-center justify-between border-b border-[#1E293B] pb-1.5">
          <span>ENCOUNTER TELEMETRY</span>
          <span className="text-purple-300 font-bold">{pair.colregsRule}</span>
        </div>

        <div className="grid grid-cols-2 gap-2 text-[9px]">
          {/* Vessel A */}
          <div className="bg-[#0B132B]/90 rounded-lg p-2 border border-cyan-500/30 space-y-0.5">
            <div className="text-[7.5px] text-[#00F0FF] font-black uppercase">OWN SHIP (GIVE-WAY)</div>
            <div className="text-[10px] text-white font-black truncate">{pair.vesselA}</div>
            <div className="text-slate-300 text-[8px] flex justify-between">
              <span>Speed: <strong>{pair.vesselASpeed}</strong></span>
              <span>Course: <strong>{pair.vesselACourse}</strong></span>
            </div>
          </div>

          {/* Vessel B */}
          <div className="bg-[#0B132B]/90 rounded-lg p-2 border border-red-500/30 space-y-0.5">
            <div className="text-[7.5px] text-red-400 font-black uppercase">TARGET (STAND-ON)</div>
            <div className="text-[10px] text-white font-black truncate">{pair.vesselB}</div>
            <div className="text-slate-300 text-[8px] flex justify-between">
              <span>Speed: <strong>{pair.vesselBSpeed}</strong></span>
              <span>Course: <strong>{pair.vesselBCourse}</strong></span>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between text-[8px] text-slate-400 bg-[#0B132B] px-2 py-1 rounded border border-slate-800">
          <span>Range: <strong className="text-white">{pair.distance} NM</strong></span>
          <span>Closing: <strong className="text-cyan-300">{pair.relSpeed} kn</strong></span>
          <span>Diff: <strong className="text-amber-300">{pair.courseDiff}</strong></span>
        </div>
      </div>

      {/* ── Card 3: AI COLREGS Decision Center ── */}
      <div className={`backdrop-blur-md border rounded-xl p-3 shadow-xl space-y-2.5 transition-all ${
        isManeuverEngaged ? 'bg-emerald-950/40 border-emerald-400/80 shadow-[0_0_20px_rgba(16,185,129,0.2)]' : 'bg-[#070D1E]/95 border-emerald-500/40'
      }`}>
        <div className="flex items-center justify-between border-b border-emerald-500/30 pb-1.5">
          <div className="flex items-center gap-1.5">
            <Sparkles className={`w-3.5 h-3.5 ${isManeuverEngaged ? 'text-emerald-400' : 'text-[#00F0FF]'}`} />
            <span className={`text-[10px] font-black uppercase tracking-wider ${isManeuverEngaged ? 'text-emerald-300' : 'text-white'}`}>
              {isManeuverEngaged ? '✓ MANEUVER EVALUATED' : 'COLREGS SAFE RESOLUTION'}
            </span>
          </div>
          <span className={`px-1.5 py-0.2 rounded text-[7.5px] font-black uppercase ${
            isManeuverEngaged ? 'bg-emerald-500 text-black' : 'bg-emerald-950 text-emerald-300 border border-emerald-500/40'
          }`}>
            {isManeuverEngaged ? 'RESOLVED' : 'RECOMMENDED'}
          </span>
        </div>

        <div className="text-[9px] text-slate-200 leading-relaxed font-sans">
          {isManeuverEngaged
            ? (selectedManeuver === 'ALTER_STB' ? pair.solutionAction : pair.slowSteamAction)
            : pair.solutionAction}
        </div>

        <div className="flex items-center justify-between bg-[#0B132B] px-2.5 py-1.5 rounded-lg border border-emerald-500/30 text-[9px]">
          <div>
            <span className="text-slate-400 text-[7.5px] block">EXPANDED CPA</span>
            <strong className="text-emerald-300 font-black text-[12px]">{currentCpa} NM</strong>
          </div>
          <div className="text-right">
            <span className="text-slate-400 text-[7.5px] block">SAFETY BUFFER</span>
            <strong className="text-cyan-300 font-bold text-[10px]">+1.06 NM CLEARANCE</strong>
          </div>
        </div>

        {/* Action Buttons */}
        <button
          onClick={onSimulateManeuver}
          className="w-full py-2 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-200 font-black text-[9.5px] uppercase tracking-wider transition-all flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <Play className="w-3.5 h-3.5 fill-current" />
          <span>{simulationActive ? 'COLLISION SIMULATION ACTIVE' : 'SIMULATE MANEUVER'}</span>
        </button>
        {!isManeuverEngaged ? (
          <div className="space-y-1.5 pt-0.5">
            <button
              onClick={() => onToggleManeuver('ALTER_STB')}
              className="w-full py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-black font-black text-[9.5px] uppercase tracking-wider transition-all flex items-center justify-center gap-1.5 shadow-[0_0_12px_rgba(16,185,129,0.5)] cursor-pointer hover:scale-[1.01]"
            >
              <ShieldCheck className="w-3.5 h-3.5 fill-black" />
              <span>EVALUATE STARBOARD (+24°)</span>
            </button>
            <button
              onClick={() => onToggleManeuver('REDUCE')}
              className="w-full py-1.5 rounded-lg bg-[#0B132B] hover:bg-cyan-950/70 border border-cyan-500/40 text-cyan-300 font-bold text-[9px] uppercase tracking-wider transition-all flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Clock className="w-3.5 h-3.5" />
              <span>SLOW STEAM TO 11.5 KN</span>
            </button>
          </div>
        ) : (
          <div className="space-y-1.5 pt-0.5">
            <div className="flex gap-1.5">
              <button
                onClick={() => onToggleManeuver('ALTER_STB')}
                className={`flex-1 py-1.5 rounded-lg text-[8.5px] font-bold transition-all cursor-pointer ${
                  selectedManeuver === 'ALTER_STB'
                    ? 'bg-emerald-500 text-black font-black shadow-[0_0_8px_rgba(16,185,129,0.6)]'
                    : 'bg-[#0B132B] text-slate-300 border border-slate-700 hover:border-emerald-500'
                }`}
              >
                STARBOARD +24°
              </button>
              <button
                onClick={() => onToggleManeuver('REDUCE')}
                className={`flex-1 py-1.5 rounded-lg text-[8.5px] font-bold transition-all cursor-pointer ${
                  selectedManeuver === 'REDUCE'
                    ? 'bg-cyan-500 text-black font-black shadow-[0_0_8px_rgba(6,182,212,0.6)]'
                    : 'bg-[#0B132B] text-slate-300 border border-slate-700 hover:border-cyan-500'
                }`}
              >
                SLOW STEAM
              </button>
            </div>
            <button
              onClick={onResetManeuver}
              className="w-full py-1.5 rounded-lg bg-[#0B132B] hover:bg-red-950/60 border border-slate-700 hover:border-red-500 text-slate-300 hover:text-red-300 font-bold text-[9px] uppercase tracking-wider transition-all cursor-pointer flex items-center justify-center gap-1.5"
            >
              <RotateCcw className="w-3 h-3" />
              <span>RESET TO ACTIVE CONFLICT</span>
            </button>
          </div>
        )}
      </div>

      {/* ── Card 4: Quick Conflict Zones Switcher ── */}
      <div className="bg-[#070D1E]/95 backdrop-blur-md border border-[#1E293B] rounded-xl p-2.5 shadow-xl space-y-1.5">
        <div className="text-[8.5px] text-slate-400 font-bold uppercase tracking-wider">ALL CONFLICT ENCOUNTERS</div>
        <div className="space-y-1">
          {RISK_PAIRS.map(p => {
            const isSelected = selectedPairId === p.id;
            return (
              <div
                key={p.id}
                onClick={() => onSelectPair(p.id)}
                className={`flex items-center justify-between p-1.5 rounded-lg border cursor-pointer transition-all ${
                  isSelected
                    ? 'bg-cyan-950/40 border-cyan-500/60 text-white'
                    : 'bg-[#0B132B]/50 border-slate-800 hover:border-slate-600 text-slate-300'
                }`}
              >
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className={`px-1.5 py-0.2 rounded text-[7.5px] font-black border ${
                    p.risk === 'CRITICAL' ? 'bg-red-950/80 text-red-300 border-red-500/50' :
                    p.risk === 'HIGH' ? 'bg-orange-950/80 text-orange-300 border-orange-500/50' :
                    'bg-amber-950/80 text-amber-300 border-amber-500/50'
                  }`}>{p.id}</span>
                  <span className="text-[9px] font-bold truncate">{p.vesselA.split(' ')[0]} ↔ {p.vesselB.split(' ')[0]}</span>
                </div>
                <div className="text-[8px] text-slate-400 whitespace-nowrap">
                  CPA: <strong className={isSelected ? 'text-cyan-300' : 'text-slate-300'}>{p.cpa} NM</strong>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
