import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import RealMaritimeMap from '../components/RealMaritimeMap';
import MaritimePageLayout from '../components/shared/MaritimePageLayout';
import VesselTrackingPanel from '../components/shared/VesselTrackingPanel';
import { useMaritime } from '../../context/MaritimeContext';
import { useAuth } from '../../context/AuthContext';

// Turnaround Sub-Components
import TurnaroundKPICards from '../components/turnaround/TurnaroundKPICards';
import TurnaroundProcessTimeline from '../components/turnaround/TurnaroundProcessTimeline';
import CargoOperationPanel from '../components/turnaround/CargoOperationPanel';
import OperationalBottlenecksPanel from '../components/turnaround/OperationalBottlenecksPanel';
import TurnaroundSolutionEngine from '../components/turnaround/TurnaroundSolutionEngine';
import TurnaroundSimulationModal from '../components/turnaround/TurnaroundSimulationModal';
import TurnaroundAnalyticsDrawer from '../components/turnaround/TurnaroundAnalyticsDrawer';
import SelectedBerthCard from '../components/turnaround/SelectedBerthCard';
import BerthDetailTurnaroundModal from '../components/turnaround/BerthDetailTurnaroundModal';

import {
  Ship, Anchor, Clock, TrendingUp, AlertTriangle, Layers,
  CheckCircle2, Sparkles, Sliders, RefreshCw, Crosshair,
  ShieldAlert, ShieldCheck, Box, ChevronDown, ChevronRight,
  Eye, Activity, Play, Radio, Compass
} from 'lucide-react';

const BOTTOM_TABS = [
  { id: 'ANALYTICS', label: 'Quay & Crane Analytics' },
  { id: 'SOLUTIONS', label: 'AI Mitigation Engine' },
  { id: 'TIMELINE',  label: 'Lifecycle Gantt & Stages' },
];

export default function PortTurnaround() {
  const {
    vessels,
    selectedVessel,
    selectedPort,
    selectedPortCode,
    setSelectedPortCode,
    submitOperationalPlan
  } = useMaritime();

  const { currentRole, user } = useAuth();

  const [selectedVesselCode, setSelectedVesselCode] = useState('MSC LONDON');
  const [selectedVesselId, setSelectedVesselId]     = useState('V001');
  const [selectedBerth, setSelectedBerth] = useState({
    id: 'B103',
    name: 'BERTH B103 (CICT-1)',
    code: 'B103',
    terminal: 'Colombo International Container Terminals (CICT)',
    vessel: 'MSC LONDON',
    vessel_id: 'VESSEL-001',
    berthingTime: '10:45 UTC',
    expectedDeparture: '18:20 UTC',
    turnaround: '7h 35m',
    totalTurnaround: '10h 20m',
    utilization: '91%',
    cranes: 4,
    availableCranes: 5,
    status: 'Occupied / Discharging (Crane QC-03 Bottleneck)'
  });

  const [activeStageId, setActiveStageId]             = useState('cargo');
  const [selectedBottleneckId, setSelectedBottleneckId] = useState('BN-01');
  const [secondsAgo, setSecondsAgo]                   = useState(8);
  const [activeBottomTab, setActiveBottomTab]         = useState('ANALYTICS');
  const [simulationModalOpen, setSimulationModalOpen] = useState(false);
  const [berthModalOpen, setBerthModalOpen]           = useState(false);
  const [activeSimulationOption, setActiveSimulationOption] = useState(null);
  const [activeViewMode, setActiveViewMode]           = useState('DEFAULT');

  // Map Camera Control
  const [customCenter, setCustomCenter]   = useState([79.842, 6.942]);
  const [customZoom, setCustomZoom]       = useState(15.2);
  const [customPitch, setCustomPitch]     = useState(58);
  const [customBearing, setCustomBearing] = useState(30);
  const [cameraTrigger, setCameraTrigger] = useState(0);

  useEffect(() => {
    const t = setInterval(() => setSecondsAgo(p => p >= 15 ? 1 : p + 1), 1000);
    return () => clearInterval(t);
  }, []);

  const availableVessels = useMemo(() => [
    { id: 'VESSEL-001', trackingId: 'V001', name: 'MSC LONDON',         berth: 'B103', terminal: 'CICT', status: 'DISCHARGING', imo: '9781234', mmsi: '235092000', lon: 79.842, lat: 6.942 },
    { id: 'VESSEL-003', trackingId: 'V003', name: 'CMA CGM MARCO POLO', berth: 'B102', terminal: 'JCT',  status: 'DISCHARGING', imo: '9454436', mmsi: '228032900', lon: 79.845, lat: 6.945 },
    { id: 'VESSEL-011', trackingId: 'V011', name: 'COSCO GALAXY',        berth: 'B101', terminal: 'JCT',  status: 'LOADING',     imo: '9795646', mmsi: '477218600', lon: 79.848, lat: 6.949 },
    { id: 'VESSEL-010', trackingId: 'V010', name: 'ONE APUS',             berth: 'B104', terminal: 'CICT', status: 'LOADING',     imo: '9806079', mmsi: '353166000', lon: 79.839, lat: 6.940 },
  ], []);

  const activeRoutesOverlay = useMemo(() => ({
    currentRoute: [
      [79.812, 6.965],
      [79.826, 6.954],
      [79.836, 6.948],
      [79.842, 6.942],
      [79.846, 6.940]
    ]
  }), []);

  const handleSelectVesselFromList = (vessel) => {
    setSelectedVesselId(vessel.id);
    const matched = availableVessels.find(v => v.trackingId === vessel.id || v.name === vessel.name);
    if (matched) {
      setSelectedVesselCode(matched.name);
      setSelectedBerth(prev => ({
        ...prev,
        id: matched.berth,
        name: `BERTH ${matched.berth} (${matched.terminal})`,
        code: matched.berth,
        vessel: matched.name,
      }));
      if (matched.lon && matched.lat) {
        setCustomCenter([matched.lon, matched.lat]);
        setCustomZoom(15.6);
        setCustomPitch(60);
        setCustomBearing(35);
        setCameraTrigger(prev => prev + 1);
      }
    }
  };

  const handleFocusBerth = (berth) => {
    if (berth?.lon && berth?.lat) {
      setCustomCenter([berth.lon, berth.lat]);
    } else {
      setCustomCenter([79.842, 6.942]);
    }
    setCustomZoom(16.0);
    setCustomPitch(62);
    setCustomBearing(45);
    setCameraTrigger(prev => prev + 1);
  };

  const handleOpenSimulation = (opt) => {
    setActiveSimulationOption(opt || { title: 'Allocate Additional Crane QC-05' });
    setSimulationModalOpen(true);
  };

  return (
    <>
      <MaritimePageLayout
        accentColor="#00F0FF"
        title="PORT TURNAROUND INTELLIGENCE"
        subtitle={`Vessel: ${selectedVesselCode} · ${selectedBerth.name} · Port of Colombo`}
        badge="BERTH & LIFECYCLE OPTIMIZATION"
        secondsAgo={secondsAgo}
        banner={
          <div className="bg-amber-500/10 border border-amber-500/30 px-3 py-1.5 rounded-lg flex items-center justify-between text-xs text-amber-300 mb-2">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
              <span><strong>NOAA AIS Dataset Notice:</strong> Berth-level occupancy data unavailable from the selected dataset. Port turnaround durations are predicted via CatBoost Regressor using authentic vessel LOA, beam, draft, and NOAA spatial traffic density.</span>
            </div>
            <span className="text-[10px] uppercase font-mono px-2 py-0.5 bg-amber-500/20 rounded text-amber-300 font-bold shrink-0">CatBoost Regressor Active</span>
          </div>
        }
        headerRight={
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-2 bg-[#0B132B] border border-[#1E293B] rounded-lg px-2.5 py-1 text-xs">
              <Ship className="w-3.5 h-3.5 text-[#00F0FF]" />
              <span className="text-slate-400 text-[9.5px]">VESSEL:</span>
              <select
                value={selectedVesselCode}
                onChange={(e) => {
                  const found = availableVessels.find(v => v.name === e.target.value);
                  if (found) handleSelectVesselFromList({ id: found.trackingId, name: found.name });
                }}
                className="bg-transparent text-white font-extrabold text-xs focus:outline-none cursor-pointer"
              >
                {availableVessels.map(v => (
                  <option key={v.id} value={v.name} className="bg-[#070D1E] text-white">
                    {v.name} ({v.berth})
                  </option>
                ))}
              </select>
            </div>

            <button
              onClick={() => handleOpenSimulation()}
              className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-500/50 text-[#00F0FF] text-[10px] font-bold transition-all cursor-pointer shadow-[0_0_10px_rgba(0,240,255,0.2)]"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#00F0FF]" />
              SIMULATE CRANE ACCELERATION
            </button>
          </div>
        }
        kpiStrip={
          <TurnaroundKPICards
            selectedPhase={activeStageId}
            onSelectPhase={setActiveStageId}
          />
        }
        leftPanelTitle="BERTHED VESSEL TRACKING & TELEMETRY"
        leftWidth={260}
        leftPanel={
          <VesselTrackingPanel
            selectedVesselId={selectedVesselId}
            onSelectVessel={handleSelectVesselFromList}
            secondsAgo={secondsAgo}
          />
        }
        mapContent={
          <RealMaritimeMap
            mode="turnaround"
            height="100%"
            showControls={false}
            selectedBerthId={selectedBerth?.id || 'B103'}
            onSelectBerth={handleFocusBerth}
            customCenter={customCenter}
            customZoom={customZoom}
            customPitch={customPitch}
            customBearing={customBearing}
            cameraTrigger={cameraTrigger}
            activeRoutesOverlay={activeRoutesOverlay}
          />
        }
        mapOverlays={
          <div className="absolute top-3 left-3 z-20 flex items-center gap-1.5 bg-[#070D1E]/95 backdrop-blur border border-[#1E293B] p-1 rounded-full shadow-2xl">
            <span className="text-[9px] text-slate-400 font-bold px-2 uppercase">Camera Presets:</span>
            <button
              onClick={() => {
                setCustomCenter([79.842, 6.942]);
                setCustomZoom(16.2);
                setCustomPitch(62);
                setCustomBearing(45);
                setCameraTrigger(p => p + 1);
              }}
              className="px-2 py-0.5 rounded-full bg-cyan-950/80 border border-cyan-500/40 text-cyan-300 text-[9px] font-bold hover:bg-cyan-900 transition-colors"
            >
              Berth B103 (CICT)
            </button>
            <button
              onClick={() => {
                setCustomCenter([79.845, 6.945]);
                setCustomZoom(16.0);
                setCustomPitch(58);
                setCustomBearing(30);
                setCameraTrigger(p => p + 1);
              }}
              className="px-2 py-0.5 rounded-full bg-[#0B132B] border border-[#1E293B] text-slate-300 text-[9px] font-bold hover:text-white transition-colors"
            >
              Berth B102 (JCT)
            </button>
            <button
              onClick={() => {
                setCustomCenter([79.836, 6.954]);
                setCustomZoom(13.8);
                setCustomPitch(45);
                setCustomBearing(15);
                setCameraTrigger(p => p + 1);
              }}
              className="px-2 py-0.5 rounded-full bg-[#0B132B] border border-[#1E293B] text-slate-300 text-[9px] font-bold hover:text-white transition-colors"
            >
              Harbour Fairway
            </button>
          </div>
        }
        rightWidth={290}
        rightPanel={
          <div className="space-y-3">
            <SelectedBerthCard
              berth={selectedBerth}
              vesselName={selectedVesselCode}
              onViewBerth={() => setBerthModalOpen(true)}
            />

            <CargoOperationPanel
              onAllocateCrane={() => handleOpenSimulation({ title: 'Allocate Additional Crane QC-05' })}
            />

            <OperationalBottlenecksPanel
              selectedBottleneckId={selectedBottleneckId}
              onSelectBottleneck={setSelectedBottleneckId}
              onDeploySolution={() => handleOpenSimulation({ title: 'Deploy Crane QC-05 & Re-sequence' })}
            />

            <button
              onClick={() => handleFocusBerth(selectedBerth)}
              className="w-full py-1.5 rounded-lg bg-[#070D1E]/90 backdrop-blur border border-[#1E293B] hover:border-[#00F0FF] text-slate-300 hover:text-white text-[9.5px] font-bold flex items-center justify-center gap-1.5 shadow-xl transition-all cursor-pointer"
            >
              <Crosshair className="w-3 h-3 text-[#00F0FF]" />
              RE-CENTER 3D CAMERA ON {selectedBerth?.name}
            </button>
          </div>
        }
        bottomTabs={BOTTOM_TABS}
        activeBottomTab={activeBottomTab}
        onBottomTabChange={setActiveBottomTab}
        bottomContent={
          <div className="w-full">
            {activeBottomTab === 'ANALYTICS' && (
              <TurnaroundAnalyticsDrawer />
            )}

            {activeBottomTab === 'SOLUTIONS' && (
              <TurnaroundSolutionEngine
                onOpenSimulation={handleOpenSimulation}
                onApproveDecision={(plan) => {
                  submitOperationalPlan?.(plan);
                  setActiveViewMode('SIMULATION');
                }}
              />
            )}

            {activeBottomTab === 'TIMELINE' && (
              <TurnaroundProcessTimeline
                activeStageId={activeStageId}
                onSelectStage={setActiveStageId}
              />
            )}
          </div>
        }
      />

      {/* Modals outside main layout */}
      {berthModalOpen && (
        <BerthDetailTurnaroundModal
          berth={selectedBerth}
          onClose={() => setBerthModalOpen(false)}
          onFocusBerth={handleFocusBerth}
        />
      )}

      {simulationModalOpen && (
        <TurnaroundSimulationModal
          activeOption={activeSimulationOption}
          onClose={() => setSimulationModalOpen(false)}
          onSubmitPlan={(p) => {
            submitOperationalPlan?.(p);
            setActiveViewMode('SIMULATION');
            setSimulationModalOpen(false);
          }}
        />
      )}
    </>
  );
}
