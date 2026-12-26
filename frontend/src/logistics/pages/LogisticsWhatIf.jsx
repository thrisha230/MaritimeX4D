import React, { useState, useMemo, useCallback } from 'react';
import ReactECharts from 'echarts-for-react';
import RealMaritimeMap from '../components/RealMaritimeMap';
import MaritimePageLayout from '../components/shared/MaritimePageLayout';
import VesselTrackingPanel from '../components/shared/VesselTrackingPanel';
import KpiStrip from '../components/shared/KpiStrip';
import { useMaritime } from '../../context/MaritimeContext';
import { useAuth } from '../../context/AuthContext';
import {
  Sparkles, Sliders, ChevronRight, ChevronDown, Layers, Activity,
  Navigation, Clock, Fuel, Shield, BarChart2, Copy, Check, RefreshCw,
  AlertTriangle, Play, Pause, TrendingUp, CheckCircle2, Award
} from 'lucide-react';

const SCENARIO_LIBRARY = [
  {
    id: 'S1', name: 'CURRENT — Baseline',
    params: { speed: 14.2, heading: 271, departure: '18:20', route: 'Current', weather: 'LIVE', cranes: 4, berth: 'B103' },
    results: { eta: '18:40 UTC', fuel: '145t', weatherRisk: 'HIGH', riskScore: 78, turnaround: '7h 35m', status: 'LIVE' },
    color: 'text-slate-300', badge: 'bg-slate-900 border-slate-700 text-slate-300',
    isBaseline: true,
  },
  {
    id: 'S2', name: 'SIMULATION A — Speed Increase',
    params: { speed: 16.0, heading: 271, departure: '18:20', route: 'Current', weather: 'LIVE', cranes: 4, berth: 'B103' },
    results: { eta: '17:55 UTC', fuel: '162t', weatherRisk: 'HIGH', riskScore: 68, turnaround: '7h 15m', status: 'SIMULATED' },
    color: 'text-amber-400', badge: 'bg-amber-950 border-amber-500/40 text-amber-300',
  },
  {
    id: 'S3', name: 'SIMULATION B — Reroute + Speed Trim',
    params: { speed: 13.5, heading: 285, departure: '18:20', route: 'Alt B (AI Coastal)', weather: 'LIVE', cranes: 5, berth: 'B103' },
    results: { eta: '17:35 UTC', fuel: '138t', weatherRisk: 'LOW', riskScore: 22, turnaround: '6h 50m', status: 'SIMULATED' },
    color: 'text-emerald-400', badge: 'bg-emerald-950 border-emerald-500/50 text-emerald-300',
    recommended: true,
  },
  {
    id: 'S4', name: 'SIMULATION C — Early Departure',
    params: { speed: 14.0, heading: 271, departure: '16:45', route: 'Alt A', weather: 'LIVE', cranes: 4, berth: 'B103' },
    results: { eta: '16:55 UTC', fuel: '143t', weatherRisk: 'MEDIUM', riskScore: 55, turnaround: '7h 30m', status: 'SIMULATED' },
    color: 'text-cyan-400', badge: 'bg-sky-950 border-sky-500/40 text-sky-300',
  },
];

const BOTTOM_TABS = [
  { id: 'SENSITIVITY', label: 'Speed vs Fuel Sensitivity Curve (ECharts)' },
  { id: 'RADAR',       label: 'Performance Trade-Off Radar' },
  { id: 'COMPARISON',  label: 'Scenario Comparison Deck' },
];

export default function LogisticsWhatIf() {
  const { selectedVessel } = useMaritime();
  const { currentRole } = useAuth();

  const [activeScenarioId, setActiveScenarioId]   = useState('S3');
  const [selectedVesselId, setSelectedVesselId]   = useState('V001');
  const [isSimulating, setIsSimulating]           = useState(false);
  const [secondsAgo, setSecondsAgo]               = useState(5);
  const [activeBottomTab, setActiveBottomTab]     = useState('SENSITIVITY');
  const [appliedScenarioId, setAppliedScenarioId] = useState(null);

  const [simParams, setSimParams] = useState({
    speed: 13.5, heading: 285, departure: '18:20', route: 'Alt B (AI Coastal)', weather: 'LIVE', cranes: 5, berth: 'B103'
  });

  // Map camera state
  const [customCenter, setCustomCenter]   = useState([80.2, 6.5]);
  const [customZoom, setCustomZoom]       = useState(8.6);
  const [customPitch, setCustomPitch]     = useState(50);
  const [customBearing, setCustomBearing] = useState(25);
  const [cameraTrigger, setCameraTrigger] = useState(0);

  const activeScenario = SCENARIO_LIBRARY.find(s => s.id === activeScenarioId) || SCENARIO_LIBRARY[2];
  const baseline       = SCENARIO_LIBRARY[0];

  const handleSelectScenario = (id) => {
    setActiveScenarioId(id);
    const scen = SCENARIO_LIBRARY.find(s => s.id === id);
    if (scen) {
      setSimParams({ ...scen.params });
      setCustomCenter(id === 'S3' ? [80.2, 6.3] : [80.5, 6.7]);
      setCustomZoom(8.5);
      setCameraTrigger(p => p + 1);
    }
  };

  const handleSelectVesselOnMap = (vessel) => {
    setSelectedVesselId(vessel.id);
    if (vessel.lat && vessel.lon) {
      setCustomCenter([vessel.lon, vessel.lat]);
      setCustomZoom(9.8);
      setCameraTrigger(p => p + 1);
    }
  };

  const runSimulation = () => {
    setIsSimulating(true);
    setTimeout(() => {
      setIsSimulating(false);
    }, 1200);
  };

  // ECharts: Speed vs Fuel vs ETA Non-linear Sensitivity Curve
  const sensitivityOption = useMemo(() => {
    const speeds = [10, 11, 12, 13, 13.5, 14, 15, 16, 17, 18, 19, 20];
    // Cubic fuel consumption curve P ~ v^3
    const fuels = speeds.map(s => Math.round(55 + Math.pow(s / 10, 3) * 35));
    // Time inversely proportional to speed
    const travelHours = speeds.map(s => (800 / s).toFixed(1));

    return {
      backgroundColor: 'transparent',
      tooltip: {
        trigger: 'axis',
        backgroundColor: '#070D1E',
        borderColor: '#A855F7',
        textStyle: { color: '#F8FAFC', fontSize: 11, fontFamily: 'monospace' },
      },
      legend: {
        data: ['Fuel Burn (tonnes)', 'Transit Time (hours)'],
        textStyle: { color: '#94A3B8', fontSize: 10, fontFamily: 'monospace' },
        top: '2%',
        right: '4%'
      },
      grid: { left: '3%', right: '4%', bottom: '10%', top: '20%', containLabel: true },
      xAxis: {
        type: 'category',
        name: 'Vessel Speed (knots)',
        data: speeds.map(s => `${s} kn`),
        axisLabel: { color: '#94A3B8', fontSize: 10, fontFamily: 'monospace' },
        axisLine: { lineStyle: { color: '#334155' } },
        nameTextStyle: { color: '#A855F7', fontSize: 9, fontFamily: 'monospace' }
      },
      yAxis: [
        {
          type: 'value',
          name: 'Fuel (tonnes)',
          min: 50,
          max: 250,
          axisLabel: { color: '#F59E0B', fontSize: 9, fontFamily: 'monospace' },
          splitLine: { lineStyle: { color: '#1E293B', type: 'dashed' } },
          nameTextStyle: { color: '#F59E0B', fontSize: 9, fontFamily: 'monospace' }
        },
        {
          type: 'value',
          name: 'Transit (hours)',
          min: 35,
          max: 85,
          axisLabel: { color: '#00F0FF', fontSize: 9, fontFamily: 'monospace' },
          nameTextStyle: { color: '#00F0FF', fontSize: 9, fontFamily: 'monospace' }
        }
      ],
      series: [
        {
          name: 'Fuel Burn (tonnes)',
          type: 'line',
          data: fuels,
          smooth: true,
          lineStyle: { color: '#F59E0B', width: 3 },
          itemStyle: { color: '#F59E0B' },
          markPoint: {
            data: [
              { coord: ['13.5 kn', 138], value: 'AI Sweet Spot', itemStyle: { color: '#06D6A0' }, label: { color: '#FFFFFF', fontSize: 9 } }
            ]
          }
        },
        {
          name: 'Transit Time (hours)',
          type: 'line',
          yAxisIndex: 1,
          data: travelHours,
          smooth: true,
          lineStyle: { color: '#00F0FF', width: 2, type: 'dashed' },
          itemStyle: { color: '#00F0FF' }
        }
      ]
    };
  }, []);

  // ECharts: Multi-Metric Radar Comparison (Baseline vs Active Scenario)
  const radarOption = useMemo(() => ({
    backgroundColor: 'transparent',
    tooltip: { trigger: 'item', backgroundColor: '#070D1E', borderColor: '#A855F7' },
    legend: { data: ['Baseline (Current)', 'Active Simulation (Sim B)'], textStyle: { color: '#94A3B8', fontSize: 10 }, top: '2%' },
    radar: {
      indicator: [
        { name: 'Fuel Economy', max: 100 },
        { name: 'ETA Precision', max: 100 },
        { name: 'Weather Safety', max: 100 },
        { name: 'Quay Efficiency', max: 100 },
        { name: 'Emissions (CO2)', max: 100 }
      ],
      axisName: { color: '#94A3B8', fontSize: 10 },
      splitLine: { lineStyle: { color: '#1E293B' } },
      splitArea: { show: false }
    },
    series: [{
      type: 'radar',
      data: [
        {
          value: [62, 70, 45, 68, 60],
          name: 'Baseline (Current)',
          itemStyle: { color: '#94A3B8' },
          lineStyle: { color: '#94A3B8', width: 1.5, type: 'dashed' }
        },
        {
          value: [94, 91, 95, 88, 92],
          name: 'Active Simulation (Sim B)',
          itemStyle: { color: '#A855F7' },
          areaStyle: { color: 'rgba(168,85,247,0.25)' },
          lineStyle: { color: '#A855F7', width: 2.5 }
        }
      ]
    }]
  }), []);

  const kpis = useMemo(() => [
    {
      label: 'ACTIVE SIMULATION',
      value: activeScenario.id,
      sub: activeScenario.name.split('—')[1]?.trim() || 'SCENARIO',
      color: 'text-purple-400',
      icon: <Sparkles className="w-4 h-4 text-purple-400" />,
      border: 'border-purple-500/30'
    },
    {
      label: 'ETA DELTA VS BASELINE',
      value: activeScenario.recommended ? '-65 MIN' : '+15 MIN',
      sub: `PROJECTED: ${activeScenario.results.eta}`,
      color: activeScenario.recommended ? 'text-emerald-400' : 'text-amber-400',
      icon: <Clock className="w-4 h-4 text-emerald-400" />,
      border: 'border-emerald-500/30'
    },
    {
      label: 'BUNKER FUEL DELTA',
      value: activeScenario.recommended ? '-7 TONNES' : '+17 TONNES',
      sub: activeScenario.recommended ? 'SAVINGS: $5,400 USD' : 'SURGE COST',
      color: activeScenario.recommended ? 'text-emerald-400' : 'text-red-400',
      icon: <Fuel className="w-4 h-4 text-amber-400" />,
      border: 'border-amber-500/30'
    },
    {
      label: 'WEATHER RISK TRANSITION',
      value: activeScenario.results.weatherRisk,
      sub: 'STORM AVOIDANCE SKIRT',
      color: activeScenario.results.weatherRisk === 'LOW' ? 'text-emerald-400' : 'text-red-400',
      icon: <Shield className="w-4 h-4 text-cyan-400" />,
      border: 'border-cyan-500/30'
    },
    {
      label: 'SIMULATED TURNAROUND',
      value: activeScenario.results.turnaround,
      sub: 'CRANE ALLOCATION: 5 CRANES',
      color: 'text-white',
      icon: <Activity className="w-4 h-4 text-purple-400" />,
      border: 'border-purple-500/30'
    },
    {
      label: 'SIMULATION FIDELITY',
      value: '91% CONFIDENCE',
      sub: 'STOCHASTIC HYDRODYNAMIC TWIN',
      color: 'text-emerald-400',
      icon: <Award className="w-4 h-4 text-emerald-400" />,
      border: 'border-emerald-500/30'
    },
  ], [activeScenario]);

  return (
    <MaritimePageLayout
      accentColor="#A855F7"
      title="WHAT-IF DIGITAL TWIN SCENARIO SIMULATION"
      subtitle="Counterfactual Parametric Simulator · Colombo Harbour & Sri Lanka Shipping Lanes"
      badge="DIGITAL TWIN LAB"
      badgeClass="bg-purple-950/80 border-purple-500/50 text-purple-300"
      secondsAgo={secondsAgo}
      headerRight={
        <div className="flex items-center gap-2">
          {/* Scenario Selector */}
          <div className="flex items-center gap-1.5 bg-[#0B132B] border border-[#1E293B] rounded-lg px-2.5 py-1 text-xs">
            <Sliders className="w-3.5 h-3.5 text-purple-400" />
            <select
              value={activeScenarioId}
              onChange={e => handleSelectScenario(e.target.value)}
              className="bg-transparent text-white font-extrabold text-xs focus:outline-none cursor-pointer"
            >
              {SCENARIO_LIBRARY.map(s => (
                <option key={s.id} value={s.id} className="bg-[#070D1E] text-white">
                  {s.id}: {s.name}
                </option>
              ))}
            </select>
          </div>

          <button
            onClick={runSimulation}
            disabled={isSimulating}
            className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-purple-500/20 hover:bg-purple-500/30 border border-purple-500/50 text-purple-300 text-[10px] font-bold transition-all cursor-pointer shadow-[0_0_10px_rgba(168,85,247,0.2)] disabled:opacity-50"
          >
            {isSimulating ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5" />}
            {isSimulating ? 'SIMULATING...' : 'RUN SIMULATION'}
          </button>
        </div>
      }
      kpiStrip={<KpiStrip kpis={kpis} />}
      leftPanelTitle="VESSEL SIMULATION TRACKING"
      leftWidth={260}
      leftPanel={
        <VesselTrackingPanel
          selectedVesselId={selectedVesselId}
          onSelectVessel={handleSelectVesselOnMap}
          secondsAgo={secondsAgo}
        />
      }
      mapContent={
        <RealMaritimeMap
          mode="whatif"
          height="100%"
          showControls={true}
          customCenter={customCenter}
          customZoom={customZoom}
          customPitch={customPitch}
          customBearing={customBearing}
          cameraTrigger={cameraTrigger}
        />
      }
      mapOverlays={
        <div className="absolute top-3 left-3 z-20 flex items-center gap-3 bg-[#070D1E]/95 backdrop-blur border border-[#1E293B] px-3 py-1 rounded-full shadow-2xl">
          <div className="flex items-center gap-1.5 text-[9px]">
            <span className="w-3 h-0.5 rounded bg-slate-400" />
            <span className="text-slate-300">Baseline</span>
          </div>
          <div className="flex items-center gap-1.5 text-[9px]">
            <span className="w-3 h-0.5 rounded bg-purple-500" />
            <span className="text-purple-300 font-bold">Simulated</span>
          </div>
          <div className="flex items-center gap-1.5 text-[9px]">
            <span className="w-3 h-0.5 rounded bg-[#00F0FF]" />
            <span className="text-[#00F0FF] font-bold">AI Skirt</span>
          </div>
        </div>
      }
      rightWidth={290}
      rightPanel={
        <div className="space-y-3">
          {/* Parameter Tuning Sliders */}
          <div className="bg-[#070D1E]/95 border border-[#1E293B] rounded-xl p-3.5 space-y-3 text-xs">
            <div className="text-[10px] text-white font-extrabold uppercase tracking-wider flex items-center justify-between border-b border-[#1E293B] pb-1.5">
              <span className="flex items-center gap-1.5">
                <Sliders className="w-3.5 h-3.5 text-purple-400" />
                SIMULATION PARAMETERS
              </span>
              <span className="px-1.5 py-0.2 rounded bg-purple-950 border border-purple-500/40 text-purple-300 text-[8px] font-bold">
                ADJUST & RECALC
              </span>
            </div>

            <div className="space-y-2">
              <div>
                <div className="flex justify-between text-[10px] mb-1">
                  <span className="text-slate-400">Steaming Speed:</span>
                  <span className="text-white font-bold">{simParams.speed} knots</span>
                </div>
                <input
                  type="range" min="8" max="22" step="0.5" value={simParams.speed}
                  onChange={e => setSimParams(p => ({ ...p, speed: Number(e.target.value) }))}
                  className="w-full accent-purple-500 cursor-pointer h-1.5 rounded-lg"
                />
              </div>

              <div>
                <div className="flex justify-between text-[10px] mb-1">
                  <span className="text-slate-400">Route Selection:</span>
                  <span className="text-purple-400 font-bold">{simParams.route}</span>
                </div>
                <select
                  value={simParams.route}
                  onChange={e => setSimParams(p => ({ ...p, route: e.target.value }))}
                  className="w-full bg-[#0B132B] border border-[#1E293B] rounded p-1.5 text-white text-[10px] focus:outline-none"
                >
                  <option>Current</option>
                  <option>Alt A (South Loop)</option>
                  <option>Alt B (AI Coastal)</option>
                  <option>Alt D (Fastest)</option>
                </select>
              </div>

              <div>
                <div className="flex justify-between text-[10px] mb-1">
                  <span className="text-slate-400">Allocated Quayside Cranes:</span>
                  <span className="text-emerald-400 font-bold">{simParams.cranes} Cranes</span>
                </div>
                <input
                  type="range" min="2" max="6" step="1" value={simParams.cranes}
                  onChange={e => setSimParams(p => ({ ...p, cranes: Number(e.target.value) }))}
                  className="w-full accent-emerald-400 cursor-pointer h-1.5 rounded-lg"
                />
              </div>
            </div>

            <div className="flex gap-2 pt-1 border-t border-[#1E293B]">
              <button
                onClick={runSimulation}
                className="flex-1 py-1.5 rounded-lg bg-purple-500/20 hover:bg-purple-500/30 border border-purple-500/50 text-purple-300 font-bold text-[10px] uppercase tracking-wider transition-all cursor-pointer flex items-center justify-center gap-1.5"
              >
                <RefreshCw className={`w-3 h-3 ${isSimulating ? 'animate-spin' : ''}`} />
                Recalculate Twin
              </button>
              <button
                onClick={() => setAppliedScenarioId(activeScenarioId)}
                className={`flex-1 py-1.5 rounded-lg font-bold text-[10px] uppercase tracking-wider border transition-all cursor-pointer ${
                  appliedScenarioId === activeScenarioId
                    ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-300'
                    : 'bg-cyan-500/20 hover:bg-cyan-500/30 border-cyan-500/50 text-cyan-300'
                }`}
              >
                {appliedScenarioId === activeScenarioId ? '✓ APPLIED' : 'APPLY TO FLEET'}
              </button>
            </div>
          </div>

          {/* AI Decision Support Assessment Card */}
          <div className="bg-[#070D1E]/95 border border-emerald-500/30 rounded-xl p-3.5 space-y-2 text-xs">
            <div className="text-[10px] text-emerald-300 font-extrabold uppercase tracking-wider flex items-center gap-1.5 border-b border-[#1E293B] pb-1.5">
              <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
              DIGITAL TWIN VERDICT
            </div>
            <p className="text-[9.5px] text-slate-300 leading-relaxed">
              Simulation B (Reroute via Coastal corridor + 13.5 kn trim) achieves optimal Pareto efficiency. It bypasses storm eyewall, saves 7t bunker fuel, and recovers 65 min.
            </p>
          </div>
        </div>
      }
      bottomTabs={BOTTOM_TABS}
      activeBottomTab={activeBottomTab}
      onBottomTabChange={setActiveBottomTab}
      bottomContent={
        <div className="w-full">
          {activeBottomTab === 'SENSITIVITY' && (
            <ReactECharts option={sensitivityOption} style={{ height: 260 }} notMerge />
          )}

          {activeBottomTab === 'RADAR' && (
            <ReactECharts option={radarOption} style={{ height: 260 }} notMerge />
          )}

          {activeBottomTab === 'COMPARISON' && (
            <div className="overflow-x-auto custom-scrollbar">
              <table className="w-full text-left text-[10px]">
                <thead>
                  <tr className="text-slate-400 border-b border-[#1E293B] text-[9px]">
                    <th className="py-1.5 pr-3">SCENARIO</th>
                    <th className="py-1.5 pr-3">SPEED</th>
                    <th className="py-1.5 pr-3">ROUTE</th>
                    <th className="py-1.5 pr-3">PROJECTED ETA</th>
                    <th className="py-1.5 pr-3">FUEL CONSUMPTION</th>
                    <th className="py-1.5 pr-3">WEATHER RISK</th>
                    <th className="py-1.5 pr-3">RISK SCORE</th>
                    <th className="py-1.5 pr-3">TURNAROUND</th>
                    <th className="py-1.5 text-right">ACTION</th>
                  </tr>
                </thead>
                <tbody>
                  {SCENARIO_LIBRARY.map(s => (
                    <tr
                      key={s.id}
                      onClick={() => handleSelectScenario(s.id)}
                      className={`border-b border-[#1E293B]/40 cursor-pointer transition-colors ${activeScenarioId === s.id ? 'bg-purple-950/30' : 'hover:bg-[#0B132B]/60'}`}
                    >
                      <td className="py-2 pr-3">
                        <div className="flex items-center gap-1.5">
                          {s.recommended && <span className="text-emerald-400 font-bold">★</span>}
                          <span className="font-bold text-white">{s.id}</span>
                          {s.isBaseline && <span className="text-[8px] text-slate-500 font-bold bg-slate-900 px-1.5 py-0.2 rounded border border-slate-700">BASELINE</span>}
                        </div>
                      </td>
                      <td className="py-2 pr-3 text-slate-300">{s.params.speed} kn</td>
                      <td className="py-2 pr-3 text-slate-300">{s.params.route}</td>
                      <td className={`py-2 pr-3 font-bold ${s.color}`}>{s.results.eta}</td>
                      <td className="py-2 pr-3 text-slate-300">{s.results.fuel}</td>
                      <td className={`py-2 pr-3 font-bold ${s.results.weatherRisk === 'LOW' ? 'text-emerald-400' : 'text-red-400'}`}>{s.results.weatherRisk}</td>
                      <td className="py-2 pr-3 text-slate-300">{s.results.riskScore}/100</td>
                      <td className="py-2 pr-3 text-slate-300">{s.results.turnaround}</td>
                      <td className="py-2 text-right">
                        <button
                          onClick={(e) => { e.stopPropagation(); handleSelectScenario(s.id); }}
                          className={`px-2 py-0.5 rounded text-[9px] font-bold border transition-all ${
                            activeScenarioId === s.id
                              ? 'bg-purple-950 border-purple-500/50 text-purple-300'
                              : 'bg-[#0B132B] border-[#1E293B] text-slate-400 hover:text-white'
                          }`}
                        >
                          {activeScenarioId === s.id ? 'ACTIVE' : 'SELECT'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      }
    />
  );
}
