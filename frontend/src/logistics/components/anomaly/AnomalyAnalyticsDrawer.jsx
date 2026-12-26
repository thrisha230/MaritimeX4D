import React, { useState, useMemo } from 'react';
import ReactECharts from 'echarts-for-react';
import {
  Clock, Activity, Navigation, ShieldAlert, Sliders,
  SkipBack, Play, Pause, SkipForward, RefreshCw,
  CheckCircle2, AlertTriangle, Sparkles, TrendingUp
} from 'lucide-react';

// ── Anomaly Timeline Events ──────────────────────────────────────────────────
const TIMELINE_EVENTS = [
  { id: 'E1', time: '12:00', label: 'Normal trajectory', type: 'normal', detail: 'Vessel following planned corridor. Speed and heading nominal.', mapFly: [80.2, 7.8] },
  { id: 'E2', time: '12:10', label: 'Course change detected', type: 'warning', detail: 'Vessel altered course by 8° to port. Within acceptable corridor limits.', mapFly: [80.15, 7.75] },
  { id: 'E3', time: '12:15', label: 'Deviation increasing', type: 'warning', detail: 'Route deviation reached 1.2 NM. Speed increased to 13.8 kn.', mapFly: [80.1, 7.7] },
  { id: 'E4', time: '12:20', label: '2.1 NM deviation', type: 'alert', detail: 'Deviation threshold breached. Heading 271°, expected 289°.', mapFly: [80.05, 7.65] },
  { id: 'E4b', time: '12:25', label: 'Speed anomaly detected', type: 'alert', detail: 'Speed +3.2 kn above expected. Possible weather or traffic avoidance.', mapFly: [80.0, 7.6] },
  { id: 'E5', time: '12:30', label: 'Anomaly declared', type: 'critical', detail: 'Anomaly Score 78/100. Status: INVESTIGATION REQUIRED.', mapFly: [79.95, 7.55] },
  { id: 'E6', time: '12:35', label: 'Current position', type: 'current', detail: 'Vessel at 07°12.3\'N 79°45.4\'E. Deviation: 2.4 NM.', mapFly: [79.9, 7.5] },
];

// ── Maneuver Comparison Table ────────────────────────────────────────────────
const MANEUVERS = [
  { id: 'NORMAL',    label: 'Normal',            course: '0°',    speed: '+0.2 kn', time: '0 min',   risk: 'LOW',    dev: '+0.1 NM', color: 'text-emerald-400', recommended: false },
  { id: 'CURRENT',   label: 'Current',           course: '18°',   speed: '+3.2 kn', time: '+21 min', risk: 'HIGH',   dev: '+2.4 NM', color: 'text-red-400',     recommended: false },
  { id: 'OPTION_A',  label: 'Return to corridor',course: '-12°',  speed: '-1.0 kn', time: '-13 min', risk: 'LOW',    dev: '+0.8 NM', color: 'text-cyan-400',    recommended: true  },
  { id: 'OPTION_B',  label: 'Gradual correction',course: '-8°',   speed: '-0.5 kn', time: '-8 min',  risk: 'LOW',    dev: '+1.1 NM', color: 'text-cyan-300',    recommended: false },
  { id: 'OPTION_C',  label: 'Hold & report',     course: '0°',    speed: '0 kn',    time: '0 min',   risk: 'MEDIUM', dev: '+2.4 NM', color: 'text-amber-400',   recommended: false },
];

// ── ECharts: Route Deviation Timeline ────────────────────────────────────────
function DeviationChart() {
  const option = useMemo(() => ({
    backgroundColor: 'transparent',
    tooltip: {
      trigger: 'axis',
      backgroundColor: '#070D1E',
      borderColor: '#00F0FF',
      textStyle: { color: '#F8FAFC', fontSize: 11, fontFamily: 'monospace' },
    },
    legend: {
      data: ['Route Deviation (NM)', 'Anomaly Score'],
      textStyle: { color: '#94A3B8', fontSize: 10 },
      top: '2%', right: '4%'
    },
    grid: { left: '3%', right: '4%', bottom: '8%', top: '18%', containLabel: true },
    xAxis: {
      type: 'category',
      data: ['12:00', '12:05', '12:10', '12:15', '12:20', '12:25', '12:30', '12:35'],
      axisLabel: { color: '#94A3B8', fontSize: 10, fontFamily: 'monospace' },
      axisLine: { lineStyle: { color: '#334155' } },
    },
    yAxis: [
      { type: 'value', name: 'Dev (NM)', min: 0, max: 4, nameTextStyle: { color: '#64748B', fontSize: 9 }, axisLabel: { color: '#94A3B8', fontSize: 9 }, splitLine: { lineStyle: { color: '#1E293B' } } },
      { type: 'value', name: 'Score', min: 0, max: 100, nameTextStyle: { color: '#64748B', fontSize: 9 }, axisLabel: { color: '#94A3B8', fontSize: 9 } },
    ],
    series: [
      {
        name: 'Route Deviation (NM)',
        type: 'line',
        data: [0.1, 0.2, 0.5, 1.2, 2.1, 2.3, 2.4, 2.4],
        smooth: true,
        lineStyle: { color: '#EF4444', width: 2 },
        areaStyle: { color: { type: 'linear', x: 0, y: 0, x2: 0, y2: 1, colorStops: [{ offset: 0, color: 'rgba(239,68,68,0.3)' }, { offset: 1, color: 'rgba(239,68,68,0.02)' }] } },
        symbol: 'circle', symbolSize: 5, itemStyle: { color: '#EF4444' },
        markPoint: { data: [{ type: 'max', name: 'Max', label: { formatter: '{c} NM', color: '#EF4444', fontSize: 10 }, itemStyle: { color: '#EF4444' } }] }
      },
      {
        name: 'Anomaly Score',
        type: 'line',
        yAxisIndex: 1,
        data: [5, 8, 18, 38, 55, 68, 78, 78],
        smooth: true,
        lineStyle: { color: '#F59E0B', width: 2, type: 'dashed' },
        symbol: 'circle', symbolSize: 4, itemStyle: { color: '#F59E0B' },
      }
    ]
  }), []);
  return <ReactECharts option={option} style={{ height: 180 }} notMerge />;
}

// ── Historical Comparison Chart ───────────────────────────────────────────────
function HistoricalChart() {
  const option = useMemo(() => ({
    backgroundColor: 'transparent',
    tooltip: { trigger: 'axis', backgroundColor: '#070D1E', borderColor: '#00F0FF', textStyle: { color: '#F8FAFC', fontSize: 11, fontFamily: 'monospace' } },
    legend: { data: ['Current Route', 'Historical Average', 'Expected Route'], textStyle: { color: '#94A3B8', fontSize: 10 }, top: '2%' },
    grid: { left: '3%', right: '4%', bottom: '10%', top: '18%', containLabel: true },
    xAxis: { type: 'value', name: 'Hours', axisLabel: { color: '#94A3B8', fontSize: 9 }, axisLine: { lineStyle: { color: '#334155' } } },
    yAxis: { type: 'value', name: 'Deviation (NM)', axisLabel: { color: '#94A3B8', fontSize: 9 }, splitLine: { lineStyle: { color: '#1E293B' } } },
    series: [
      { name: 'Current Route',      type: 'line', data: [[0,0],[0.5,0.2],[1,0.5],[1.5,1.2],[2,2.1],[2.5,2.4]], smooth: true, lineStyle: { color: '#EF4444', width: 2.5 }, itemStyle: { color: '#EF4444' } },
      { name: 'Historical Average', type: 'line', data: [[0,0],[0.5,0.1],[1,0.15],[1.5,0.2],[2,0.3],[2.5,0.35]], smooth: true, lineStyle: { color: '#94A3B8', width: 1.5, type: 'dashed' }, itemStyle: { color: '#94A3B8' } },
      { name: 'Expected Route',     type: 'line', data: [[0,0],[0.5,0.05],[1,0.08],[1.5,0.1],[2,0.1],[2.5,0.1]], smooth: true, lineStyle: { color: '#00F0FF', width: 1.5, type: 'dashed' }, itemStyle: { color: '#00F0FF' } },
    ]
  }), []);
  return <ReactECharts option={option} style={{ height: 180 }} notMerge />;
}

export default function AnomalyAnalyticsDrawer({ className = '' }) {
  const [activeTab, setActiveTab] = useState('TIMELINE');
  const [selectedEvent, setSelectedEvent] = useState('E5');
  const [selectedManeuver, setSelectedManeuver] = useState('OPTION_A');
  const [isPlaying, setIsPlaying] = useState(false);
  const [playbackSpeed, setPlaybackSpeed] = useState(1);
  const [filterType, setFilterType] = useState('ALL');

  const TABS = [
    { id: 'TIMELINE',   label: 'Anomaly Timeline' },
    { id: 'MANEUVER',   label: 'Maneuver Comparison' },
    { id: 'DEVIATION',  label: 'Deviation Chart' },
    { id: 'HISTORICAL', label: 'Historical Comparison' },
    { id: 'SIMULATION', label: 'Simulation' },
  ];

  const FILTER_TYPES = ['ALL', 'COURSE ANOMALY', 'SPEED ANOMALY', 'ROUTE DEVIATION', 'LOITERING', 'WEATHER-RELATED'];
  const selEv = TIMELINE_EVENTS.find(e => e.id === selectedEvent) || TIMELINE_EVENTS[0];

  const typeColor = (t) => {
    if (t === 'critical') return 'bg-red-500';
    if (t === 'alert')    return 'bg-amber-500';
    if (t === 'warning')  return 'bg-yellow-500';
    if (t === 'current')  return 'bg-[#00F0FF] animate-pulse';
    return 'bg-emerald-400';
  };
  const typeLabel = (t) => {
    if (t === 'critical') return 'CRITICAL';
    if (t === 'alert')    return 'ALERT';
    if (t === 'warning')  return 'WARNING';
    if (t === 'current')  return 'NOW';
    return 'NORMAL';
  };

  return (
    <div className={`font-mono text-xs select-none ${className}`}>
      {/* Tab Bar */}
      <div className="flex items-center gap-1 flex-wrap mb-3">
        {TABS.map(t => (
          <button
            key={t.id}
            onClick={() => setActiveTab(t.id)}
            className={`px-3 py-1.5 rounded-lg text-[10px] font-bold uppercase tracking-wider transition-all cursor-pointer ${
              activeTab === t.id
                ? 'bg-[#00F0FF] text-slate-950 shadow-[0_0_10px_rgba(0,240,255,0.4)]'
                : 'bg-[#0B132B] text-slate-400 hover:text-white border border-[#1E293B] hover:border-slate-600'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* ── TIMELINE TAB ── */}
      {activeTab === 'TIMELINE' && (
        <div className="grid grid-cols-3 gap-3">
          {/* Event List */}
          <div className="col-span-2 space-y-1.5 max-h-56 overflow-y-auto custom-scrollbar pr-1">
            {TIMELINE_EVENTS.map(ev => (
              <div
                key={ev.id}
                onClick={() => setSelectedEvent(ev.id)}
                className={`flex items-start gap-3 p-2.5 rounded-lg border cursor-pointer transition-all ${
                  selectedEvent === ev.id
                    ? 'bg-cyan-950/40 border-[#00F0FF]/60 shadow-[0_0_8px_rgba(0,240,255,0.2)]'
                    : 'bg-[#0B132B]/60 border-[#1E293B] hover:border-slate-600'
                }`}
              >
                <div className="flex flex-col items-center gap-1 shrink-0">
                  <div className={`w-2.5 h-2.5 rounded-full ${typeColor(ev.type)}`} />
                  <div className="w-px h-6 bg-[#1E293B]" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold text-white">{ev.label}</span>
                    <span className={`text-[8px] font-bold px-1.5 py-0.5 rounded ${
                      ev.type === 'critical' ? 'bg-red-950 text-red-400' :
                      ev.type === 'alert' ? 'bg-amber-950 text-amber-400' :
                      ev.type === 'current' ? 'bg-cyan-950 text-[#00F0FF]' :
                      'bg-slate-900 text-slate-400'
                    }`}>{typeLabel(ev.type)}</span>
                  </div>
                  <div className="text-[9px] text-slate-400">{ev.time} UTC</div>
                </div>
              </div>
            ))}
          </div>
          {/* Selected Event Detail */}
          <div className="space-y-2">
            <div className="bg-[#0B132B]/80 border border-[#00F0FF]/30 rounded-lg p-2.5 space-y-1.5">
              <div className="text-[9px] text-[#00F0FF] font-bold uppercase tracking-wider">EVENT DETAIL</div>
              <div className="text-[11px] text-white font-bold">{selEv.label}</div>
              <div className="text-[9px] text-slate-300">{selEv.detail}</div>
              <div className="text-[9px] text-slate-400 font-mono">Time: <strong className="text-white">{selEv.time} UTC</strong></div>
            </div>
            {/* Replay Controls */}
            <div className="bg-[#0B132B]/80 border border-[#1E293B] rounded-lg p-2.5 space-y-2">
              <div className="text-[9px] text-slate-400 uppercase font-bold">4D REPLAY</div>
              <div className="flex items-center gap-1.5">
                <button className="p-1 rounded bg-[#070D1E] border border-[#1E293B] text-slate-300 hover:text-white"><SkipBack className="w-3 h-3" /></button>
                <button onClick={() => setIsPlaying(p => !p)} className="p-1.5 rounded bg-[#00F0FF]/20 border border-[#00F0FF]/40 text-[#00F0FF] hover:bg-[#00F0FF]/40">
                  {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                </button>
                <button className="p-1 rounded bg-[#070D1E] border border-[#1E293B] text-slate-300 hover:text-white"><SkipForward className="w-3 h-3" /></button>
                <div className="flex gap-1 ml-1">
                  {[0.5, 1, 2, 5].map(sp => (
                    <button key={sp} onClick={() => setPlaybackSpeed(sp)}
                      className={`px-1.5 py-0.5 rounded text-[8px] font-bold ${playbackSpeed === sp ? 'bg-[#00F0FF] text-black' : 'bg-[#070D1E] text-slate-400 border border-[#1E293B]'}`}>
                      x{sp}
                    </button>
                  ))}
                </div>
              </div>
            </div>
            {/* Anomaly Type Filter */}
            <div className="bg-[#0B132B]/80 border border-[#1E293B] rounded-lg p-2.5">
              <div className="text-[9px] text-slate-400 uppercase font-bold mb-1.5">FILTER TYPE</div>
              <div className="space-y-1">
                {['ALL', 'COURSE', 'SPEED', 'ROUTE', 'WEATHER'].map(f => (
                  <button key={f} onClick={() => setFilterType(f)}
                    className={`w-full text-left px-2 py-0.5 rounded text-[9px] font-bold transition-colors ${filterType === f ? 'bg-[#00F0FF]/20 text-[#00F0FF] border border-[#00F0FF]/30' : 'text-slate-400 hover:text-white'}`}>
                    {f}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── MANEUVER TAB ── */}
      {activeTab === 'MANEUVER' && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider flex items-center gap-1.5">
              <ShieldAlert className="w-3.5 h-3.5 text-amber-400" />
              MANEUVER COMPARISON — Decision Support Only
            </span>
            <span className="text-[9px] text-[#00F0FF] font-bold">★ RECOMMENDED: Return to Corridor</span>
          </div>
          <div className="overflow-x-auto custom-scrollbar">
            <table className="w-full text-left text-[10px]">
              <thead>
                <tr className="text-slate-400 border-b border-[#1E293B] text-[9px]">
                  <th className="py-1.5 pr-3">MANEUVER</th>
                  <th className="py-1.5 pr-3">COURSE CHANGE</th>
                  <th className="py-1.5 pr-3">SPEED CHANGE</th>
                  <th className="py-1.5 pr-3">TIME IMPACT</th>
                  <th className="py-1.5 pr-3">RISK</th>
                  <th className="py-1.5 pr-3">ROUTE DEV</th>
                  <th className="py-1.5 text-right">ACTION</th>
                </tr>
              </thead>
              <tbody>
                {MANEUVERS.map(m => {
                  const sel = selectedManeuver === m.id;
                  return (
                    <tr key={m.id} onClick={() => setSelectedManeuver(m.id)}
                      className={`cursor-pointer transition-colors border-b border-[#1E293B]/40 hover:bg-[#0B132B]/60 ${sel ? 'bg-cyan-950/30' : ''}`}>
                      <td className="py-2 pr-3 font-bold text-white flex items-center gap-1.5">
                        {m.recommended && <span className="text-emerald-400 text-[11px]">★</span>}
                        {m.label}
                      </td>
                      <td className="py-2 pr-3 text-slate-300">{m.course}</td>
                      <td className="py-2 pr-3 text-slate-300">{m.speed}</td>
                      <td className={`py-2 pr-3 font-bold ${m.time.startsWith('-') ? 'text-emerald-400' : m.time === '0 min' ? 'text-slate-400' : 'text-amber-400'}`}>{m.time}</td>
                      <td className={`py-2 pr-3 font-bold ${m.color}`}>{m.risk}</td>
                      <td className="py-2 pr-3 text-slate-400">{m.dev}</td>
                      <td className="py-2 text-right">
                        <button onClick={e => { e.stopPropagation(); setSelectedManeuver(m.id); }}
                          className={`px-2.5 py-1 rounded text-[9px] font-bold border transition-all ${
                            m.recommended ? 'bg-emerald-950/80 text-emerald-300 border-emerald-500/50 hover:bg-emerald-800'
                            : sel ? 'bg-cyan-950/80 text-cyan-300 border-cyan-500/50'
                            : 'bg-[#0B132B] text-slate-300 border-[#1E293B] hover:text-white'}`}>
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

      {/* ── DEVIATION CHART TAB ── */}
      {activeTab === 'DEVIATION' && (
        <div className="space-y-2">
          <div className="text-[10px] text-slate-400 font-bold uppercase flex items-center gap-2">
            <Activity className="w-3.5 h-3.5 text-red-400" /> Route Deviation & Anomaly Score Over Time
          </div>
          <DeviationChart />
        </div>
      )}

      {/* ── HISTORICAL TAB ── */}
      {activeTab === 'HISTORICAL' && (
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <div className="text-[10px] text-slate-400 font-bold uppercase flex items-center gap-2">
              <TrendingUp className="w-3.5 h-3.5 text-cyan-400" /> Historical Route Comparison
            </div>
            <div className="flex items-center gap-2 text-[9px]">
              <span className="text-slate-400">Similarity:</span>
              <span className="text-emerald-400 font-bold">92%</span>
            </div>
          </div>
          <HistoricalChart />
          <div className="grid grid-cols-3 gap-2 text-[10px]">
            {[
              { label: 'Current Deviation', value: '2.4 NM', color: 'text-red-400' },
              { label: 'Historical Average', value: '0.35 NM', color: 'text-slate-300' },
              { label: 'Route Similarity', value: '92%', color: 'text-emerald-400' },
            ].map(s => (
              <div key={s.label} className="bg-[#0B132B]/80 border border-[#1E293B] rounded-lg p-2 text-center">
                <div className="text-slate-400 text-[8px] uppercase">{s.label}</div>
                <div className={`font-extrabold ${s.color}`}>{s.value}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ── SIMULATION TAB ── */}
      {activeTab === 'SIMULATION' && (
        <div className="grid grid-cols-3 gap-3">
          <div className="col-span-2 space-y-3">
            <div className="text-[10px] font-bold text-white uppercase tracking-wider flex items-center gap-2">
              <Sparkles className="w-3.5 h-3.5 text-[#00F0FF]" /> TRAJECTORY SIMULATION
            </div>
            <div className="grid grid-cols-3 gap-2">
              {[
                { label: 'CURRENT', color: 'border-red-500/40 bg-red-950/20', textColor: 'text-red-400', eta: '04:30 UTC', dev: '2.4 NM', risk: 'HIGH' },
                { label: 'RECOMMENDED', color: 'border-cyan-500/40 bg-cyan-950/20', textColor: 'text-[#00F0FF]', eta: '04:17 UTC', dev: '0.8 NM', risk: 'LOW' },
                { label: 'ALTERNATIVE', color: 'border-amber-500/40 bg-amber-950/20', textColor: 'text-amber-400', eta: '04:22 UTC', dev: '1.1 NM', risk: 'LOW' },
              ].map(s => (
                <div key={s.label} className={`border rounded-lg p-2.5 ${s.color}`}>
                  <div className={`text-[8px] font-bold uppercase tracking-wider mb-1.5 ${s.textColor}`}>{s.label}</div>
                  <div className="space-y-1 text-[9px]">
                    <div className="flex justify-between"><span className="text-slate-400">ETA</span><span className="text-white font-bold">{s.eta}</span></div>
                    <div className="flex justify-between"><span className="text-slate-400">Deviation</span><span className={`font-bold ${s.textColor}`}>{s.dev}</span></div>
                    <div className="flex justify-between"><span className="text-slate-400">Risk</span><span className={`font-bold ${s.textColor}`}>{s.risk}</span></div>
                  </div>
                </div>
              ))}
            </div>
            <div className="bg-cyan-950/20 border border-cyan-500/30 rounded-lg p-2.5 text-[10px]">
              <span className="text-[#00F0FF] font-bold">TIME RECOVERY: </span>
              <span className="text-emerald-400 font-extrabold">13 min</span>
              <span className="text-slate-400 ml-2">by returning to expected corridor</span>
            </div>
          </div>
          <div className="space-y-2">
            <div className="bg-[#0B132B]/80 border border-[#1E293B] rounded-lg p-2.5 space-y-2">
              <div className="text-[9px] text-slate-400 uppercase font-bold">AI CONFIDENCE</div>
              <div className="text-2xl font-extrabold text-[#00F0FF]">91<span className="text-sm text-slate-400">%</span></div>
              <div className="text-[9px] text-slate-400">Recommendation confidence for optimal trajectory correction</div>
            </div>
            <button className="w-full py-2 rounded-lg bg-[#00F0FF]/15 hover:bg-[#00F0FF]/30 border border-[#00F0FF]/40 text-[#00F0FF] font-bold text-[10px] uppercase tracking-wider transition-all">
              APPROVE MANEUVER
            </button>
            <button className="w-full py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-amber-300 font-bold text-[10px] uppercase tracking-wider transition-all">
              ESCALATE
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
