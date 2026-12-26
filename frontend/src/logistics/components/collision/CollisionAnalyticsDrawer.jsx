import React, { useState, useMemo } from 'react';
import ReactECharts from 'echarts-for-react';
import {
  ShieldAlert, AlertTriangle, Navigation, Clock, Crosshair,
  ChevronDown, ChevronUp, Sparkles, Activity, TrendingUp,
  Play, Pause, SkipBack, SkipForward
} from 'lucide-react';

// ── Maneuver Options ──────────────────────────────────────────────────────────
const MANEUVERS = [
  { id: 'MAINTAIN',  label: 'Maintain Course',  cpa: '0.42', tcpa: '5',  etaChange: '--',      routeDev: '0 NM',    risk: 'CRITICAL', feasibility: 'HIGH', color: 'text-red-400' },
  { id: 'REDUCE',    label: 'Reduce Speed',      cpa: '1.42', tcpa: '10', etaChange: '+8 min',  routeDev: '+0.3 NM', risk: 'LOW',      feasibility: 'HIGH', color: 'text-emerald-400', recommended: true },
  { id: 'ALTER_STB', label: 'Alter Course (Stb)',cpa: '2.10', tcpa: '14', etaChange: '+5 min',  routeDev: '+1.2 NM', risk: 'LOW',      feasibility: 'HIGH', color: 'text-emerald-400' },
  { id: 'ALTER_PRT', label: 'Alter Course (Prt)',cpa: '0.95', tcpa: '8',  etaChange: '+3 min',  routeDev: '+0.8 NM', risk: 'MEDIUM',   feasibility: 'MEDIUM', color: 'text-amber-400' },
  { id: 'HOLD',      label: 'Wait / Hold',       cpa: '1.85', tcpa: '22', etaChange: '+15 min', routeDev: '0 NM',    risk: 'LOW',      feasibility: 'HIGH', color: 'text-cyan-400' },
];

// ── CPA Risk Timeline Chart ───────────────────────────────────────────────────
function CpaTimelineChart() {
  const option = useMemo(() => ({
    backgroundColor: 'transparent',
    tooltip: { trigger: 'axis', backgroundColor: '#070D1E', borderColor: '#EF4444', textStyle: { color: '#F8FAFC', fontSize: 11, fontFamily: 'monospace' } },
    legend: { data: ['CPA (NM)', 'Risk Score'], textStyle: { color: '#94A3B8', fontSize: 10 }, top: '2%' },
    grid: { left: '3%', right: '4%', bottom: '10%', top: '20%', containLabel: true },
    xAxis: {
      type: 'category',
      data: ['Now', '+2m', '+5m', '+7m', '+10m', '+15m', '+20m'],
      axisLabel: { color: '#94A3B8', fontSize: 10, fontFamily: 'monospace' },
      axisLine: { lineStyle: { color: '#334155' } },
    },
    yAxis: [
      { type: 'value', name: 'CPA (NM)', min: 0, max: 3, axisLabel: { color: '#94A3B8', fontSize: 9 }, splitLine: { lineStyle: { color: '#1E293B' } }, nameTextStyle: { color: '#64748B', fontSize: 9 } },
      { type: 'value', name: 'Risk', min: 0, max: 100, axisLabel: { color: '#94A3B8', fontSize: 9 }, nameTextStyle: { color: '#64748B', fontSize: 9 } },
    ],
    series: [
      {
        name: 'CPA (NM)', type: 'line', data: [1.1, 0.85, 0.62, 0.42, 0.55, 1.2, 1.8],
        smooth: true, lineStyle: { color: '#EF4444', width: 2.5 }, itemStyle: { color: '#EF4444' },
        areaStyle: { color: { type: 'linear', x: 0, y: 0, x2: 0, y2: 1, colorStops: [{ offset: 0, color: 'rgba(239,68,68,0.3)' }, { offset: 1, color: 'rgba(239,68,68,0.02)' }] } },
        markArea: { data: [[{ yAxis: 0 }, { yAxis: 0.5 }]], itemStyle: { color: 'rgba(239,68,68,0.08)' } },
      },
      {
        name: 'Risk Score', type: 'line', yAxisIndex: 1,
        data: [70, 82, 90, 95, 86, 65, 45],
        smooth: true, lineStyle: { color: '#F59E0B', width: 2, type: 'dashed' }, itemStyle: { color: '#F59E0B' },
      }
    ]
  }), []);
  return <ReactECharts option={option} style={{ height: 180 }} notMerge />;
}

// ── Collision Risk Analytics Drawer ──────────────────────────────────────────
export default function CollisionAnalyticsDrawer({
  className = '',
  activeTab: controlledActiveTab,
  onTabChange: controlledOnTabChange,
  hideTabs = false,
  encounters = [],
  selectedPairId: controlledSelectedPairId,
  onSelectPair,
}) {
  const [internalActiveTab, setInternalActiveTab] = useState('RISK_TABLE');
  const activeTab = controlledActiveTab !== undefined ? controlledActiveTab : internalActiveTab;
  const setActiveTab = controlledOnTabChange || setInternalActiveTab;

  const [internalSelectedPair, setInternalSelectedPair] = useState('');
  const [selectedManeuver, setSelectedManeuver] = useState('REDUCE');
  const [isPlaying, setIsPlaying] = useState(false);
  const [playbackSpeed, setPlaybackSpeed] = useState(1);

  const riskPairs = useMemo(() => encounters.map(item => ({
    ...item,
    cpa: Number(item.cpa).toFixed(2),
    tcpa: Number(item.tcpa).toFixed(1),
    distance: Number(item.separation).toFixed(2),
    relSpeed: Number(item.relativeSpeed).toFixed(1),
    vesselA: {
      name: item.vesselA,
      speed: `${Number(item.ownSpeed).toFixed(1)} kn`,
      course: `${Number(item.ownCourse).toFixed(0)}°`,
    },
    vesselB: {
      name: item.vesselB,
      speed: `${Number(item.targetSpeed).toFixed(1)} kn`,
      course: `${Number(item.targetCourse).toFixed(0)}°`,
    },
    courseDiff: `${Number(item.courseDifference).toFixed(0)}°`,
  })), [encounters]);
  const selectedPair = controlledSelectedPairId ?? internalSelectedPair;
  const setSelectedPair = onSelectPair || setInternalSelectedPair;
  const pair = riskPairs.find(item => item.id === selectedPair) || riskPairs[0];

  const TABS = [
    { id: 'RISK_TABLE',  label: 'Risk Priority Stack' },
    { id: 'INVESTIGATION', label: 'Collision Investigation' },
    { id: 'MANEUVER',    label: 'Maneuver Comparison' },
    { id: 'TIMELINE',    label: 'Risk Timeline' },
    { id: 'REPLAY',      label: 'Historical Replay' },
  ];

  const riskColor = (r) =>
    r === 'CRITICAL' ? 'text-red-400' : r === 'HIGH' ? 'text-orange-400' : r === 'MEDIUM' ? 'text-amber-400' : 'text-emerald-400';
  const riskBg = (r) =>
    r === 'CRITICAL' ? 'bg-red-950/60 border-red-500/50' : r === 'HIGH' ? 'bg-orange-950/50 border-orange-500/40' : r === 'MEDIUM' ? 'bg-amber-950/50 border-amber-500/40' : 'bg-emerald-950/50 border-emerald-500/40';

  return (
    <div className={`font-mono text-xs select-none ${className}`}>
      {/* Tabs (only shown if not controlled externally by MaritimePageLayout) */}
      {!hideTabs && (
        <div className="flex items-center gap-1 flex-wrap mb-3">
          {TABS.map(t => (
            <button key={t.id} onClick={() => setActiveTab(t.id)}
              className={`px-3 py-1.5 rounded-lg text-[10px] font-bold uppercase tracking-wider transition-all cursor-pointer ${
                activeTab === t.id ? 'bg-red-500 text-white shadow-[0_0_10px_rgba(239,68,68,0.4)]' : 'bg-[#0B132B] text-slate-400 hover:text-white border border-[#1E293B]'
              }`}>
              {t.label}
            </button>
          ))}
        </div>
      )}

      {/* ── Risk Priority Stack ── */}
      {activeTab === 'RISK_TABLE' && (
        <div className="space-y-2">
          <div className="text-[10px] text-slate-400 font-bold uppercase tracking-wider flex items-center gap-2">
            <ShieldAlert className="w-3.5 h-3.5 text-red-400" /> ACTIVE COLLISION RISK PRIORITY STACK
          </div>
          <div className="space-y-2">
            {riskPairs.map((p, idx) => (
              <div key={p.id} onClick={() => setSelectedPair(p.id)}
                className={`flex items-center gap-3 p-3 rounded-xl border cursor-pointer transition-all ${
                  selectedPair === p.id ? 'bg-red-950/30 border-red-500/50 shadow-[0_0_8px_rgba(239,68,68,0.2)]' : 'bg-[#0B132B]/60 border-[#1E293B] hover:border-slate-600'
                }`}>
                <div className="text-lg font-extrabold text-slate-500 w-6 shrink-0">#{idx + 1}</div>
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-extrabold text-white">{p.vesselA.name}</span>
                    <span className="text-slate-500">vs</span>
                    <span className={`text-[11px] font-extrabold ${riskColor(p.risk)}`}>{p.vesselB.name}</span>
                  </div>
                  <div className="flex items-center gap-3 mt-0.5 text-[9px] text-slate-400">
                    <span>CPA: <strong className={riskColor(p.risk)}>{p.cpa} NM</strong></span>
                    <span>TCPA: <strong className={riskColor(p.risk)}>{p.tcpa} min</strong></span>
                    <span>Dist: <strong className="text-white">{p.distance} NM</strong></span>
                    <span>Rel Speed: <strong className="text-white">{p.relSpeed} kn</strong></span>
                  </div>
                </div>
                <div className={`px-2.5 py-1 rounded-lg border text-[10px] font-extrabold ${riskBg(p.risk)} ${riskColor(p.risk)}`}>
                  {p.risk}
                </div>
                <div className="max-w-20 text-right text-[9px] text-slate-500">{p.encounterState?.replaceAll('_', ' ')}</div>
              </div>
            ))}
            {riskPairs.length === 0 && <div className="rounded-xl border border-dashed border-slate-700 p-4 text-center text-slate-400">No active encounter pairs.</div>}
          </div>
        </div>
      )}

      {/* ── Collision Investigation ── */}
      {activeTab === 'INVESTIGATION' && (
        <div className="grid grid-cols-3 gap-3">
          <div className="col-span-2 space-y-3">
            <div className="text-[10px] font-bold text-white uppercase tracking-wider flex items-center gap-2">
              <Crosshair className="w-3.5 h-3.5 text-red-400" /> COLLISION INVESTIGATION — {pair.vesselA.name} vs {pair.vesselB.name}
            </div>
            <div className="grid grid-cols-2 gap-3">
              {[pair.vesselA, pair.vesselB].map((v, i) => (
                <div key={v.name} className={`bg-[#0B132B]/80 border rounded-xl p-3 space-y-1 ${i === 0 ? 'border-cyan-500/30' : 'border-red-500/30'}`}>
                  <div className={`text-[9px] font-bold uppercase tracking-wider ${i === 0 ? 'text-[#00F0FF]' : 'text-red-400'}`}>VESSEL {i === 0 ? 'A' : 'B'}</div>
                  <div className="text-[13px] font-extrabold text-white">{v.name}</div>
                  {[['Speed', v.speed], ['Course', v.course]].map(([l, val]) => (
                    <div key={l} className="flex justify-between text-[10px]"><span className="text-slate-400">{l}</span><span className="text-white font-bold">{val}</span></div>
                  ))}
                </div>
              ))}
            </div>
            <div className="grid grid-cols-4 gap-2">
              {[
                { label: 'Distance',    value: `${pair.distance} NM`,  color: 'text-white' },
                { label: 'CPA',         value: `${pair.cpa} NM`,       color: riskColor(pair.risk) },
                { label: 'TCPA',        value: `${pair.tcpa} min`,      color: riskColor(pair.risk) },
                { label: 'Course Diff', value: pair.courseDiff,         color: 'text-amber-400' },
              ].map(s => (
                <div key={s.label} className="bg-[#0B132B]/80 border border-[#1E293B] rounded-lg p-2 text-center">
                  <div className="text-[8px] text-slate-400 uppercase mb-1">{s.label}</div>
                  <div className={`font-extrabold text-[13px] ${s.color}`}>{s.value}</div>
                </div>
              ))}
            </div>
            <div className="bg-[#0B132B]/80 border border-[#1E293B] rounded-xl p-3 space-y-2">
              <div className="text-[9px] text-slate-400 uppercase font-bold">AI RISK FACTORS</div>
              {[
                { factor: 'Low CPA',             pct: 35, color: 'bg-red-400' },
                { factor: 'Course Convergence',  pct: 30, color: 'bg-orange-400' },
                { factor: 'High Relative Speed', pct: 25, color: 'bg-amber-400' },
                { factor: 'Traffic Density',     pct: 10, color: 'bg-yellow-400' },
              ].map(f => (
                <div key={f.factor} className="space-y-0.5">
                  <div className="flex justify-between text-[10px]"><span className="text-slate-300">{f.factor}</span><span className="text-white font-bold">+{f.pct}%</span></div>
                  <div className="w-full bg-slate-900 rounded-full h-1"><div className={`${f.color} h-1 rounded-full`} style={{ width: `${f.pct * 2.5}%` }} /></div>
                </div>
              ))}
            </div>
          </div>
          <div className="space-y-2">
            <div className={`border rounded-xl p-3 space-y-1 ${riskBg(pair.risk)}`}>
              <div className="text-[9px] text-slate-400 uppercase font-bold">CALCULATED CPA</div>
              <div className={`text-3xl font-extrabold ${riskColor(pair.risk)}`}>{pair.cpa}<span className="text-sm text-slate-500"> NM</span></div>
              <div className={`px-2 py-0.5 rounded text-[10px] font-bold w-fit ${riskBg(pair.risk)} ${riskColor(pair.risk)} border`}>{pair.risk}</div>
            </div>
            <div className="bg-cyan-950/20 border border-cyan-500/30 rounded-xl p-3 space-y-2">
              <div className="text-[9px] text-[#00F0FF] font-bold uppercase">AI RECOMMENDATION</div>
              <div className="text-[11px] text-white font-bold">Reduce Speed to 11.5 kn</div>
              <div className="space-y-1 text-[9px]">
                <div className="flex justify-between"><span className="text-slate-400">New CPA</span><span className="text-emerald-400 font-bold">1.42 NM</span></div>
                <div className="flex justify-between"><span className="text-slate-400">New TCPA</span><span className="text-emerald-400 font-bold">10 min</span></div>
                <div className="flex justify-between"><span className="text-slate-400">ETA Impact</span><span className="text-amber-400 font-bold">+8 min</span></div>
                <div className="flex justify-between"><span className="text-slate-400">Confidence</span><span className="text-white font-bold">91%</span></div>
              </div>
            </div>
            <button className="w-full py-1.5 rounded-lg bg-[#00F0FF]/15 hover:bg-[#00F0FF]/30 border border-[#00F0FF]/40 text-[#00F0FF] font-bold text-[10px] uppercase tracking-wider transition-all">
              SIMULATE
            </button>
            <button className="w-full py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/30 border border-emerald-500/40 text-emerald-300 font-bold text-[10px] uppercase tracking-wider transition-all">
              APPROVE
            </button>
            <button className="w-full py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-amber-300 font-bold text-[10px] uppercase tracking-wider transition-all">
              ESCALATE
            </button>
          </div>
        </div>
      )}

      {/* ── Maneuver Comparison ── */}
      {activeTab === 'MANEUVER' && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[10px] text-slate-400 font-bold uppercase flex items-center gap-2">
              <ShieldAlert className="w-3.5 h-3.5 text-red-400" /> MANEUVER COMPARISON — Decision Support Only
            </span>
            <span className="text-[9px] text-emerald-400 font-bold">★ RECOMMENDED: Reduce Speed</span>
          </div>
          <div className="overflow-x-auto custom-scrollbar">
            <table className="w-full text-left text-[10px]">
              <thead>
                <tr className="text-slate-400 border-b border-[#1E293B] text-[9px]">
                  <th className="py-1.5 pr-3">MANEUVER</th>
                  <th className="py-1.5 pr-3">CPA</th>
                  <th className="py-1.5 pr-3">TCPA</th>
                  <th className="py-1.5 pr-3">ETA CHANGE</th>
                  <th className="py-1.5 pr-3">ROUTE DEV</th>
                  <th className="py-1.5 pr-3">RISK</th>
                  <th className="py-1.5 pr-3">FEASIBILITY</th>
                  <th className="py-1.5 text-right">ACTION</th>
                </tr>
              </thead>
              <tbody>
                {MANEUVERS.map(m => {
                  const sel = selectedManeuver === m.id;
                  return (
                    <tr key={m.id} onClick={() => setSelectedManeuver(m.id)}
                      className={`cursor-pointer border-b border-[#1E293B]/40 transition-colors hover:bg-[#0B132B]/60 ${sel ? 'bg-cyan-950/30' : ''}`}>
                      <td className="py-2 pr-3 font-bold text-white">
                        <span className="flex items-center gap-1.5">
                          {m.recommended && <span className="text-emerald-400">★</span>}
                          {m.label}
                        </span>
                      </td>
                      <td className={`py-2 pr-3 font-bold ${parseFloat(m.cpa) < 0.5 ? 'text-red-400' : parseFloat(m.cpa) < 1 ? 'text-amber-400' : 'text-emerald-400'}`}>{m.cpa} NM</td>
                      <td className="py-2 pr-3 text-slate-300">{m.tcpa} min</td>
                      <td className={`py-2 pr-3 font-bold ${m.etaChange.startsWith('+') ? 'text-amber-400' : m.etaChange === '--' ? 'text-slate-400' : 'text-emerald-400'}`}>{m.etaChange}</td>
                      <td className="py-2 pr-3 text-slate-400">{m.routeDev}</td>
                      <td className={`py-2 pr-3 font-bold ${m.color}`}>{m.risk}</td>
                      <td className="py-2 pr-3 text-slate-300">{m.feasibility}</td>
                      <td className="py-2 text-right">
                        <button onClick={e => { e.stopPropagation(); setSelectedManeuver(m.id); }}
                          className={`px-2.5 py-1 rounded text-[9px] font-bold border transition-all ${
                            m.recommended ? 'bg-emerald-950/80 text-emerald-300 border-emerald-500/50 hover:bg-emerald-800' :
                            sel ? 'bg-cyan-950/80 text-cyan-300 border-cyan-500/50' :
                            'bg-[#0B132B] text-slate-300 border-[#1E293B] hover:text-white'}`}>
                          {sel ? 'SELECTED' : 'SELECT'}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ── Risk Timeline ── */}
      {activeTab === 'TIMELINE' && (
        <div className="space-y-2">
          <div className="text-[10px] text-slate-400 font-bold uppercase flex items-center gap-2">
            <Activity className="w-3.5 h-3.5 text-red-400" /> CPA / TCPA Risk Timeline
          </div>
          <CpaTimelineChart />
          <div className="grid grid-cols-4 gap-2 text-[10px]">
            {[
              { label: 'Current CPA', value: '0.42 NM', color: 'text-red-400' },
              { label: 'Min CPA',     value: '0.42 NM', color: 'text-red-400' },
              { label: 'Current TCPA',value: '5 min',   color: 'text-red-400' },
              { label: 'After Maneuver CPA', value: '1.42 NM', color: 'text-emerald-400' },
            ].map(s => (
              <div key={s.label} className="bg-[#0B132B]/80 border border-[#1E293B] rounded-lg p-2 text-center">
                <div className="text-[8px] text-slate-400 uppercase">{s.label}</div>
                <div className={`font-extrabold ${s.color}`}>{s.value}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ── Historical Replay ── */}
      {activeTab === 'REPLAY' && (
        <div className="space-y-3">
          <div className="text-[10px] font-bold text-white uppercase flex items-center gap-2">
            <TrendingUp className="w-3.5 h-3.5 text-cyan-400" /> HISTORICAL ENCOUNTER REPLAY
          </div>
          <div className="bg-[#0B132B]/60 border border-[#1E293B] rounded-xl p-4 text-center space-y-3">
            <div className="text-slate-400 text-[11px]">Previous close encounter: <strong className="text-white">2026-08-15 08:22 UTC</strong></div>
            <div className="grid grid-cols-3 gap-3 text-[10px]">
              {[
                ['Vessel A', 'MSC LONDON',     'text-[#00F0FF]'],
                ['Vessel B', 'ATLANTIC CARRIER','text-red-400'],
                ['Min CPA',  '0.31 NM',         'text-red-400'],
                ['TCPA',     '4 min',            'text-red-400'],
                ['Outcome',  'Speed Reduced',   'text-emerald-400'],
                ['Result',   'Safe Passage',    'text-emerald-400'],
              ].map(([l, v, c]) => (
                <div key={l} className="bg-[#070D1E]/60 border border-[#1E293B] rounded-lg p-2">
                  <div className="text-slate-400 text-[8px] uppercase">{l}</div>
                  <div className={`font-bold ${c}`}>{v}</div>
                </div>
              ))}
            </div>
            {/* Playback controls */}
            <div className="flex items-center justify-center gap-3">
              <button className="p-1.5 rounded bg-[#070D1E] border border-[#1E293B] text-slate-300 hover:text-white"><SkipBack className="w-4 h-4" /></button>
              <button onClick={() => setIsPlaying(p => !p)} className="p-2 rounded-lg bg-[#00F0FF]/20 border border-[#00F0FF]/40 text-[#00F0FF] hover:bg-[#00F0FF]/40">
                {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              </button>
              <button className="p-1.5 rounded bg-[#070D1E] border border-[#1E293B] text-slate-300 hover:text-white"><SkipForward className="w-4 h-4" /></button>
              <div className="flex gap-1.5">
                {[0.5, 1, 2, 5].map(sp => (
                  <button key={sp} onClick={() => setPlaybackSpeed(sp)}
                    className={`px-2 py-1 rounded text-[9px] font-bold ${playbackSpeed === sp ? 'bg-[#00F0FF] text-black' : 'bg-[#0B132B] text-slate-400 border border-[#1E293B]'}`}>
                    x{sp}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
