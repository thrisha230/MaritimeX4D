import React, { useState, useMemo } from 'react';
import ReactECharts from 'echarts-for-react';
import {
  CloudRain, Wind, Waves, Eye, Thermometer, AlertTriangle,
  Navigation, ShieldCheck, ShieldAlert, Sparkles, Clock,
  TrendingUp, Activity, Sliders
} from 'lucide-react';

// ── Weather Route Comparison ──────────────────────────────────────────────────
const ROUTES = [
  {
    id: 'CURRENT', name: 'Current Route (Direct Corridor)', distance: '812 NM', eta: '2d 4h',
    weatherRisk: 'HIGH', riskScore: 82, etaImpact: '+42 min', fuel: '145t', score: 68,
    color: 'text-red-400', badge: 'bg-red-950 border-red-500/40 text-red-300',
    segments: [{ risk: 'LOW', label: 'Clear', nm: 120 }, { risk: 'HIGH', label: 'Storm', nm: 280 }, { risk: 'MEDIUM', label: 'Swell', nm: 412 }]
  },
  {
    id: 'ALT_A', name: 'Alternative A (South Loop)', distance: '855 NM', eta: '2d 6h',
    weatherRisk: 'MEDIUM', riskScore: 54, etaImpact: '+20 min', fuel: '152t', score: 78,
    color: 'text-amber-400', badge: 'bg-amber-950 border-amber-500/40 text-amber-300',
    segments: [{ risk: 'LOW', label: 'Clear', nm: 200 }, { risk: 'MEDIUM', label: 'Swell', nm: 655 }]
  },
  {
    id: 'ALT_B', name: 'Alternative B (AI Coastal Pass)', distance: '798 NM', eta: '2d 3h',
    weatherRisk: 'LOW', riskScore: 22, etaImpact: '-5 min', fuel: '138t', score: 94,
    color: 'text-emerald-400', badge: 'bg-emerald-950 border-emerald-500/40 text-emerald-300',
    segments: [{ risk: 'LOW', label: 'Clear', nm: 798 }],
    recommended: true,
  },
];

// ── 24h Weather Forecast Data ─────────────────────────────────────────────────
const FORECAST_HOURS = ['00:00','03:00','06:00','09:00','12:00','15:00','18:00','21:00','24:00'];
const WIND_DATA   = [22, 26, 30, 35, 38, 42, 36, 28, 24];
const WAVE_DATA   = [2.5, 3.0, 3.8, 4.5, 5.2, 5.8, 4.8, 3.5, 2.8];
const RAIN_DATA   = [20, 35, 55, 70, 80, 75, 60, 40, 25];
const VIS_DATA    = [12, 10, 8,  6,  5,  4,  6,  9, 11];
const RISK_DATA   = [25, 40, 58, 72, 82, 88, 74, 52, 35];

function WeatherForecastChart({ hours = '24h' }) {
  const option = useMemo(() => ({
    backgroundColor: 'transparent',
    tooltip: { trigger: 'axis', backgroundColor: '#070D1E', borderColor: '#00F0FF', textStyle: { color: '#F8FAFC', fontSize: 11, fontFamily: 'monospace' } },
    legend: { data: ['Wind (kn)', 'Waves (m)', 'Risk Score'], textStyle: { color: '#94A3B8', fontSize: 10 }, top: '2%' },
    grid: { left: '3%', right: '4%', bottom: '10%', top: '18%', containLabel: true },
    xAxis: {
      type: 'category', data: FORECAST_HOURS,
      axisLabel: { color: '#94A3B8', fontSize: 10, fontFamily: 'monospace' },
      axisLine: { lineStyle: { color: '#334155' } },
    },
    yAxis: [
      { type: 'value', name: 'Kn / m', min: 0, max: 65, axisLabel: { color: '#94A3B8', fontSize: 9 }, splitLine: { lineStyle: { color: '#1E293B' } }, nameTextStyle: { color: '#64748B', fontSize: 9 } },
      { type: 'value', name: 'Risk',   min: 0, max: 100, axisLabel: { color: '#94A3B8', fontSize: 9 }, nameTextStyle: { color: '#64748B', fontSize: 9 } },
    ],
    series: [
      {
        name: 'Wind (kn)', type: 'bar', data: WIND_DATA, barWidth: '18%',
        itemStyle: { color: { type: 'linear', x: 0, y: 0, x2: 0, y2: 1, colorStops: [{ offset: 0, color: '#F59E0B' }, { offset: 1, color: 'rgba(245,158,11,0.2)' }] } },
      },
      {
        name: 'Waves (m)', type: 'line', data: WAVE_DATA.map(v => v * 8),
        smooth: true, lineStyle: { color: '#38BDF8', width: 2 }, itemStyle: { color: '#38BDF8' },
        areaStyle: { color: { type: 'linear', x: 0, y: 0, x2: 0, y2: 1, colorStops: [{ offset: 0, color: 'rgba(56,189,248,0.25)' }, { offset: 1, color: 'rgba(56,189,248,0.02)' }] } },
      },
      {
        name: 'Risk Score', type: 'line', yAxisIndex: 1, data: RISK_DATA,
        smooth: true, lineStyle: { color: '#EF4444', width: 2, type: 'dashed' }, itemStyle: { color: '#EF4444' },
      }
    ]
  }), []);
  return <ReactECharts option={option} style={{ height: 200 }} notMerge />;
}

function ETAImpactChart() {
  const option = useMemo(() => ({
    backgroundColor: 'transparent',
    tooltip: { trigger: 'axis', backgroundColor: '#070D1E', borderColor: '#00F0FF', textStyle: { color: '#F8FAFC', fontSize: 11, fontFamily: 'monospace' } },
    legend: { data: ['ETA Impact (min)', 'Fuel Impact (%)'], textStyle: { color: '#94A3B8', fontSize: 10 }, top: '2%' },
    grid: { left: '3%', right: '4%', bottom: '10%', top: '18%', containLabel: true },
    xAxis: { type: 'category', data: FORECAST_HOURS, axisLabel: { color: '#94A3B8', fontSize: 10 }, axisLine: { lineStyle: { color: '#334155' } } },
    yAxis: [
      { type: 'value', name: 'Minutes', axisLabel: { color: '#94A3B8', fontSize: 9 }, splitLine: { lineStyle: { color: '#1E293B' } }, nameTextStyle: { color: '#64748B', fontSize: 9 } },
      { type: 'value', name: 'Fuel %', min: 0, max: 20, axisLabel: { color: '#94A3B8', fontSize: 9 }, nameTextStyle: { color: '#64748B', fontSize: 9 } },
    ],
    series: [
      { name: 'ETA Impact (min)', type: 'bar', data: [5, 10, 18, 28, 38, 45, 32, 18, 10], barWidth: '18%', itemStyle: { color: { type: 'linear', x: 0, y: 0, x2: 0, y2: 1, colorStops: [{ offset: 0, color: '#EF4444' }, { offset: 1, color: 'rgba(239,68,68,0.2)' }] } } },
      { name: 'Fuel Impact (%)', type: 'line', yAxisIndex: 1, data: [1, 2, 4, 6, 8, 10, 7, 4, 2], smooth: true, lineStyle: { color: '#F59E0B', width: 2 }, itemStyle: { color: '#F59E0B' } },
    ]
  }), []);
  return <ReactECharts option={option} style={{ height: 200 }} notMerge />;
}

export default function WeatherAnalyticsDrawer({
  className = '',
  activeTab: controlledActiveTab,
  onTabChange: controlledOnTabChange,
  hideTabs = false
}) {
  const [internalActiveTab, setInternalActiveTab] = useState('ROUTE_ANALYSIS');
  const activeTab = controlledActiveTab !== undefined ? controlledActiveTab : internalActiveTab;
  const setActiveTab = controlledOnTabChange || setInternalActiveTab;

  const [forecastHours, setForecastHours] = useState('24h');
  const [selectedRouteId, setSelectedRouteId] = useState('ALT_B');
  const [simDeparture, setSimDeparture] = useState('18:20');
  const [simSpeed, setSimSpeed] = useState(14);

  const TABS = [
    { id: 'ROUTE_ANALYSIS', label: 'Route Analysis' },
    { id: 'FORECAST',       label: 'Weather Forecast' },
    { id: 'ETA_IMPACT',     label: 'ETA & Fuel Impact' },
    { id: 'SIMULATION',     label: 'What-If Simulation' },
  ];

  const riskColor = (r) => r === 'HIGH' ? 'text-red-400' : r === 'MEDIUM' ? 'text-amber-400' : 'text-emerald-400';
  const riskBg    = (r) => r === 'HIGH' ? 'bg-red-950/30 border-red-500/30' : r === 'MEDIUM' ? 'bg-amber-950/30 border-amber-500/30' : 'bg-emerald-950/30 border-emerald-500/30';

  const segColor = (r) => r === 'HIGH' ? 'bg-red-500' : r === 'MEDIUM' ? 'bg-amber-500' : r === 'SEVERE' ? 'bg-rose-700' : 'bg-emerald-500';

  return (
    <div className={`font-mono text-xs select-none ${className}`}>
      {/* Tab Bar (only if not controlled by MaritimePageLayout) */}
      {!hideTabs && (
        <div className="flex items-center gap-1 flex-wrap mb-3">
          {TABS.map(t => (
            <button key={t.id} onClick={() => setActiveTab(t.id)}
              className={`px-3 py-1.5 rounded-lg text-[10px] font-bold uppercase tracking-wider transition-all cursor-pointer ${
                activeTab === t.id ? 'bg-[#38BDF8] text-slate-950 shadow-[0_0_10px_rgba(56,189,248,0.4)]' : 'bg-[#0B132B] text-slate-400 hover:text-white border border-[#1E293B]'
              }`}>{t.label}</button>
          ))}
        </div>
      )}

      {/* ── Route Weather Analysis ── */}
      {activeTab === 'ROUTE_ANALYSIS' && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold text-white uppercase flex items-center gap-2">
              <Navigation className="w-3.5 h-3.5 text-[#38BDF8]" /> WEATHER ROUTE ANALYSIS
            </span>
            <span className="text-[9px] text-emerald-400 font-bold">★ AI RECOMMENDED: Alternative B</span>
          </div>
          {ROUTES.map(r => {
            const sel = selectedRouteId === r.id;
            return (
              <div key={r.id} onClick={() => setSelectedRouteId(r.id)}
                className={`border rounded-xl p-3 cursor-pointer transition-all ${sel ? 'bg-cyan-950/30 border-[#00F0FF]/50 shadow-[0_0_8px_rgba(0,240,255,0.15)]' : `${riskBg(r.weatherRisk)} hover:border-slate-600`}`}>
                <div className="flex items-start justify-between gap-2 mb-2">
                  <div>
                    <div className="flex items-center gap-2">
                      {r.recommended && <span className="text-emerald-400 font-bold">★</span>}
                      <span className="text-[11px] font-extrabold text-white">{r.name}</span>
                    </div>
                    <div className="flex items-center gap-3 mt-0.5 text-[9px] text-slate-400">
                      <span>Distance: <strong className="text-white">{r.distance}</strong></span>
                      <span>ETA: <strong className="text-white">{r.eta}</strong></span>
                      <span>Fuel: <strong className="text-white">{r.fuel}</strong></span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className={`px-2 py-0.5 rounded border text-[9px] font-bold ${r.badge}`}>{r.weatherRisk} RISK</span>
                    <div className="text-right">
                      <div className="text-[11px] font-extrabold text-white">{r.score}</div>
                      <div className="text-[8px] text-slate-400">score</div>
                    </div>
                  </div>
                </div>
                {/* Route Segment Bar */}
                <div className="flex gap-0.5 h-2.5 rounded overflow-hidden">
                  {r.segments.map((s, i) => {
                    const pct = (s.nm / parseInt(r.distance)) * 100;
                    return (
                      <div key={i} title={`${s.label}: ${s.nm} NM`}
                        className={`${segColor(s.risk)} transition-all hover:opacity-80`} style={{ width: `${pct}%` }} />
                    );
                  })}
                </div>
                <div className="flex gap-3 mt-1 text-[8px] text-slate-400">
                  {r.segments.map((s, i) => (
                    <span key={i} className="flex items-center gap-1">
                      <span className={`w-1.5 h-1.5 rounded-full ${segColor(s.risk)}`} />
                      {s.label} ({s.nm} NM)
                    </span>
                  ))}
                </div>
                <div className="flex justify-between mt-2 text-[10px]">
                  <span className="text-slate-400">ETA Impact: <strong className={r.etaImpact.startsWith('-') ? 'text-emerald-400' : 'text-amber-400'}>{r.etaImpact}</strong></span>
                  <span className="text-slate-400">Risk Score: <strong className={riskColor(r.weatherRisk)}>{r.riskScore}/100</strong></span>
                </div>
              </div>
            );
          })}
          <div className="bg-cyan-950/20 border border-cyan-500/30 rounded-xl p-3 text-[10px]">
            <div className="flex items-center gap-2 mb-1">
              <Sparkles className="w-3.5 h-3.5 text-[#00F0FF]" />
              <span className="font-extrabold text-[#00F0FF] uppercase">AI RECOMMENDATION</span>
              <span className="text-slate-400">Confidence: 91%</span>
            </div>
            <p className="text-slate-300">Take <strong className="text-emerald-400">Alternative Route B (AI Coastal Pass)</strong> to avoid high-risk storm zone. Saves <strong className="text-emerald-400">42 min</strong> ETA and reduces weather risk from HIGH to LOW.</p>
          </div>
        </div>
      )}

      {/* ── Weather Forecast ── */}
      {activeTab === 'FORECAST' && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold text-white uppercase flex items-center gap-2">
              <CloudRain className="w-3.5 h-3.5 text-[#38BDF8]" /> 24H WEATHER FORECAST ALONG ROUTE
            </span>
            <div className="flex gap-1">
              {['24h', '48h', '72h'].map(h => (
                <button key={h} onClick={() => setForecastHours(h)}
                  className={`px-2.5 py-1 rounded text-[9px] font-bold cursor-pointer ${forecastHours === h ? 'bg-[#38BDF8] text-black' : 'bg-[#0B132B] text-slate-400 border border-[#1E293B]'}`}>
                  {h}
                </button>
              ))}
            </div>
          </div>
          <WeatherForecastChart hours={forecastHours} />
          <div className="grid grid-cols-5 gap-2">
            {[
              { label: 'Max Wind', value: '42 kn', color: 'text-amber-400', icon: '💨' },
              { label: 'Max Waves', value: '5.8 m', color: 'text-amber-400', icon: '🌊' },
              { label: 'Min Visibility', value: '4 NM', color: 'text-red-400', icon: '👁' },
              { label: 'Peak Risk', value: '88/100', color: 'text-red-400', icon: '⚠' },
              { label: 'Storm Prob.', value: '65%', color: 'text-orange-400', icon: '⛈' },
            ].map(s => (
              <div key={s.label} className="bg-[#0B132B]/80 border border-[#1E293B] rounded-lg p-2 text-center">
                <div className="text-base">{s.icon}</div>
                <div className={`font-extrabold ${s.color}`}>{s.value}</div>
                <div className="text-[8px] text-slate-400">{s.label}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ── ETA Impact ── */}
      {activeTab === 'ETA_IMPACT' && (
        <div className="space-y-3">
          <div className="text-[10px] font-bold text-white uppercase flex items-center gap-2">
            <Clock className="w-3.5 h-3.5 text-amber-400" /> ETA & FUEL IMPACT FORECAST
          </div>
          <ETAImpactChart />
          <div className="grid grid-cols-4 gap-2 text-[10px]">
            {[
              { label: 'Current ETA', value: '18:40 UTC', color: 'text-amber-400' },
              { label: 'AI Optimized ETA', value: '17:55 UTC', color: 'text-emerald-400' },
              { label: 'ETA Saving', value: '45 min', color: 'text-emerald-400' },
              { label: 'Fuel Impact', value: '-4.8%', color: 'text-emerald-400' },
            ].map(s => (
              <div key={s.label} className="bg-[#0B132B]/80 border border-[#1E293B] rounded-lg p-2 text-center">
                <div className="text-[8px] text-slate-400 uppercase">{s.label}</div>
                <div className={`font-extrabold ${s.color}`}>{s.value}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ── What-If Simulation ── */}
      {activeTab === 'SIMULATION' && (
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-3">
            <div className="text-[10px] font-bold text-white uppercase flex items-center gap-2">
              <Sliders className="w-3.5 h-3.5 text-[#00F0FF]" /> WHAT-IF PARAMETERS
            </div>
            <div className="bg-[#0B132B]/80 border border-[#1E293B] rounded-xl p-3 space-y-3">
              <div>
                <label className="text-[9px] text-slate-400 uppercase font-bold block mb-1.5">Departure Time</label>
                <input type="time" value={simDeparture} onChange={e => setSimDeparture(e.target.value)}
                  className="w-full bg-[#070D1E] border border-[#1E293B] rounded-lg px-2 py-1.5 text-white text-[11px] focus:outline-none focus:border-[#00F0FF]" />
              </div>
              <div>
                <label className="text-[9px] text-slate-400 uppercase font-bold block mb-1.5">Speed: <strong className="text-white">{simSpeed} kn</strong></label>
                <input type="range" min="8" max="20" value={simSpeed} onChange={e => setSimSpeed(Number(e.target.value))}
                  className="w-full accent-[#00F0FF] cursor-pointer h-1.5 rounded-lg" />
                <div className="flex justify-between text-[8px] text-slate-500 mt-0.5"><span>8 kn</span><span>20 kn</span></div>
              </div>
              <div>
                <label className="text-[9px] text-slate-400 uppercase font-bold block mb-1.5">Route</label>
                <select className="w-full bg-[#070D1E] border border-[#1E293B] rounded-lg px-2 py-1.5 text-white text-[11px] focus:outline-none">
                  <option>Current Route (Direct)</option>
                  <option>Alternative A (South Loop)</option>
                  <option>Alternative B (AI Coastal) ★</option>
                </select>
              </div>
              <button className="w-full py-2 rounded-lg bg-[#00F0FF]/15 hover:bg-[#00F0FF]/30 border border-[#00F0FF]/40 text-[#00F0FF] font-bold text-[10px] uppercase tracking-wider transition-all">
                ▶ RUN SIMULATION
              </button>
            </div>
          </div>
          <div className="space-y-3">
            <div className="text-[10px] font-bold text-white uppercase">SIMULATION RESULT</div>
            <div className="grid grid-cols-1 gap-2">
              {[
                { label: 'CURRENT', eta: '18:40 UTC', risk: 'HIGH',   riskScore: 82, fuel: '145t', color: 'text-red-400',     border: 'border-red-500/30 bg-red-950/20' },
                { label: 'SIMULATED', eta: '17:55 UTC', risk: 'LOW',  riskScore: 22, fuel: '138t', color: 'text-emerald-400', border: 'border-emerald-500/30 bg-emerald-950/20' },
              ].map(s => (
                <div key={s.label} className={`border rounded-xl p-3 ${s.border}`}>
                  <div className={`text-[9px] font-bold uppercase tracking-wider mb-2 ${s.color}`}>{s.label}</div>
                  <div className="grid grid-cols-2 gap-2 text-[10px]">
                    <div className="flex justify-between"><span className="text-slate-400">ETA</span><span className="text-white font-bold">{s.eta}</span></div>
                    <div className="flex justify-between"><span className="text-slate-400">Fuel</span><span className="text-white font-bold">{s.fuel}</span></div>
                    <div className="flex justify-between"><span className="text-slate-400">Risk</span><span className={`font-bold ${s.color}`}>{s.risk}</span></div>
                    <div className="flex justify-between"><span className="text-slate-400">Score</span><span className={`font-bold ${s.color}`}>{s.riskScore}/100</span></div>
                  </div>
                </div>
              ))}
              <div className="bg-emerald-950/20 border border-emerald-500/30 rounded-xl p-3 text-[10px]">
                <div className="text-emerald-400 font-bold mb-1">IMPROVEMENT</div>
                <div className="flex justify-between"><span className="text-slate-400">ETA Saved</span><span className="text-emerald-400 font-bold">45 min</span></div>
                <div className="flex justify-between"><span className="text-slate-400">Risk Reduction</span><span className="text-emerald-400 font-bold">HIGH → LOW</span></div>
                <div className="flex justify-between"><span className="text-slate-400">Fuel Saving</span><span className="text-emerald-400 font-bold">-4.8%</span></div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
