import React from 'react';
import { Lightbulb } from 'lucide-react';
import { DEMO_BERTHS } from './portScenarioData.jsx';
import { simulationTimestamp } from './congestionForecast.jsx';

const dockingTime = clockHour => new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Colombo', hour: '2-digit', minute: '2-digit', hour12: false,
}).format(new Date(simulationTimestamp(clockHour)));

function rejectionSummary(item) {
  const reasons = [...new Set(Object.values(item.rejections || {}).flat())];
  return reasons.length ? reasons.join(', ').replaceAll('_', ' ') : item.status?.replaceAll('_', ' ') || 'No feasible berth';
}

export default function SmartSolutionsPanel({ result, selectedAllocation, onSelect }) {
  const assignments = result?.assignments || [];
  const unscheduled = result?.unscheduled || [];
  return <section data-testid="solution-panel" className="flex min-h-0 flex-col overflow-hidden rounded-xl border border-emerald-500/35 bg-[#071e33]">
    <header className="flex min-h-[54px] items-center justify-between gap-3 border-b border-emerald-400/30 bg-gradient-to-r from-emerald-500/15 to-emerald-500/[.03] px-4 py-3">
      <div className="flex min-w-0 items-center gap-3">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-emerald-400/10 text-[#00e58b]"><Lightbulb className="h-5 w-5" /></span>
        <h2 className="text-[13px] font-black tracking-[0.07em] text-[#eaf6ff]">SMART BERTH ALLOCATION SOLUTION</h2>
      </div>
      <div className="shrink-0 text-right text-[9px] font-bold text-[#00e58b]">CALCULATED DEMO PLAN</div>
    </header>
    <div className="grid grid-cols-[minmax(165px,1.35fr)_90px_72px] border-b border-emerald-950/70 bg-[#06182b] px-3 py-2 text-[8px] font-black uppercase tracking-wide text-slate-400">
      <span>Ship &rarr; allocated berth</span><span>Docking ETA</span><span>Wait saved</span>
    </div>
    <div className="min-h-0 flex-1 overflow-y-auto custom-scrollbar">
      {assignments.map(item => {
        const berth = DEMO_BERTHS.find(candidate => candidate.id === item.berth_id);
        const selected = selectedAllocation?.vesselId === item.vessel_id && selectedAllocation?.berthId === item.berth_id;
        return <button key={item.vessel_id} type="button" onClick={() => onSelect?.({ vesselId: item.vessel_id, berthId: item.berth_id })} className={`grid w-full grid-cols-[minmax(165px,1.35fr)_90px_72px] items-center border-b border-emerald-950/60 px-3 py-2.5 text-left transition ${selected ? 'bg-emerald-950/35 ring-1 ring-inset ring-emerald-400/60' : 'hover:bg-emerald-950/20'}`}>
          <span className="truncate pr-2 text-[9px] font-bold text-[#eaf6ff]">{item.vessel_name} <b className="text-[#00e58b]">&rarr; {berth?.name || item.berth_id}</b></span>
          <span className="text-[8px] text-slate-300">{dockingTime(item.start_hour)} SLST</span>
          <span className="text-[9px] font-black text-[#00e58b]">&darr; {Number(item.waiting_saved_hours || 0).toFixed(1)}h</span>
        </button>;
      })}
      {unscheduled.map(item => <div key={item.vessel_id} className="border-b border-red-950/80 px-3 py-2 text-[8px] text-red-200"><b>{item.vessel_name}</b> &bull; Unassigned: {rejectionSummary(item)}</div>)}
    </div>
  </section>;
}
