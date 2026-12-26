import React from 'react';
import {
  ChevronUp,
  Pause,
  Play,
  RotateCcw,
} from 'lucide-react';
import { BeforeAfterComparison } from './SimulationUI';

const displayRisk = riskLevel => {
  if (['CRITICAL', 'HIGH'].includes(riskLevel)) return 'HIGH';
  if (['WARNING', 'MEDIUM', 'MODERATE'].includes(riskLevel)) return 'WARNING';
  return 'SAFE';
};

export default function CollisionSimulationWorkspace({
  liveState,
  result,
  playbackFrame,
  routeAssessment,
  isPlaying,
  progress,
  onReset,
  onReplay,
  onTogglePlayback,
  onCollapse,
}) {
  const beforeRisk = displayRisk(liveState.alertLevel || liveState.riskLevel);
  const afterRisk = displayRisk(routeAssessment?.calculatedAlert || result.riskLevel);
  const routeIsSafe = routeAssessment?.passesSafetyChecks === true;
  const routeCanRender = routeAssessment?.validCoordinates === true
    && routeAssessment?.startsAtLivePosition === true;
  const simulationCompleted = progress >= 0.999;
  const simulationStatus = simulationCompleted ? 'COMPLETED' : isPlaying ? 'RUNNING' : 'PAUSED';
  const cpaImprovement = Number(result.cpaNm) - Number(liveState.cpaNm);
  const meaningfulImprovement = cpaImprovement >= 0.05;
  const riskRank = { HIGH: 2, WARNING: 1, SAFE: 0 };
  const riskReduced = meaningfulImprovement && riskRank[afterRisk] < riskRank[beforeRisk];
  const safetyStatus = !simulationCompleted
    ? 'EVALUATING AVOIDANCE MANEUVER'
    : routeIsSafe
      ? 'SAFE ROUTE FOUND'
      : riskReduced
        ? 'RISK REDUCED'
        : !meaningfulImprovement
          ? 'NO IMPROVEMENT'
          : 'UNSAFE MANEUVER';
  const comparisonRows = [
    {
      label: 'Course',
      before: `${Number(liveState.ownCourseDegrees).toFixed(0)}°`,
      after: `${Number(result.courseDegrees).toFixed(0)}°`,
      tone: Number(result.courseDegrees) !== Number(liveState.ownCourseDegrees) ? 'better' : 'neutral',
    },
    {
      label: 'Speed',
      before: `${Number(liveState.ownSpeedKnots).toFixed(1)} kn`,
      after: `${Number(result.speedKnots).toFixed(1)} kn`,
      tone: 'neutral',
    },
    {
      label: 'Minimum CPA',
      before: `${liveState.cpaNm.toFixed(2)} NM`,
      after: `${result.cpaNm.toFixed(2)} NM`,
      beforeTone: liveState.cpaNm < 1 ? 'danger' : 'caution',
      tone: result.cpaNm > liveState.cpaNm ? 'better' : 'worse',
    },
    {
      label: 'TCPA',
      before: liveState.encounterState === 'CONVERGING' ? `${liveState.tcpaMinutes.toFixed(0)} min` : 'Diverging',
      after: result.encounterState === 'CONVERGING'
        ? `${result.tcpaMinutes.toFixed(0)} min`
        : result.encounterState === 'ZERO_RELATIVE_VELOCITY' ? 'Stationary relative motion' : 'Diverging / CPA in past',
      beforeTone: 'caution',
      tone: result.encounterState === 'DIVERGING' || result.tcpaMinutes >= liveState.tcpaMinutes ? 'better' : 'neutral',
    },
    {
      label: 'Collision Risk',
      before: beforeRisk,
      after: afterRisk,
      beforeTone: beforeRisk === 'HIGH' ? 'danger' : beforeRisk === 'WARNING' ? 'caution' : 'neutral',
      tone: afterRisk === 'SAFE' ? 'better' : afterRisk === 'HIGH' ? 'worse' : 'caution',
    },
    {
      label: 'Route',
      before: 'Red dashed',
      after: routeCanRender ? routeIsSafe ? 'Green solid' : 'Amber solid' : 'Withheld',
      beforeTone: beforeRisk === 'SAFE' ? 'neutral' : 'danger',
      tone: routeIsSafe ? 'better' : 'caution',
    },
  ];

  return (
    <div className="border-t border-cyan-900/40 bg-[#081122] px-4 py-4 md:px-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-xs font-black uppercase tracking-[0.14em] text-cyan-200">
            {safetyStatus}
          </div>
          <p className="mt-1 text-xs text-slate-400">
            <strong className="text-white">{liveState.ownVesselName}</strong> maneuvering while <strong className="text-white">{liveState.targetVesselName}</strong> continues its predicted track.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <button type="button" onClick={onTogglePlayback} className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-800/50 bg-cyan-950/50 px-3 py-2 text-xs font-bold text-cyan-200 hover:bg-cyan-900/50" title={isPlaying ? 'Pause simulation' : 'Resume simulation'}>
            {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            {isPlaying ? 'Pause' : 'Resume'}
          </button>
          <button type="button" onClick={onReset} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#101B31] px-3 py-2 text-xs font-bold text-slate-300 hover:text-white" title="Reset to live AIS positions">
            <RotateCcw className="h-4 w-4" /> Reset
          </button>
          <button type="button" onClick={onReplay} className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-700/60 bg-emerald-950/30 px-3 py-2 text-xs font-bold text-emerald-200 hover:bg-emerald-900/40" title="Replay simulation">
            <Play className="h-4 w-4" /> Replay
          </button>
          <button type="button" onClick={onCollapse} className="rounded-lg border border-slate-700 bg-[#101B31] p-2 text-slate-300 hover:text-white" title="Collapse simulation"><ChevronUp className="h-4 w-4" /></button>
        </div>
      </div>

      <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-slate-800" aria-label={`Simulation ${Math.round(progress * 100)} percent complete`}>
        <div className={`h-full rounded-full transition-[width] duration-100 ${routeIsSafe ? 'bg-gradient-to-r from-cyan-500 to-emerald-400' : 'bg-gradient-to-r from-amber-500 to-red-400'}`} style={{ width: `${progress * 100}%` }} />
      </div>

      <div className="mt-3 grid gap-3 lg:grid-cols-[0.75fr_1.25fr]">
        <section className="rounded-xl border border-cyan-900/50 bg-cyan-950/15 p-3" aria-live="polite">
          <div className="text-[9px] font-black uppercase tracking-wider text-slate-500">Current simulation status</div>
          <div className="mt-3 grid grid-cols-2 gap-2 text-[8px] font-black uppercase tracking-wide">
            <span className="rounded border border-slate-700 bg-[#071020] p-2 text-slate-400">Simulation Status<strong className={`mt-1 block text-[10px] ${simulationStatus === 'COMPLETED' ? 'text-emerald-300' : simulationStatus === 'RUNNING' ? 'text-cyan-300' : 'text-amber-300'}`}>{simulationStatus}</strong></span>
            <span className="rounded border border-red-800/50 bg-red-950/20 p-2 text-slate-400">Original Risk Route<strong className="mt-1 block text-[10px] text-red-300">RED DASHED</strong></span>
            <span className={`rounded border p-2 text-slate-400 ${routeIsSafe ? 'border-emerald-700/60 bg-emerald-950/20' : 'border-amber-700/50 bg-amber-950/20'}`}>Simulated Route<strong className={`mt-1 block text-[10px] ${routeIsSafe ? 'text-[#00FF66]' : 'text-amber-300'}`}>{routeIsSafe ? 'GREEN · VALIDATED' : routeCanRender ? 'AMBER · UNSAFE' : 'WITHHELD'}</strong></span>
            <span className="rounded border border-slate-700 bg-[#071020] p-2 text-slate-400">Collision Avoidance<strong className={`mt-1 block text-[10px] ${routeIsSafe && simulationCompleted ? 'text-emerald-300' : 'text-amber-300'}`}>{routeIsSafe && simulationCompleted ? 'COMPLETED' : simulationCompleted ? 'NOT ACHIEVED' : 'EVALUATING'}</strong></span>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-3 text-[9px]">
            <span className="text-slate-400">Elapsed<strong className="mt-0.5 block text-xs text-white">{playbackFrame?.elapsedMinutes?.toFixed(1) ?? '0.0'} min</strong></span>
            <span className="text-slate-400">Live CPA<strong className="mt-0.5 block text-xs text-cyan-200">{playbackFrame?.cpaNm?.toFixed(2) ?? result.cpaNm.toFixed(2)} NM</strong></span>
            <span className="text-slate-400">Live TCPA<strong className="mt-0.5 block text-xs text-cyan-200">{playbackFrame?.encounterState === 'CONVERGING' ? `${playbackFrame.tcpaMinutes.toFixed(1)} min` : 'Diverging'}</strong></span>
            <span className="text-slate-400">Live risk<strong className={`mt-0.5 block text-xs ${displayRisk(playbackFrame?.riskLevel || result.riskLevel) === 'SAFE' ? 'text-emerald-300' : displayRisk(playbackFrame?.riskLevel || result.riskLevel) === 'HIGH' ? 'text-red-300' : 'text-amber-300'}`}>{displayRisk(playbackFrame?.riskLevel || result.riskLevel)}</strong></span>
          </div>
          <div className={`mt-3 rounded-lg border px-3 py-2 text-[9px] font-black ${routeIsSafe ? 'border-emerald-700/60 bg-emerald-950/30 text-emerald-200' : 'border-amber-700/60 bg-amber-950/25 text-amber-200'}`}>
            {simulationCompleted && routeIsSafe ? 'Recommended Route: GREEN ALTERNATIVE PATH · ' : ''}{safetyStatus}
          </div>
        </section>

        <BeforeAfterComparison
          title="Before vs After Simulation Report"
          rows={comparisonRows}
          beforeLabel="Before simulation"
          afterLabel="After simulation"
        />
      </div>

      <p className="mt-3 text-[9px] leading-relaxed text-slate-500">Simulation overlay only. Original AIS positions and the red collision-risk path remain unchanged. The green route is simulated decision support, not an ENC/chart authorization.</p>
    </div>
  );
}
