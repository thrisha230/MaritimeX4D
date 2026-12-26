import React, { useState } from 'react';
import { useMaritime } from '../../context/MaritimeContext';
import {
  Play, Pause, RotateCcw, FastForward, Rewind, Navigation,
  Compass, Gauge, Anchor, ChevronUp, ChevronDown, Radio,
  Sliders, Shield, Zap, ArrowLeft, ArrowRight, CornerUpLeft, CornerUpRight
} from 'lucide-react';

const SPEED_OPTIONS = [0.5, 1, 2, 5, 10, 25, 50];

export default function ShipMovementController({ className = '', defaultExpanded = false }) {
  const {
    vessels,
    selectedVesselId,
    setSelectedVesselId,
    selectedVessel,
    isSimPaused,
    toggleSimPause,
    simSpeedMultiplier,
    setSimSpeed,
    scrubVesselProgress,
    steerVesselRudder,
    setVesselHeading,
    setVesselThrottle,
    toggleVesselAutoPilot,
    resetVesselVoyage,
    stepVesselTime
  } = useMaritime();

  const [isExpanded, setIsExpanded] = useState(defaultExpanded);
  const [showHelmControls, setShowHelmControls] = useState(false);

  const active = selectedVessel || vessels[0];
  const isArrived = !!active.isArrived || (active.progressRatio !== undefined && active.progressRatio >= 0.995);
  const progressPercent = isArrived ? 100 : Math.min(99, Math.round((active.progressRatio || 0.48) * 100));
  const isManual = !!active.manualHelm;

  const handleSliderChange = (e) => {
    const ratio = parseFloat(e.target.value) / 100.0;
    scrubVesselProgress(active.id, ratio);
  };

  return (
    <div
      className={`bg-[#070D1E]/95 backdrop-blur-xl border border-cyan-500/30 rounded-2xl shadow-2xl font-mono text-slate-100 transition-all duration-300 pointer-events-auto select-none ${
        isExpanded ? 'p-3.5 w-full max-w-4xl' : 'px-4 py-2 w-auto'
      } ${className}`}
      style={{
        boxShadow: '0 20px 50px rgba(0, 0, 0, 0.8), 0 0 25px rgba(0, 240, 255, 0.15)'
      }}
    >
      {/* ── Top Bar: Vessel Selector + Status + Expand/Collapse ── */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          {/* Active Ship Icon with Pulse */}
          <div className="relative flex items-center justify-center w-8 h-8 rounded-lg bg-cyan-950/80 border border-cyan-500/50 text-[#00F0FF] shrink-0">
            <Navigation
              className="w-4 h-4 transition-transform duration-300"
              style={{ transform: `rotate(${active.heading || active.course || 0}deg)` }}
            />
            {!isSimPaused && (
              <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-emerald-400 animate-ping" />
            )}
          </div>

          {/* Vessel Dropdown Selector */}
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <select
                value={active.id}
                onChange={(e) => setSelectedVesselId(e.target.value)}
                className="bg-[#0B132B] text-white font-bold text-xs border border-cyan-500/40 rounded px-2 py-0.5 cursor-pointer focus:outline-none focus:border-[#00F0FF] tracking-wide max-w-[200px] truncate"
              >
                <optgroup label="Ocean Corridors">
                  {vessels.filter(v => !v.isPortVessel).map(v => {
                    const vArrived = !!v.isArrived || (v.progressRatio !== undefined && v.progressRatio >= 0.995);
                    return (
                      <option key={v.id} value={v.id}>
                        {vArrived ? '✓ ' : ''}{v.name} {vArrived ? '(Arrived)' : `(${v.type})`}
                      </option>
                    );
                  })}
                </optgroup>
                <optgroup label="Port & Anchorage Queue">
                  {vessels.filter(v => v.isPortVessel).map(v => (
                    <option key={v.id} value={v.id}>
                      {v.isAnchored ? '⚓ ' : '🚢 '}{v.name} ({v.isAnchored ? 'Anchored' : v.type})
                    </option>
                  ))}
                </optgroup>
              </select>

              {/* Mode Pill: Manual Helm vs Auto-Pilot */}
              <button
                onClick={() => toggleVesselAutoPilot(active.id)}
                className={`px-2 py-0.5 rounded text-[9px] font-bold tracking-wider uppercase border transition-all flex items-center gap-1 ${
                  isManual
                    ? 'bg-amber-950/90 text-amber-300 border-amber-500/60 shadow-[0_0_10px_rgba(245,158,11,0.3)] animate-pulse'
                    : 'bg-cyan-950/90 text-[#00F0FF] border-cyan-500/40'
                }`}
                title="Click to toggle between Autonomous TSS corridor navigation and Manual Helm control"
              >
                <Compass className="w-3 h-3" />
                <span>{isManual ? 'MANUAL HELM' : 'AUTO-PILOT TSS'}</span>
              </button>
            </div>

            {/* Vessel Telemetry Snippet */}
            <div className="flex items-center gap-2 text-[10px] text-slate-400 mt-0.5 truncate">
              <span className="text-white font-semibold">{active.speed || 0} kn</span>
              <span>•</span>
              <span className="text-[#00F0FF]">Hdg {Math.round(active.heading || active.course || 0)}°</span>
              <span>•</span>
              <span className="truncate">{active.origin} ➔ {active.destination}</span>
            </div>
          </div>
        </div>

        {/* Right side: Quick Toggle Helm & Collapse buttons */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={() => setShowHelmControls(!showHelmControls)}
            className={`px-2.5 py-1 rounded-lg text-[10px] font-bold border transition-colors flex items-center gap-1.5 ${
              showHelmControls
                ? 'bg-[#00F0FF] text-black border-cyan-300 shadow-[0_0_10px_rgba(0,240,255,0.4)]'
                : 'bg-[#0B132B] text-slate-300 border-slate-700 hover:border-cyan-500/50'
            }`}
          >
            <Gauge className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">HELM & THROTTLE</span>
          </button>

          <button
            onClick={() => setIsExpanded(!isExpanded)}
            className="p-1 rounded-lg bg-[#0B132B] border border-slate-700 hover:border-cyan-500/50 text-slate-400 hover:text-white transition-colors"
            title={isExpanded ? 'Collapse Controller' : 'Expand Controller'}
          >
            {isExpanded ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* ── Expanded Controls Body ── */}
      {isExpanded && (
        <div className="mt-3 space-y-3 pt-2.5 border-t border-[#1E293B]">
          
          {/* 1. Playback Controls Row: Play/Pause, Step, Speed Multipliers */}
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            {/* Play/Pause & Step Buttons */}
            <div className="flex items-center gap-1.5 bg-[#0B132B] p-1 rounded-xl border border-[#1E293B]">
              <button
                onClick={() => resetVesselVoyage(active.id)}
                className="p-1.5 hover:bg-[#1E293B] rounded-lg text-slate-400 hover:text-white transition-colors"
                title="Rewind to Voyage Origin"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>

              <button
                onClick={() => stepVesselTime(-5)}
                className="px-2 py-1 hover:bg-[#1E293B] rounded-lg text-slate-300 hover:text-white text-[10px] font-bold flex items-center gap-1 transition-colors"
                title="Step Backward 5 minutes"
              >
                <Rewind className="w-3 h-3" />
                <span>-5m</span>
              </button>

              {/* Main Play / Pause Button */}
              <button
                onClick={toggleSimPause}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-extrabold tracking-wider flex items-center gap-1.5 shadow-lg transition-all ${
                  isSimPaused
                    ? 'bg-amber-500 hover:bg-amber-400 text-black shadow-amber-500/30'
                    : 'bg-[#00F0FF] hover:bg-cyan-300 text-black shadow-[0_0_15px_rgba(0,240,255,0.4)]'
                }`}
              >
                {isSimPaused ? (
                  <>
                    <Play className="w-3.5 h-3.5 fill-current" />
                    <span>RESUME</span>
                  </>
                ) : (
                  <>
                    <Pause className="w-3.5 h-3.5 fill-current" />
                    <span>PAUSE</span>
                  </>
                )}
              </button>

              <button
                onClick={() => stepVesselTime(5)}
                className="px-2 py-1 hover:bg-[#1E293B] rounded-lg text-slate-300 hover:text-white text-[10px] font-bold flex items-center gap-1 transition-colors"
                title="Step Forward 5 minutes"
              >
                <span>+5m</span>
                <FastForward className="w-3 h-3" />
              </button>
            </div>

            {/* Speed Multiplier Pill Selector */}
            <div className="flex items-center gap-1 bg-[#0B132B] p-1 rounded-xl border border-[#1E293B]">
              <span className="text-[10px] text-slate-400 px-2 font-bold">SPEED:</span>
              {SPEED_OPTIONS.map((spd) => {
                const isSelected = simSpeedMultiplier === spd;
                return (
                  <button
                    key={spd}
                    onClick={() => setSimSpeed(spd)}
                    className={`px-2 py-0.5 rounded-lg text-[10px] font-bold transition-all ${
                      isSelected
                        ? 'bg-[#00F0FF] text-black shadow-[0_0_8px_rgba(0,240,255,0.4)]'
                        : 'text-slate-400 hover:text-white hover:bg-[#1E293B]'
                    }`}
                  >
                    {spd}×
                  </button>
                );
              })}
            </div>

            {/* Quick Status Pill */}
            <div className="flex items-center gap-2 text-[10px] font-bold">
              <span className={`px-2 py-0.5 rounded-full border ${
                isArrived 
                  ? 'bg-emerald-950/90 text-emerald-300 border-emerald-500/60 shadow-[0_0_10px_rgba(16,185,129,0.3)]'
                  : isSimPaused 
                    ? 'bg-amber-950/80 text-amber-400 border-amber-500/40' 
                    : 'bg-emerald-950/80 text-emerald-400 border-emerald-500/40'
              }`}>
                {isArrived ? '✓ SAFELY BERTHED AT DESTINATION' : isSimPaused ? '⏸ MOVEMENT PAUSED' : `▶ MOVING AT ${simSpeedMultiplier}× SPEED`}
              </span>
            </div>
          </div>

          {/* 2. Interactive Route Scrubber (Timeline Progress 0% to 100%) */}
          <div className="bg-[#0B132B]/80 rounded-xl p-2.5 border border-[#1E293B] space-y-1.5">
            <div className="flex items-center justify-between text-[10px]">
              <div className="flex items-center gap-1 text-slate-400">
                <span className="text-white font-bold">{active.origin}</span>
                <span>(Start)</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-slate-400">Voyage Progress:</span>
                <span className={`font-extrabold text-xs ${isArrived ? 'text-emerald-400' : 'text-[#00F0FF]'}`}>
                  {isArrived ? '100% (REACHED DESTINATION)' : `${progressPercent}%`}
                </span>
                <span className="text-slate-500">|</span>
                <span className={`${isArrived ? 'text-emerald-400 font-bold' : 'text-amber-400 font-bold'}`}>
                  {isArrived ? '0.0 NM left (Docked)' : `${active.remainingDistanceNm || 0} NM left`}
                </span>
              </div>
              <div className="flex items-center gap-1 text-slate-400">
                <span className="text-white font-bold">{active.destination}</span>
                <span>(End)</span>
              </div>
            </div>

            {/* Range Scrubber Track */}
            <div className="relative flex items-center">
              <input
                type="range"
                min="0"
                max="100"
                value={progressPercent}
                onChange={handleSliderChange}
                className="w-full h-2 bg-[#070D1E] rounded-lg appearance-none cursor-pointer accent-[#00F0FF] focus:outline-none border border-cyan-500/30"
              />
            </div>
            <div className="flex justify-between text-[8px] text-slate-500 font-mono">
              <span>0% Departure</span>
              <span>25% Open Sea</span>
              <span>50% Mid-Voyage Corridor</span>
              <span>75% Coastal Approach</span>
              <span>100% Port Arrival</span>
            </div>
          </div>

          {/* 3. Manual Helm & Engine Throttle Console (Toggleable or when in manual mode) */}
          {(showHelmControls || isManual) && (
            <div className="bg-[#0B132B] rounded-xl p-3 border border-cyan-500/40 space-y-3 animate-fade-in shadow-inner">
              <div className="flex items-center justify-between border-b border-[#1E293B] pb-2 text-[10px]">
                <span className="font-extrabold text-white flex items-center gap-1.5 uppercase tracking-wider">
                  <Gauge className="w-3.5 h-3.5 text-[#00F0FF]" /> DIRECT VESSEL HELM & THROTTLE
                </span>
                <span className="text-amber-400 font-bold">
                  {isManual ? 'MANUAL CONTROL ENGAGED' : 'CLICK RUDDER OR SPEED TO TAKE MANUAL HELM'}
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Rudder / Heading Controls */}
                <div className="space-y-2">
                  <div className="flex justify-between items-center text-[10px]">
                    <span className="text-slate-400">RUDDER & COURSE STEERING:</span>
                    <span className="text-[#00F0FF] font-extrabold text-xs">
                      {Math.round(active.heading || active.course || 0)}° COMPASS
                    </span>
                  </div>

                  {/* Rudder Delta Angle Buttons */}
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => steerVesselRudder(active.id, -15)}
                      className="flex-1 py-1.5 bg-[#070D1E] hover:bg-red-950/60 border border-red-500/40 rounded text-[9px] font-bold text-red-400 flex items-center justify-center gap-1 transition-colors"
                      title="Port 15 degrees"
                    >
                      <CornerUpLeft className="w-3 h-3" />
                      <span>PORT -15°</span>
                    </button>
                    <button
                      onClick={() => steerVesselRudder(active.id, -5)}
                      className="flex-1 py-1.5 bg-[#070D1E] hover:bg-red-950/60 border border-red-500/30 rounded text-[9px] font-bold text-red-300 flex items-center justify-center gap-1 transition-colors"
                      title="Port 5 degrees"
                    >
                      <span>-5°</span>
                    </button>
                    <button
                      onClick={() => steerVesselRudder(active.id, 0)}
                      className="px-2.5 py-1.5 bg-[#070D1E] hover:bg-cyan-950/60 border border-cyan-500/40 rounded text-[9px] font-bold text-[#00F0FF] transition-colors"
                      title="Rudder Midships (Steady As She Goes)"
                    >
                      MIDSHIPS
                    </button>
                    <button
                      onClick={() => steerVesselRudder(active.id, 5)}
                      className="flex-1 py-1.5 bg-[#070D1E] hover:bg-emerald-950/60 border border-emerald-500/30 rounded text-[9px] font-bold text-emerald-300 flex items-center justify-center gap-1 transition-colors"
                      title="Starboard 5 degrees"
                    >
                      <span>+5°</span>
                    </button>
                    <button
                      onClick={() => steerVesselRudder(active.id, 15)}
                      className="flex-1 py-1.5 bg-[#070D1E] hover:bg-emerald-950/60 border border-emerald-500/40 rounded text-[9px] font-bold text-emerald-400 flex items-center justify-center gap-1 transition-colors"
                      title="Starboard 15 degrees"
                    >
                      <span>STBD +15°</span>
                      <CornerUpRight className="w-3 h-3" />
                    </button>
                  </div>

                  {/* Heading Course Slider (0 to 359) */}
                  <div className="flex items-center gap-2">
                    <span className="text-[9px] text-slate-500">0° (N)</span>
                    <input
                      type="range"
                      min="0"
                      max="359"
                      value={Math.round(active.heading || active.course || 0)}
                      onChange={(e) => setVesselHeading(active.id, parseFloat(e.target.value))}
                      className="flex-1 h-1.5 bg-[#070D1E] rounded-lg appearance-none cursor-pointer accent-[#00F0FF]"
                    />
                    <span className="text-[9px] text-slate-500">359°</span>
                  </div>
                </div>

                {/* Engine Telegraph & Speed Throttle */}
                <div className="space-y-2">
                  <div className="flex justify-between items-center text-[10px]">
                    <span className="text-slate-400">ENGINE TELEGRAPH THROTTLE:</span>
                    <span className="text-amber-400 font-extrabold text-xs">
                      {active.speed || 0} KNOTS
                    </span>
                  </div>

                  {/* Engine Telegraph Buttons */}
                  <div className="flex items-center gap-1">
                    {[
                      { label: 'STOP', kn: 0, color: 'text-red-400 border-red-500/40' },
                      { label: 'SLOW', kn: 6, color: 'text-amber-400 border-amber-500/40' },
                      { label: 'HALF', kn: 12, color: 'text-cyan-400 border-cyan-500/40' },
                      { label: 'FULL', kn: 18, color: 'text-emerald-400 border-emerald-500/40' },
                      { label: 'FLANK', kn: 24, color: 'text-fuchsia-400 border-fuchsia-500/40' }
                    ].map((step) => {
                      const isCurr = Math.abs((active.speed || 0) - step.kn) < 1.5;
                      return (
                        <button
                          key={step.label}
                          onClick={() => setVesselThrottle(active.id, step.kn)}
                          className={`flex-1 py-1.5 rounded text-[9px] font-bold border transition-all ${
                            isCurr
                              ? 'bg-cyan-500 text-black font-extrabold shadow-md'
                              : `bg-[#070D1E] ${step.color} hover:bg-white/5`
                          }`}
                        >
                          {step.label}
                        </button>
                      );
                    })}
                  </div>

                  {/* Speed Knots Slider */}
                  <div className="flex items-center gap-2">
                    <span className="text-[9px] text-slate-500">0 kn</span>
                    <input
                      type="range"
                      min="0"
                      max="25"
                      step="0.5"
                      value={active.speed || 0}
                      onChange={(e) => setVesselThrottle(active.id, parseFloat(e.target.value))}
                      className="flex-1 h-1.5 bg-[#070D1E] rounded-lg appearance-none cursor-pointer accent-amber-400"
                    />
                    <span className="text-[9px] text-slate-500">25 kn</span>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
