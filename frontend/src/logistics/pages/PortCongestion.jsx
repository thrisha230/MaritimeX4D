import React, { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import {
  AlertTriangle, Box, CloudSun, Clock3, Map, Pause, Play,
  RefreshCw, RotateCcw, X,
} from 'lucide-react';
import PortDigitalTwin from '../components/congestion/PortDigitalTwin';
import Port4DTwin from '../components/congestion/Port4DTwin';
import SmartSolutionsPanel from '../components/congestion/SmartSolutionsPanel';
import { DEMO_BERTHS, DEMO_SCENARIO_META, DEMO_VESSELS } from '../components/congestion/portScenarioData';
import {
  buildBerthSimulationPayload, simulateBerthSchedule, validateBerthScenario,
  validateSimulationResult, withWaitingSavings,
} from '../components/congestion/berthSimulation';
import { buildCauseAnalysis } from '../components/congestion/scenarioAnalysis';
import {
  buildCongestionEvents, congestionEventsAtTime, createInitialScenarioState,
  findCongestionEventForFeature, playbackSnapshot, scenarioReducer, SIMULATION_STATUS,
} from '../components/congestion/scenarioModel';
import { simulationTimestamp } from '../components/congestion/congestionForecast';
import logisticsApi from '../../services/logisticsApi';

const deepClone = value => JSON.parse(JSON.stringify(value));
const deepFreeze = value => {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.freeze(value);
    Object.values(value).forEach(deepFreeze);
  }
  return value;
};

const scenarioDateTime = clockHour => new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Colombo', day: '2-digit', month: 'short', year: 'numeric',
  hour: '2-digit', minute: '2-digit', hour12: false,
}).format(new Date(simulationTimestamp(clockHour)));

function normalizeMetrics(metrics) {
  return {
    waiting: Number(metrics?.waiting || 0),
    anchorage: Number(metrics?.anchorage || 0),
    utilization: Number(metrics?.utilization || 0),
    congestionPercent: Number(metrics?.congestion_percent || 0),
    measurementWindowHours: Number(metrics?.measurement_window_hours || DEMO_SCENARIO_META.measurementWindowHours),
  };
}

function impactFor(cause) {
  if (cause.severity === 'CRITICAL' || cause.severity === 'HIGH') return 'HIGH';
  if (cause.severity === 'MODERATE') return 'MEDIUM';
  return 'LOW';
}

function ImpactBadge({ impact }) {
  const tone = impact === 'HIGH'
    ? 'border-red-400/40 bg-red-600/35 text-red-100'
    : impact === 'MEDIUM'
      ? 'border-orange-400/40 bg-orange-500/30 text-orange-100'
      : 'border-emerald-400/40 bg-emerald-500/25 text-emerald-100';
  return <span className={`inline-flex min-w-[56px] justify-center rounded-md border px-2 py-1 text-[9px] font-black ${tone}`}>{impact}</span>;
}

function PanelHeading({ tone, icon: Icon, title, aside, subtitle }) {
  const color = tone === 'red' ? '#ff4545' : tone === 'green' ? '#00e58b' : '#00d9f5';
  return <header className="flex min-h-[54px] items-center justify-between gap-3 border-b px-4 py-3" style={{ borderColor: `${color}45`, background: `linear-gradient(90deg,${color}24,${color}08)` }}>
    <div className="flex min-w-0 items-center gap-3">
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full" style={{ background: `${color}20`, color }}><Icon className="h-5 w-5" /></span>
      <div className="min-w-0">
        <h2 className="text-[13px] font-black tracking-[0.07em] text-[#eaf6ff]">{title}</h2>
        {subtitle && <p className="mt-0.5 text-[9px] text-slate-400">{subtitle}</p>}
      </div>
    </div>
    {aside && <div className="shrink-0 text-right text-[9px] font-bold" style={{ color }}>{aside}</div>}
  </header>;
}

function CausesPanel({ causes, selectedCause, selectedEvent, onSelect }) {
  const visible = causes
    .filter(cause => cause.score > 0 && (cause.vessels.length || cause.berths.length))
    .sort((left, right) => right.score - left.score || right.waitingImpact - left.waitingImpact)
    .slice(0, 5);
  return <section data-testid="causes-panel" className="flex min-h-0 flex-col overflow-hidden rounded-xl border border-red-500/35 bg-[#071e33]">
    <PanelHeading tone="red" icon={AlertTriangle} title="CAUSES OF CONGESTION" aside={`${visible.length} ISSUES DETECTED`} />
    <div className="grid grid-cols-[24px_minmax(110px,.9fr)_minmax(150px,1.2fr)_62px] border-b border-cyan-950/80 bg-[#06182b] px-3 py-2 text-[8px] font-black uppercase tracking-wide text-slate-400">
      <span>#</span><span>Cause</span><span>Affected vessels / berths</span><span className="text-center">Impact</span>
    </div>
    <div className="min-h-0 flex-1 overflow-y-auto custom-scrollbar">
      {visible.map((cause, index) => {
        const vessels = cause.vessels.map(id => DEMO_VESSELS.find(vessel => vessel.id === id)?.name).filter(Boolean);
        const berths = cause.berths.map(id => DEMO_BERTHS.find(berth => berth.id === id)?.name || id);
        const selected = selectedCause?.id === cause.id;
        return <button key={cause.id} type="button" onClick={() => onSelect(cause.id)} className={`grid w-full grid-cols-[24px_minmax(110px,.9fr)_minmax(150px,1.2fr)_62px] items-center border-b border-cyan-950/70 px-3 py-2.5 text-left transition ${selected ? 'bg-cyan-950/45' : 'hover:bg-cyan-950/25'}`}>
          <span className="text-[9px] font-bold text-slate-500">{index + 1}</span>
          <span className="pr-2 text-[9px] font-semibold leading-snug text-[#eaf6ff]">{cause.name}<small className="mt-1 block text-[7px] font-medium text-orange-200/80">{cause.waitingImpact.toFixed(1)}h affected wait</small></span>
          <span className="pr-2 text-[8px] leading-snug text-cyan-100/80"><b className="text-cyan-200">{vessels.join(', ') || 'No queued vessel'}</b><small className="mt-1 block text-slate-400">{berths.join(', ') || 'Harbour waterway'}</small></span>
          <span className="text-center"><ImpactBadge impact={impactFor(cause)} /></span>
        </button>;
      })}
    </div>
    {selectedEvent && <div className="border-t border-cyan-500/20 bg-cyan-950/20 px-3 py-2 text-[8px] leading-relaxed text-slate-300">
      <b className="text-cyan-200">{selectedEvent.locationName}:</b> {selectedEvent.affectedVesselNames.join(', ') || 'berth event'} &bull; {selectedEvent.averageWaitingHours.toFixed(1)}h average wait &bull; {selectedEvent.severity}
    </div>}
  </section>;
}

function SimulationPanel({ scenario, result, busy, onRun, onCancel, onPlay, onPause, onReset, onSeek, onSpeedChange }) {
  const before = normalizeMetrics(result?.baseline_metrics);
  const after = normalizeMetrics(result?.optimized_metrics);
  const clockHour = scenario.playbackProgress * Number(result?.optimized_metrics?.measurement_window_hours || 0);
  const saved = Math.max(0, Number(result?.baseline_metrics?.total_waiting || 0) - Number(result?.optimized_metrics?.total_waiting || 0));
  return <section data-testid="simulation-panel" className="overflow-hidden rounded-xl border border-cyan-400/45 bg-[#071e33]">
    <PanelHeading tone="cyan" icon={Play} title="SIMULATION OF SOLUTION" subtitle="Water-corridor vessel movement and berth occupancy" aside={result ? `${result.assignments.length} ALLOCATED` : null} />
    <div className="p-3">
      <button data-testid="simulate-berth-allocation" type="button" onClick={busy ? onCancel : onRun} className={`flex w-full items-center justify-center gap-2 rounded-lg py-3 text-[11px] font-black tracking-[0.04em] transition ${busy ? 'border border-red-400/50 bg-red-950/40 text-red-100' : 'bg-[#00d9f5] text-[#031321] shadow-[0_0_22px_rgba(0,217,245,.2)] hover:bg-cyan-300'}`}>
        {busy ? <X className="h-4 w-4" /> : <Play className="h-4 w-4 fill-current" />}
        {busy ? 'CANCEL SIMULATION' : 'SIMULATE BERTH ALLOCATION'}
      </button>

      <div className="mt-3 flex items-center gap-2">
        <button type="button" disabled={!result} onClick={scenario.playbackState === 'playing' ? onPause : onPlay} aria-label={scenario.playbackState === 'playing' ? 'Pause simulation' : 'Play simulation'} className="flex h-9 w-10 shrink-0 items-center justify-center rounded-md bg-[#00d9f5] text-[#031321] disabled:bg-slate-800 disabled:text-slate-600">
          {scenario.playbackState === 'playing' ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4 fill-current" />}
        </button>
        <Clock3 className="h-4 w-4 shrink-0 text-cyan-300" />
        <span className="hidden whitespace-nowrap text-[8px] font-bold text-slate-300 2xl:inline">{scenarioDateTime(clockHour)} SLST</span>
        <input aria-label="Simulation timeline" type="range" min="0" max="1000" value={Math.round(scenario.playbackProgress * 1000)} disabled={!result} onChange={event => onSeek(Number(event.target.value) / 1000)} className="h-1.5 min-w-0 flex-1 accent-[#00d9f5] disabled:opacity-40" />
        <select aria-label="Playback speed" value={scenario.playbackSpeed} onChange={event => onSpeedChange(Number(event.target.value))} className="h-9 rounded-md border border-cyan-500/30 bg-[#06182b] px-2 text-[9px] font-black text-cyan-200">
          {[1, 2, 4].map(speed => <option key={speed} value={speed}>{speed}x</option>)}
        </select>
        <button type="button" onClick={onReset} aria-label="Reset simulation" className="flex h-9 items-center gap-1 rounded-md border border-cyan-500/40 px-2.5 text-[9px] font-black text-cyan-100"><RefreshCw className="h-3.5 w-3.5" />RESET</button>
      </div>

      {result && <div className="mt-3 grid grid-cols-3 gap-1.5">
        <div className="rounded-md bg-[#06182b] p-2"><div className="text-[7px] uppercase text-slate-500">Waiting ships</div><div className="mt-1 text-[11px] font-black text-[#eaf6ff]">{Math.round(before.anchorage)} &rarr; <span className="text-[#00e58b]">{Math.round(after.anchorage)}</span></div></div>
        <div className="rounded-md bg-[#06182b] p-2"><div className="text-[7px] uppercase text-slate-500">Average wait</div><div className="mt-1 text-[11px] font-black text-[#eaf6ff]">{before.waiting.toFixed(1)} &rarr; <span className="text-[#00e58b]">{after.waiting.toFixed(1)}h</span></div></div>
        <div className="rounded-md bg-[#06182b] p-2"><div className="text-[7px] uppercase text-slate-500">Delay saved</div><div className="mt-1 text-[11px] font-black text-[#00e58b]">{saved.toFixed(1)}h</div></div>
      </div>}

      <div className="mt-2 text-[7px] text-slate-500">{busy ? 'Validating dimensions, draft, cargo, occupancy, release time, arrival and priority...' : result ? `${scenario.resultSource === 'verified' ? 'Backend-validated' : 'Locally validated'} demonstration - no operational write` : 'Ready - calculated allocation preview shown above'}</div>
      {scenario.error && <div className="mt-1 text-[7px] text-amber-300">{scenario.error}</div>}
    </div>
  </section>;
}

function PortHeader({ clockHour, onResetView }) {
  return <header className="relative grid min-h-[76px] grid-cols-[minmax(360px,1fr)_auto] items-center gap-5 border-b border-cyan-500/20 bg-[#06182b] px-5 py-3 shadow-xl max-lg:grid-cols-1">
    <div className="text-center max-lg:order-2"><h1 className="text-[21px] font-black tracking-[0.035em] text-[#eaf6ff]">PORT CONGESTION &amp; BERTH ALLOCATION</h1><p className="mt-1 text-[11px] font-bold tracking-[0.12em] text-slate-300">PORT OF COLOMBO - SRI LANKA</p></div>
    <div className="flex items-center justify-end gap-4">
      <div className="flex items-center gap-2 border-r border-cyan-950 pr-4"><Clock3 className="h-5 w-5 text-cyan-100" /><div><div className="text-[10px] font-bold text-[#eaf6ff]">{scenarioDateTime(clockHour)} SLST</div><div className="text-[7px] text-amber-300">SIMULATION CLOCK</div></div></div>
      <div className="hidden items-center gap-2 2xl:flex"><CloudSun className="h-7 w-7 text-amber-300" /><div><div className="text-[12px] font-black text-[#eaf6ff]">DEMO</div><div className="text-[7px] text-slate-400">NOT LIVE AIS</div></div></div>
      <button type="button" onClick={onResetView} className="flex h-10 items-center gap-2 rounded-lg border border-[#00d9f5]/60 px-3 text-[9px] font-black text-cyan-100 transition hover:bg-cyan-950/60"><RotateCcw className="h-4 w-4" />RESET PORT VIEW</button>
    </div>
  </header>;
}

export default function PortCongestion() {
  const [scenario, dispatch] = useReducer(scenarioReducer, undefined, createInitialScenarioState);
  const [resetViewSignal, setResetViewSignal] = useState(0);
  const [viewMode, setViewMode] = useState('satellite');
  const controllerRef = useRef(null);
  const animationRef = useRef(null);
  const playbackStartRef = useRef(null);
  const playbackProgressRef = useRef(0);

  const proposedResult = useMemo(() => simulateBerthSchedule(buildBerthSimulationPayload('berth-reallocation')), []);
  const hasResult = scenario.mapScheduleMode === 'optimized' && scenario.simulationSolutionId === 'berth-reallocation' && Boolean(scenario.result);
  const activeResult = hasResult ? scenario.result : null;
  const currentAssignments = activeResult?.assignments || proposedResult.baseline_assignments;
  const metrics = useMemo(() => normalizeMetrics(activeResult?.optimized_metrics || proposedResult.baseline_metrics), [activeResult, proposedResult]);
  const causes = useMemo(() => buildCauseAnalysis(metrics, currentAssignments), [currentAssignments, metrics]);
  const selectedCause = causes.find(cause => cause.id === scenario.selectedCauseId) || causes.find(cause => cause.score > 0) || causes[0];
  const congestionEvents = useMemo(() => buildCongestionEvents(causes, currentAssignments), [causes, currentAssignments]);
  const clockHour = scenario.playbackProgress * Number(activeResult?.optimized_metrics?.measurement_window_hours || 0);
  const snapshot = useMemo(() => activeResult ? playbackSnapshot(activeResult, clockHour) : null, [activeResult, clockHour]);
  const visibleEvents = useMemo(() => congestionEventsAtTime(congestionEvents, snapshot, clockHour), [clockHour, congestionEvents, snapshot]);
  const selectedEvent = visibleEvents.find(event => event.id === scenario.selectedEventId) || congestionEvents.find(event => event.id === scenario.selectedEventId) || null;
  const busy = scenario.status === SIMULATION_STATUS.VALIDATING || scenario.status === SIMULATION_STATUS.RUNNING;

  useEffect(() => {
    playbackProgressRef.current = scenario.playbackProgress;
    if (scenario.playbackState !== 'playing' || !scenario.result) return undefined;
    const durationMs = Math.max(12000, Number(scenario.result.optimized_metrics.measurement_window_hours) * 1000 / scenario.playbackSpeed);
    const tick = timestamp => {
      if (playbackStartRef.current == null) playbackStartRef.current = timestamp - playbackProgressRef.current * durationMs;
      const progress = Math.min(1, (timestamp - playbackStartRef.current) / durationMs);
      playbackProgressRef.current = progress;
      dispatch({ type: 'TICK', progress });
      if (progress < 1) animationRef.current = requestAnimationFrame(tick); else playbackStartRef.current = null;
    };
    animationRef.current = requestAnimationFrame(tick);
    return () => { if (animationRef.current) cancelAnimationFrame(animationRef.current); animationRef.current = null; };
  }, [scenario.playbackSpeed, scenario.playbackState, scenario.result]);

  const runSimulation = useCallback(async () => {
    if (busy) return;
    const controller = new AbortController();
    controllerRef.current = controller;
    dispatch({ type: 'VALIDATING' });
    await new Promise(resolve => window.setTimeout(resolve, 0));
    if (controller.signal.aborted) { dispatch({ type: 'CANCELLED' }); controllerRef.current = null; return; }
    let payload;
    let localResult;
    try {
      payload = deepFreeze(deepClone(buildBerthSimulationPayload('berth-reallocation')));
      validateBerthScenario(payload);
      dispatch({ type: 'RUNNING', baselinePayload: payload });
      localResult = simulateBerthSchedule(payload);
      validateSimulationResult(localResult, payload);
    } catch (error) {
      dispatch({ type: 'FAILED', error: error.message });
      controllerRef.current = null;
      return;
    }
    const timeout = window.setTimeout(() => controller.abort('timeout'), 1800);
    try {
      const response = withWaitingSavings(await logisticsApi.simulateBerths(payload, controller.signal));
      validateSimulationResult(response, payload);
      dispatch({ type: 'COMPLETED_AND_PLAY', result: response, source: 'verified', solutionId: 'berth-reallocation' });
      if (response.assignments?.[0]) dispatch({ type: 'SELECT_ALLOCATION', allocation: { vesselId: response.assignments[0].vessel_id, berthId: response.assignments[0].berth_id } });
    } catch (error) {
      if (controller.signal.aborted && controller.signal.reason !== 'timeout') { dispatch({ type: 'CANCELLED' }); return; }
      dispatch({ type: 'COMPLETED_AND_PLAY', result: localResult, source: 'fallback', solutionId: 'berth-reallocation', warning: 'Validated local demonstration used.' });
      if (localResult.assignments?.[0]) dispatch({ type: 'SELECT_ALLOCATION', allocation: { vesselId: localResult.assignments[0].vessel_id, berthId: localResult.assignments[0].berth_id } });
    } finally {
      window.clearTimeout(timeout);
      controllerRef.current = null;
    }
  }, [busy]);

  const selectEvent = useCallback(event => dispatch({ type: 'SELECT_EVENT', causeId: event.causeId, eventId: event.id }), []);
  const selectFeature = useCallback(feature => {
    dispatch({ type: 'SELECT_FEATURE', feature });
    const event = findCongestionEventForFeature(congestionEvents, causes, feature);
    if (event) dispatch({ type: 'SELECT_EVENT', causeId: event.causeId, eventId: event.id });
  }, [causes, congestionEvents]);
  const play = () => { playbackStartRef.current = null; dispatch({ type: 'PLAY' }); };
  const pause = () => { playbackStartRef.current = null; dispatch({ type: 'PAUSE' }); };
  const reset = () => { playbackStartRef.current = null; dispatch({ type: 'RESET' }); };
  const seek = progress => { playbackStartRef.current = null; dispatch({ type: 'SEEK', progress }); };
  const cancel = () => { controllerRef.current?.abort('cancelled'); if (!controllerRef.current) dispatch({ type: 'CANCELLED' }); };
  const dataMode = activeResult && scenario.resultSource === 'verified' ? 'BACKEND SCHEDULE - SIMULATED POSITIONS' : 'VALIDATED DEMONSTRATION';
  const displayResult = activeResult || proposedResult;

  return <div className="min-h-full bg-[#04111f] text-[#eaf6ff]">
    <PortHeader clockHour={clockHour} onResetView={() => setResetViewSignal(value => value + 1)} />
    <main className="p-3">
      <div className="grid gap-3 xl:grid-cols-[minmax(0,65fr)_minmax(400px,35fr)]">
        <section data-testid="port-map" className="relative h-[calc(100vh-100px)] min-h-[680px] overflow-hidden rounded-xl border border-[#00d9f5]/45 bg-[#031321] shadow-[0_18px_60px_rgba(0,0,0,.35)]">
          {viewMode === 'satellite' ? <PortDigitalTwin
            selectedCause={selectedCause}
            proposedResult={proposedResult}
            baselineResult={proposedResult}
            scheduleMode={activeResult ? 'optimized' : 'proposal'}
            simulationProgress={scenario.playbackProgress}
            simulationState={scenario.status}
            simulationResult={activeResult}
            congestionMetrics={metrics}
            congestionEvents={visibleEvents}
            selectedEventId={scenario.selectedEventId}
            selectedFeature={scenario.selectedFeature}
            selectedAllocation={scenario.selectedAllocation}
            onSelectEvent={selectEvent}
            onSelectFeature={selectFeature}
            playbackSnapshot={snapshot}
            playbackState={scenario.playbackState}
            playbackSpeed={scenario.playbackSpeed}
            onPlay={play}
            onPause={pause}
            onReset={reset}
            onSeek={seek}
            onSpeedChange={speed => dispatch({ type: 'SET_PLAYBACK_SPEED', speed })}
            resetViewSignal={resetViewSignal}
            referenceMode
            dataMode={dataMode}
          /> : <Port4DTwin
            assignments={activeResult?.assignments || []}
            result={activeResult}
            scheduleMode={activeResult ? 'optimized' : 'baseline'}
            selectedCause={selectedCause}
            selectedFeature={scenario.selectedFeature}
            selectedAllocation={scenario.selectedAllocation}
            onSelectFeature={selectFeature}
            congestionEvents={visibleEvents}
            selectedEventId={scenario.selectedEventId}
            onSelectEvent={selectEvent}
            progress={scenario.playbackProgress}
            clockHour={clockHour}
            playbackState={scenario.playbackState}
            playbackSpeed={scenario.playbackSpeed}
            onPlay={play}
            onPause={pause}
            onReset={reset}
            onSeek={seek}
            onSpeedChange={speed => dispatch({ type: 'SET_PLAYBACK_SPEED', speed })}
            onShowSatellite={() => setViewMode('satellite')}
          />}
          {viewMode === 'satellite' && <button type="button" onClick={() => setViewMode('4d')} className="absolute right-3 top-3 z-30 flex items-center gap-1.5 rounded-md border border-cyan-300/60 bg-[#06182b]/95 px-3 py-2 text-[8px] font-black text-cyan-100 shadow-xl backdrop-blur"><Box className="h-3.5 w-3.5" />4D SHIP VIEW</button>}
          {viewMode === '4d' && <div className="pointer-events-none absolute bottom-3 left-3 z-20 flex items-center gap-1.5 rounded-md border border-cyan-500/30 bg-[#06182b]/92 px-2.5 py-1.5 text-[7px] text-cyan-100"><Map className="h-3 w-3" />THREE.JS OPERATIONS VIEW</div>}
          <div className="pointer-events-none absolute bottom-3 left-1/2 z-20 flex max-w-[94%] -translate-x-1/2 flex-wrap justify-center gap-x-4 gap-y-1 rounded-lg border border-cyan-500/25 bg-[#06182b]/92 px-3 py-2 text-[8px] font-bold shadow-xl backdrop-blur-xl">
            <span className="text-[#ff9a16]">● WAITING VESSEL</span><span className="text-[#00d9f5]">● APPROACHING VESSEL</span><span className="text-[#ff4545]">● OCCUPIED BERTH</span><span className="text-[#00e58b]">● AVAILABLE BERTH</span><span className="text-[#00d9f5]">- - PLANNED WATER ROUTE</span>
          </div>
          <div className="pointer-events-none absolute left-3 top-3 z-20 max-w-[70%] rounded-md border border-amber-400/25 bg-[#06182b]/90 px-2.5 py-1.5 text-[7px] text-amber-100/85 backdrop-blur">DEMONSTRATION - CHART/IMAGERY-ALIGNED BERTHS - ROUTES NOT FOR NAVIGATION</div>
        </section>

        <aside className="grid h-[calc(100vh-100px)] min-h-[680px] gap-3 xl:grid-rows-[minmax(275px,1.18fr)_minmax(210px,.85fr)_auto]">
          <CausesPanel causes={causes} selectedCause={selectedCause} selectedEvent={selectedEvent} onSelect={causeId => dispatch({ type: 'SELECT_CAUSE', causeId })} />
          <SmartSolutionsPanel result={displayResult} selectedAllocation={scenario.selectedAllocation} onSelect={allocation => dispatch({ type: 'SELECT_ALLOCATION', allocation })} />
          <SimulationPanel scenario={scenario} result={activeResult} busy={busy} onRun={runSimulation} onCancel={cancel} onPlay={play} onPause={pause} onReset={reset} onSeek={seek} onSpeedChange={speed => dispatch({ type: 'SET_PLAYBACK_SPEED', speed })} />
        </aside>
      </div>
    </main>
  </div>;
}
