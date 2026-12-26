import React, { useMemo } from 'react';
import { AlertTriangle, CheckCircle2, ChevronDown, Route, Satellite } from 'lucide-react';
import { DEMO_BERTHS, DEMO_DATA_VALIDATION, DEMO_SCENARIO_META, DEMO_VESSELS } from './portScenarioData';
import { buildNavigableRoute, validateConfiguredRoute } from './portNavigation';

const tone = valid => valid ? 'text-emerald-300' : 'text-amber-300';

export default function CongestionDiagnostics({ assignments = [], result, clockHour = 0, backendStatus }) {
  const routes = useMemo(() => assignments.map(item => {
    const vessel = DEMO_VESSELS.find(candidate => candidate.id === item.vessel_id);
    const berth = DEMO_BERTHS.find(candidate => candidate.id === item.berth_id);
    return { assignment: item, validation: validateConfiguredRoute(vessel, berth, buildNavigableRoute(vessel, berth)) };
  }), [assignments]);
  const feasibility = result ? result.unscheduled.length ? 'PARTIAL' : 'FEASIBLE' : 'PREVIEW';
  const missingWarnings = [
    ...DEMO_DATA_VALIDATION.warnings,
    ...(routes.some(item => !item.validation.canAnimate) ? ['A route left the configured water envelope; its movement animation is disabled.'] : []),
    'Verified terminal boundary polygons are unavailable.',
    'Routes are checked against conservative chart/imagery-aligned demo water envelopes, not survey-grade ENC polygons.',
  ];

  return <details className="group overflow-hidden rounded-xl border border-fuchsia-500/25 bg-[#081224] shadow-xl">
    <summary className="flex cursor-pointer list-none items-center justify-between px-3 py-2.5 text-[9px] font-black tracking-[0.12em] text-white"><span className="flex items-center gap-2"><Satellite className="h-4 w-4 text-fuchsia-300" />DEVELOPMENT DATA DIAGNOSTICS</span><ChevronDown className="h-4 w-4 text-slate-500 transition group-open:rotate-180" /></summary>
    <div className="max-h-[520px] space-y-2 overflow-y-auto border-t border-slate-800 p-2.5 font-mono text-[7px] custom-scrollbar">
      <div className="grid grid-cols-2 gap-1.5">{[
        ['AIS source', `${DEMO_SCENARIO_META.dataMode} · ${DEMO_SCENARIO_META.source}`],
        ['Snapshot timestamp', DEMO_SCENARIO_META.generatedAt],
        ['Backend', backendStatus], ['Simulation clock', `T+${clockHour.toFixed(2)}h`],
        ['Allocation feasibility', feasibility], ['Coordinate CRS', 'EPSG:4326 · [longitude, latitude]'],
      ].map(([label, value]) => <div key={label} className="rounded border border-slate-800 bg-[#050d1b] p-2"><div className="text-slate-500">{label}</div><div className="mt-0.5 break-words font-bold text-slate-200">{value}</div></div>)}</div>

      <div className="rounded border border-slate-800 bg-[#050d1b] p-2"><div className="mb-1 font-black text-slate-300">VESSEL COORDINATE VALIDATION</div>{DEMO_VESSELS.map(vessel => <div key={vessel.id} className="grid grid-cols-[1fr_1.2fr_auto] gap-2 border-t border-slate-800/60 py-1"><span>{vessel.name} · {vessel.imo}</span><span>{vessel.coordinates[0].toFixed(5)}, {vessel.coordinates[1].toFixed(5)} · {vessel.positionTimestamp}</span><span className={tone(vessel.validation.valid)}>{vessel.validation.valid ? 'VALID' : vessel.validation.issues.join(', ')}</span></div>)}</div>

      <div className="rounded border border-slate-800 bg-[#050d1b] p-2"><div className="mb-1 font-black text-slate-300">BERTH GEOMETRY & COMPATIBILITY</div>{DEMO_BERTHS.map(berth => { const assigned = assignments.find(item => item.berth_id === berth.id); const compatible = assigned ? Object.values(assigned.constraint_checks || {}).every(Boolean) : null; return <div key={berth.id} className="grid grid-cols-[.7fr_1.15fr_1fr] gap-2 border-t border-slate-800/60 py-1"><span>{berth.id} · {berth.name}</span><span>{berth.coordinates[0].toFixed(5)}, {berth.coordinates[1].toFixed(5)} · {berth.validation.quayAligned ? 'QUAY ALIGNED' : 'OFF QUAY'}</span><span className={compatible == null ? 'text-slate-500' : tone(compatible)}>{compatible == null ? 'NO ACTIVE ASSIGNMENT' : compatible ? `COMPATIBLE · ${assigned.vessel_id}` : `INCOMPATIBLE · ${assigned.vessel_id}`}</span></div>; })}</div>

      <div className="rounded border border-slate-800 bg-[#050d1b] p-2"><div className="mb-1 flex items-center gap-1 font-black text-slate-300"><Route className="h-3 w-3" />ROUTE VALIDATION</div>{routes.length ? routes.map(item => <div key={item.assignment.vessel_id} className="grid grid-cols-[1fr_1fr] gap-2 border-t border-slate-800/60 py-1"><span>{item.assignment.vessel_name} → {item.assignment.berth_id}</span><span className={tone(item.validation.canAnimate)}>{item.validation.status} · {item.validation.issues.join(', ') || 'VERIFIED'}</span></div>) : <div className="text-slate-500">No allocation routes evaluated.</div>}</div>

      <div className="rounded border border-amber-500/25 bg-amber-950/10 p-2"><div className="mb-1 flex items-center gap-1 font-black text-amber-200"><AlertTriangle className="h-3 w-3" />MISSING DATA / SAFETY WARNINGS</div>{missingWarnings.map((warning, index) => <div key={`${warning}-${index}`} className="mt-0.5 text-amber-100/75">• {warning}</div>)}</div>
      <div className="flex items-center gap-1 text-emerald-300"><CheckCircle2 className="h-3 w-3" />No invalid or duplicate vessel record passed the render filter.</div>
    </div>
  </details>;
}
