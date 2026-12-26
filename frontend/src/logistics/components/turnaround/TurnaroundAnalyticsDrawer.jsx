import React, { useState, useMemo } from 'react';
import ReactECharts from 'echarts-for-react';
import {
  Clock, TrendingUp, Activity, CheckCircle2, AlertTriangle,
  ChevronDown, ChevronUp, Layers, Box, Truck, ShieldAlert,
  ArrowRight, Sparkles, Filter, Cpu, Compass, Fuel, Check
} from 'lucide-react';

export default function TurnaroundAnalyticsDrawer({
  isCollapsed = false,
  onToggleCollapse = () => {},
  className = ''
}) {
  const [activeTab, setActiveTab] = useState('TIME_ANALYSIS'); // 'TIME_ANALYSIS' | 'PERFORMANCE' | 'CARGO_FLOW' | 'AI_PREDICTION' | 'READINESS'
  const [trendRange, setTrendRange] = useState('30D'); // '7D' | '30D' | '90D' | '1Y'

  // Section 20: Turnaround Time Breakdown Data
  const breakdownData = [
    { phase: 'Anchorage', actual: 1.33, expected: 0.75, historical: 1.10, actualStr: '1h 20m', expStr: '45m' },
    { phase: 'Berthing', actual: 0.58, expected: 0.50, historical: 0.52, actualStr: '35m', expStr: '30m' },
    { phase: 'Mooring', actual: 0.42, expected: 0.35, historical: 0.40, actualStr: '25m', expStr: '21m' },
    { phase: 'Cargo Ops', actual: 6.17, expected: 5.33, historical: 5.80, actualStr: '6h 10m', expStr: '5h 20m' },
    { phase: 'Docs', actual: 0.42, expected: 0.42, historical: 0.50, actualStr: '25m', expStr: '25m' },
    { phase: 'Inspection', actual: 0.33, expected: 0.33, historical: 0.40, actualStr: '20m', expStr: '20m' },
    { phase: 'Departure Prep', actual: 0.50, expected: 0.50, historical: 0.60, actualStr: '30m', expStr: '30m' }
  ];

  // ECharts options for Time Analysis
  const timeBreakdownOption = useMemo(() => {
    return {
      backgroundColor: 'transparent',
      tooltip: {
        trigger: 'axis',
        backgroundColor: '#070D1E',
        borderColor: '#00F0FF',
        borderWidth: 1.5,
        padding: [8, 12],
        textStyle: { color: '#F8FAFC', fontSize: 11, fontFamily: 'monospace' },
        axisPointer: { type: 'shadow' }
      },
      legend: {
        data: ['Actual Duration', 'Expected Duration', 'Historical Average'],
        textStyle: { color: '#94A3B8', fontSize: 10, fontFamily: 'monospace' },
        top: '2%',
        right: '4%'
      },
      grid: {
        left: '2%',
        right: '3%',
        bottom: '8%',
        top: '16%',
        containLabel: true
      },
      xAxis: {
        type: 'category',
        data: breakdownData.map(b => b.phase),
        axisLine: { lineStyle: { color: '#334155' } },
        axisLabel: { color: '#CBD5E1', fontSize: 10, fontFamily: 'monospace', fontWeight: 'bold' }
      },
      yAxis: {
        type: 'value',
        name: 'HOURS',
        nameTextStyle: { color: '#00F0FF', fontSize: 9, fontFamily: 'monospace', fontWeight: 'bold' },
        splitLine: { lineStyle: { color: '#1E293B', type: 'dashed' } },
        axisLabel: { color: '#94A3B8', fontSize: 10, fontFamily: 'monospace' }
      },
      series: [
        {
          name: 'Actual Duration',
          type: 'bar',
          barWidth: '22%',
          data: breakdownData.map(b => b.actual),
          itemStyle: {
            color: '#F59E0B',
            borderRadius: [3, 3, 0, 0]
          }
        },
        {
          name: 'Expected Duration',
          type: 'bar',
          barWidth: '22%',
          data: breakdownData.map(b => b.expected),
          itemStyle: {
            color: '#00F0FF',
            borderRadius: [3, 3, 0, 0]
          }
        },
        {
          name: 'Historical Average',
          type: 'bar',
          barWidth: '22%',
          data: breakdownData.map(b => b.historical),
          itemStyle: {
            color: '#64748B',
            borderRadius: [3, 3, 0, 0]
          }
        }
      ]
    };
  }, []);

  // Section 22: ECharts options for Turnaround Trend
  const trendChartOption = useMemo(() => {
    const voyages = ['V-101', 'V-102', 'V-103', 'V-104', 'V-105', 'V-106', 'CURRENT'];
    const currentVessel = [11.5, 12.0, 10.8, 13.2, 11.0, 9.8, 12.75];
    const portAvg = [10.8, 10.6, 10.5, 10.9, 10.7, 10.4, 10.83];
    const histAvg = [11.2, 11.1, 11.0, 11.3, 11.2, 11.0, 11.33];

    return {
      backgroundColor: 'transparent',
      tooltip: {
        trigger: 'axis',
        backgroundColor: '#070D1E',
        borderColor: '#00F0FF',
        borderWidth: 1.5,
        padding: [8, 12],
        textStyle: { color: '#F8FAFC', fontSize: 11, fontFamily: 'monospace' }
      },
      legend: {
        data: ['Current Vessel', 'Historical Average', 'Port Average'],
        textStyle: { color: '#94A3B8', fontSize: 10, fontFamily: 'monospace' },
        top: '2%',
        right: '4%'
      },
      grid: {
        left: '2%',
        right: '3%',
        bottom: '8%',
        top: '16%',
        containLabel: true
      },
      xAxis: {
        type: 'category',
        data: voyages,
        axisLine: { lineStyle: { color: '#334155' } },
        axisLabel: { color: '#CBD5E1', fontSize: 10, fontFamily: 'monospace', fontWeight: 'bold' }
      },
      yAxis: {
        type: 'value',
        name: 'HOURS',
        min: 6,
        max: 16,
        nameTextStyle: { color: '#00F0FF', fontSize: 9, fontFamily: 'monospace', fontWeight: 'bold' },
        splitLine: { lineStyle: { color: '#1E293B', type: 'dashed' } },
        axisLabel: { color: '#94A3B8', fontSize: 10, fontFamily: 'monospace' }
      },
      series: [
        {
          name: 'Current Vessel',
          type: 'line',
          smooth: true,
          data: currentVessel,
          lineStyle: { width: 3, color: '#F59E0B' },
          itemStyle: { color: '#F59E0B' }
        },
        {
          name: 'Historical Average',
          type: 'line',
          smooth: true,
          data: histAvg,
          lineStyle: { width: 2, color: '#94A3B8', type: 'dashed' },
          itemStyle: { color: '#94A3B8' }
        },
        {
          name: 'Port Average',
          type: 'line',
          smooth: true,
          data: portAvg,
          lineStyle: { width: 2, color: '#00F0FF' },
          itemStyle: { color: '#00F0FF' }
        }
      ]
    };
  }, [trendRange]);

  // Section 24: Cargo Flow Stages
  const flowStages = [
    { id: 'vessel', label: 'VESSEL', sublabel: 'MSC LONDON', loadPct: 98, status: 'Berthed' },
    { id: 'cranes', label: 'CRANES', sublabel: '4 STS Cranes', loadPct: 82, moves: '28 moves/h', status: 'Active' },
    { id: 'trucks', label: 'TRUCKS', sublabel: '14 Tractors', loadPct: 74, moves: '22 min turn', status: 'In Transit' },
    { id: 'yard', label: 'YARD', sublabel: 'Block 2 & 4', loadPct: 91, bottleneck: true, status: 'Congested' },
    { id: 'gate', label: 'GATE', sublabel: 'East Gate Out', loadPct: 68, moves: '180 trucks/h', status: 'Flowing' }
  ];

  // Section 29: Port Resource Utilization
  const resourceMetrics = [
    { label: 'BERTHS', value: 86, color: '#F59E0B' },
    { label: 'CRANES', value: 78, color: '#00F0FF' },
    { label: 'YARD', value: 91, color: '#EF4444' },
    { label: 'TRUCKS', value: 74, color: '#10B981' },
    { label: 'GATES', value: 68, color: '#38BDF8' },
    { label: 'PILOTS', value: 82, color: '#F59E0B' }
  ];

  // Section 26: AI ML Model Input Parameters
  const modelInputs = [
    { name: 'AIS Telemetry & Speed', value: '0.0 kn (Berthed)', weight: 'High (0.18)', status: 'Live Class A AIS' },
    { name: 'Current Berth Status', value: 'Berth B103 (Occupied)', weight: 'High (0.16)', status: 'Live TOS' },
    { name: 'Arrival Timestamp', value: '08:15 UTC', weight: 'Med (0.10)', status: 'Verified' },
    { name: 'Cargo Volume to Move', value: '1,840 TEU (720 remaining)', weight: 'Critical (0.24)', status: 'BAPLIE EDI' },
    { name: 'Active Crane Availability', value: '4 Active / 5 Avail', weight: 'Critical (0.22)', status: 'SCADA Telemetry' },
    { name: 'Yard Utilization Block 2', value: '91% (Congested)', weight: 'High (0.15)', status: 'RTG GPS' },
    { name: 'Internal Truck Dispatch', value: '14 Active Tractors', weight: 'Med (0.09)', status: 'Fleet Telematics' },
    { name: 'Port Weather / Swell', value: '18 kn / 1.2m swell', weight: 'Med (0.08)', status: 'Live Weather' },
    { name: 'Terminal Queue Delay', value: '6.3h terminal avg', weight: 'High (0.14)', status: 'Model Feed' },
    { name: 'Discharge Sequence', value: 'Sequential (Shift to Dual)', weight: 'High (0.12)', status: 'Simulation Candidate' }
  ];

  // Section 30: Departure Readiness Checklist
  const readinessChecklist = [
    { item: 'Cargo Operations', value: '82%', isPassed: true, status: 'Discharging in progress' },
    { item: 'Documentation & Manifest', value: '100%', isPassed: true, status: 'EDI Cleared' },
    { item: 'Port State Inspection', value: '80%', isPassed: false, status: 'Ballast water check pending' },
    { item: 'Crew Muster & Visas', value: '100%', isPassed: true, status: 'All 24 crew cleared' },
    { item: 'Harbor Pilot Assignment', value: 'Pending', isPassed: false, status: 'Reserved for 17:50 UTC' },
    { item: 'Berth Clearance', value: 'Occupied', isPassed: false, status: 'Mooring lines secured' }
  ];

  // Section 38: Active Performance Alerts
  const alerts = [
    { id: 1, title: 'Crane 03 productivity below target (24 vs 32 moves/h)', severity: 'HIGH', time: '12 min ago', action: 'Mechanical inspection team dispatched' },
    { id: 2, title: 'Berth utilization across terminal above 90%', severity: 'MEDIUM', time: '24 min ago', action: 'Shift non-priority bulk vessels to anchorage' },
    { id: 3, title: 'Import yard density Block 2 reaching critical (91%)', severity: 'HIGH', time: '40 min ago', action: 'Route incoming containers to Buffer Zone 4' },
    { id: 4, title: 'Southwest monsoon squall may affect pilot boarding after 18:30 UTC', severity: 'MEDIUM', time: '1h ago', action: 'Advance departure to 17:35 UTC window' }
  ];

  return (
    <div className={`bg-[#070D1E]/95 backdrop-blur-md border-t border-[#1E293B] font-mono text-xs select-none flex flex-col shadow-2xl transition-all duration-300 ${className}`}>
      {/* Drawer Control Strip */}
      <div className="flex flex-wrap items-center justify-between px-4 py-2 border-b border-[#1E293B] bg-[#070D1E] gap-2">
        {/* Navigation Tabs */}
        <div className="flex flex-wrap items-center gap-1">
          {[
            { id: 'TIME_ANALYSIS', label: 'TIME ANALYSIS', icon: Clock },
            { id: 'PERFORMANCE', label: 'PERFORMANCE & TRENDS', icon: TrendingUp },
            { id: 'CARGO_FLOW', label: 'CARGO FLOW & RESOURCES', icon: Box },
            { id: 'AI_PREDICTION', label: 'AI TURNAROUND PREDICTION', icon: Cpu },
            { id: 'READINESS', label: 'DEPARTURE READINESS & ALERTS', icon: CheckCircle2 }
          ].map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;

            return (
              <button
                key={tab.id}
                onClick={() => {
                  setActiveTab(tab.id);
                  if (isCollapsed) onToggleCollapse();
                }}
                className={`px-3 py-1.5 rounded-lg text-[10px] font-extrabold tracking-wider uppercase transition-all flex items-center gap-1.5 cursor-pointer ${
                  isActive
                    ? 'bg-[#00F0FF]/20 text-[#00F0FF] border border-[#00F0FF]/50 shadow-[0_0_10px_rgba(0,240,255,0.2)]'
                    : 'text-slate-400 hover:text-white hover:bg-slate-800/60 border border-transparent'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Collapse / Expand Toggle */}
        <button
          onClick={onToggleCollapse}
          className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition-colors flex items-center gap-1 text-[10px] cursor-pointer"
        >
          {isCollapsed ? (
            <>
              <ChevronUp className="w-3.5 h-3.5" />
              <span>EXPAND</span>
            </>
          ) : (
            <>
              <ChevronDown className="w-3.5 h-3.5" />
              <span>COLLAPSE</span>
            </>
          )}
        </button>
      </div>

      {/* Drawer Body */}
      {!isCollapsed && (
        <div className="p-4 overflow-y-auto max-h-[380px] custom-scrollbar">
          {/* TAB 1: TIME ANALYSIS (Section 20) */}
          {activeTab === 'TIME_ANALYSIS' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between text-[10px]">
                <div className="flex items-center gap-2">
                  <span className="font-extrabold text-white uppercase tracking-wider">
                    TURNAROUND TIME BREAKDOWN (HOURS)
                  </span>
                  <span className="text-slate-500">| Actual vs Expected vs Historical</span>
                </div>
              </div>

              <div className="h-56 w-full">
                <ReactECharts
                  option={timeBreakdownOption}
                  style={{ height: '100%', width: '100%' }}
                  opts={{ renderer: 'canvas' }}
                />
              </div>

              {/* Data Summary Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2 pt-2 border-t border-[#1E293B] text-[9.5px]">
                {breakdownData.map((d) => (
                  <div key={d.phase} className="p-2 rounded bg-[#0B132B]/80 border border-[#1E293B]">
                    <span className="text-slate-400 font-bold block truncate">{d.phase}</span>
                    <div className="text-white font-extrabold mt-0.5">{d.actualStr}</div>
                    <span className="text-[8.5px] text-slate-500">Exp: {d.expStr}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 2: PERFORMANCE & TRENDS (Section 21 & 22) */}
          {activeTab === 'PERFORMANCE' && (
            <div className="space-y-4">
              {/* Historical Benchmarks Comparison Cards (Section 21) */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="bg-[#0B132B] border border-[#1E293B] rounded-xl p-3">
                  <span className="text-[8.5px] text-slate-400 uppercase font-semibold block">CURRENT VESSEL</span>
                  <div className="text-xl font-extrabold text-amber-400">12h 45m</div>
                  <span className="text-[8.5px] text-red-400 font-bold">+1h 25m vs Historical</span>
                </div>
                <div className="bg-[#0B132B] border border-[#1E293B] rounded-xl p-3">
                  <span className="text-[8.5px] text-slate-400 uppercase font-semibold block">HISTORICAL VESSEL AVG</span>
                  <div className="text-xl font-extrabold text-white">11h 20m</div>
                  <span className="text-[8.5px] text-slate-500">Past 24 port calls</span>
                </div>
                <div className="bg-[#0B132B] border border-[#1E293B] rounded-xl p-3">
                  <span className="text-[8.5px] text-slate-400 uppercase font-semibold block">PORT AVERAGE</span>
                  <div className="text-xl font-extrabold text-[#00F0FF]">10h 50m</div>
                  <span className="text-[8.5px] text-slate-500">All ULCS Vessels</span>
                </div>
                <div className="bg-[#0B132B] border border-emerald-500/30 rounded-xl p-3">
                  <span className="text-[8.5px] text-emerald-400 uppercase font-semibold block">BEST RECORDED</span>
                  <div className="text-xl font-extrabold text-emerald-300">8h 45m</div>
                  <span className="text-[8.5px] text-emerald-400 font-bold">Optimal Berth Turn</span>
                </div>
              </div>

              {/* Turnaround Trend Line Chart (Section 22) */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-[10px]">
                  <span className="font-extrabold text-white uppercase tracking-wider">
                    TURNAROUND TREND (VOYAGE HISTORY)
                  </span>
                  <div className="flex items-center gap-1 bg-[#0B132B] p-0.5 rounded border border-[#1E293B]">
                    {['7D', '30D', '90D', '1Y'].map((r) => (
                      <button
                        key={r}
                        onClick={() => setTrendRange(r)}
                        className={`px-2 py-0.5 rounded text-[8.5px] font-bold transition-colors cursor-pointer ${
                          trendRange === r ? 'bg-[#00F0FF] text-slate-950' : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        {r}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="h-48 w-full">
                  <ReactECharts
                    option={trendChartOption}
                    style={{ height: '100%', width: '100%' }}
                    opts={{ renderer: 'canvas' }}
                  />
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: CARGO FLOW & RESOURCES (Section 24 & 29) */}
          {activeTab === 'CARGO_FLOW' && (
            <div className="space-y-4">
              {/* Visual Cargo Flow Pipeline (Section 24) */}
              <div>
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-2">
                  CARGO MOVEMENT FLOW (SECTION 24)
                </span>
                <div className="grid grid-cols-5 gap-2">
                  {flowStages.map((stg) => (
                    <div
                      key={stg.id}
                      className={`p-3 rounded-xl border relative transition-all ${
                        stg.bottleneck
                          ? 'bg-red-950/40 border-red-500/60 shadow-[0_0_12px_rgba(239,68,68,0.25)]'
                          : 'bg-[#0B132B]/80 border-[#1E293B]'
                      }`}
                    >
                      <div className="flex justify-between items-center mb-1">
                        <span className="font-extrabold text-white text-[11px]">{stg.label}</span>
                        <span className={`text-[9px] font-bold ${stg.bottleneck ? 'text-red-400' : 'text-[#00F0FF]'}`}>
                          {stg.loadPct}%
                        </span>
                      </div>
                      <span className="text-[9px] text-slate-400 block">{stg.sublabel}</span>
                      <div className="w-full bg-slate-800 rounded-full h-1.5 my-2 overflow-hidden">
                        <div
                          className={`h-1.5 rounded-full ${
                            stg.bottleneck ? 'bg-red-500' : 'bg-[#00F0FF]'
                          }`}
                          style={{ width: `${stg.loadPct}%` }}
                        />
                      </div>
                      <div className="flex justify-between items-center text-[8px] text-slate-400">
                        <span>{stg.status}</span>
                        {stg.moves && <span className="font-bold text-slate-200">{stg.moves}</span>}
                      </div>
                      {stg.bottleneck && (
                        <span className="absolute -top-1.5 right-2 px-1 py-0.2 rounded bg-red-600 text-white text-[7.5px] font-extrabold uppercase">
                          BOTTLENECK
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* Port Resource Utilization Strips (Section 29) */}
              <div>
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-2">
                  PORT RESOURCE UTILIZATION (SECTION 29)
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
                  {resourceMetrics.map((res) => (
                    <div key={res.label} className="p-2.5 rounded-xl bg-[#0B132B] border border-[#1E293B]">
                      <div className="flex justify-between items-center mb-1">
                        <span className="text-[9px] text-slate-400 font-bold">{res.label}</span>
                        <span className="text-xs font-extrabold" style={{ color: res.color }}>
                          {res.value}%
                        </span>
                      </div>
                      <div className="w-full bg-slate-900 rounded-full h-1.5 overflow-hidden">
                        <div
                          className="h-1.5 rounded-full"
                          style={{ width: `${res.value}%`, backgroundColor: res.color }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: AI TURNAROUND PREDICTION (Section 26 & Section 31) */}
          {activeTab === 'AI_PREDICTION' && (
            <div className="space-y-4">
              {/* Predicted Departure Comparison (Section 31) */}
              <div className="p-3 rounded-xl bg-gradient-to-r from-cyan-950/60 via-[#0B132B] to-[#070D1E] border border-cyan-500/50 shadow-lg">
                <div className="flex items-center justify-between border-b border-cyan-900/40 pb-2 mb-2.5">
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-[#00F0FF]" />
                    <span className="font-extrabold text-white text-xs tracking-wider uppercase">
                      PREDICTED DEPARTURE & OPTIMIZATION (SECTION 31)
                    </span>
                  </div>
                  <span className="px-2 py-0.5 rounded bg-cyan-950 border border-cyan-500/40 text-[#00F0FF] text-[8.5px] font-bold">
                    POTENTIAL IMPROVEMENT: 1H 30M
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
                  <div className="p-2.5 rounded-lg bg-[#0B132B] border border-[#1E293B]">
                    <span className="text-[8.5px] text-slate-400 block font-semibold">EXPECTED DEPARTURE</span>
                    <div className="text-lg font-black text-white mt-0.5">18:20 UTC</div>
                    <span className="text-[8px] text-slate-500">Scheduled Baseline</span>
                  </div>
                  <div className="p-2.5 rounded-lg bg-[#0B132B] border border-[#1E293B]">
                    <span className="text-[8.5px] text-slate-400 block font-semibold">CURRENT FORECAST</span>
                    <div className="text-lg font-black text-amber-400 mt-0.5">18:20 UTC</div>
                    <span className="text-[8px] text-amber-500">Delayed by QC-03</span>
                  </div>
                  <div className="p-2.5 rounded-lg bg-[#0B132B] border border-[#1E293B]">
                    <span className="text-[8.5px] text-slate-400 block font-semibold">HISTORICAL DEPARTURE</span>
                    <div className="text-lg font-black text-slate-300 mt-0.5">19:05 UTC</div>
                    <span className="text-[8px] text-slate-500">Fleet Average (+45m)</span>
                  </div>
                  <div className="p-2.5 rounded-lg bg-cyan-950/60 border border-cyan-500/60">
                    <span className="text-[8.5px] text-cyan-300 block font-semibold">AI OPTIMIZED DEPARTURE</span>
                    <div className="text-lg font-black text-[#00F0FF] mt-0.5">17:35 UTC</div>
                    <span className="text-[8px] text-emerald-400 font-bold">-45 min Accelerated</span>
                  </div>
                </div>
              </div>

              {/* Machine Learning Model Inputs Table (Section 26) */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-[10px]">
                  <span className="font-extrabold text-white uppercase tracking-wider flex items-center gap-1.5">
                    <Cpu className="w-3.5 h-3.5 text-[#00F0FF]" />
                    ML TURNAROUND PREDICTION MODEL INPUTS & WEIGHTS (SECTION 26)
                  </span>
                  <span className="text-slate-400">Random Forest / Gradient Boosted Model (v2.4)</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[9.5px]">
                  {modelInputs.map((input) => (
                    <div key={input.name} className="p-2 rounded bg-[#0B132B] border border-[#1E293B] flex items-center justify-between">
                      <div>
                        <span className="text-slate-300 font-bold block">{input.name}</span>
                        <span className="text-[8.5px] text-[#00F0FF]">{input.value}</span>
                      </div>
                      <div className="text-right">
                        <span className="text-[8px] px-1.5 py-0.2 rounded bg-slate-900 border border-slate-700 text-slate-300 block mb-0.5 font-bold">
                          {input.weight}
                        </span>
                        <span className="text-[7.5px] text-slate-500">{input.status}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB 5: DEPARTURE READINESS & ALERTS (Section 30 & Section 38) */}
          {activeTab === 'READINESS' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Departure Readiness Checklist (Section 30) */}
              <div className="bg-[#0B132B]/80 border border-[#1E293B] rounded-xl p-3.5 space-y-2">
                <div className="flex justify-between items-center border-b border-[#1E293B] pb-2 mb-1">
                  <span className="font-extrabold text-white text-[11px] uppercase tracking-wider">
                    DEPARTURE READINESS (76% OVERALL) (SECTION 30)
                  </span>
                  <span className="text-amber-400 font-bold text-[9px]">
                    EXP DEPARTURE: 18:20 UTC
                  </span>
                </div>

                <div className="space-y-1.5 text-[10px]">
                  {readinessChecklist.map((c) => (
                    <div key={c.item} className="p-2 rounded bg-black/40 border border-slate-800 flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        {c.isPassed ? (
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                        ) : (
                          <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                        )}
                        <div>
                          <span className="text-white font-bold block">{c.item}</span>
                          <span className="text-[8.5px] text-slate-500">{c.status}</span>
                        </div>
                      </div>
                      <span className={`font-extrabold ${c.isPassed ? 'text-emerald-400' : 'text-amber-400'}`}>
                        {c.value}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Turnaround Alerts Feed (Section 38) */}
              <div className="bg-[#0B132B]/80 border border-[#1E293B] rounded-xl p-3.5 space-y-2">
                <div className="flex justify-between items-center border-b border-[#1E293B] pb-2 mb-1">
                  <span className="font-extrabold text-white text-[11px] uppercase tracking-wider">
                    PERFORMANCE ALERTS FEED (SECTION 38)
                  </span>
                  <span className="px-1.5 py-0.2 rounded bg-red-950 border border-red-500/50 text-red-300 font-bold text-[8.5px]">
                    {alerts.length} ALERTS ACTIVE
                  </span>
                </div>

                <div className="space-y-1.5 text-[10px]">
                  {alerts.map((a) => (
                    <div
                      key={a.id}
                      className={`p-2 rounded border ${
                        a.severity === 'HIGH'
                          ? 'bg-red-950/20 border-red-500/40'
                          : 'bg-amber-950/20 border-amber-500/40'
                      }`}
                    >
                      <div className="flex justify-between items-center mb-0.5">
                        <span className="font-bold text-white text-[10px]">{a.title}</span>
                        <span className="text-[8px] text-slate-500">{a.time}</span>
                      </div>
                      <div className="text-[8.5px] text-slate-300">
                        Action: <strong className="text-emerald-400">{a.action}</strong>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
