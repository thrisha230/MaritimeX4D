import React, { useState, useMemo } from 'react';
import RealMaritimeMap from '../components/RealMaritimeMap';
import MaritimePageLayout from '../components/shared/MaritimePageLayout';
import VesselTrackingPanel from '../components/shared/VesselTrackingPanel';
import KpiStrip from '../components/shared/KpiStrip';
import ReactECharts from 'echarts-for-react';
import {
  Compass, Layers, ShieldCheck, CheckCircle2, Zap, ArrowRight,
  Eye, Activity, Anchor, Ship, TrendingUp, Sparkles
} from 'lucide-react';

const CLUSTERS = [
  { id: 0, name: 'Open Sea Cruising', vessels: 24, speed: '14–20 kts', rot: '<0.5°/m', status: 'Normal Transit', color: '#00F0FF', desc: 'Constant heading and steady speed in open waters with minimal rudder engagement.' },
  { id: 1, name: 'Port Approach Maneuver', vessels: 8, speed: '6–10 kts', rot: '2–5°/m', status: 'Inbound Pilot Channel', color: '#06D6A0', desc: 'Decelerating trajectory along TSS fairway with controlled course alterations.' },
  { id: 2, name: 'Berth Docking / High ROT', vessels: 3, speed: '1–3 kts', rot: '>10°/m', status: 'Tug Assisted Docking', color: '#48CAE4', desc: 'High rate of turn with tug assist maneuvering into narrow container berths.' },
  { id: 3, name: 'Anchorage Waiting', vessels: 6, speed: '<0.5 kts', rot: '<0.2°/m', status: 'Awaiting Berth Slot', color: '#FFB703', desc: 'Vessels at anchor in the roadstead with tidal swinging around anchor chain.' },
  { id: 4, name: 'Slow Steaming / Drifting', vessels: 2, speed: '3–6 kts', rot: '<1°/m', status: 'Fuel Saving Mode', color: '#9D4EDD', desc: 'Speed trimmed to absorb terminal delays and reduce fuel burn.' }
];

const BOTTOM_TABS = [
  { id: 'RADAR',    label: 'Kinematic Radar Decomposition' },
  { id: 'CLUSTERS', label: 'Navigational Modes Matrix' },
];

export default function VesselBehaviour() {
  const [selectedClusterId, setSelectedClusterId] = useState(0);
  const [selectedVesselId, setSelectedVesselId]   = useState('V001');
  const [activeBottomTab, setActiveBottomTab]     = useState('RADAR');
  const [secondsAgo, setSecondsAgo]               = useState(5);

  const selectedCluster = CLUSTERS.find(c => c.id === selectedClusterId) || CLUSTERS[0];

  const radarBehaviourOption = useMemo(() => ({
    backgroundColor: 'transparent',
    tooltip: { trigger: 'item', backgroundColor: '#070D1E', borderColor: '#00F0FF' },
    legend: {
      data: ['Open Sea Cruising', 'Port Approach', 'Anchorage Waiting'],
      textStyle: { color: '#94A3B8', fontSize: 10, fontFamily: 'monospace' },
      top: '2%'
    },
    radar: {
      indicator: [
        { name: 'Speed (SOG)', max: 25 },
        { name: 'Course Stability', max: 100 },
        { name: 'Rate of Turn (ROT)', max: 25 },
        { name: 'Distance to Port', max: 100 },
        { name: 'Drift Index', max: 100 }
      ],
      axisName: { color: '#94A3B8', fontFamily: 'monospace', fontSize: 10 },
      splitArea: { areaStyle: { color: ['rgba(11,19,43,0.6)', 'rgba(58,80,107,0.2)'] } },
      splitLine: { lineStyle: { color: 'rgba(58,80,107,0.5)' } }
    },
    series: [
      {
        name: 'Cluster Kinematic Profile',
        type: 'radar',
        data: [
          { value: [16.5, 92, 0.4, 85, 5], name: 'Open Sea Cruising', itemStyle: { color: '#00F0FF' }, areaStyle: { color: 'rgba(0,240,255,0.15)' } },
          { value: [8.5, 65, 3.2, 18, 15], name: 'Port Approach', itemStyle: { color: '#06D6A0' }, areaStyle: { color: 'rgba(6,214,160,0.15)' } },
          { value: [0.2, 10, 0.1, 8, 90], name: 'Anchorage Waiting', itemStyle: { color: '#FFB703' }, areaStyle: { color: 'rgba(255,183,3,0.15)' } }
        ]
      }
    ]
  }), []);

  const kpis = useMemo(() => [
    {
      label: 'UNSUPERVISED MODES',
      value: '5 GMM CLUSTERS',
      sub: 'SILHOUETTE SCORE: 0.3016',
      color: 'text-[#00F0FF]',
      icon: <Compass className="w-4 h-4 text-[#00F0FF]" />,
      border: 'border-[#00F0FF]/30'
    },
    {
      label: 'OPEN SEA CRUISING',
      value: '24 VESSELS',
      sub: '14-20 kn · STEADY COURSE',
      color: 'text-cyan-400',
      icon: <Ship className="w-4 h-4 text-cyan-400" />,
      border: 'border-cyan-500/30'
    },
    {
      label: 'APPROACH MANEUVERS',
      value: '8 VESSELS',
      sub: 'ROT 2-5°/min · FAIRWAY',
      color: 'text-emerald-400',
      icon: <Activity className="w-4 h-4 text-emerald-400" />,
      border: 'border-emerald-500/30'
    },
    {
      label: 'BERTH DOCKING / HIGH ROT',
      value: '3 VESSELS',
      sub: 'TUG-ASSISTED SPIN',
      color: 'text-purple-400',
      icon: <Anchor className="w-4 h-4 text-purple-400" />,
      border: 'border-purple-500/30'
    },
    {
      label: 'ANCHORAGE ROADSTEAD',
      value: '6 VESSELS',
      sub: 'TIDAL DRIFTING PATTERN',
      color: 'text-amber-400',
      icon: <Eye className="w-4 h-4 text-amber-400" />,
      border: 'border-amber-500/30'
    },
    {
      label: 'SLOW STEAMING',
      value: '2 VESSELS',
      sub: 'FUEL CONSERVATION MODE',
      color: 'text-slate-300',
      icon: <TrendingUp className="w-4 h-4 text-slate-300" />,
      border: 'border-slate-500/30'
    },
  ], []);

  return (
    <MaritimePageLayout
      accentColor="#00F0FF"
      title="VESSEL BEHAVIOUR & NAVIGATIONAL CLUSTERING (GMM)"
      subtitle="Gaussian Mixture Model · 5 Unsupervised Kinematic Modes · Sri Lanka Deep Water Approaches"
      badge="GMM CLUSTERED"
      badgeClass="bg-cyan-950/80 border-cyan-500/50 text-[#00F0FF]"
      secondsAgo={secondsAgo}
      headerRight={
        <div className="flex items-center gap-1.5 bg-[#0B132B] p-1 rounded-lg border border-[#1E293B]">
          {CLUSTERS.map(c => (
            <button
              key={c.id}
              onClick={() => setSelectedClusterId(c.id)}
              className={`px-2 py-0.5 rounded text-[9.5px] font-bold transition-all ${
                selectedClusterId === c.id
                  ? 'bg-[#00F0FF] text-slate-950 font-extrabold shadow-[0_0_8px_rgba(0,240,255,0.4)]'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {c.name}
            </button>
          ))}
        </div>
      }
      kpiStrip={<KpiStrip kpis={kpis} />}
      leftPanelTitle="CLASSIFIED VESSEL FLEET"
      leftWidth={330}
      leftPanel={
        <VesselTrackingPanel
          selectedVesselId={selectedVesselId}
          onSelectVessel={(v) => setSelectedVesselId(v.id)}
          secondsAgo={secondsAgo}
        />
      }
      mapContent={
        <RealMaritimeMap
          mode="command"
          height="100%"
          showControls={false}
        />
      }
      mapOverlays={
        <div className="flex items-center gap-4 bg-[#070D1E]/90 backdrop-blur border border-[#1E293B] px-3.5 py-1 rounded-full shadow-xl">
          {CLUSTERS.map(c => (
            <div key={c.id} className="flex items-center gap-1.5 text-[9px]">
              <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: c.color }} />
              <span className="text-slate-300 font-bold">{c.name}</span>
            </div>
          ))}
        </div>
      }
      rightWidth={390}
      rightPanel={
        <div className="space-y-3">
          <div className="bg-[#070D1E]/95 border border-[#1E293B] rounded-xl p-3.5 space-y-3 text-xs">
            <div className="text-[10px] text-white font-extrabold uppercase tracking-wider flex items-center justify-between border-b border-[#1E293B] pb-1.5">
              <span className="flex items-center gap-1.5">
                <Compass className="w-3.5 h-3.5 text-[#00F0FF]" />
                ACTIVE KINEMATIC CLUSTER
              </span>
              <span className="px-1.5 py-0.2 rounded bg-cyan-950 border border-cyan-500/40 text-[#00F0FF] text-[8px] font-bold">
                {selectedCluster.vessels} VESSELS
              </span>
            </div>

            <div className="space-y-2">
              <div className="text-sm font-extrabold text-white" style={{ color: selectedCluster.color }}>
                {selectedCluster.name}
              </div>
              <p className="text-[10px] text-slate-300 leading-relaxed">
                {selectedCluster.desc}
              </p>

              <div className="grid grid-cols-2 gap-2 text-[10px] pt-1">
                <div className="bg-[#0B132B] p-2 rounded-lg border border-[#1E293B]">
                  <span className="text-slate-500 text-[8px] uppercase">Speed Range (SOG)</span>
                  <div className="text-white font-bold text-xs mt-0.5">{selectedCluster.speed}</div>
                </div>
                <div className="bg-[#0B132B] p-2 rounded-lg border border-[#1E293B]">
                  <span className="text-slate-500 text-[8px] uppercase">Rate of Turn (ROT)</span>
                  <div className="text-white font-bold text-xs mt-0.5">{selectedCluster.rot}</div>
                </div>
              </div>

              <div className="p-2 rounded-lg bg-[#0B132B] border border-[#1E293B] text-[9.5px] flex justify-between">
                <span className="text-slate-400">Navigational Phase:</span>
                <span className="text-emerald-400 font-bold">{selectedCluster.status}</span>
              </div>
            </div>
          </div>
        </div>
      }
      bottomTabs={BOTTOM_TABS}
      activeBottomTab={activeBottomTab}
      onBottomTabChange={setActiveBottomTab}
      bottomContent={
        <div className="w-full">
          {activeBottomTab === 'RADAR' && (
            <ReactECharts option={radarBehaviourOption} style={{ height: 210 }} notMerge />
          )}

          {activeBottomTab === 'CLUSTERS' && (
            <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
              {CLUSTERS.map(c => (
                <div
                  key={c.id}
                  onClick={() => setSelectedClusterId(c.id)}
                  className={`p-3 rounded-xl border cursor-pointer transition-all ${
                    selectedClusterId === c.id
                      ? 'border-[#00F0FF] bg-cyan-950/30'
                      : 'border-[#1E293B] bg-[#0B132B]/60 hover:border-slate-600'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: c.color }} />
                    <span className="text-[9px] text-slate-400 font-bold">{c.vessels} VESSELS</span>
                  </div>
                  <h4 className="font-extrabold text-[11px] text-white">{c.name}</h4>
                  <div className="text-[9.5px] text-slate-300 mt-1">SOG: {c.speed}</div>
                  <div className="text-[9.5px] text-slate-400">ROT: {c.rot}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      }
    />
  );
}
