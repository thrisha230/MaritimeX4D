import React, { useState, useEffect, useMemo, useCallback } from 'react';
import RealMaritimeMap from '../components/RealMaritimeMap';
import MaritimePageLayout from '../components/shared/MaritimePageLayout';
import VesselTrackingPanel from '../components/shared/VesselTrackingPanel';
import KpiStrip from '../components/shared/KpiStrip';
import { useMaritime } from '../../context/MaritimeContext';
import { useAuth } from '../../context/AuthContext';
import AnomalyInvestigationPanel from '../components/anomaly/AnomalyInvestigationPanel';
import AnomalyAnalyticsDrawer from '../components/anomaly/AnomalyAnalyticsDrawer';
import {
  AlertTriangle, Navigation, Clock, Activity, ChevronRight,
  ChevronDown, Eye, Layers, Radio, Crosshair, ShieldAlert,
  Sparkles, RefreshCw, Filter, Wind, Compass
} from 'lucide-react';

const ANOMALY_TYPES = [
  'ALL ANOMALIES', 'COURSE ANOMALY (18°)', 'SPEED SURGE (+3.2 kn)',
  'ROUTE DEVIATION (2.4 NM)', 'STOPPING / LOITERING', 'GEOFENCE BREACH'
];

const AVAILABLE_VESSELS = [
  { id: 'V001', name: 'MSC LONDON',         imo: '9781234', mmsi: '235092000', callSign: 'GBML3', destination: 'COLOMBO',   speed: 14.2, course: 271, heading: 270, status: 'UNDERWAY', lat: 7.200, lon: 80.000, riskLevel: 'HIGH',   dev: '2.4 NM', color: '#EF4444' },
  { id: 'V002', name: 'MAERSK HOUSTON',     imo: '9303575', mmsi: '311028500', callSign: 'V7JN9', destination: 'SINGAPORE', speed: 12.8, course: 95,  heading: 94,  status: 'UNDERWAY', lat: 5.500, lon: 82.300, riskLevel: 'HIGH',   dev: '1.8 NM', color: '#EF4444' },
  { id: 'V003', name: 'CMA CGM MARCO POLO', imo: '9454436', mmsi: '228032900', callSign: 'FNBV',  destination: 'COLOMBO',   speed: 11.5, course: 310, heading: 312, status: 'APPROACHING', lat: 6.800, lon: 81.500, riskLevel: 'MEDIUM', dev: '0.9 NM', color: '#F59E0B' },
  { id: 'V004', name: 'EVER GIVEN',         imo: '9811000', mmsi: '353136000', callSign: 'H3RC',  destination: 'COLOMBO',   speed: 4.2,  course: 185, heading: 183, status: 'APPROACHING', lat: 6.800, lon: 80.100, riskLevel: 'MEDIUM', dev: '0.5 NM', color: '#A855F7' },
];

const BOTTOM_TABS = [
  { id: 'TIMELINE',  label: 'Anomaly Timeline & ECharts' },
  { id: 'MANEUVERS', label: 'Recovery Maneuvers' },
];

export default function TrajectoryAnomaly() {
  const { selectedVessel, vessels } = useMaritime();
  const { currentRole } = useAuth();

  const [apiAnomalies, setApiAnomalies]             = useState([]);
  const [selectedVesselId, setSelectedVesselId]     = useState('V001');
  const [isInvestigating, setIsInvestigating]       = useState(false);
  const [secondsAgo, setSecondsAgo]                 = useState(5);
  const [activeAnomalyType, setActiveAnomalyType]   = useState('ALL ANOMALIES');
  const [activeBottomTab, setActiveBottomTab]       = useState('TIMELINE');

  // Map camera state
  const [customCenter, setCustomCenter]   = useState([79.950, 7.550]);
  const [customZoom, setCustomZoom]       = useState(10.5);
  const [customPitch, setCustomPitch]     = useState(52);
  const [customBearing, setCustomBearing] = useState(25);
  const [cameraTrigger, setCameraTrigger] = useState(0);

  useEffect(() => {
    fetch('/api/v1/logistics/anomalies')
      .then(r => r.json())
      .then(data => {
        if (Array.isArray(data) && data.length > 0) {
          setApiAnomalies(data);
          if (data[0]?.vessel_id) {
            setSelectedVesselId(data[0].vessel_id);
          }
        }
      })
      .catch(() => {});
  }, []);

  const displayedVessels = useMemo(() => {
    if (apiAnomalies.length > 0) {
      return apiAnomalies.map((a, idx) => ({
        id: a.vessel_id || `V00${idx + 1}`,
        name: a.vessel_name || `VESSEL-${idx + 1}`,
        imo: a.imo || '9781234',
        mmsi: String(a.mmsi || '235092000'),
        callSign: a.callSign || 'GBML3',
        destination: a.destination || 'COLOMBO',
        speed: a.speed_knots !== undefined ? a.speed_knots : (a.speed || 14.2),
        course: a.course_degrees !== undefined ? a.course_degrees : (a.course || 271),
        heading: a.course_degrees || 270,
        status: a.is_anomaly ? 'ANOMALY DETECTED' : 'UNDERWAY',
        lat: a.latitude !== undefined ? a.latitude : 7.200,
        lon: a.longitude !== undefined ? a.longitude : 80.000,
        riskLevel: a.is_anomaly ? 'HIGH' : 'LOW',
        dev: a.reason ? a.reason.split('.')[0] : '2.4 NM',
        color: a.is_anomaly ? '#EF4444' : '#10B981',
        score: a.anomaly_score !== undefined ? Math.round(Math.abs(a.anomaly_score) * 100) : 78,
        reason: a.reason || 'Normal navigational corridor kinematics.'
      }));
    }
    return AVAILABLE_VESSELS;
  }, [apiAnomalies]);

  const currentVessel = displayedVessels.find(v => v.id === selectedVesselId) || displayedVessels[0];

  const anomalyData = useMemo(() => ({
    score: currentVessel.score || 78,
    confidence: 96,
    routeDeviation: currentVessel.dev || '2.4 NM',
    headingDeviation: '18°',
    speedDeviation: '+3.2 kn',
    timeDeviation: '+21 min',
    status: currentVessel.riskLevel === 'HIGH' ? 'ISOLATION FOREST ANOMALY' : 'NORMAL KINEMATICS',
    detectedAt: 'Real-Time Telemetry',
    course: `${currentVessel.course}°`,
    expectedCourse: '289°',
    speed: `${currentVessel.speed} kn`,
    expectedSpeed: '11.0 kn',
    location: `${currentVessel.lat.toFixed(3)}° N, ${currentVessel.lon.toFixed(3)}° E`,
    reason: currentVessel.reason || 'Isolation Forest trajectory anomaly score threshold breach.',
    isInvestigating,
  }), [currentVessel, isInvestigating]);

  useEffect(() => {
    const ticker = setInterval(() => {
      setSecondsAgo(p => p >= 15 ? 1 : p + 1);
    }, 1000);
    return () => clearInterval(ticker);
  }, []);

  const activeRoutesOverlay = useMemo(() => ({
    currentRoute: [
      [79.55, 7.90], [79.62, 7.75], [79.68, 7.65], [79.75, 7.50], [79.80, 7.42]
    ],
    alternativeRoute: [
      [79.55, 7.90], [79.58, 7.78], [79.62, 7.68], [79.66, 7.58], [79.72, 7.50], [79.78, 7.43]
    ],
  }), []);

  const handleSelectVesselOnMap = (v) => {
    setSelectedVesselId(v.id);
    if (v.lat && v.lon) {
      setCustomCenter([v.lon, v.lat]);
      setCustomZoom(11.2);
      setCustomPitch(55);
      setCameraTrigger(p => p + 1);
    }
  };

  const kpis = useMemo(() => [
    {
      label: 'ANOMALY SCORE',
      value: '78 / 100',
      sub: 'CRITICAL THRESHOLD BREACH',
      color: 'text-red-400',
      icon: <AlertTriangle className="w-4 h-4 text-red-400" />,
      border: 'border-red-500/30'
    },
    {
      label: 'CROSS-TRACK ERROR (XTE)',
      value: anomalyData.routeDeviation,
      sub: 'MAX TOLERANCE: 0.8 NM',
      color: 'text-red-400',
      icon: <Crosshair className="w-4 h-4 text-red-400" />,
      border: 'border-red-500/30'
    },
    {
      label: 'HEADING DIVERGENCE',
      value: '18° PORT',
      sub: 'ACTUAL 271° VS EXPECTED 289°',
      color: 'text-amber-400',
      icon: <Compass className="w-4 h-4 text-amber-400" />,
      border: 'border-amber-500/30'
    },
    {
      label: 'SPEED DELTA',
      value: '+3.2 kn',
      sub: 'SURGE TO 14.2 kn (AVOIDANCE)',
      color: 'text-amber-400',
      icon: <Activity className="w-4 h-4 text-amber-400" />,
      border: 'border-amber-500/30'
    },
    {
      label: 'SCHEDULE IMPACT',
      value: '+21 MIN',
      sub: 'ESTIMATED ARRIVAL DELAY',
      color: 'text-orange-400',
      icon: <Clock className="w-4 h-4 text-orange-400" />,
      border: 'border-orange-500/30'
    },
    {
      label: 'MODEL CONFIDENCE',
      value: '96%',
      sub: 'ISOLATION FOREST ML',
      color: 'text-emerald-400',
      icon: <Sparkles className="w-4 h-4 text-emerald-400" />,
      border: 'border-emerald-500/30'
    },
  ], [anomalyData]);

  return (
    <MaritimePageLayout
      accentColor="#EF4444"
      title="TRAJECTORY ANOMALY DETECTION & RECOVERY"
      subtitle={`Vessel: ${currentVessel.name} · IMO ${currentVessel.imo} · Sri Lanka West Shipping Corridor`}
      badge="ANOMALY ACTIVE"
      badgeClass="bg-red-950/80 border-red-500/50 text-red-400"
      secondsAgo={secondsAgo}
      headerRight={
        <div className="flex items-center gap-2">
          {/* Anomaly Type Selector */}
          <div className="flex items-center gap-1.5 bg-[#0B132B] border border-[#1E293B] rounded-lg px-2.5 py-1 text-xs">
            <Filter className="w-3.5 h-3.5 text-red-400" />
            <select
              value={activeAnomalyType}
              onChange={e => setActiveAnomalyType(e.target.value)}
              className="bg-transparent text-white text-[10px] font-bold focus:outline-none cursor-pointer"
            >
              {ANOMALY_TYPES.map(t => (
                <option key={t} value={t} className="bg-[#070D1E] text-white">{t}</option>
              ))}
            </select>
          </div>

          <button
            onClick={() => setIsInvestigating(p => !p)}
            className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-red-500/20 hover:bg-red-500/30 border border-red-500/50 text-red-300 text-[10px] font-bold transition-all cursor-pointer shadow-[0_0_10px_rgba(239,68,68,0.2)]"
          >
            <Sparkles className="w-3.5 h-3.5" />
            {isInvestigating ? 'INVESTIGATING...' : 'AI ROOT CAUSE AUDIT'}
          </button>
        </div>
      }
      kpiStrip={<KpiStrip kpis={kpis} />}
      leftPanelTitle="VESSEL TELEMETRY & TRACKING"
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
          mode="anomaly"
          height="100%"
          showControls={true}
          activeRoutesOverlay={activeRoutesOverlay}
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
            <span className="w-3.5 h-0.5 border-b-2 border-dashed border-[#00F0FF] inline-block" />
            <span className="text-[#00F0FF] font-bold">Planned Route</span>
          </div>
          <div className="flex items-center gap-1.5 text-[9px]">
            <span className="w-3.5 h-0.5 bg-[#EF4444] inline-block" />
            <span className="text-[#EF4444] font-bold">Diverged Track</span>
          </div>
          <div className="flex items-center gap-1.5 text-[9px]">
            <span className="w-2 h-2 rounded-full bg-amber-400 inline-block animate-pulse" />
            <span className="text-amber-400 font-bold">Anomaly Zone</span>
          </div>
        </div>
      }
      rightWidth={290}
      rightPanel={
        <div className="space-y-3">
          <AnomalyInvestigationPanel
            vessel={currentVessel}
            anomalyData={anomalyData}
            onInvestigate={() => setIsInvestigating(p => !p)}
            onSimulate={() => setActiveBottomTab('MANEUVERS')}
          />

          {/* Quick Weather and Current Condition Card */}
          <div className="bg-[#070D1E]/90 border border-[#1E293B] rounded-xl p-3 space-y-2 text-xs">
            <div className="text-[10px] text-slate-400 uppercase font-bold flex items-center justify-between border-b border-[#1E293B] pb-1">
              <span>METEOROLOGICAL AUDIT</span>
              <span className="text-amber-400 font-bold">POSSIBLE CAUSE (42%)</span>
            </div>
            <div className="grid grid-cols-2 gap-2 text-[10px]">
              <div className="bg-[#0B132B] p-2 rounded-lg border border-[#1E293B]">
                <div className="text-slate-500 text-[8px] uppercase">Gale Wind Speed</div>
                <div className="text-white font-bold text-xs mt-0.5">28.4 kn (WSW)</div>
              </div>
              <div className="bg-[#0B132B] p-2 rounded-lg border border-[#1E293B]">
                <div className="text-slate-500 text-[8px] uppercase">Significant Waves</div>
                <div className="text-amber-400 font-bold text-xs mt-0.5">4.5 m (Beam Sea)</div>
              </div>
            </div>
            <p className="text-[9px] text-slate-400 leading-tight">
              Master appears to have altered course to port to mitigate severe wave slamming on container stack rows 22-26.
            </p>
          </div>
        </div>
      }
      bottomTabs={BOTTOM_TABS}
      activeBottomTab={activeBottomTab}
      onBottomTabChange={setActiveBottomTab}
      bottomContent={
        <AnomalyAnalyticsDrawer />
      }
    />
  );
}
