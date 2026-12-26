import React, { useState, useEffect, useMemo } from 'react';
import ReactECharts from 'echarts-for-react';
import {
  Brain, AlertTriangle, CheckCircle2, Clock, ChevronRight,
  ChevronDown, Activity, Sparkles, ShieldAlert, Navigation,
  UserCheck, Gavel, Filter, Bell, ArrowRight, X, Check
} from 'lucide-react';
import RealMaritimeMap from '../components/RealMaritimeMap';
import { useMaritime } from '../../context/MaritimeContext';
import { useAuth } from '../../context/AuthContext';
import logisticsApi from '../../services/logisticsApi';
import { modelPortId, modelVesselId } from '../../services/logisticsPredictionInputs';

// ── Priority Decision Stack ────────────────────────────────────────────────────
const DECISIONS = [
  {
    id: 'D1', priority: 1, severity: 'CRITICAL', module: 'COLLISION RISK',
    title: 'Collision Risk — MSC LONDON vs MAERSK HOUSTON',
    problem: 'CPA of 0.42 NM and TCPA of 5 minutes. Vessels on converging courses. COLREGs Rule 15 crossing situation.',
    evidence: ['CPA: 0.42 NM (CRITICAL THRESHOLD < 0.5 NM)', 'TCPA: 5 minutes', 'Relative Speed: 18.4 kn', 'Course Difference: 38°'],
    recommendation: 'Reduce Speed to 11.5 kn — achieves CPA of 1.42 NM',
    impact: '-8 min ETA', risk: 'HIGH → LOW', confidence: 91, status: 'AWAITING APPROVAL',
    options: [
      { id: 'OA', label: 'Reduce Speed (-2.5 kn)', cpa: '1.42 NM', eta: '+8 min', risk: 'LOW', score: 91, recommended: true },
      { id: 'OB', label: 'Alter Course Starboard', cpa: '2.10 NM', eta: '+5 min', risk: 'LOW', score: 87 },
      { id: 'OC', label: 'Hold Position',           cpa: '1.85 NM', eta: '+15 min', risk: 'LOW', score: 80 },
    ],
    color: 'text-red-400', borderColor: 'border-red-500/50', badge: 'bg-red-950 border-red-500/40 text-red-300',
  },
  {
    id: 'D2', priority: 2, severity: 'HIGH', module: 'WEATHER RISK',
    title: 'Weather Reroute Required — MSC LONDON',
    problem: 'Category 2 storm system in direct route segment. Wind 42 kn, Waves 5.8 m. Risk Score 82/100.',
    evidence: ['Wind: 42 kn (Force 9 Gale)', 'Waves: 5.8 m', 'Visibility: 4 NM', 'Storm ETA to Route: +3h'],
    recommendation: 'Reroute to Alternative B (AI Coastal Pass) — avoids storm, saves 45 min',
    impact: '+45 min ETA saving', risk: 'HIGH → LOW', confidence: 88, status: 'AWAITING APPROVAL',
    options: [
      { id: 'OA', label: 'Alt B (AI Coastal Pass)', cpa: '--', eta: '-45 min', risk: 'LOW', score: 94, recommended: true },
      { id: 'OB', label: 'Alt A (South Loop)',       cpa: '--', eta: '-20 min', risk: 'MEDIUM', score: 74 },
      { id: 'OC', label: 'Maintain Route',            cpa: '--', eta: '+0 min', risk: 'HIGH', score: 42 },
    ],
    color: 'text-amber-400', borderColor: 'border-amber-500/50', badge: 'bg-amber-950 border-amber-500/40 text-amber-300',
  },
  {
    id: 'D3', priority: 3, severity: 'HIGH', module: 'TURNAROUND',
    title: 'Crane QC-03 Bottleneck — BERTH B103 Turnaround',
    problem: 'Crane QC-03 degraded hoist at -35% productivity. Current turnaround 12h 45m vs 10h 20m target. +45 min delay.',
    evidence: ['Crane QC-03: 35% productivity loss', 'Move Rate: 24.6 vs 28.0 target', 'Delay Impact: +45 min', 'ETA Departure: 18:20 UTC'],
    recommendation: 'Deploy Crane QC-05 from Berth B104 — saves 2h 25m turnaround',
    impact: '-2h 25m turnaround', risk: 'BOTTLENECK → RESOLVED', confidence: 86, status: 'AWAITING APPROVAL',
    options: [
      { id: 'OA', label: 'Deploy Crane QC-05',       cpa: '--', eta: '-2h 25m', risk: 'LOW', score: 86, recommended: true },
      { id: 'OB', label: 'Repair QC-03 On-Site',      cpa: '--', eta: '-1h 10m', risk: 'MEDIUM', score: 68 },
      { id: 'OC', label: 'Accept Delay',               cpa: '--', eta: '+0',     risk: 'HIGH', score: 30 },
    ],
    color: 'text-orange-400', borderColor: 'border-orange-500/50', badge: 'bg-orange-950 border-orange-500/40 text-orange-300',
  },
  {
    id: 'D4', priority: 4, severity: 'MEDIUM', module: 'TRAJECTORY',
    title: 'Trajectory Deviation — MSC LONDON (2.4 NM off corridor)',
    problem: 'MSC LONDON deviated 2.4 NM from expected trajectory. Anomaly score 78/100. Likely weather avoidance.',
    evidence: ['Route Deviation: 2.4 NM', 'Heading Delta: 18°', 'Speed Delta: +3.2 kn', 'Anomaly Score: 78/100'],
    recommendation: 'Monitor only — likely weather avoidance. No action required at this time.',
    impact: '+21 min', risk: 'MEDIUM — MONITORING', confidence: 91, status: 'MONITORING',
    options: [
      { id: 'OA', label: 'Monitor Only',            cpa: '--', eta: '+21 min', risk: 'MEDIUM', score: 91, recommended: true },
      { id: 'OB', label: 'Return to Corridor',       cpa: '--', eta: '-13 min', risk: 'LOW', score: 78 },
    ],
    color: 'text-purple-400', borderColor: 'border-purple-500/40', badge: 'bg-purple-950 border-purple-500/40 text-purple-300',
  },
  {
    id: 'D5', priority: 5, severity: 'LOW', module: 'ROUTE',
    title: 'Route Optimization Available — COSCO GALAXY',
    problem: 'Alternative route reduces fuel consumption by 4.8% with minimal ETA impact.',
    evidence: ['Fuel Saving: 4.8%', 'ETA Impact: -5 min', 'Weather Risk: LOW', 'Score: 94/100'],
    recommendation: 'Switch to Route C (AI Optimal) for fuel savings',
    impact: '-4.8% fuel', risk: 'LOW', confidence: 86, status: 'AVAILABLE',
    options: [
      { id: 'OA', label: 'Switch to Route C', cpa: '--', eta: '-5 min', risk: 'LOW', score: 94, recommended: true },
    ],
    color: 'text-emerald-400', borderColor: 'border-emerald-500/40', badge: 'bg-emerald-950 border-emerald-500/40 text-emerald-300',
  },
];

// ── Audit Trail ───────────────────────────────────────────────────────────────
const AUDIT_LOG_INITIAL = [
  { id: 'AE1', time: '12:28 UTC', action: 'AI Generated', decision: 'D1 — Collision Risk', actor: 'AI Engine', status: 'GENERATED',  color: 'text-purple-400' },
  { id: 'AE2', time: '12:30 UTC', action: 'AI Generated', decision: 'D2 — Weather Reroute', actor: 'AI Engine', status: 'GENERATED', color: 'text-purple-400' },
  { id: 'AE3', time: '12:31 UTC', action: 'AI Generated', decision: 'D3 — Crane Bottleneck', actor: 'AI Engine', status: 'GENERATED', color: 'text-purple-400' },
  { id: 'AE4', time: '12:32 UTC', action: 'Escalated', decision: 'D1 — Collision Risk', actor: 'Port Operator', status: 'ESCALATED', color: 'text-amber-400' },
];

// ── Response Time Chart ────────────────────────────────────────────────────────
function ResponseTimeChart() {
  const option = useMemo(() => ({
    backgroundColor: 'transparent',
    tooltip: { trigger: 'axis', backgroundColor: '#070D1E', borderColor: '#00F0FF', textStyle: { color: '#F8FAFC', fontSize: 11, fontFamily: 'monospace' } },
    grid: { left: '3%', right: '4%', bottom: '12%', top: '10%', containLabel: true },
    xAxis: { type: 'category', data: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'], axisLabel: { color: '#94A3B8', fontSize: 10 }, axisLine: { lineStyle: { color: '#334155' } } },
    yAxis: { type: 'value', name: 'Min', axisLabel: { color: '#94A3B8', fontSize: 9 }, splitLine: { lineStyle: { color: '#1E293B' } }, nameTextStyle: { color: '#64748B', fontSize: 9 } },
    series: [
      { name: 'Avg Response Time', type: 'bar', data: [12, 8, 15, 6, 4, 9, 7], barWidth: '40%',
        itemStyle: { color: { type: 'linear', x: 0, y: 0, x2: 0, y2: 1, colorStops: [{ offset: 0, color: '#00F0FF' }, { offset: 1, color: 'rgba(0,240,255,0.2)' }] } } },
      { name: 'Target (5 min)', type: 'line', data: [5, 5, 5, 5, 5, 5, 5], lineStyle: { color: '#EF4444', type: 'dashed', width: 1.5 }, itemStyle: { color: '#EF4444' }, symbol: 'none' }
    ]
  }), []);
  return <ReactECharts option={option} style={{ height: 180 }} notMerge />;
}

// ── Module Risk Score Chart ────────────────────────────────────────────────────
function ModuleRiskChart() {
  const option = useMemo(() => ({
    backgroundColor: 'transparent',
    tooltip: { trigger: 'item', backgroundColor: '#070D1E', borderColor: '#00F0FF', textStyle: { color: '#F8FAFC', fontSize: 11, fontFamily: 'monospace' } },
    legend: { bottom: '0%', textStyle: { color: '#94A3B8', fontSize: 9 } },
    series: [{
      type: 'pie', radius: ['40%', '70%'], avoidLabelOverlap: false,
      label: { show: false },
      emphasis: { label: { show: true, fontSize: 12, fontWeight: 'bold', color: '#fff', fontFamily: 'monospace' } },
      data: [
        { value: 35, name: 'Collision Risk', itemStyle: { color: '#EF4444' } },
        { value: 28, name: 'Weather Risk', itemStyle: { color: '#F59E0B' } },
        { value: 20, name: 'Turnaround', itemStyle: { color: '#F97316' } },
        { value: 10, name: 'Trajectory', itemStyle: { color: '#A855F7' } },
        { value: 7,  name: 'Route',      itemStyle: { color: '#06D6A0' } },
      ],
    }]
  }), []);
  return <ReactECharts option={option} style={{ height: 200 }} notMerge />;
}

export default function LogisticsDecisionCenter() {
  const { selectedVessel } = useMaritime();
  const { currentRole } = useAuth();

  const [selectedDecisionId, setSelectedDecisionId] = useState('D1');
  const [apiDecisions, setApiDecisions]             = useState([]);
  const [approvedIds, setApprovedIds]               = useState([]);
  const [rejectedIds, setRejectedIds]               = useState([]);
  const [activeOptionId, setActiveOptionId]         = useState({});
  const [filterModule, setFilterModule]             = useState('ALL');
  const [filterSeverity, setFilterSeverity]         = useState('ALL');
  const [collapsedLeft, setCollapsedLeft]           = useState(false);
  const [collapsedRight, setCollapsedRight]         = useState(false);
  const [collapsedBottom, setCollapsedBottom]       = useState(false);
  const [activeBottomTab, setActiveBottomTab]       = useState('DECISIONS');
  const [auditLog, setAuditLog]                     = useState(AUDIT_LOG_INITIAL);
  const [secondsAgo, setSecondsAgo]                 = useState(4);
  const [decisionApiError, setDecisionApiError]     = useState(null);
  const [decisionModelMetrics, setDecisionModelMetrics] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    Promise.all([
      logisticsApi.decisionSupport({
        mmsi: modelVesselId(selectedVessel || '419000001'),
        port_id: modelPortId(selectedVessel?.destination || 'Colombo'),
        origin: selectedVessel?.origin || 'Mumbai',
        destination: selectedVessel?.destination || 'Singapore',
      }, controller.signal),
      logisticsApi.modelMetrics(controller.signal),
    ])
      .then(([data, metrics]) => {
        setDecisionApiError(null);
        setDecisionModelMetrics(metrics);
        setApiDecisions([
        {
          severity: data.delay.action_class === 'HIGH_ACTION' ? 'HIGH' : data.delay.action_class === 'MONITOR' ? 'MEDIUM' : 'LOW',
          risk_type: 'DELAY ACTION', vessel_id: data.vessel.vessel_id,
          reason: JSON.stringify(data.delay.relevant_delay_factors),
          current_value: data.delay.action_class, threshold: 'Deterministic operational rule',
          recommended_operational_action: data.delay.recommended_operational_action,
          timestamp: data.created_at,
        },
        {
          severity: data.congestion.congestion_class.toUpperCase(),
          risk_type: 'PORT CONGESTION', vessel_id: data.vessel.vessel_id,
          reason: `Queue pressure ${data.congestion.queue_pressure}; occupancy ${data.congestion.occupancy}%`,
          current_value: `${(data.congestion.confidence * 100).toFixed(1)}% confidence`, threshold: 'ExtraTrees classifier',
          recommended_operational_action: data.congestion.recommended_action,
          timestamp: data.created_at,
        },
        {
          severity: data.berth_allocation.feasible ? 'LOW' : 'HIGH',
          risk_type: 'BERTH ALLOCATION', vessel_id: data.vessel.vessel_id,
          reason: data.berth_allocation.explanation,
          current_value: data.berth_allocation.recommended_berth || 'No feasible berth',
          threshold: 'Operational constraints',
          recommended_operational_action: data.berth_allocation.explanation,
          timestamp: data.created_at,
        },
        {
          severity: data.historical_delay.predicted_historical_delay_hours === undefined ? 'MEDIUM' : 'LOW',
          risk_type: 'HISTORICAL DELAY', vessel_id: data.vessel.vessel_id,
          reason: data.historical_delay.interpretation || 'Grouped-holdout ExtraTrees regression result',
          current_value: data.historical_delay.predicted_historical_delay_hours ?? 'Unavailable',
          threshold: 'Planning context; not future-delay certainty',
          recommended_operational_action: 'Use the historical estimate as planning context, not future-delay certainty.',
          timestamp: data.created_at,
        },
      ]);
      })
      .catch(error => {
        setDecisionApiError(error.message);
        setApiDecisions([]);
      });
    return () => controller.abort();
  }, [selectedVessel?.destination, selectedVessel?.id, selectedVessel?.mmsi, selectedVessel?.origin]);

  const displayedDecisions = useMemo(() => {
    if (apiDecisions.length > 0) {
      return apiDecisions.map((d, i) => {
        const id = `D${i + 1}`;
        const sev = d.severity || 'HIGH';
        const isCrit = sev === 'CRITICAL';
        const isHigh = sev === 'HIGH';
        return {
          id,
          priority: i + 1,
          severity: sev,
          module: d.risk_type || 'MARITIME RISK',
          title: `${d.risk_type || 'Risk Detected'} — ${d.vessel_id}`,
          problem: d.reason || 'Operational threshold exceeded.',
          evidence: [
            `Current Value: ${d.current_value}`,
            `Threshold: ${d.threshold}`,
            `Location: ${d.location?.lat !== undefined ? d.location.lat.toFixed(3) : '6.940'}°N, ${d.location?.lon !== undefined ? d.location.lon.toFixed(3) : '79.840'}°E`,
            `Detected: ${d.timestamp ? new Date(d.timestamp).toLocaleTimeString() : 'Live'}`
          ],
          recommendation: d.recommended_operational_action || 'Execute tactical maneuver.',
          impact: 'NOT CALCULATED',
          risk: `${sev} (current)`,
          confidence: null,
          status: 'AWAITING APPROVAL',
          options: [
            { id: 'OA', label: d.recommended_operational_action || 'Operator review required', cpa: 'N/A', eta: 'N/A', risk: sev, score: null, recommended: true },
          ],
          color: isCrit ? 'text-red-400' : isHigh ? 'text-amber-400' : 'text-cyan-400',
          borderColor: isCrit ? 'border-red-500/50' : isHigh ? 'border-amber-500/50' : 'border-cyan-500/40',
          badge: isCrit ? 'bg-red-950 border-red-500/40 text-red-300' : isHigh ? 'bg-amber-950 border-amber-500/40 text-amber-300' : 'bg-cyan-950 border-cyan-500/40 text-cyan-300',
        };
      });
    }
    return DECISIONS;
  }, [apiDecisions]);

  useEffect(() => {
    const ticker = setInterval(() => setSecondsAgo(p => p >= 12 ? 1 : p + 1), 1000);
    return () => clearInterval(ticker);
  }, []);

  const selectedDecision = displayedDecisions.find(d => d.id === selectedDecisionId) || displayedDecisions[0];

  const approve = (decisionId, optionId) => {
    setApprovedIds(p => [...p, decisionId]);
    setRejectedIds(p => p.filter(id => id !== decisionId));
    setActiveOptionId(p => ({ ...p, [decisionId]: optionId }));
    setAuditLog(p => [{
      id: `AE${p.length + 1}`, time: new Date().toLocaleTimeString('en-GB', { hour12: false }) + ' UTC',
      action: 'APPROVED', decision: `${decisionId}`, actor: currentRole || 'Decision Authority',
      status: 'APPROVED', color: 'text-emerald-400'
    }, ...p]);
  };

  const reject = (decisionId) => {
    setRejectedIds(p => [...p, decisionId]);
    setApprovedIds(p => p.filter(id => id !== decisionId));
    setAuditLog(p => [{
      id: `AE${p.length + 1}`, time: new Date().toLocaleTimeString('en-GB', { hour12: false }) + ' UTC',
      action: 'REJECTED', decision: `${decisionId}`, actor: currentRole || 'Decision Authority',
      status: 'REJECTED', color: 'text-red-400'
    }, ...p]);
  };

  const MODULES   = ['ALL', 'COLLISION RISK', 'WEATHER RISK', 'TURNAROUND', 'TRAJECTORY', 'ROUTE'];
  const SEVERITIES = ['ALL', 'CRITICAL', 'HIGH', 'MEDIUM', 'LOW'];

  const filteredDecisions = displayedDecisions.filter(d => {
    if (filterModule   !== 'ALL' && d.module   !== filterModule)   return false;
    if (filterSeverity !== 'ALL' && d.severity  !== filterSeverity) return false;
    return true;
  });

  const getStatus = (d) => {
    if (approvedIds.includes(d.id)) return { label: 'APPROVED', color: 'text-emerald-400', badge: 'bg-emerald-950 border-emerald-500/50 text-emerald-300' };
    if (rejectedIds.includes(d.id)) return { label: 'REJECTED', color: 'text-red-400',     badge: 'bg-red-950 border-red-500/50 text-red-300' };
    return { label: d.status, color: d.color, badge: d.badge };
  };

  const severityColor = (s) => s === 'CRITICAL' ? 'text-red-400' : s === 'HIGH' ? 'text-orange-400' : s === 'MEDIUM' ? 'text-amber-400' : 'text-emerald-400';
  const riskColor     = (r) => r === 'HIGH'     ? 'text-red-400' : r === 'MEDIUM' ? 'text-amber-400' : 'text-emerald-400';

  return (
    <div className="relative w-full h-[calc(100vh-45px)] overflow-hidden bg-[#070D1E] font-mono select-none flex flex-col">

      {/* ── Page Title Bar ─────────────────────────────────────────────────────── */}
      <div className="w-full bg-[#070D1E]/95 border-b border-[#1E293B] px-4 py-2 flex flex-wrap items-center justify-between gap-3 z-30 shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-2.5 h-2.5 rounded-full bg-[#00F0FF] animate-pulse" />
          <div>
            <h2 className="text-xs font-extrabold text-white tracking-widest uppercase flex items-center gap-2">
              DECISION CENTER
              <span className="px-2 py-0.2 rounded bg-cyan-950/80 border border-cyan-500/40 text-[#00F0FF] text-[8.5px] font-bold">
                {decisionApiError ? 'STATIC EXAMPLES · BACKEND UNAVAILABLE' : 'BACKEND OPERATIONAL ORCHESTRATION'}
              </span>
            </h2>
            <p className="text-[9.5px] text-slate-400">Central AI decision management — all modules converge here for human-in-the-loop approval</p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {/* Summary KPIs */}
          <div className="hidden lg:flex items-center gap-1.5 text-[9.5px]">
            <span className="px-2 py-0.5 rounded bg-red-950/60 border border-red-500/40 text-red-400 font-bold">CRITICAL: {displayedDecisions.filter(d => d.severity === 'CRITICAL').length}</span>
            <span className="px-2 py-0.5 rounded bg-orange-950/60 border border-orange-500/40 text-orange-400 font-bold">HIGH: {displayedDecisions.filter(d => d.severity === 'HIGH').length}</span>
            <span className="px-2 py-0.5 rounded bg-emerald-950/60 border border-emerald-500/40 text-emerald-400 font-bold">APPROVED: {approvedIds.length}</span>
          </div>

          {/* Role Badge */}
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-950/60 border border-emerald-500/40 text-emerald-300 font-bold text-[9.5px]">
            <UserCheck className="w-3.5 h-3.5" />
            ROLE: {currentRole ? currentRole.toUpperCase() : 'DECISION AUTHORITY'}
          </div>

          {/* Live */}
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-cyan-950/80 border border-cyan-500/60 text-[#00F0FF] font-bold text-[9.5px]">
            <span className="w-2 h-2 rounded-full bg-[#00F0FF] animate-pulse" />
            {decisionApiError ? 'STATIC EXAMPLES' : '● LIVE DECISIONS'}
          </div>
          <span className="text-slate-400 text-[9px] hidden md:inline">Updated: <strong className="text-white">{secondsAgo}s ago</strong></span>
        </div>
      </div>

      {/* ── Main Canvas ────────────────────────────────────────────────────────── */}
      <div className="relative flex-1 w-full overflow-hidden">
        {/* Map */}
        <div className="absolute inset-0">
          <RealMaritimeMap height="100%" mode="decision" showControls={false} />
        </div>

        {/* ── Left: Priority Stack ─────────────────────────────────────────────── */}
        <div className={`absolute top-4 left-4 z-20 transition-transform duration-300 max-h-[calc(100%-140px)] overflow-y-auto custom-scrollbar pr-1 ${collapsedLeft ? '-translate-x-[115%]' : 'translate-x-0'}`} style={{ width: 340 }}>
          <div className="bg-[#070D1E]/95 backdrop-blur-md border border-[#1E293B] rounded-xl shadow-2xl overflow-hidden">
            {/* Panel Header */}
            <div className="p-3 border-b border-[#1E293B]">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[10px] font-extrabold text-white uppercase tracking-wider flex items-center gap-2">
                  <Brain className="w-3.5 h-3.5 text-[#00F0FF]" /> PRIORITY DECISION STACK
                </span>
                <span className="text-[9px] text-[#00F0FF] font-bold">{filteredDecisions.length} ACTIVE</span>
              </div>
              {/* Filters */}
              <div className="flex gap-1 flex-wrap">
                <select value={filterModule} onChange={e => setFilterModule(e.target.value)}
                  className="bg-[#0B132B] border border-[#1E293B] rounded px-2 py-0.5 text-[9px] text-slate-300 focus:outline-none cursor-pointer flex-1">
                  {MODULES.map(m => <option key={m} className="bg-[#070D1E]">{m}</option>)}
                </select>
                <select value={filterSeverity} onChange={e => setFilterSeverity(e.target.value)}
                  className="bg-[#0B132B] border border-[#1E293B] rounded px-2 py-0.5 text-[9px] text-slate-300 focus:outline-none cursor-pointer flex-1">
                  {SEVERITIES.map(s => <option key={s} className="bg-[#070D1E]">{s}</option>)}
                </select>
              </div>
            </div>

            {/* Decision List */}
            <div className="divide-y divide-[#1E293B]">
              {filteredDecisions.map(d => {
                const status = getStatus(d);
                const sel = selectedDecisionId === d.id;
                return (
                  <div key={d.id} onClick={() => setSelectedDecisionId(d.id)}
                    className={`p-3 cursor-pointer transition-all hover:bg-[#0B132B]/60 ${sel ? 'bg-[#0B132B]' : ''}`}>
                    <div className="flex items-start gap-2.5">
                      <div className="text-lg font-extrabold text-slate-500 w-5 shrink-0">#{d.priority}</div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5 mb-0.5">
                          <span className={`text-[8px] font-bold px-1.5 py-0.2 rounded border ${status.badge}`}>{d.severity}</span>
                          <span className="text-[8px] text-slate-400 font-bold">{d.module}</span>
                        </div>
                        <div className="text-[11px] font-extrabold text-white leading-tight">{d.title.split('—')[0].trim()}</div>
                        <div className="text-[9px] text-slate-400 mt-0.5 truncate">{d.recommendation}</div>
                        <div className="flex items-center gap-2 mt-1 text-[9px]">
                          <span className={`font-bold ${status.color}`}>{status.label}</span>
                          <span className="text-slate-500">·</span>
                          <span className="text-slate-400">Confidence: <strong className="text-white">{d.confidence === null ? 'N/A' : `${d.confidence}%`}</strong></span>
                        </div>
                      </div>
                      {(approvedIds.includes(d.id) || rejectedIds.includes(d.id)) && (
                        <div className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 ${approvedIds.includes(d.id) ? 'bg-emerald-500/30 text-emerald-400' : 'bg-red-500/30 text-red-400'}`}>
                          {approvedIds.includes(d.id) ? <Check className="w-3 h-3" /> : <X className="w-3 h-3" />}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Left Collapse Tab */}
        <button onClick={() => setCollapsedLeft(p => !p)}
          className="absolute top-4 left-0 z-30 p-1.5 bg-[#070D1E] border border-l-0 border-cyan-500/50 rounded-r-md text-cyan-400 hover:text-white transition-colors shadow-lg cursor-pointer">
          {collapsedLeft ? <ChevronRight className="w-4 h-4" /> : <ChevronRight className="w-4 h-4 rotate-180" />}
        </button>

        {/* ── Right: Decision Detail & Approval Panel ──────────────────────────── */}
        <div className={`absolute top-4 right-4 z-20 transition-transform duration-300 max-h-[calc(100%-140px)] overflow-y-auto custom-scrollbar pl-1 ${collapsedRight ? 'translate-x-[115%]' : 'translate-x-0'}`} style={{ width: 400 }}>
          <div className="bg-[#070D1E]/95 backdrop-blur-md border border-[#1E293B] rounded-xl p-3.5 shadow-2xl space-y-3">
            {/* Header */}
            <div className={`flex items-center justify-between border-b ${selectedDecision.borderColor} pb-2 border`}
              style={{ margin: '-14px', padding: '14px', borderRadius: '12px 12px 0 0' }}>
              <div className="flex items-center gap-2">
                <Brain className={`w-4 h-4 ${selectedDecision.color}`} />
                <span className="font-extrabold text-white text-[12px] uppercase tracking-wider">DECISION DETAIL</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className={`px-2 py-0.5 rounded-full font-bold text-[9px] border ${selectedDecision.badge}`}>{selectedDecision.severity}</span>
                <span className="text-[9px] text-slate-400">#{selectedDecision.priority}</span>
              </div>
            </div>

            {/* Problem */}
            <div>
              <div className="text-[13px] font-extrabold text-white leading-tight mb-1">{selectedDecision.title}</div>
              <div className="text-[9px] text-slate-400 uppercase font-bold mb-1">PROBLEM STATEMENT</div>
              <p className="text-[10px] text-slate-300">{selectedDecision.problem}</p>
            </div>

            {/* Evidence */}
            <div className="bg-[#0B132B]/80 border border-[#1E293B] rounded-lg p-2.5">
              <div className="text-[9px] text-slate-400 uppercase font-bold mb-1.5">KEY EVIDENCE</div>
              <div className="space-y-1">
                {selectedDecision.evidence.map(e => (
                  <div key={e} className="flex items-start gap-2 text-[10px]">
                    <span className={`w-1.5 h-1.5 rounded-full mt-1.5 shrink-0 ${selectedDecision.color === 'text-red-400' ? 'bg-red-500' : selectedDecision.color === 'text-amber-400' ? 'bg-amber-500' : 'bg-cyan-500'}`} />
                    <span className="text-slate-300">{e}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* AI Recommendation */}
            <div className="bg-cyan-950/20 border border-cyan-500/30 rounded-lg p-2.5">
              <div className="flex items-center gap-1.5 mb-1.5">
                <Sparkles className="w-3.5 h-3.5 text-[#00F0FF]" />
                <span className="text-[10px] font-extrabold text-[#00F0FF] uppercase">AI RECOMMENDATION</span>
                <span className="text-[8px] text-slate-400">Confidence: {selectedDecision.confidence === null ? 'N/A' : `${selectedDecision.confidence}%`}</span>
              </div>
              <div className="text-[11px] text-white font-bold">{selectedDecision.recommendation}</div>
              <div className="flex gap-3 mt-1.5 text-[9px]">
                <span className="text-slate-400">Impact: <strong className="text-emerald-400">{selectedDecision.impact}</strong></span>
                <span className="text-slate-400">Risk: <strong className="text-emerald-400">{selectedDecision.risk}</strong></span>
              </div>
            </div>

            {/* Option Comparison */}
            <div className="space-y-1.5">
              <div className="text-[9px] text-slate-400 uppercase font-bold">OPTIONS</div>
              {selectedDecision.options.map(opt => {
                const isActive = activeOptionId[selectedDecision.id] === opt.id;
                return (
                  <div key={opt.id}
                    onClick={() => setActiveOptionId(p => ({ ...p, [selectedDecision.id]: opt.id }))}
                    className={`border rounded-lg p-2.5 cursor-pointer transition-all ${isActive ? 'border-[#00F0FF]/50 bg-cyan-950/30' : 'border-[#1E293B] bg-[#0B132B]/50 hover:border-slate-600'}`}>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1.5">
                        {opt.recommended && <span className="text-emerald-400 font-bold text-[11px]">★</span>}
                        <span className="text-[11px] font-bold text-white">{opt.id}: {opt.label}</span>
                      </div>
                      <span className={`text-[9px] font-bold ${riskColor(opt.risk)}`}>{opt.risk}</span>
                    </div>
                    <div className="flex gap-3 mt-0.5 text-[9px] text-slate-400">
                      <span>ETA Impact: <strong className={opt.eta.startsWith('-') ? 'text-emerald-400' : opt.eta.startsWith('+') ? 'text-amber-400' : 'text-white'}>{opt.eta}</strong></span>
                      <span>Score: <strong className="text-white">{opt.score}/100</strong></span>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Approval Workflow */}
            <div className="space-y-1.5">
              <div className="text-[9px] text-slate-400 uppercase font-bold flex items-center gap-1.5">
                <Gavel className="w-3 h-3" /> HUMAN APPROVAL REQUIRED
              </div>
              <div className="flex gap-2">
                <button
                  disabled={approvedIds.includes(selectedDecision.id) || rejectedIds.includes(selectedDecision.id)}
                  onClick={() => reject(selectedDecision.id)}
                  className={`flex-1 py-2 rounded-lg font-bold text-[11px] uppercase tracking-wider border transition-all flex items-center justify-center gap-1.5 ${
                    rejectedIds.includes(selectedDecision.id) ? 'bg-red-500/30 border-red-500/60 text-red-300' : 'bg-red-500/10 hover:bg-red-500/25 border-red-500/30 text-red-400 disabled:opacity-50'}`}>
                  <X className="w-3.5 h-3.5" />
                  {rejectedIds.includes(selectedDecision.id) ? 'REJECTED' : 'REJECT'}
                </button>
                <button
                  disabled={approvedIds.includes(selectedDecision.id) || rejectedIds.includes(selectedDecision.id)}
                  onClick={() => approve(selectedDecision.id, activeOptionId[selectedDecision.id] || selectedDecision.options[0].id)}
                  className={`flex-1 py-2 rounded-lg font-extrabold text-[11px] uppercase tracking-wider border transition-all flex items-center justify-center gap-1.5 ${
                    approvedIds.includes(selectedDecision.id) ? 'bg-emerald-500/30 border-emerald-500/60 text-emerald-300' : 'bg-emerald-500/15 hover:bg-emerald-500/35 border-emerald-500/50 text-emerald-400 shadow-[0_0_12px_rgba(6,214,160,0.25)] disabled:opacity-50'}`}>
                  <Check className="w-3.5 h-3.5" />
                  {approvedIds.includes(selectedDecision.id) ? '✓ APPROVED' : 'APPROVE'}
                </button>
              </div>
              <button className="w-full py-1.5 rounded-lg bg-amber-500/10 hover:bg-amber-500/25 border border-amber-500/30 text-amber-400 font-bold text-[10px] uppercase tracking-wider transition-all flex items-center justify-center gap-1.5">
                <Bell className="w-3 h-3" /> ESCALATE TO HARBORMASTER
              </button>
            </div>

            {/* Approved indicator */}
            {approvedIds.includes(selectedDecision.id) && (
              <div className="bg-emerald-950/30 border border-emerald-500/40 rounded-lg p-2 text-[9px] text-emerald-300 text-center font-bold">
                ✓ DECISION APPROVED BY {currentRole?.toUpperCase() || 'DECISION AUTHORITY'} — ADDED TO AUDIT TRAIL
              </div>
            )}
          </div>
        </div>

        {/* Right Collapse Tab */}
        <button onClick={() => setCollapsedRight(p => !p)}
          className="absolute top-4 right-0 z-30 p-1.5 bg-[#070D1E] border border-r-0 border-cyan-500/50 rounded-l-md text-cyan-400 hover:text-white transition-colors shadow-lg cursor-pointer">
          {collapsedRight ? <ChevronRight className="w-4 h-4 rotate-180" /> : <ChevronRight className="w-4 h-4" />}
        </button>

        {/* ── Bottom: Analytics Deck ─────────────────────────────────────────── */}
        <div
          className={`absolute bottom-0 left-1/2 -translate-x-1/2 z-30 transition-all duration-300 pointer-events-auto ${collapsedBottom ? 'translate-y-[calc(100%-2.5rem)]' : 'translate-y-0'}`}
          style={{ width: 'min(98%, 1380px)' }}
        >
          <div className="bg-[#070D1E]/95 backdrop-blur-xl border border-slate-700/90 rounded-t-xl shadow-2xl p-3 flex flex-col gap-2.5 max-h-[60vh] overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2 shrink-0">
              <div className="flex items-center gap-3">
                <span className="text-[10px] font-mono text-[#00F0FF] font-bold uppercase tracking-wider flex items-center gap-1.5">
                  <Activity className="w-3.5 h-3.5" /> DECISION INTELLIGENCE DECK
                </span>
                <div className="flex items-center gap-1 bg-[#0B132B] p-0.5 rounded-lg border border-slate-800">
                  {[
                    { id: 'DECISIONS', label: 'All Decisions' },
                    { id: 'AUDIT',     label: 'Audit Trail' },
                    { id: 'METRICS',   label: 'Analytics' },
                  ].map(t => (
                    <button key={t.id}
                      onClick={() => { setActiveBottomTab(t.id); if (collapsedBottom) setCollapsedBottom(false); }}
                      className={`px-2.5 py-1 rounded text-[10px] font-mono font-bold transition-all cursor-pointer ${activeBottomTab === t.id ? 'bg-[#00F0FF] text-slate-950 shadow-sm' : 'text-slate-400 hover:text-white'}`}>
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>
              <button onClick={() => setCollapsedBottom(p => !p)}
                className="flex items-center gap-1 text-[11px] font-mono text-slate-400 hover:text-white bg-[#0B132B] hover:bg-[#1E293B] px-2.5 py-1 rounded border border-slate-700 transition-colors cursor-pointer">
                {collapsedBottom
                  ? <><ChevronDown className="w-3.5 h-3.5 rotate-180 text-[#00F0FF]" /><span>Expand</span></>
                  : <><ChevronDown className="w-3.5 h-3.5 text-slate-400" /><span>Minimize</span></>}
              </button>
            </div>

            {!collapsedBottom && (
              <div className="overflow-y-auto custom-scrollbar max-h-[50vh] pr-1">
                {/* All Decisions Table */}
                {activeBottomTab === 'DECISIONS' && (
                  <table className="w-full text-left text-[10px]">
                    <thead>
                      <tr className="text-slate-400 border-b border-[#1E293B] text-[9px]">
                        <th className="py-1.5 pr-3">#</th>
                        <th className="py-1.5 pr-3">SEVERITY</th>
                        <th className="py-1.5 pr-3">MODULE</th>
                        <th className="py-1.5 pr-3">DECISION</th>
                        <th className="py-1.5 pr-3">RECOMMENDATION</th>
                        <th className="py-1.5 pr-3">IMPACT</th>
                        <th className="py-1.5 pr-3">CONFIDENCE</th>
                        <th className="py-1.5 text-right">STATUS / ACTION</th>
                      </tr>
                    </thead>
                    <tbody>
                      {displayedDecisions.map(d => {
                        const st = getStatus(d);
                        return (
                          <tr key={d.id} onClick={() => setSelectedDecisionId(d.id)}
                            className={`border-b border-[#1E293B]/40 cursor-pointer transition-colors ${selectedDecisionId === d.id ? 'bg-cyan-950/20' : 'hover:bg-[#0B132B]/60'}`}>
                            <td className="py-2 pr-3 font-extrabold text-slate-500">#{d.priority}</td>
                            <td className={`py-2 pr-3 font-bold ${severityColor(d.severity)}`}>{d.severity}</td>
                            <td className="py-2 pr-3 text-slate-400 text-[9px]">{d.module}</td>
                            <td className="py-2 pr-3 font-bold text-white text-[10px] max-w-[180px]"><span className="truncate block">{d.title.split('—')[0].trim()}</span></td>
                            <td className="py-2 pr-3 text-slate-300 text-[9px] max-w-[200px]"><span className="truncate block">{d.recommendation}</span></td>
                            <td className="py-2 pr-3 text-emerald-400 font-bold">{d.impact}</td>
                            <td className="py-2 pr-3">
                              <div className="flex items-center gap-1.5">
                                <div className="w-12 bg-slate-900 rounded-full h-1.5"><div className="bg-[#00F0FF] h-1.5 rounded-full" style={{ width: `${d.confidence || 0}%` }} /></div>
                                <span className="text-white font-bold">{d.confidence === null ? 'N/A' : `${d.confidence}%`}</span>
                              </div>
                            </td>
                            <td className="py-2 text-right">
                              {approvedIds.includes(d.id) ? (
                                <span className="text-emerald-400 font-bold text-[9px]">✓ APPROVED</span>
                              ) : rejectedIds.includes(d.id) ? (
                                <span className="text-red-400 font-bold text-[9px]">✗ REJECTED</span>
                              ) : (
                                <div className="flex gap-1 justify-end">
                                  <button onClick={e => { e.stopPropagation(); reject(d.id); }}
                                    className="px-2 py-0.5 rounded text-[9px] font-bold bg-red-950/80 text-red-400 border border-red-500/40 hover:bg-red-900">REJECT</button>
                                  <button onClick={e => { e.stopPropagation(); approve(d.id, d.options[0].id); }}
                                    className="px-2 py-0.5 rounded text-[9px] font-bold bg-emerald-950/80 text-emerald-300 border border-emerald-500/40 hover:bg-emerald-900">APPROVE</button>
                                </div>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                )}

                {/* Audit Trail */}
                {activeBottomTab === 'AUDIT' && (
                  <div className="space-y-2">
                    <div className="text-[10px] font-bold text-white uppercase tracking-wider flex items-center gap-2">
                      <Gavel className="w-3.5 h-3.5 text-[#00F0FF]" /> DECISION AUDIT TRAIL
                    </div>
                    <div className="space-y-1.5 max-h-48 overflow-y-auto custom-scrollbar">
                      {auditLog.map(a => (
                        <div key={a.id} className="flex items-center gap-3 p-2.5 rounded-lg bg-[#0B132B]/60 border border-[#1E293B] text-[10px]">
                          <span className="text-slate-400 font-mono shrink-0">{a.time}</span>
                          <span className={`font-bold shrink-0 ${a.color}`}>{a.status}</span>
                          <span className="text-slate-300 flex-1 truncate">{a.decision}</span>
                          <span className="text-slate-400 text-[9px] shrink-0">by {a.actor}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Analytics */}
                {activeBottomTab === 'METRICS' && (
                  <div className="grid grid-cols-3 gap-4">
                    <div className="col-span-1 space-y-2">
                      <div className="text-[10px] font-bold text-white uppercase">RISK BY MODULE</div>
                      <ModuleRiskChart />
                    </div>
                    <div className="col-span-1 space-y-2">
                      <div className="text-[10px] font-bold text-white uppercase">AVG RESPONSE TIME (7 days)</div>
                      <ResponseTimeChart />
                    </div>
                    <div className="col-span-1 space-y-2">
                      <div className="text-[10px] font-bold text-white uppercase">DECISION KPIs</div>
                      <div className="grid grid-cols-2 gap-2">
                        {[
                          { label: 'Total Active',   value: displayedDecisions.length, color: 'text-white' },
                          { label: 'Approved',        value: approvedIds.length,    color: 'text-emerald-400' },
                          { label: 'ETA R²', value: decisionModelMetrics?.eta?.metrics?.r2 !== undefined ? decisionModelMetrics.eta.metrics.r2.toFixed(3) : 'N/A', color: 'text-[#00F0FF]' },
                          { label: 'Congestion Accuracy', value: decisionModelMetrics?.congestion?.metrics?.accuracy !== undefined ? `${(decisionModelMetrics.congestion.metrics.accuracy * 100).toFixed(1)}%` : 'N/A', color: 'text-emerald-400' },
                          { label: 'Historical Delay MAE', value: decisionModelMetrics?.historical_delay?.metrics?.mae_hours !== undefined ? `${decisionModelMetrics.historical_delay.metrics.mae_hours.toFixed(2)}h` : 'N/A', color: 'text-amber-400' },
                          { label: 'Pending', value: displayedDecisions.length - approvedIds.length - rejectedIds.length, color: 'text-amber-400' },
                        ].map(s => (
                          <div key={s.label} className="bg-[#0B132B]/80 border border-[#1E293B] rounded-lg p-2 text-center">
                            <div className="text-[8px] text-slate-400 uppercase leading-tight">{s.label}</div>
                            <div className={`font-extrabold text-[15px] ${s.color}`}>{s.value}</div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
