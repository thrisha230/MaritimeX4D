import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Eye, EyeOff, FastForward, Maximize2, Pause, Play, RotateCcw, Route } from 'lucide-react';

const MAP_URL = '/assets/passenger-safety/deck-3-evacuation-map.jpeg';
const PASSENGERS = Array.from({ length: 16 }, (_, index) => ({
  id: index + 1,
  side: index % 2 ? 'B' : 'A',
  delay: (index % 8) * 0.055,
  color: index % 2 ? '#67e8f9' : '#f8fafc',
}));
const ROUTE_A = 'M 520 595 L 610 555 L 620 470 L 620 260 L 500 255 L 570 225 L 570 145';
const ROUTE_B = 'M 925 595 L 810 555 L 790 470 L 790 260 L 925 255 L 845 225 L 845 145';

export default function EvacuationMap({ hazardActive = false, autoStart = false, incident = null }) {
  const [running, setRunning] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [showPassengers, setShowPassengers] = useState(true);
  const [showRoutes, setShowRoutes] = useState(true);
  const [runKey, setRunKey] = useState(0);
  const [progress, setProgress] = useState(0);
  const containerRef = useRef(null);
  const svgRef = useRef(null);
  const startedAt = useRef(0);
  const elapsedBeforePlay = useRef(0);
  const duration = 18 / speed;

  useEffect(() => {
    if (autoStart && hazardActive) {
      elapsedBeforePlay.current = 0; startedAt.current = performance.now();
      setProgress(0); setRunKey(value => value + 1); setRunning(true);
    }
  }, [autoStart, hazardActive, incident?.id]);

  useEffect(() => {
    if (!running) { svgRef.current?.pauseAnimations?.(); return undefined; }
    svgRef.current?.unpauseAnimations?.();
    if (!startedAt.current) startedAt.current = performance.now();
    const timer = setInterval(() => {
      const elapsed = elapsedBeforePlay.current + (performance.now() - startedAt.current) / 1000;
      const next = Math.min(100, (elapsed / duration) * 100);
      setProgress(next);
      if (next >= 100) { elapsedBeforePlay.current = duration; setRunning(false); }
    }, 100);
    return () => clearInterval(timer);
  }, [duration, running, runKey]);

  const arrived = useMemo(() => PASSENGERS.filter(item => progress >= (item.delay * 100) + 55).length, [progress]);
  const arrivalsA = PASSENGERS.filter(item => item.side === 'A' && progress >= (item.delay * 100) + 55).length;
  const arrivalsB = arrived - arrivalsA;
  const togglePlay = () => {
    if (running) {
      elapsedBeforePlay.current += (performance.now() - startedAt.current) / 1000;
      setRunning(false);
    } else {
      startedAt.current = performance.now(); setRunning(true);
    }
  };
  const restart = () => {
    elapsedBeforePlay.current = 0; startedAt.current = performance.now();
    svgRef.current?.setCurrentTime?.(0); setProgress(0); setRunKey(value => value + 1); setRunning(true);
  };
  const changeSpeed = value => {
    const ratio = progress / 100; setSpeed(value); elapsedBeforePlay.current = ratio * (18 / value);
    startedAt.current = performance.now(); setRunKey(key => key + 1);
  };
  const fullscreen = () => containerRef.current?.requestFullscreen?.();

  return <div className="space-y-3">
    <div ref={containerRef} className="relative overflow-hidden rounded-xl border border-cyan-500/25 bg-[#020711] shadow-2xl shadow-cyan-950/30">
      <img src={MAP_URL} alt="Deck 3 realistic ship evacuation demonstration map" className="block h-auto w-full select-none" draggable="false" />
      <svg ref={svgRef} key={runKey} viewBox="0 0 1600 800" className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true">
        <defs>
          <filter id="greenGlow"><feGaussianBlur stdDeviation="5" result="blur" /><feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
          <filter id="redGlow"><feGaussianBlur stdDeviation="10" result="blur" /><feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
        </defs>
        {showRoutes && <g fill="none" strokeLinecap="round" filter="url(#greenGlow)" opacity=".9">
          {[ROUTE_A, ROUTE_B].map((path, index) => <React.Fragment key={path}>
            <path d={path} stroke="#22c55e" strokeWidth="8" opacity=".26" />
            <path d={path} stroke="#86efac" strokeWidth="3" strokeDasharray="12 18" className={running ? 'evac-route-flow' : ''} style={{ animationDuration: `${1.4 / speed}s`, animationDelay: `${index * .25}s` }} />
          </React.Fragment>)}
        </g>}
        {hazardActive && <g filter="url(#redGlow)" className="evac-danger-pulse">
          <rect x="592" y="571" width="226" height="158" rx="8" fill="rgba(239,68,68,.12)" stroke="#ef4444" strokeWidth="6" strokeDasharray="14 9" />
          <text x="705" y="610" textAnchor="middle" fill="#fecaca" fontSize="18" fontWeight="900">SIMULATED HAZARD - ZONE 12</text>
        </g>}
        {showPassengers && PASSENGERS.map(person => <g key={`${runKey}-${person.id}`}>
          <circle r="9" fill={person.color} stroke="#052e16" strokeWidth="3" filter="url(#greenGlow)">
            <animateMotion dur={`${duration}s`} begin={`${person.delay * duration}s`} path={person.side === 'A' ? ROUTE_A : ROUTE_B} fill="freeze" calcMode="linear" />
          </circle>
          <circle r="3" fill="#052e16"><animateMotion dur={`${duration}s`} begin={`${person.delay * duration}s`} path={person.side === 'A' ? ROUTE_A : ROUTE_B} fill="freeze" calcMode="linear" /></circle>
        </g>)}
      </svg>
      <div className="absolute bottom-2 left-2 rounded border border-amber-400/50 bg-black/80 px-3 py-2 text-[clamp(7px,1vw,11px)] font-black text-amber-300">SIMULATION ONLY - ROUTES NOT VERIFIED FOR REAL EMERGENCY USE.</div>
      <style>{`.evac-route-flow{animation:evacFlow 1.4s linear infinite}.evac-danger-pulse{animation:dangerPulse 1.2s ease-in-out infinite}@keyframes evacFlow{to{stroke-dashoffset:-60}}@keyframes dangerPulse{50%{opacity:.45}}`}</style>
    </div>
    <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[#1E293B] bg-[#0B132B] p-3">
      <button type="button" onClick={togglePlay} className="flex items-center gap-1 rounded bg-emerald-400 px-3 py-2 text-[10px] font-black text-[#07111f]">{running ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}{running ? 'PAUSE' : 'PLAY'}</button>
      <button type="button" onClick={restart} className="flex items-center gap-1 rounded border border-cyan-500/40 px-3 py-2 text-[10px] font-bold text-cyan-200"><RotateCcw className="h-3.5 w-3.5" />RESTART</button>
      {[1, 2, 4].map(value => <button type="button" key={value} onClick={() => changeSpeed(value)} className={`rounded border px-3 py-2 text-[10px] font-bold ${speed === value ? 'border-emerald-400 bg-emerald-500/15 text-emerald-300' : 'border-slate-700 text-slate-400'}`}><FastForward className="mr-1 inline h-3 w-3" />{value}x</button>)}
      <button type="button" onClick={() => setShowPassengers(value => !value)} className="flex items-center gap-1 rounded border border-slate-700 px-3 py-2 text-[10px] text-slate-300">{showPassengers ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}PASSENGERS</button>
      <button type="button" onClick={() => setShowRoutes(value => !value)} className="flex items-center gap-1 rounded border border-slate-700 px-3 py-2 text-[10px] text-slate-300"><Route className="h-3.5 w-3.5" />ROUTES</button>
      <button type="button" onClick={fullscreen} className="ml-auto flex items-center gap-1 rounded border border-slate-700 px-3 py-2 text-[10px] text-slate-300"><Maximize2 className="h-3.5 w-3.5" />FULLSCREEN</button>
    </div>
    <div className="grid gap-2 sm:grid-cols-3 lg:grid-cols-6">
      {[['Hazard zone', hazardActive ? 'Zone 12 (simulated)' : 'Inactive'], ['Passengers', PASSENGERS.length], ['Evacuated', arrived], ['Remaining', PASSENGERS.length - arrived], ['Muster A', arrivalsA], ['Muster B', arrivalsB]].map(([label, value]) => <div key={label} className="rounded-lg border border-[#1E293B] bg-[#0B132B] p-3"><p className="text-[8px] font-bold uppercase text-slate-500">{label}</p><p className="mt-1 text-sm font-black text-white">{value}</p></div>)}
    </div>
    <div><div className="mb-1 flex justify-between text-[9px] text-slate-400"><span>Simulation progress</span><span>{Math.round(progress)}%</span></div><div className="h-2 overflow-hidden rounded bg-slate-900"><div className="h-full bg-gradient-to-r from-emerald-500 to-cyan-400 transition-all" style={{ width: `${progress}%` }} /></div></div>
  </div>;
}
