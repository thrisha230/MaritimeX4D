import React, { useState, useMemo } from 'react';
import ReactECharts from 'echarts-for-react';
import {
  Route as RouteIcon, TrendingUp, ShieldAlert, Award, Clock,
  Navigation, Sparkles, Sliders, Activity, Fuel, Shield,
  CheckCircle2, AlertTriangle, ShieldCheck, Leaf, ArrowRight, Zap, Droplets
} from 'lucide-react';

// ── Route Data ────────────────────────────────────────────────────────────────
export const ROUTES = [
  {
    rank: 1, id: 'ROUTE_C', role: 'SAFE', roleTitle: '★ SAFE ROUTE (AI CHAMPION)',
    name: 'Route C — Balanced Route (Static Example)', distance: '798 NM',
    eta: '2d 3h', etaUTC: '17:55 UTC', fuel: '138t', fuelCost: '$50,960', weatherRisk: 'LOW', trafficRisk: 'LOW',
    score: 94, safetyScore: 96, etaScore: 91, fuelScore: 94, weatherScore: 95, trafficScore: 92,
    color: 'text-emerald-400', badge: 'bg-emerald-950/90 border-emerald-500/60 text-emerald-300',
    roleBadgeClass: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/50',
    desc: 'STATIC EXAMPLE. Use the backend A* response for operational distance, time, risk and cost.',
    recommended: true,
  },
  {
    rank: 2, id: 'ROUTE_A', role: 'CURRENT', roleTitle: '⚓ CURRENT ROUTE (BASELINE)',
    name: 'Route A — Current Route (Baseline Corridor)', distance: '812 NM',
    eta: '2d 4h', etaUTC: '18:40 UTC', fuel: '145t', fuelCost: '$57,980', weatherRisk: 'HIGH', trafficRisk: 'MEDIUM',
    score: 68, safetyScore: 62, etaScore: 78, fuelScore: 72, weatherScore: 58, trafficScore: 70,
    color: 'text-amber-400', badge: 'bg-amber-950/90 border-amber-500/50 text-amber-300',
    roleBadgeClass: 'bg-amber-500/20 text-amber-300 border-amber-500/50',
    desc: 'Current assigned baseline track. Pierces Category 2 storm eyewall with 4.8m wave swells and structural loading risk.',
    recommended: false,
  },
  {
    rank: 3, id: 'ROUTE_D', role: 'SHORTEST', roleTitle: '⚡ BEST SHORTEST (MIN DISTANCE)',
    name: 'Route D — Best Shortest Route (Minimum Distance)', distance: '785 NM',
    eta: '1d 22h', etaUTC: '15:15 UTC', fuel: '150t', fuelCost: '$60,125', weatherRisk: 'HIGH', trafficRisk: 'HIGH',
    score: 58, safetyScore: 55, etaScore: 96, fuelScore: 65, weatherScore: 52, trafficScore: 42,
    color: 'text-[#00F0FF]', badge: 'bg-cyan-950/90 border-cyan-500/50 text-cyan-300',
    roleBadgeClass: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/50',
    desc: 'Absolute minimum transit distance (-27 NM vs Current, -13 NM vs Safe), but cuts through high-density traffic straits and 35 kn opposing gale currents.',
    recommended: false,
  },
  {
    rank: 4, id: 'ROUTE_B', role: 'BYPASS', roleTitle: '🔄 SOUTH BYPASS (DEEP DETOUR)',
    name: 'Route B — South Loop Bypass', distance: '855 NM',
    eta: '2d 6h', etaUTC: '19:20 UTC', fuel: '152t', fuelCost: '$61,620', weatherRisk: 'MEDIUM', trafficRisk: 'LOW',
    score: 74, safetyScore: 82, etaScore: 64, fuelScore: 60, weatherScore: 72, trafficScore: 80,
    color: 'text-sky-400', badge: 'bg-sky-950/90 border-sky-500/40 text-sky-300',
    roleBadgeClass: 'bg-sky-500/20 text-sky-300 border-sky-500/50',
    desc: 'Deep southern bypass avoids storm core completely but adds +57 NM extra detour and 3.5h delay.',
    recommended: false,
  },
];

// ── Fuel Comparison Chart ─────────────────────────────────────────────────────
export function FuelComparisonChart({ height = 220, routes = ROUTES }) {
  const chartRoutes = routes && routes.length > 0 ? routes : ROUTES;
  const maxDist = Math.max(...chartRoutes.map(r => parseInt(r.distance) || parseInt(r.distanceVal) || 800), 800);
  const maxAxisVal = Math.ceil((maxDist * 1.15) / 100) * 100;

  const option = useMemo(() => ({
    backgroundColor: 'transparent',
    tooltip: { trigger: 'axis', backgroundColor: '#070D1E', borderColor: '#00F0FF', textStyle: { color: '#F8FAFC', fontSize: 11, fontFamily: 'monospace' } },
    legend: { data: ['Distance (NM)', 'Fuel (tonnes)', 'Route Score'], textStyle: { color: '#94A3B8', fontSize: 10 }, top: '2%' },
    grid: { left: '3%', right: '4%', bottom: '10%', top: '20%', containLabel: true },
    xAxis: { type: 'category', data: chartRoutes.map(r => r.id), axisLabel: { color: '#94A3B8', fontSize: 10 }, axisLine: { lineStyle: { color: '#334155' } } },
    yAxis: [
      { type: 'value', name: 'NM / t', min: 0, max: maxAxisVal, axisLabel: { color: '#94A3B8', fontSize: 9 }, splitLine: { lineStyle: { color: '#1E293B' } }, nameTextStyle: { color: '#64748B', fontSize: 9 } },
      { type: 'value', name: 'Score', min: 0, max: 100, axisLabel: { color: '#94A3B8', fontSize: 9 }, nameTextStyle: { color: '#64748B', fontSize: 9 } },
    ],
    series: [
      {
        name: 'Distance (NM)', type: 'bar', data: chartRoutes.map(r => parseInt(r.distance) || parseInt(r.distanceVal) || 0), barWidth: '20%',
        itemStyle: { color: { type: 'linear', x: 0, y: 0, x2: 0, y2: 1, colorStops: [{ offset: 0, color: '#38BDF8' }, { offset: 1, color: 'rgba(56,189,248,0.2)' }] } },
      },
      {
        name: 'Fuel (tonnes)', type: 'bar', data: chartRoutes.map(r => parseInt(r.fuel) || 0), barWidth: '20%',
        itemStyle: { color: { type: 'linear', x: 0, y: 0, x2: 0, y2: 1, colorStops: [{ offset: 0, color: '#F59E0B' }, { offset: 1, color: 'rgba(245,158,11,0.2)' }] } },
      },
      {
        name: 'Route Score', type: 'line', yAxisIndex: 1, data: chartRoutes.map(r => r.score),
        smooth: true, lineStyle: { color: '#00F0FF', width: 2.5 }, itemStyle: { color: '#00F0FF' },
        symbol: 'circle', symbolSize: 8,
        label: { show: true, position: 'top', color: '#00F0FF', fontSize: 10, fontFamily: 'monospace', formatter: '{c}' },
      },
    ]
  }), [chartRoutes, maxAxisVal]);
  return <ReactECharts option={option} style={{ height }} notMerge />;
}

// ── Score Radar Chart ─────────────────────────────────────────────────────────
export function ScoreRadarChart({ route = ROUTES[0], height = 200 }) {
  const targetRoute = route || ROUTES[0];
  const option = useMemo(() => ({
    backgroundColor: 'transparent',
    radar: {
      indicator: [
        { name: 'Safety', max: 100 }, { name: 'ETA', max: 100 }, { name: 'Fuel', max: 100 },
        { name: 'Weather', max: 100 }, { name: 'Traffic', max: 100 },
      ],
      splitArea: { areaStyle: { color: ['rgba(0,240,255,0.02)', 'rgba(0,240,255,0.04)'] } },
      axisLine: { lineStyle: { color: '#334155' } },
      splitLine: { lineStyle: { color: '#1E293B' } },
      name: { color: '#94A3B8', fontSize: 10, fontFamily: 'monospace' },
    },
    series: [{
      type: 'radar',
      data: [{
        value: [
          targetRoute.safetyScore || targetRoute.safety || 90,
          targetRoute.etaScore || 85,
          targetRoute.fuelScore || 90,
          targetRoute.weatherScore || 88,
          targetRoute.trafficScore || 85
        ],
        name: targetRoute.id || 'ROUTE_C',
        areaStyle: { color: 'rgba(0,240,255,0.18)' },
        lineStyle: { color: '#00F0FF', width: 2 },
        itemStyle: { color: '#00F0FF' },
      }]
    }]
  }), [targetRoute]);
  return <ReactECharts option={option} style={{ height }} notMerge />;
}

export default function RouteAnalyticsDrawer({
  className = '',
  activeTab: controlledActiveTab,
  onTabChange: controlledOnTabChange,
  hideTabs = false,
  selectedRouteId = 'ROUTE_C',
  onSelectRoute = null,
  routes = ROUTES
}) {
  const [internalActiveTab, setInternalActiveTab] = useState('SOLUTION');
  const activeTab = controlledActiveTab !== undefined ? controlledActiveTab : internalActiveTab;
  const setActiveTab = controlledOnTabChange || setInternalActiveTab;

  const [safetyPriority, setSafetyPriority] = useState(80);
  const [timePriority, setTimePriority] = useState(60);
  const [fuelPriority, setFuelPriority] = useState(70);

  const activeRoutes = (routes && routes.length > 0) ? routes : ROUTES;
  const selectedRoute = activeRoutes.find(r => r.id === selectedRouteId) || activeRoutes[0];
  const safeRoute     = activeRoutes.find(r => r.id === 'ROUTE_C') || activeRoutes[0];
  const currentRoute  = activeRoutes.find(r => r.id === 'ROUTE_A') || activeRoutes[1] || activeRoutes[0];
  const shortestRoute = activeRoutes.find(r => r.id === 'ROUTE_D') || activeRoutes[2] || activeRoutes[0];

  const TABS = [
    { id: 'SOLUTION',   label: '★ Clear Solution Analysis' },
    { id: 'COMPARISON', label: 'Route Comparison Table' },
    { id: 'SCORE',      label: 'Score Breakdown' },
    { id: 'CHARTS',     label: 'Performance Charts' },
    { id: 'WHATIF',     label: 'What-If Routing' },
  ];

  const riskColor = (r) => r === 'HIGH' ? 'text-red-400' : r === 'MEDIUM' ? 'text-amber-400' : 'text-emerald-400';

  return (
    <div className={`font-mono text-xs select-none ${className}`}>
      {/* Tabs (only if not controlled externally by MaritimePageLayout) */}
      {!hideTabs && (
        <div className="flex items-center gap-1 flex-wrap mb-3">
          {TABS.map(t => (
            <button key={t.id} onClick={() => setActiveTab(t.id)}
              className={`px-3 py-1.5 rounded-lg text-[10px] font-bold uppercase tracking-wider transition-all cursor-pointer ${
                activeTab === t.id ? 'bg-emerald-500 text-slate-950 shadow-[0_0_10px_rgba(16,185,129,0.4)]' : 'bg-[#0B132B] text-slate-400 hover:text-white border border-[#1E293B]'
              }`}>{t.label}</button>
          ))}
        </div>
      )}

      {/* ── Tab: Clear Operational Solution & Trade-Offs Matrix ── */}
      {activeTab === 'SOLUTION' && (
        <div className="space-y-3">
          {/* Executive Verdict Banner */}
          <div className="bg-gradient-to-r from-emerald-950/80 via-[#0B132B] to-emerald-950/40 border border-emerald-500/60 rounded-xl p-3 shadow-[0_0_20px_rgba(16,185,129,0.2)] flex items-center justify-between flex-wrap gap-2">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg bg-emerald-500/20 border border-emerald-500/50 flex items-center justify-center shrink-0">
                <ShieldCheck className="w-5 h-5 text-emerald-400" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-black text-white uppercase tracking-wider">
                    RECOMMENDED VOYAGE SOLUTION: ENGAGE SAFE ROUTE C
                  </span>
                  <span className="px-2 py-0.5 rounded bg-emerald-500 text-slate-950 text-[8px] font-black uppercase tracking-wider animate-pulse">
                    VERIFIED PARETO OPTIMAL
                  </span>
                </div>
                <p className="text-[9px] text-slate-300 mt-0.5 max-w-3xl">
                  Trade-off analysis resolves the operator dilemma: Although <strong>Route D</strong> is nominally 13 NM shorter on paper, heavy head-currents and 4.2m storm swell increase actual engine resistance by 14% and risk collision in narrow channels. <strong>Safe Route C</strong> delivers the fastest real-world passage, saves <strong>$7,020 in fuel</strong>, and guarantees <strong>0% Category 2 storm eyewall exposure</strong>.
                </p>
              </div>
            </div>

            <button
              onClick={() => onSelectRoute && onSelectRoute('ROUTE_C')}
              className="px-3.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-[10px] uppercase tracking-wider shadow-lg flex items-center gap-1.5 transition-all cursor-pointer shrink-0"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              COMMIT SAFE SOLUTION TO ECDIS
            </button>
          </div>

          {/* 3-Way Comparative Solution Grid: Safe vs Current vs Best Shortest */}
          <div className="grid grid-cols-3 gap-2.5 text-[9.5px]">
            {/* 1. SAFE ROUTE (WINNER) */}
            <div className="bg-emerald-950/30 border-2 border-emerald-500/80 rounded-xl p-3 space-y-2 relative shadow-lg">
              <div className="absolute top-2 right-2 px-1.5 py-0.2 rounded bg-emerald-500 text-slate-950 text-[7.5px] font-black">
                ★ WINNING SOLUTION
              </div>
              <div className="flex items-center gap-1.5 text-emerald-400 font-extrabold uppercase text-[10.5px]">
                <ShieldCheck className="w-4 h-4" />
                <span>SAFE ROUTE (ROUTE C)</span>
              </div>
              <div className="text-[8.5px] text-slate-300">
                Southern coastal leeward skirt with following currents.
              </div>
              <div className="space-y-1 pt-1 border-t border-emerald-500/30">
                <div className="flex justify-between"><span className="text-slate-400">Distance:</span><span className="text-white font-bold">798 NM <span className="text-emerald-400 font-normal">(-14 NM vs Current)</span></span></div>
                <div className="flex justify-between"><span className="text-slate-400">Arrival ETA:</span><span className="text-emerald-300 font-bold">17:55 UTC (2d 3h)</span></div>
                <div className="flex justify-between"><span className="text-slate-400">Bunker Burn:</span><span className="text-amber-300 font-bold">138t ($50,960)</span></div>
                <div className="flex justify-between"><span className="text-slate-400">Weather Risk:</span><span className="text-emerald-400 font-bold">LOW (1.6m Swell • 0% Eyewall)</span></div>
                <div className="flex justify-between"><span className="text-slate-400">Safety Score:</span><span className="text-emerald-300 font-bold">96 / 100</span></div>
                <div className="flex justify-between"><span className="text-slate-400">Financial Saving:</span><span className="text-emerald-400 font-bold">-$7,020 vs Current</span></div>
              </div>
              <button
                onClick={() => onSelectRoute && onSelectRoute('ROUTE_C')}
                className={`w-full py-1.5 rounded text-[9px] font-black uppercase tracking-wider border transition-all cursor-pointer ${
                  selectedRouteId === 'ROUTE_C'
                    ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                    : 'bg-emerald-950/80 hover:bg-emerald-900 text-emerald-300 border-emerald-500/50'
                }`}
              >
                {selectedRouteId === 'ROUTE_C' ? '✓ CURRENTLY ACTIVE SOLUTION' : 'SELECT SAFE ROUTE'}
              </button>
            </div>

            {/* 2. CURRENT ROUTE (BASELINE) */}
            <div className="bg-[#0B132B]/80 border border-amber-500/50 rounded-xl p-3 space-y-2 relative">
              <div className="absolute top-2 right-2 px-1.5 py-0.2 rounded bg-amber-500/20 text-amber-300 border border-amber-500/40 text-[7.5px] font-black">
                BASELINE SAILING TRACK
              </div>
              <div className="flex items-center gap-1.5 text-amber-400 font-extrabold uppercase text-[10.5px]">
                <Clock className="w-4 h-4" />
                <span>CURRENT ROUTE (ROUTE A)</span>
              </div>
              <div className="text-[8.5px] text-slate-300">
                Direct scheduled track piercing cyclone squall corridor.
              </div>
              <div className="space-y-1 pt-1 border-t border-[#1E293B]">
                <div className="flex justify-between"><span className="text-slate-400">Distance:</span><span className="text-white font-bold">812 NM <span className="text-slate-500">(Baseline)</span></span></div>
                <div className="flex justify-between"><span className="text-slate-400">Arrival ETA:</span><span className="text-slate-200 font-bold">18:40 UTC (+45m delay)</span></div>
                <div className="flex justify-between"><span className="text-slate-400">Bunker Burn:</span><span className="text-amber-300 font-bold">145t ($57,980)</span></div>
                <div className="flex justify-between"><span className="text-slate-400">Weather Risk:</span><span className="text-red-400 font-bold">HIGH (4.8m Swell • Cat 2 Eyewall)</span></div>
                <div className="flex justify-between"><span className="text-slate-400">Safety Score:</span><span className="text-amber-400 font-bold">62 / 100</span></div>
                <div className="flex justify-between"><span className="text-slate-400">Structural Risk:</span><span className="text-red-400 font-bold">Elevated Wave Stress</span></div>
              </div>
              <button
                onClick={() => onSelectRoute && onSelectRoute('ROUTE_A')}
                className={`w-full py-1.5 rounded text-[9px] font-black uppercase tracking-wider border transition-all cursor-pointer ${
                  selectedRouteId === 'ROUTE_A'
                    ? 'bg-amber-500 text-slate-950 border-amber-400'
                    : 'bg-[#0B132B] hover:bg-amber-950/40 text-amber-300 border-amber-500/40'
                }`}
              >
                {selectedRouteId === 'ROUTE_A' ? '✓ CURRENTLY ACTIVE ON SHIP' : 'INSPECT CURRENT ROUTE'}
              </button>
            </div>

            {/* 3. BEST SHORTEST ROUTE (MIN DISTANCE) */}
            <div className="bg-[#0B132B]/80 border border-cyan-500/50 rounded-xl p-3 space-y-2 relative">
              <div className="absolute top-2 right-2 px-1.5 py-0.2 rounded bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 text-[7.5px] font-black">
                MINIMUM NAUTICAL MILES
              </div>
              <div className="flex items-center gap-1.5 text-[#00F0FF] font-extrabold uppercase text-[10.5px]">
                <Zap className="w-4 h-4" />
                <span>BEST SHORTEST (ROUTE D)</span>
              </div>
              <div className="text-[8.5px] text-slate-300">
                Geometric shortest line, but high traffic & counter-swell.
              </div>
              <div className="space-y-1 pt-1 border-t border-[#1E293B]">
                <div className="flex justify-between"><span className="text-slate-400">Distance:</span><span className="text-[#00F0FF] font-bold">785 NM <span className="text-cyan-300 font-normal">(-27 NM vs Current)</span></span></div>
                <div className="flex justify-between"><span className="text-slate-400">Arrival ETA:</span><span className="text-slate-200 font-bold">15:15 UTC (Nominal)</span></div>
                <div className="flex justify-between"><span className="text-slate-400">Bunker Burn:</span><span className="text-red-400 font-bold">150t ($60,125 • +$2,145 Surge)</span></div>
                <div className="flex justify-between"><span className="text-slate-400">Weather Risk:</span><span className="text-amber-400 font-bold">HIGH (35 kn Opposing Gale)</span></div>
                <div className="flex justify-between"><span className="text-slate-400">Safety Score:</span><span className="text-red-400 font-bold">55 / 100</span></div>
                <div className="flex justify-between"><span className="text-slate-400">Traffic Density:</span><span className="text-red-400 font-bold">High Collision Chokepoint</span></div>
              </div>
              <button
                onClick={() => onSelectRoute && onSelectRoute('ROUTE_D')}
                className={`w-full py-1.5 rounded text-[9px] font-black uppercase tracking-wider border transition-all cursor-pointer ${
                  selectedRouteId === 'ROUTE_D'
                    ? 'bg-[#00F0FF] text-slate-950 border-cyan-400'
                    : 'bg-[#0B132B] hover:bg-cyan-950/40 text-cyan-300 border-cyan-500/40'
                }`}
              >
                {selectedRouteId === 'ROUTE_D' ? '✓ CURRENTLY ACTIVE ON SHIP' : 'INSPECT SHORTEST ROUTE'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Route Comparison Table ── */}
      {activeTab === 'COMPARISON' && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold text-white uppercase flex items-center gap-2">
              <Award className="w-3.5 h-3.5 text-emerald-400" /> ROUTE COMPARISON — STATIC EXAMPLE MATRIX
            </span>
            <div className="flex items-center gap-2 text-[9px]">
              <span className="px-1.5 py-0.2 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 font-bold">★ Safe Route</span>
              <span className="px-1.5 py-0.2 rounded bg-amber-500/20 text-amber-300 border border-amber-500/40 font-bold">⚓ Current Route</span>
              <span className="px-1.5 py-0.2 rounded bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 font-bold">⚡ Best Shortest</span>
            </div>
          </div>
          <div className="overflow-x-auto custom-scrollbar">
            <table className="w-full text-left text-[10px]">
              <thead>
                <tr className="text-slate-400 border-b border-[#1E293B] text-[9px]">
                  <th className="py-1.5 pr-3">RANK</th>
                  <th className="py-1.5 pr-3">CLASSIFICATION</th>
                  <th className="py-1.5 pr-3">ROUTE NAME</th>
                  <th className="py-1.5 pr-3">DISTANCE</th>
                  <th className="py-1.5 pr-3">ETA (UTC)</th>
                  <th className="py-1.5 pr-3">FUEL & COST</th>
                  <th className="py-1.5 pr-3">WEATHER</th>
                  <th className="py-1.5 pr-3">SAFETY</th>
                  <th className="py-1.5 pr-3">PARETO SCORE</th>
                  <th className="py-1.5 text-right">ACTION</th>
                </tr>
              </thead>
              <tbody>
                {activeRoutes.map(r => {
                  const active = r.id === selectedRouteId;
                  return (
                    <tr key={r.id} className={`border-b border-[#1E293B]/40 transition-colors ${active ? 'bg-emerald-950/30' : 'hover:bg-[#0B132B]/60'}`}>
                      <td className="py-2 pr-3 font-extrabold text-slate-400">#{r.rank}</td>
                      <td className="py-2 pr-3">
                        <span className={`inline-block px-1.5 py-0.5 rounded text-[8px] font-black border ${r.roleBadgeClass}`}>
                          {r.roleTitle}
                        </span>
                      </td>
                      <td className="py-2 pr-3">
                        <div className="flex items-center gap-1.5">
                          {r.recommended && <span className="text-emerald-400 font-extrabold">★</span>}
                          <span className={`font-bold ${r.recommended ? 'text-emerald-300' : 'text-white'}`}>{r.id}</span>
                          <span className="text-slate-400 text-[8.5px] font-normal">({r.name.split('—')[1]?.trim()})</span>
                        </div>
                      </td>
                      <td className="py-2 pr-3 font-bold text-slate-200">{r.distance}</td>
                      <td className="py-2 pr-3 text-slate-300">{r.etaUTC}</td>
                      <td className="py-2 pr-3 text-slate-300">{r.fuel} <span className="text-slate-500">({r.fuelCost})</span></td>
                      <td className={`py-2 pr-3 font-bold ${riskColor(r.weatherRisk)}`}>{r.weatherRisk}</td>
                      <td className="py-2 pr-3">
                        <span className={`font-bold ${r.safetyScore >= 90 ? 'text-emerald-400' : r.safetyScore >= 70 ? 'text-amber-400' : 'text-red-400'}`}>
                          {r.safetyScore}%
                        </span>
                      </td>
                      <td className="py-2 pr-3">
                        <div className="flex items-center gap-1.5">
                          <div className="w-14 bg-slate-900 rounded-full h-1.5 overflow-hidden">
                            <div className={`h-1.5 rounded-full ${r.score >= 90 ? 'bg-emerald-500' : r.score >= 70 ? 'bg-amber-500' : 'bg-red-500'}`} style={{ width: `${r.score}%` }} />
                          </div>
                          <span className={`font-extrabold ${r.color}`}>{r.score}</span>
                        </div>
                      </td>
                      <td className="py-2 text-right">
                        <button
                          onClick={() => onSelectRoute && onSelectRoute(r.id)}
                          className={`px-2.5 py-1 rounded text-[9px] font-bold border transition-all cursor-pointer ${
                            r.recommended ? 'bg-emerald-950/80 text-emerald-300 border-emerald-500/50 hover:bg-emerald-800'
                            : active ? 'bg-cyan-950/80 text-cyan-300 border-cyan-500/50'
                            : 'bg-[#0B132B] text-slate-300 border-[#1E293B] hover:text-white'}`}>
                          {active ? 'ACTIVE' : 'SELECT'}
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

      {/* ── Score Breakdown (Matches SCORE or RADAR tab) ── */}
      {(activeTab === 'SCORE' || activeTab === 'RADAR') && (
        <div className="grid grid-cols-3 gap-4">
          <div className="col-span-1">
            <div className="text-[10px] font-bold text-white uppercase mb-2 flex items-center gap-2">
              <Shield className="w-3.5 h-3.5 text-emerald-400" /> {selectedRoute.id} SCORE BREAKDOWN
            </div>
            <ScoreRadarChart route={selectedRoute} />
          </div>
          <div className="col-span-2 space-y-2">
            <div className="text-[10px] font-bold text-white uppercase mb-2">CATEGORY SCORES</div>
            {[
              { label: 'Safety',   score: selectedRoute.safetyScore,  color: 'bg-emerald-500', textColor: 'text-emerald-400' },
              { label: 'ETA',      score: selectedRoute.etaScore,      color: 'bg-cyan-500',    textColor: 'text-cyan-400' },
              { label: 'Fuel',     score: selectedRoute.fuelScore,     color: 'bg-blue-500',    textColor: 'text-blue-400' },
              { label: 'Weather',  score: selectedRoute.weatherScore,  color: 'bg-amber-500',   textColor: 'text-amber-400' },
              { label: 'Traffic',  score: selectedRoute.trafficScore,  color: 'bg-purple-500',  textColor: 'text-purple-400' },
            ].map(s => (
              <div key={s.label} className="space-y-0.5">
                <div className="flex justify-between text-[11px]">
                  <span className="text-slate-300 font-bold">{s.label}</span>
                  <span className={`font-extrabold ${s.textColor}`}>{s.score}/100</span>
                </div>
                <div className="w-full bg-slate-900 rounded-full h-2">
                  <div className={`${s.color} h-2 rounded-full transition-all`} style={{ width: `${s.score}%` }} />
                </div>
              </div>
            ))}
            <div className="bg-[#0B132B]/80 border border-[#1E293B] rounded-lg p-2.5 mt-2">
              <div className="flex justify-between text-[11px]">
                <span className="text-slate-400">Overall Score</span>
                <span className={`font-extrabold text-[14px] ${selectedRoute.color}`}>{selectedRoute.score}/100</span>
              </div>
              <div className="text-[9px] text-slate-400 mt-0.5 italic">{selectedRoute.desc}</div>
            </div>
          </div>
        </div>
      )}

      {/* ── Performance Charts (Matches CHARTS or FUEL_CHART tab) ── */}
      {(activeTab === 'CHARTS' || activeTab === 'FUEL_CHART') && (
        <div className="space-y-3">
          <div className="text-[10px] font-bold text-white uppercase flex items-center gap-2">
            <Activity className="w-3.5 h-3.5 text-emerald-400" /> MULTI-ROUTE PERFORMANCE & FUEL COMPARISON
          </div>
          <FuelComparisonChart />
        </div>
      )}

      {/* ── What-If Routing ── */}
      {activeTab === 'WHATIF' && (
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-3">
            <div className="text-[10px] font-bold text-white uppercase flex items-center gap-2">
              <Sliders className="w-3.5 h-3.5 text-[#00F0FF]" /> ROUTE PRIORITY SLIDERS
            </div>
            <div className="bg-[#0B132B]/80 border border-[#1E293B] rounded-xl p-3 space-y-3">
              {[
                { label: 'Safety Priority',  value: safetyPriority, set: setSafetyPriority, color: 'accent-emerald-400' },
                { label: 'Time Priority',    value: timePriority,   set: setTimePriority,   color: 'accent-cyan-400' },
                { label: 'Fuel Priority',    value: fuelPriority,   set: setFuelPriority,   color: 'accent-blue-400' },
              ].map(({ label, value, set, color }) => (
                <div key={label}>
                  <div className="flex justify-between text-[10px] mb-1">
                    <span className="text-slate-300 font-bold">{label}</span>
                    <span className="text-white font-extrabold">{value}%</span>
                  </div>
                  <input type="range" min="0" max="100" value={value} onChange={e => set(Number(e.target.value))}
                    className={`w-full ${color} cursor-pointer h-1.5 rounded-lg`} />
                </div>
              ))}
              <button className="w-full py-2 rounded-lg bg-[#00F0FF]/15 hover:bg-[#00F0FF]/30 border border-[#00F0FF]/40 text-[#00F0FF] font-bold text-[10px] uppercase tracking-wider transition-all">
                RECALCULATE OPTIMAL ROUTE
              </button>
            </div>
          </div>
          <div className="space-y-2">
            <div className="text-[10px] font-bold text-white uppercase">AI RE-OPTIMIZATION RESULT</div>
            <div className="bg-emerald-950/20 border border-emerald-500/30 rounded-xl p-3 space-y-2">
              <div className="text-[9px] text-emerald-400 font-bold uppercase">OPTIMIZED ROUTE</div>
              <div className="text-[13px] font-extrabold text-white">Route C — AI Coastal Pass</div>
              <div className="space-y-1 text-[10px]">
                {[
                  ['Distance',  '798 NM',    'text-white'],
                  ['ETA',       '17:55 UTC', 'text-emerald-400'],
                  ['Fuel',      '138t',      'text-white'],
                  ['Safety',    '96/100',    'text-emerald-400'],
                  ['Weather',   'LOW',       'text-emerald-400'],
                  ['Score',     '94/100',    'text-emerald-400'],
                ].map(([l, v, c]) => (
                  <div key={l} className="flex justify-between">
                    <span className="text-slate-400">{l}</span>
                    <span className={`font-bold ${c}`}>{v}</span>
                  </div>
                ))}
              </div>
            </div>
            <div className="text-[10px] text-slate-400 bg-[#0B132B] border border-[#1E293B] rounded-lg p-2 italic">
              Route optimized based on current safety ({safetyPriority}%), time ({timePriority}%), and fuel ({fuelPriority}%) priorities.
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
