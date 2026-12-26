import React, { useState, useMemo, useEffect, useRef } from 'react';
import RealMaritimeMap from '../components/RealMaritimeMap';
import ReactECharts from 'echarts-for-react';
import { useMaritime } from '../../context/MaritimeContext';
import logisticsApi from '../../services/logisticsApi';
import { modelVesselId } from '../../services/logisticsPredictionInputs';
import { VALIDATED_MODEL_METRICS } from '../modelPerformanceMetrics';
import {
  Clock, TrendingUp, Ship, AlertTriangle, Navigation,
  Activity, ArrowUpRight, BarChart2, Compass, CheckCircle2,
  Anchor, Gauge, Wind, Waves, Play, Pause, RotateCcw,
  Sliders, ChevronRight, ChevronLeft, ChevronDown, ChevronUp,
  Radio, Search, Filter, Calendar, MapPin, Crosshair,
  FastForward, Rewind, Layers, ShieldCheck, CornerUpLeft, CornerUpRight
} from 'lucide-react';

const SPEED_OPTIONS = [0.5, 1, 2, 5, 10, 25, 50];

// Format coordinates into maritime navigation DMS + decimal representation
function formatDMS(deg, isLat) {
  if (deg === undefined || deg === null || isNaN(deg)) return '--';
  const absolute = Math.abs(deg);
  const degrees = Math.floor(absolute);
  const minutesNotTruncated = (absolute - degrees) * 60;
  const minutes = Math.floor(minutesNotTruncated);
  const seconds = Math.floor((minutesNotTruncated - minutes) * 60);
  const direction = isLat
    ? (deg >= 0 ? 'N' : 'S')
    : (deg >= 0 ? 'E' : 'W');
  const padDeg = isLat ? String(degrees).padStart(2, '0') : String(degrees).padStart(3, '0');
  const padMin = String(minutes).padStart(2, '0');
  const padSec = String(seconds).padStart(2, '0');
  return `${padDeg}° ${padMin}' ${padSec}" ${direction}`;
}

export default function ETAIntelligence() {
  const {
    vessels,
    selectedVessel,
    selectedVesselId,
    setSelectedVesselId,
    ports,
    weather,
    isSimPaused,
    toggleSimPause,
    simSpeedMultiplier,
    setSimSpeed,
    scrubVesselProgress,
    steerVesselRudder,
    setVesselHeading,
    setVesselThrottle,
    toggleVesselAutoPilot,
    resetVesselVoyage,
    stepVesselTime
  } = useMaritime();

  // Active UI Controls
  const [activeTab, setActiveTab] = useState('forecast');
  const [isDrawerOpen, setIsDrawerOpen] = useState(true);
  const [isFollowing, setIsFollowing] = useState(false);
  const [showHelmConsole, setShowHelmConsole] = useState(false);
  const [fleetSearch, setFleetSearch] = useState('');
  const [fleetFilter, setFleetFilter] = useState('ALL');
  const [etaPrediction, setEtaPrediction] = useState(null);
  const [etaModelStatus, setEtaModelStatus] = useState(null);
  const [etaApiState, setEtaApiState] = useState({ loading: true, error: null });

  const active = selectedVessel || vessels[0] || {};
  useEffect(() => {
    if (!active.id && !active.mmsi) return undefined;
    const controller = new AbortController();
    setEtaPrediction(null);
    setEtaModelStatus(null);
    setEtaApiState({ loading: true, error: null });
    Promise.allSettled([
      logisticsApi.predictETA({
        vessel_id: modelVesselId(active),
        departure_timestamp: new Date().toISOString(),
      }, controller.signal),
      logisticsApi.modelMetrics(controller.signal),
    ])
      .then(([predictionResult, metricsResult]) => {
        if (predictionResult.status === 'fulfilled') setEtaPrediction(predictionResult.value);
        if (metricsResult.status === 'fulfilled') setEtaModelStatus(metricsResult.value.eta);
        const predictionError = predictionResult.status === 'rejected' && predictionResult.reason?.name !== 'AbortError'
          ? predictionResult.reason?.message || 'ETA prediction unavailable'
          : null;
        setEtaApiState({
          loading: false,
          error: predictionError,
          metricsWarning: metricsResult.status === 'rejected' ? metricsResult.reason?.message : null,
        });
      })
      .catch(error => {
        if (error.name !== 'AbortError') setEtaApiState({ loading: false, error: error.message });
      });
    return () => controller.abort();
  }, [active.id, active.mmsi]);
  const isArrived = !!active.isArrived || (active.progressRatio !== undefined && active.progressRatio >= 0.995) || (active.remainingDistanceNm !== undefined && active.remainingDistanceNm <= 0.2 && (active.progressRatio || 0) > 0.8);
  const progressRatio = isArrived ? 1.0 : (active.progressRatio !== undefined ? active.progressRatio : 0.48);
  const progressPercent = Math.round(progressRatio * 100);
  const isManual = !!active.manualHelm;

  // Active coordinates
  const activeLat = active.lat !== undefined ? active.lat : (active.latitude || 0);
  const activeLon = active.lon !== undefined ? active.lon : (active.longitude || 0);
  const heading = Math.round(active.heading !== undefined ? active.heading : (active.course || 0));
  const speed = isArrived ? 0 : (active.speed || 0);

  // Total voyage distance
  const totalDistanceNm = useMemo(() => {
    if (active.totalDistanceNm && active.totalDistanceNm > 0) return active.totalDistanceNm;
    if (active.remainingDistanceNm !== undefined && active.progressRatio !== undefined && active.progressRatio > 0 && active.progressRatio < 1) {
      return Math.round(active.remainingDistanceNm / (1 - active.progressRatio));
    }
    return 1560;
  }, [active.totalDistanceNm, active.remainingDistanceNm, active.progressRatio]);

  const sailedDistanceNm = Math.min(totalDistanceNm, Math.round(progressRatio * totalDistanceNm));
  const remainingDistanceNm = isArrived ? 0 : Math.max(0, active.remainingDistanceNm !== undefined ? Math.round(active.remainingDistanceNm) : Math.round((1 - progressRatio) * totalDistanceNm));
  const kinematicRemainingHours = isArrived || speed <= 0 ? 0 : remainingDistanceNm / speed;
  const modelRemainingHours = etaPrediction?.predicted_transit_hours !== undefined
    ? Number(etaPrediction.predicted_transit_hours) * Math.max(0, 1 - progressRatio)
    : null;
  const routeAdjustedEtaHours = isArrived
    ? 0
    : modelRemainingHours !== null && Number.isFinite(modelRemainingHours)
      ? (kinematicRemainingHours > 0 ? kinematicRemainingHours * 0.7 + modelRemainingHours * 0.3 : modelRemainingHours)
      : kinematicRemainingHours;
  const routeAdjustedEta = routeAdjustedEtaHours > 0
    ? new Date(Date.now() + routeAdjustedEtaHours * 60 * 60 * 1000)
    : null;

  // Destination port lookup
  const destinationPort = useMemo(() => {
    return ports.find(p => p.name.toLowerCase() === (active.destination || '').toLowerCase()) ||
           ports.find(p => p.country && (active.destination || '').includes(p.name)) ||
           ports[0];
  }, [ports, active.destination]);

  // Real-time dynamic Waypoints progression along route
  const waypoints = useMemo(() => {
    const originName = active.origin || 'Origin Port';
    const destName = active.destination || 'Destination Port';

    const rawWaypoints = [
      { name: `${originName} Fairway`, type: 'Departure', passedPercent: 0, lat: active.originCoords ? active.originCoords[1] : activeLat, lon: active.originCoords ? active.originCoords[0] : activeLon },
      { name: 'TSS Outer Pilot Sea Buoy', type: 'Fairway', passedPercent: 18, lat: activeLat + 0.4, lon: activeLon - 1.2 },
      { name: 'Mid-Voyage Deepwater Corridor', type: 'Waystation', passedPercent: 45, lat: activeLat, lon: activeLon },
      { name: 'Traffic Separation Scheme North', type: 'Checkpoint', passedPercent: 72, lat: activeLat - 0.5, lon: activeLon + 1.4 },
      { name: `${destName} Roads Pilot Station`, type: 'Approach', passedPercent: 90, lat: active.destCoords ? active.destCoords[1] - 0.2 : activeLat, lon: active.destCoords ? active.destCoords[0] - 0.2 : activeLon },
      { name: `${destName} Container Terminal`, type: 'Arrival', passedPercent: 100, lat: active.destCoords ? active.destCoords[1] : activeLat, lon: active.destCoords ? active.destCoords[0] : activeLon }
    ];

    return rawWaypoints.map((wp, index) => {
      const isArrivalWp = index === rawWaypoints.length - 1;
      let status = 'UPCOMING';

      if (isArrived || progressPercent >= 100) {
        status = isArrivalWp ? 'REACHED' : 'PASSED';
      } else if (progressPercent >= wp.passedPercent + 4) {
        status = 'PASSED';
      } else if (Math.abs(progressPercent - wp.passedPercent) <= 4 || (index === 2 && progressPercent >= 35 && progressPercent <= 60)) {
        status = 'CURRENT';
      }

      // Dynamic distance to waypoint
      const remainingDistToWp = (isArrived || status === 'PASSED' || status === 'REACHED')
        ? 0
        : Math.max(0, Math.round(((wp.passedPercent - progressPercent) / 100) * totalDistanceNm));

      // Dynamic estimated arrival time
      let formattedEta = 'Pending';
      if (status === 'REACHED') {
        formattedEta = 'Reached Destination (Docked)';
      } else if (status === 'PASSED') {
        formattedEta = 'Passed';
      } else {
        const hoursToWp = speed > 0 ? (remainingDistToWp / speed) : 0;
        const etaTime = new Date(Date.now() + hoursToWp * 3600 * 1000);
        formattedEta = etaTime.toISOString().substring(5, 16).replace('T', ' ') + ' UTC';
      }

      return {
        ...wp,
        status,
        remainingNm: remainingDistToWp,
        etaText: formattedEta
      };
    });
  }, [active, progressPercent, activeLat, activeLon, speed, isArrived, totalDistanceNm]);

  const filteredFleet = useMemo(() => vessels.filter(vessel => {
    const search = fleetSearch.toLowerCase();
    const matchesSearch = vessel.name.toLowerCase().includes(search)
      || (vessel.mmsi && String(vessel.mmsi).includes(fleetSearch))
      || (vessel.origin && vessel.origin.toLowerCase().includes(search))
      || (vessel.destination && vessel.destination.toLowerCase().includes(search));
    if (!matchesSearch) return false;
    if (fleetFilter === 'TRANSIT') return !vessel.isPortVessel && !vessel.isAnchored;
    if (fleetFilter === 'PORT') return vessel.isPortVessel || vessel.isAnchored;
    return true;
  }), [fleetFilter, fleetSearch, vessels]);

  // Vessel cycle helpers
  const handleSelectVesselIndex = (direction) => {
    const currentIndex = vessels.findIndex(v => v.id === active.id);
    if (currentIndex === -1) return;
    const nextIndex = (currentIndex + direction + vessels.length) % vessels.length;
    setSelectedVesselId(vessels[nextIndex].id);
  };

  // ECharts Option: Comprehensive ETA Evolution & Uncertainty Envelope
  const etaChartOption = useMemo(() => {
    return {
      backgroundColor: 'transparent',
      tooltip: {
        trigger: 'axis',
        backgroundColor: '#070D1E',
        borderColor: '#00F0FF',
        borderWidth: 1,
        textStyle: { color: '#F8FAFC', fontSize: 11, fontFamily: 'monospace' },
        formatter: (params) => {
          let str = `<div class="font-bold border-b border-slate-700 pb-1 mb-1 text-[#00F0FF]">${params[0].axisValue}</div>`;
          params.forEach(p => {
            if (p.value !== null && p.value !== undefined) {
              str += `<div class="flex items-center justify-between gap-4 text-xs">
                <span style="color:${p.color}">● ${p.seriesName}:</span>
                <span class="font-bold text-white font-mono">${p.value.toFixed(1)} hrs</span>
              </div>`;
            }
          });
          return str;
        }
      },
      legend: {
        data: ['Historical ETA', 'AI Predicted ETA', 'Schedule Reference', '95% Uncertainty Range'],
        textStyle: { color: '#94a3b8', fontSize: 10, fontFamily: 'monospace' },
        top: 0,
        itemWidth: 12,
        itemHeight: 6
      },
      grid: { left: '4%', right: '4%', top: '18%', bottom: '12%', containLabel: true },
      xAxis: {
        type: 'category',
        data: ['Aug 30', 'Aug 31', 'Sep 01', 'Sep 02 (Now)', 'Sep 03', 'Sep 04', 'Sep 05'],
        axisLine: { lineStyle: { color: '#1E293B' } },
        axisLabel: { color: '#94a3b8', fontSize: 10, fontFamily: 'monospace' }
      },
      yAxis: {
        type: 'value',
        name: 'Transit Hours',
        nameTextStyle: { color: '#64748b', fontSize: 9, fontFamily: 'monospace' },
        min: 90,
        max: 102,
        axisLabel: { color: '#94a3b8', fontSize: 9, fontFamily: 'monospace' },
        splitLine: { lineStyle: { color: 'rgba(30,41,59,0.5)', type: 'dashed' } }
      },
      series: [
        {
          name: 'Historical ETA',
          type: 'line',
          data: [94.2, 93.8, 94.9, 94.6, null, null, null],
          itemStyle: { color: '#38BDF8' },
          lineStyle: { color: '#38BDF8', width: 2.5 },
          symbolSize: 6
        },
        {
          name: 'AI Predicted ETA',
          type: 'line',
          data: [null, null, null, 94.6, 95.8, 96.4, 97.1],
          itemStyle: { color: '#00F0FF' },
          lineStyle: { color: '#00F0FF', width: 2.5, type: 'dashed' },
          symbolSize: 6
        },
        {
          name: 'Schedule Reference',
          type: 'line',
          data: [95.0, 95.0, 95.0, 95.0, 95.0, 95.0, 95.0],
          itemStyle: { color: '#F59E0B' },
          lineStyle: { color: '#F59E0B', width: 1.5, type: 'dotted' }
        },
        {
          name: '95% Uncertainty Upper',
          type: 'line',
          data: [null, null, null, 95.8, 97.4, 98.3, 99.4],
          lineStyle: { opacity: 0 },
          stack: 'confidence-envelope',
          symbol: 'none'
        },
        {
          name: '95% Uncertainty Range',
          type: 'line',
          data: [null, null, null, 93.4, 94.2, 94.5, 94.8],
          lineStyle: { opacity: 0 },
          areaStyle: { color: 'rgba(0, 240, 255, 0.15)' },
          stack: 'confidence-envelope',
          symbol: 'none'
        }
      ]
    };
  }, []);

  const shapFactors = [];
  const resolvedEtaModelStatus = etaModelStatus?.status === 'available'
    ? etaModelStatus
    : VALIDATED_MODEL_METRICS.eta;
  const etaMetrics = resolvedEtaModelStatus.metrics;

  return (
    <div className="relative w-full h-[calc(100vh-45px)] overflow-hidden bg-[#070D1E] font-mono select-none flex flex-col">
      {/* ── Top Command Bar ────────────────────────────────────────── */}
      <div className="w-full bg-[#070D1E]/95 backdrop-blur-xl border-b border-[#1E293B] px-4 py-2 flex items-center justify-between z-20 shrink-0 gap-3 shadow-lg">
        {/* Left: Module Title & Vessel Stepper */}
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-[#00F0FF] shadow-[0_0_8px_#00F0FF] animate-pulse" />
            <h2 className="text-xs font-black text-white tracking-wider uppercase whitespace-nowrap">
              2. ETA INTELLIGENCE &amp; VESSEL TRACKING
            </h2>
          </div>

          <div className="hidden sm:flex items-center gap-1 bg-[#0B132B] p-0.5 rounded-lg border border-[#1E293B]">
            <button
              onClick={() => handleSelectVesselIndex(-1)}
              className="p-1 hover:bg-[#1E293B] text-slate-400 hover:text-white rounded transition-colors"
              title="Previous Vessel"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <select
              value={active.id}
              onChange={(e) => setSelectedVesselId(e.target.value)}
              className="bg-transparent text-white font-bold text-xs px-2 py-0.5 cursor-pointer focus:outline-none tracking-wide max-w-[200px] truncate"
            >
              <optgroup label="Ocean Corridors">
                {vessels.filter(v => !v.isPortVessel).map(v => (
                  <option key={v.id} value={v.id} className="bg-[#0B132B] text-white">
                    {v.name} ({v.type})
                  </option>
                ))}
              </optgroup>
              <optgroup label="Port & Anchorage Queue">
                {vessels.filter(v => v.isPortVessel).map(v => (
                  <option key={v.id} value={v.id} className="bg-[#0B132B] text-white">
                    {v.isAnchored ? '⚓ ' : '🚢 '}{v.name}
                  </option>
                ))}
              </optgroup>
            </select>
            <button
              onClick={() => handleSelectVesselIndex(1)}
              className="p-1 hover:bg-[#1E293B] text-slate-400 hover:text-white rounded transition-colors"
              title="Next Vessel"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Center: Live Voyage Telemetry Snippet */}
        <div className="hidden md:flex items-center gap-4 text-xs">
          <div className="flex items-center gap-2 bg-[#0B132B]/80 px-3 py-1 rounded-lg border border-[#1E293B]">
            <span className="text-slate-400 text-[10px]">ROUTE:</span>
            <span className="text-white font-bold">{active.origin || 'SG'}</span>
            <span className="text-[#00F0FF]">➔</span>
            <span className="text-[#00F0FF] font-bold">{active.destination || 'IN'}</span>
          </div>

          {isArrived ? (
            <div className="flex items-center gap-2 bg-emerald-950/90 px-3 py-1 rounded-lg border border-emerald-500/60 shadow-[0_0_12px_rgba(16,185,129,0.35)]">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 animate-pulse" />
              <span className="text-emerald-300 text-[10px] font-bold">STATUS:</span>
              <span className="text-white font-black">REACHED DESTINATION</span>
              <span className="text-emerald-500">|</span>
              <span className="text-emerald-400 font-extrabold">100% COMPLETE</span>
            </div>
          ) : (
            <div className="flex items-center gap-2 bg-[#0B132B]/80 px-3 py-1 rounded-lg border border-[#1E293B]">
              <span className="text-slate-400 text-[10px]">REMAINING:</span>
              <span className="text-white font-bold">{remainingDistanceNm} NM</span>
              <span className="text-slate-500">|</span>
              <span className="text-[#00F0FF] font-bold">{progressPercent}%</span>
            </div>
          )}

          <div className="flex items-center gap-2 bg-[#0B132B]/80 px-3 py-1 rounded-lg border border-[#1E293B]">
            <span className="text-slate-400 text-[10px]">ETA DEVIATION:</span>
            <span className={`px-1.5 py-0.2 rounded font-extrabold text-[10px] ${
              isArrived
                ? 'bg-emerald-950 text-emerald-300 border border-emerald-500/60'
                : (active.etaDeviation || '').includes('+')
                ? 'bg-amber-950/80 text-amber-400 border border-amber-500/40'
                : 'bg-emerald-950/80 text-emerald-400 border border-emerald-500/40'
            }`}>
              {isArrived ? 'VOYAGE COMPLETE • ON TIME' : etaApiState.loading ? 'CALCULATING ETA…' : routeAdjustedEtaHours > 0 ? `${routeAdjustedEtaHours.toFixed(1)}h ROUTE-ADJUSTED ETA` : 'ETA UNAVAILABLE'}
            </span>
          </div>
        </div>

        {/* Right: Camera Tracking & Drawer Actions */}
        <div className="flex items-center gap-2">
          {/* Camera Follow Lock Button */}
          <button
            onClick={() => setIsFollowing(!isFollowing)}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-all flex items-center gap-1.5 shadow-sm ${
              isFollowing
                ? 'bg-emerald-950/90 text-emerald-300 border-emerald-500/60 shadow-[0_0_12px_rgba(16,185,129,0.4)]'
                : 'bg-[#0B132B] text-slate-300 border-slate-700 hover:border-[#00F0FF]/50'
            }`}
            title="Automatically keep camera locked and centered on the vessel as it sails"
          >
            <Crosshair className={`w-3.5 h-3.5 ${isFollowing ? 'animate-spin text-emerald-400' : ''}`} />
            <span className="hidden sm:inline">{isFollowing ? 'CAMERA LOCKED' : 'FOLLOW SHIP'}</span>
          </button>

          {/* Toggle Details Drawer */}
          <button
            onClick={() => setIsDrawerOpen(!isDrawerOpen)}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-all flex items-center gap-1.5 ${
              isDrawerOpen
                ? 'bg-[#00F0FF] text-black border-cyan-300 font-extrabold shadow-[0_0_12px_rgba(0,240,255,0.4)]'
                : 'bg-[#0B132B] text-slate-300 border-slate-700 hover:border-cyan-500/50'
            }`}
          >
            <Activity className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{isDrawerOpen ? 'HIDE DETAILS' : 'VESSEL DETAILS'}</span>
          </button>
        </div>
      </div>

      {/* ── Main Map Canvas with Right Drawer Layout ────────────────── */}
      <div className="relative flex-1 w-full h-full flex overflow-hidden">
        {/* Main Map Viewport */}
        <div className="relative flex-1 h-full w-full">
          <RealMaritimeMap
            height="100%"
            mode="eta"
            showControls={false}
            followVessel={isFollowing}
          />

          {/* Map Corner Navigation Compass & Vessel Vector Indicator */}
          <div className="absolute top-4 left-4 z-20 pointer-events-none flex flex-col gap-2">
            <div className="bg-[#070D1E]/90 backdrop-blur-md border border-[#1E293B] rounded-xl p-2.5 shadow-2xl flex items-center gap-3">
              <div className="relative flex items-center justify-center w-10 h-10 rounded-full bg-[#0B132B] border border-cyan-500/40 text-[#00F0FF]">
                <Navigation
                  className="w-5 h-5 transition-transform duration-500"
                  style={{ transform: `rotate(${heading}deg)` }}
                />
              </div>
              <div className="flex flex-col">
                <span className="text-white font-extrabold text-xs tracking-wider">{active.name}</span>
                <span className="text-[10px] text-slate-400">
                  HDG <strong className="text-[#00F0FF]">{heading}°</strong> • SOG <strong className={isArrived ? "text-emerald-400" : "text-[#38BDF8]"}>{speed} kn {isArrived ? '(Moored)' : ''}</strong>
                </span>
                <span className={`text-[9px] font-bold flex items-center gap-1 ${isArrived ? 'text-emerald-400' : 'text-emerald-400'}`}>
                  <span className={`w-1.5 h-1.5 rounded-full ${isArrived ? 'bg-emerald-400' : 'bg-emerald-400 animate-ping'}`} />
                  {isArrived ? 'BERTHED AT DESTINATION' : 'LIVE AIS TELEMETRY'}
                </span>
              </div>
            </div>
          </div>

          {/* ── Prominent Reached Destination Overlay Card on Map ── */}
          {isArrived && (
            <div className="absolute top-4 right-4 z-20 pointer-events-auto max-w-sm animate-in fade-in slide-in-from-top-2 duration-300">
              <div className="bg-[#070D1E]/95 backdrop-blur-xl border-2 border-emerald-500/80 rounded-2xl p-3.5 shadow-[0_10px_30px_rgba(0,0,0,0.8),0_0_25px_rgba(16,185,129,0.35)] space-y-2.5">
                <div className="flex items-center justify-between border-b border-emerald-500/30 pb-2">
                  <div className="flex items-center gap-2">
                    <span className="flex h-3 w-3 relative">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                      <span className="relative inline-flex rounded-full h-3 w-3 bg-emerald-500"></span>
                    </span>
                    <span className="font-black text-xs text-white uppercase tracking-wider">
                      REACHED DESTINATION
                    </span>
                  </div>
                  <span className="px-2 py-0.5 rounded bg-emerald-950 text-emerald-300 border border-emerald-500/50 text-[9px] font-extrabold flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3 text-emerald-400" /> VOYAGE COMPLETE
                  </span>
                </div>

                <div className="text-[11px] text-slate-300 space-y-1.5">
                  <div className="flex justify-between items-center">
                    <span className="text-slate-400">Vessel:</span>
                    <span className="text-white font-bold">{active.name} ({active.type || 'Container Ship'})</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-slate-400">Destination Port:</span>
                    <span className="text-emerald-400 font-extrabold">{active.destination} Terminal</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-slate-400">Total Passage:</span>
                    <span className="text-white font-mono font-bold">{totalDistanceNm} NM (100% Completed)</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-slate-400">Navigational Status:</span>
                    <span className="text-emerald-300 font-bold">Safely Moored / Berthed</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-slate-400">Engine Speed:</span>
                    <span className="text-emerald-400 font-bold">0.0 kn (Moored at Berth)</span>
                  </div>
                </div>

                <div className="pt-2 border-t border-[#1E293B] flex items-center gap-2">
                  <button
                    onClick={() => resetVesselVoyage(active.id)}
                    className="flex-1 py-1.5 px-2 rounded-lg bg-[#0B132B] hover:bg-[#1E293B] border border-cyan-500/40 text-[#00F0FF] text-[10px] font-bold flex items-center justify-center gap-1.5 transition-all shadow-sm"
                    title="Rewind vessel back to origin to restart tracking"
                  >
                    <RotateCcw className="w-3.5 h-3.5" /> REPLAY VOYAGE
                  </button>
                  <button
                    onClick={() => {
                      if (!isFollowing) setIsFollowing(true);
                    }}
                    className={`flex-1 py-1.5 px-2 rounded-lg border text-[10px] font-bold flex items-center justify-center gap-1.5 transition-all shadow-sm ${
                      isFollowing
                        ? 'bg-emerald-900 border-emerald-400 text-white'
                        : 'bg-emerald-950 hover:bg-emerald-900 border-emerald-500/60 text-emerald-300'
                    }`}
                  >
                    <Crosshair className="w-3.5 h-3.5" /> {isFollowing ? 'CAMERA LOCKED' : 'TRACK BERTH'}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ── Bottom Dedicated Ship Movement & Voyage Scrubber Console ── */}
          <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-30 w-[96%] max-w-4xl pointer-events-auto">
            <div
              className="bg-[#070D1E]/95 backdrop-blur-xl border border-cyan-500/30 rounded-2xl shadow-2xl p-3 font-mono text-slate-100 transition-all duration-300"
              style={{ boxShadow: '0 20px 50px rgba(0,0,0,0.8), 0 0 25px rgba(0,240,255,0.12)' }}
            >
              {/* Row 1: Scrubber Header & Quick Telemetry */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1E293B] pb-2 text-xs">
                <div className="flex items-center gap-2">
                  <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                    isArrived
                      ? 'bg-emerald-950 text-emerald-300 border border-emerald-500/60'
                      : 'bg-cyan-950 text-[#00F0FF] border border-cyan-500/40'
                  }`}>
                    {isArrived ? '✓ VOYAGE COMPLETED' : 'VOYAGE PROGRESSION'}
                  </span>
                  <span className="text-white font-bold">{active.origin}</span>
                  <span className="text-slate-500">➔</span>
                  <span className={isArrived ? "text-emerald-400 font-extrabold" : "text-[#00F0FF] font-bold"}>{active.destination}</span>
                </div>

                <div className="flex items-center gap-3 text-[11px]">
                  <span className="text-slate-400">
                    Sailed: <strong className="text-white">{sailedDistanceNm} NM</strong>
                  </span>
                  <span className="text-slate-500">•</span>
                  <span className="text-slate-400">
                    Remaining: <strong className={isArrived ? "text-emerald-400 font-bold" : "text-amber-400 font-bold"}>{remainingDistanceNm} NM</strong>
                  </span>
                  <span className="text-slate-500">•</span>
                  <span className={isArrived ? "text-emerald-400 font-black text-sm" : "text-[#00F0FF] font-extrabold text-sm"}>
                    {isArrived ? '100% (ARRIVED)' : `${progressPercent}%`}
                  </span>
                </div>

                <div className="flex items-center gap-1.5">
                  {isArrived ? (
                    <div className="px-2.5 py-0.5 rounded text-[9px] font-extrabold tracking-wider uppercase border bg-emerald-950 text-emerald-300 border-emerald-500/60 flex items-center gap-1">
                      <Anchor className="w-3 h-3 text-emerald-400" />
                      <span>SAFELY BERTHED</span>
                    </div>
                  ) : (
                    <button
                      onClick={() => toggleVesselAutoPilot(active.id)}
                      className={`px-2 py-0.5 rounded text-[9px] font-bold tracking-wider uppercase border transition-all flex items-center gap-1 ${
                        isManual
                          ? 'bg-amber-950 text-amber-300 border-amber-500/60 animate-pulse'
                          : 'bg-cyan-950 text-[#00F0FF] border-cyan-500/40'
                      }`}
                      title="Toggle Autopilot / Manual Helm"
                    >
                      <Compass className="w-3 h-3" />
                      <span>{isManual ? 'MANUAL HELM' : 'AUTOPILOT TSS'}</span>
                    </button>
                  )}

                  <button
                    onClick={() => setShowHelmConsole(!showHelmConsole)}
                    className="p-1 rounded bg-[#0B132B] hover:bg-[#1E293B] text-slate-300 border border-slate-700"
                    title={showHelmConsole ? 'Hide Manual Helm' : 'Show Manual Helm'}
                  >
                    <Gauge className="w-3.5 h-3.5 text-[#00F0FF]" />
                  </button>
                </div>
              </div>

              {/* Row 2: Interactive Route Scrubber Track */}
              <div className="py-2.5">
                <div className="relative flex items-center">
                  <input
                    type="range"
                    min="0"
                    max="100"
                    value={progressPercent}
                    onChange={(e) => scrubVesselProgress(active.id, parseFloat(e.target.value) / 100.0)}
                    className="w-full h-2.5 bg-[#0B132B] rounded-lg appearance-none cursor-pointer accent-[#00F0FF] border border-cyan-500/40 focus:outline-none"
                  />
                </div>
                <div className="flex justify-between text-[9px] font-mono mt-1">
                  <span className="text-slate-400">0% {active.origin} Departure</span>
                  <span className="text-slate-400">25% Malacca Exit</span>
                  <span className="text-slate-400">50% Mid-Passage</span>
                  <span className="text-slate-400">75% Coastal Approach</span>
                  <span className={isArrived ? "text-emerald-400 font-extrabold flex items-center gap-1 animate-pulse" : "text-slate-400"}>
                    {isArrived ? `✓ 100% ${active.destination} (REACHED DESTINATION)` : `100% ${active.destination} Arrival`}
                  </span>
                </div>
              </div>

              {/* Row 3: Playback Controls & Sim Speed */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#1E293B]">
                {/* Playback Controls */}
                <div className="flex items-center gap-1.5 bg-[#0B132B] p-1 rounded-xl border border-[#1E293B]">
                  <button
                    onClick={() => resetVesselVoyage(active.id)}
                    className="p-1.5 hover:bg-[#1E293B] rounded-lg text-slate-400 hover:text-white transition-colors"
                    title="Rewind to Voyage Origin"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => stepVesselTime(-5)}
                    className="px-2 py-1 hover:bg-[#1E293B] rounded-lg text-slate-300 hover:text-white text-[10px] font-bold flex items-center gap-1"
                    title="Step backward 5 mins"
                  >
                    <Rewind className="w-3 h-3" />
                    <span>-5m</span>
                  </button>
                  <button
                    onClick={toggleSimPause}
                    className={`px-3 py-1 rounded-lg text-xs font-black tracking-wider flex items-center gap-1.5 shadow-lg transition-all ${
                      isSimPaused
                        ? 'bg-amber-500 hover:bg-amber-400 text-black shadow-amber-500/30'
                        : 'bg-[#00F0FF] hover:bg-cyan-300 text-black shadow-[0_0_15px_rgba(0,240,255,0.4)]'
                    }`}
                  >
                    {isSimPaused ? (
                      <>
                        <Play className="w-3 h-3 fill-current" />
                        <span>RESUME</span>
                      </>
                    ) : (
                      <>
                        <Pause className="w-3 h-3 fill-current" />
                        <span>PAUSE</span>
                      </>
                    )}
                  </button>
                  <button
                    onClick={() => stepVesselTime(5)}
                    className="px-2 py-1 hover:bg-[#1E293B] rounded-lg text-slate-300 hover:text-white text-[10px] font-bold flex items-center gap-1"
                    title="Step forward 5 mins"
                  >
                    <span>+5m</span>
                    <FastForward className="w-3 h-3" />
                  </button>
                </div>

                {/* Speed Multipliers */}
                <div className="flex items-center gap-1 bg-[#0B132B] p-1 rounded-xl border border-[#1E293B]">
                  <span className="text-[10px] text-slate-400 px-1 font-bold">SPEED:</span>
                  {SPEED_OPTIONS.map((spd) => (
                    <button
                      key={spd}
                      onClick={() => setSimSpeed(spd)}
                      className={`px-2 py-0.5 rounded-lg text-[10px] font-bold transition-all ${
                        simSpeedMultiplier === spd
                          ? 'bg-[#00F0FF] text-black shadow-[0_0_8px_rgba(0,240,255,0.4)]'
                          : 'text-slate-400 hover:text-white hover:bg-[#1E293B]'
                      }`}
                    >
                      {spd}×
                    </button>
                  ))}
                </div>

                {/* Coordinates & Nav Status */}
                <div className="hidden lg:flex items-center gap-2 text-[10px] text-slate-400 bg-[#0B132B] px-3 py-1 rounded-xl border border-[#1E293B]">
                  <span className="text-white font-bold">{formatDMS(activeLat, true)}</span>
                  <span className="text-slate-600">|</span>
                  <span className="text-white font-bold">{formatDMS(activeLon, false)}</span>
                </div>
              </div>

              {/* Optional Manual Helm & Rudder Expansion */}
              {showHelmConsole && (
                <div className="mt-3 pt-2.5 border-t border-[#1E293B] bg-[#0B132B]/90 rounded-xl p-3 space-y-2">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-white font-bold flex items-center gap-1.5">
                      <Gauge className="w-3.5 h-3.5 text-[#00F0FF]" /> DIRECT RUDDER &amp; THROTTLE CONTROL
                    </span>
                    <span className="text-amber-400 text-[10px] font-bold">
                      {isManual ? 'MANUAL HELM OVERRIDE ENGAGED' : 'AUTOPILOT MAINTAINING TSS TRACK'}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <span className="text-slate-400 text-[10px]">Rudder Steering:</span>
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => steerVesselRudder(active.id, -10)}
                          className="flex-1 py-1 bg-[#070D1E] hover:bg-red-950/60 border border-red-500/40 rounded text-[9px] font-bold text-red-400 flex items-center justify-center gap-1"
                        >
                          <CornerUpLeft className="w-3 h-3" /> PORT -10°
                        </button>
                        <button
                          onClick={() => steerVesselRudder(active.id, 10)}
                          className="flex-1 py-1 bg-[#070D1E] hover:bg-emerald-950/60 border border-emerald-500/40 rounded text-[9px] font-bold text-emerald-400 flex items-center justify-center gap-1"
                        >
                          STBD +10° <CornerUpRight className="w-3 h-3" />
                        </button>
                      </div>
                    </div>

                    <div className="space-y-1">
                      <span className="text-slate-400 text-[10px]">Engine Throttle:</span>
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => setVesselThrottle(active.id, Math.max(0, speed - 2))}
                          className="flex-1 py-1 bg-[#070D1E] hover:bg-[#1E293B] border border-slate-700 rounded text-[9px] font-bold text-slate-300"
                        >
                          -2.0 kn
                        </button>
                        <span className="px-2 font-bold text-[#00F0FF] text-xs">{speed} kn</span>
                        <button
                          onClick={() => setVesselThrottle(active.id, Math.min(26, speed + 2))}
                          className="flex-1 py-1 bg-[#070D1E] hover:bg-[#1E293B] border border-slate-700 rounded text-[9px] font-bold text-slate-300"
                        >
                          +2.0 kn
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* ── Right Telemetry & Detailed Tracking Drawer ──────────────── */}
        <div
          className={`h-full bg-[#070D1E]/95 backdrop-blur-2xl border-l border-[#1E293B] flex flex-col z-20 transition-all duration-300 shrink-0 ${
            isDrawerOpen ? 'w-full sm:w-[440px]' : 'w-0 overflow-hidden border-none'
          }`}
        >
          {/* Drawer Header & Tabs */}
          <div className="p-3 border-b border-[#1E293B] bg-[#0B132B]/80 shrink-0">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <Ship className="w-4 h-4 text-[#00F0FF]" />
                <span className="text-white font-extrabold text-sm tracking-wide">{active.name}</span>
                <span className="px-1.5 py-0.2 rounded bg-cyan-950 border border-cyan-500/40 text-[#00F0FF] text-[9px] font-bold">
                  {active.type || 'Container'}
                </span>
              </div>
              <button
                onClick={() => setIsDrawerOpen(false)}
                className="p-1 rounded bg-[#070D1E] hover:bg-[#1E293B] text-slate-400 hover:text-white"
                title="Collapse Drawer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            {/* Tab Switcher */}
            <div className="grid grid-cols-2 gap-1 bg-[#070D1E] p-1 rounded-xl border border-[#1E293B]">
              <button
                onClick={() => setActiveTab('telemetry')}
                className={`py-1 text-[10px] font-bold rounded-lg transition-all ${
                  activeTab === 'telemetry'
                    ? 'bg-[#00F0FF] text-black shadow-md'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                TELEMETRY
              </button>
              <button
                onClick={() => setActiveTab('forecast')}
                className={`py-1 text-[10px] font-bold rounded-lg transition-all ${
                  activeTab === 'forecast'
                    ? 'bg-[#00F0FF] text-black shadow-md'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                ETA CHART
              </button>
            </div>
          </div>

          {/* Drawer Body (Scrollable) */}
          <div className="flex-1 overflow-y-auto p-4 space-y-4 text-xs font-mono">
            {/* ── TAB 1: TELEMETRY & WAYPOINTS ── */}
            {activeTab === 'telemetry' && (
              <div className="space-y-4">
                {/* 1. Vessel Primary Identity Specs */}
                <div className="bg-[#0B132B]/80 rounded-xl p-3 border border-[#1E293B] space-y-2">
                  <div className="flex items-center justify-between border-b border-[#1E293B] pb-1.5 text-[10px]">
                    <span className="font-extrabold text-white uppercase tracking-wider flex items-center gap-1.5">
                      <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" /> AIS REGISTRATION &amp; PARTICULARS
                    </span>
                    <span className="text-emerald-400 font-bold">VERIFIED IMO</span>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-[11px]">
                    <div>
                      <span className="text-slate-400 text-[10px]">MMSI:</span>
                      <p className="text-white font-bold">{active.mmsi || '248219000'}</p>
                    </div>
                    <div>
                      <span className="text-slate-400 text-[10px]">IMO Number:</span>
                      <p className="text-white font-bold">{active.imo || '9781234'}</p>
                    </div>
                    <div>
                      <span className="text-slate-400 text-[10px]">Dimensions (L × B):</span>
                      <p className="text-white font-bold">{active.length || 399}m × {active.width || 54}m</p>
                    </div>
                    <div>
                      <span className="text-slate-400 text-[10px]">Max Draught:</span>
                      <p className="text-white font-bold">14.8m</p>
                    </div>
                    <div>
                      <span className="text-slate-400 text-[10px]">Navigational Status:</span>
                      <p className={isArrived ? "text-emerald-400 font-bold" : "text-[#00F0FF] font-bold"}>
                        {isArrived ? `Moored / Berthed at ${active.destination}` : (active.navStatus || 'Underway using engine')}
                      </p>
                    </div>
                    <div>
                      <span className="text-slate-400 text-[10px]">Flag State:</span>
                      <p className="text-white font-bold">Malta (MLT)</p>
                    </div>
                  </div>
                </div>

                {/* 2. Real-Time Navigational Kinematics */}
                <div className="bg-[#0B132B]/80 rounded-xl p-3 border border-cyan-500/30 space-y-2.5">
                  <div className="flex items-center justify-between border-b border-[#1E293B] pb-1.5 text-[10px]">
                    <span className="font-extrabold text-white uppercase tracking-wider flex items-center gap-1.5">
                      <Compass className="w-3.5 h-3.5 text-[#00F0FF]" /> LIVE KINEMATICS VECTOR
                    </span>
                    <span className={isArrived ? "text-emerald-400 font-bold" : "text-[#00F0FF] font-bold"}>
                      {isArrived ? 'VESSEL SAFELY BERTHED' : 'HIGH-PRECISION SENSORS'}
                    </span>
                  </div>

                  <div className="space-y-1.5 text-[11px]">
                    <div className="flex justify-between items-center">
                      <span className="text-slate-400">Coordinates (DMS):</span>
                      <span className="text-white font-bold">
                        {formatDMS(activeLat, true)}, {formatDMS(activeLon, false)}
                      </span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-slate-400">Decimal Lat / Lon:</span>
                      <span className="text-slate-300 font-bold">{activeLat.toFixed(4)}°N, {activeLon.toFixed(4)}°E</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-slate-400">Speed Over Ground (SOG):</span>
                      <span className={isArrived ? "text-emerald-400 font-extrabold text-xs" : "text-[#38BDF8] font-extrabold text-xs"}>
                        {isArrived ? '0.0 kn (Moored)' : `${speed} kn`}
                      </span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-slate-400">Course Over Ground (COG):</span>
                      <span className="text-white font-bold">{heading}°</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-slate-400">True Heading:</span>
                      <span className="text-white font-bold">{heading}°</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-slate-400">Rate of Turn (ROT):</span>
                      <span className="text-emerald-400 font-bold">{isArrived ? '0.0°/min (Stationary)' : '0.0°/min (Steady)'}</span>
                    </div>
                  </div>
                </div>

                {/* 3. Waypoint Route Progression Stepper */}
                <div className="bg-[#0B132B]/80 rounded-xl p-3 border border-[#1E293B] space-y-2.5">
                  <div className="flex items-center justify-between border-b border-[#1E293B] pb-1.5 text-[10px]">
                    <span className="font-extrabold text-white uppercase tracking-wider flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-amber-400" /> CORRIDOR WAYPOINTS PROGRESSION
                    </span>
                    <span className={isArrived ? "text-emerald-400 font-bold" : "text-slate-400"}>
                      {waypoints.filter(w => w.status === 'PASSED' || w.status === 'REACHED').length}/{waypoints.length} {isArrived ? 'ALL REACHED' : 'PASSED'}
                    </span>
                  </div>

                  <div className="space-y-2 relative before:absolute before:left-2 before:top-2 before:bottom-2 before:w-0.5 before:bg-[#1E293B]">
                    {waypoints.map((wp, i) => (
                      <div key={i} className="relative flex items-start gap-3 pl-6">
                        {/* Dot indicator */}
                        <span
                          className={`absolute left-0.5 top-1.5 w-3 h-3 rounded-full border-2 ${
                            wp.status === 'REACHED'
                              ? 'bg-emerald-400 border-white shadow-[0_0_8px_#10B981]'
                              : wp.status === 'PASSED'
                              ? 'bg-emerald-500 border-emerald-400'
                              : wp.status === 'CURRENT'
                              ? 'bg-[#00F0FF] border-white animate-ping'
                              : 'bg-[#0B132B] border-slate-600'
                          }`}
                        />
                        <div className="flex-1 bg-[#070D1E] p-2 rounded-lg border border-[#1E293B] space-y-0.5">
                          <div className="flex items-center justify-between text-[10px]">
                            <span className="font-bold text-white">{wp.name}</span>
                            <span className={`px-1.5 py-0.2 rounded font-extrabold text-[8px] ${
                              wp.status === 'REACHED'
                                ? 'bg-emerald-950 text-emerald-300 border border-emerald-400 shadow-[0_0_8px_rgba(16,185,129,0.5)]'
                                : wp.status === 'PASSED'
                                ? 'bg-emerald-950 text-emerald-400 border border-emerald-500/40'
                                : wp.status === 'CURRENT'
                                ? 'bg-cyan-950 text-[#00F0FF] border border-cyan-500/50'
                                : 'bg-slate-900 text-slate-400'
                            }`}>
                              {wp.status === 'REACHED' ? '✓ REACHED' : wp.status}
                            </span>
                          </div>
                          <div className="flex justify-between text-[9px] text-slate-400">
                            <span>{wp.status === 'REACHED' ? 'At Terminal' : `${wp.remainingNm} NM away`}</span>
                            <span className={wp.status === 'REACHED' ? 'text-emerald-400 font-extrabold' : 'text-[#38BDF8] font-bold'}>{wp.etaText}</span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* 4. Destination Port Readiness */}
                {destinationPort && (
                  <div className="bg-[#0B132B]/80 rounded-xl p-3 border border-[#1E293B] space-y-2">
                    <div className="flex items-center justify-between border-b border-[#1E293B] pb-1.5 text-[10px]">
                      <span className="font-extrabold text-white uppercase tracking-wider flex items-center gap-1.5">
                        <Anchor className="w-3.5 h-3.5 text-[#00F0FF]" /> DESTINATION PORT READINESS
                      </span>
                      <span className={`font-bold ${isArrived ? 'text-emerald-400' : (destinationPort.status === 'CONGESTED' ? 'text-red-400' : 'text-emerald-400')}`}>
                        {isArrived ? 'VESSEL SAFELY DOCKED AT BERTH' : destinationPort.status}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-[11px]">
                      <div>
                        <span className="text-slate-400 text-[10px]">Port / Code:</span>
                        <p className="text-white font-bold">{destinationPort.name} ({destinationPort.code})</p>
                      </div>
                      <div>
                        <span className="text-slate-400 text-[10px]">Congestion Index:</span>
                        <p className="text-amber-400 font-bold">{destinationPort.congestionScore}/100</p>
                      </div>
                      <div>
                        <span className="text-slate-400 text-[10px]">Anchorage Queue:</span>
                        <p className="text-white font-bold">{isArrived ? 'Cleared (Berthed)' : `${destinationPort.queue} Vessels`}</p>
                      </div>
                      <div>
                        <span className="text-slate-400 text-[10px]">Average Wait Time:</span>
                        <p className="text-[#38BDF8] font-bold">{isArrived ? '0.0 hrs (Moored)' : `${destinationPort.waitHours} hrs`}</p>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* ── TAB 2: ETA FORECAST & CONFIDENCE ── */}
            {activeTab === 'forecast' && (
              <div className="space-y-4">
                {/* Primary ETA KPI Box */}
                <div className="bg-[#0B132B]/80 rounded-xl p-3 border border-cyan-500/40 space-y-2">
                  <div className="flex justify-between items-center border-b border-[#1E293B] pb-1.5">
                    <span className="text-[10px] font-bold text-white uppercase tracking-wider">
                      ETA FORECAST METRICS
                    </span>
                    <span className="px-2 py-0.5 rounded bg-cyan-950 border border-cyan-500/50 text-[#00F0FF] text-[9px] font-bold">
                      {etaPrediction?.model || resolvedEtaModelStatus.algorithm}
                    </span>
                  </div>

                  <div className="space-y-2 text-[11px]">
                    <div className="flex justify-between items-center">
                      <span className="text-slate-400">Route-adjusted ETA:</span>
                      <span className={isArrived ? "text-emerald-400 font-extrabold text-xs" : "text-[#00F0FF] font-extrabold text-xs"}>
                        {isArrived ? `Arrived at ${active.destination} (Completed)` : (routeAdjustedEta ? routeAdjustedEta.toLocaleString() : 'ETA unavailable')}
                      </span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-slate-400">Model full-voyage transit:</span>
                      <span className="text-slate-200 font-semibold">{etaPrediction?.predicted_transit_hours !== undefined ? `${Number(etaPrediction.predicted_transit_hours).toFixed(1)} hours` : etaApiState.error || 'Calculating'}</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-slate-400">Contractual Schedule ETA:</span>
                      <span className="text-slate-300 font-semibold">{isArrived ? 'Completed on Schedule' : (active.etaReference || '2026-09-04 06:00 UTC')}</span>
                    </div>
                    <div className="flex justify-between items-center pt-1 border-t border-[#1E293B]">
                      <span className="text-slate-400">ETA Deviation:</span>
                      <span className={`px-2 py-0.5 rounded font-bold text-xs ${
                        isArrived
                          ? 'bg-emerald-950 text-emerald-400 border border-emerald-500/50'
                          : 'bg-amber-950 text-amber-400 border border-amber-500/50'
                      }`}>
                        {isArrived ? 'Arrived on Schedule' : (active.etaDeviation || '+2h 30m Late')}
                      </span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-slate-400">95% Uncertainty Interval:</span>
                      <span className="text-white font-bold">{isArrived ? '0m (Voyage Completed)' : (etaPrediction?.confidence_note || 'No calibrated per-voyage uncertainty')}</span>
                    </div>
                  </div>
                </div>

                {/* Interactive ECharts Trajectory Evolution */}
                <div className="bg-[#0B132B]/80 rounded-xl p-3 border border-[#1E293B] space-y-2">
                  <div className="flex justify-between items-center border-b border-[#1E293B] pb-1">
                    <span className="text-[10px] font-bold text-white uppercase tracking-wider flex items-center gap-1.5">
                      <TrendingUp className="w-3.5 h-3.5 text-[#00F0FF]" /> ETA DYNAMIC EVOLUTION
                    </span>
                    <span className="text-[9px] text-amber-300">STATIC EXAMPLE • no calibrated confidence available</span>
                  </div>

                  <div className="h-56 w-full">
                    <ReactECharts
                      option={etaChartOption}
                      style={{ height: '100%', width: '100%' }}
                      opts={{ renderer: 'canvas' }}
                    />
                  </div>
                  <p className="text-[8px] text-slate-500">
                    STATIC EXAMPLE overlay only. The deployed artifact has no calibrated per-voyage Bayesian uncertainty interval.
                  </p>
                </div>

                {/* Model Accuracy Specs */}
                <div className="bg-[#0B132B]/80 rounded-xl p-3 border border-[#1E293B] space-y-2 text-[11px]">
                  <span className="text-[10px] font-bold text-white uppercase tracking-wider">PREDICTIVE ML MODEL SPECIFICATIONS · GLOBAL HELD-OUT METRICS</span>
                  <div className="space-y-1 text-slate-300">
                    <div className="flex justify-between">
                      <span className="text-slate-400">Architecture:</span>
                      <span className="font-bold">{etaModelStatus?.algorithm || etaPrediction?.model || resolvedEtaModelStatus.algorithm}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">Mean Absolute Error (MAE):</span>
                      <span className="text-emerald-400 font-bold">{etaMetrics.mae_hours !== undefined ? `${etaMetrics.mae_hours.toFixed(2)} hours` : 'Unavailable'}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">Root Mean Squared Error:</span>
                      <span className="text-amber-300 font-bold">{etaMetrics.rmse_hours !== undefined ? `${etaMetrics.rmse_hours.toFixed(2)} hours` : 'Unavailable'}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">R² Score:</span>
                      <span className="text-[#00F0FF] font-bold">{etaMetrics.r2 !== undefined ? etaMetrics.r2.toFixed(3) : 'Unavailable'}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">Within ±2 hours:</span>
                      <span className="text-[#00F0FF] font-bold">{etaMetrics.within_2_hours_rate !== undefined ? `${(etaMetrics.within_2_hours_rate * 100).toFixed(1)}%` : 'Unavailable'}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">Held-out Test Rows:</span>
                      <span className="text-white font-bold">{etaMetrics.test_rows ?? 'Unavailable'}</span>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* ── TAB 3: SHAP EXPLAINABILITY & WEATHER ── */}
            {activeTab === 'shap' && (
              <div className="space-y-4">
                {/* SHAP Attributions */}
                <div className="bg-[#0B132B]/80 rounded-xl p-3 border border-[#1E293B] space-y-3">
                  <div className="border-b border-[#1E293B] pb-1.5 flex justify-between items-center">
                    <span className="text-[10px] font-bold text-white uppercase tracking-wider flex items-center gap-1.5">
                      <BarChart2 className="w-3.5 h-3.5 text-[#38BDF8]" /> FEATURE ATTRIBUTION
                    </span>
                    <span className="text-[9px] text-[#00F0FF] font-mono">Attribution Engine</span>
                  </div>

                  <div className="space-y-2.5">
                    {shapFactors.length === 0 && (
                      <p className="text-[10px] text-amber-300">Unavailable: no SHAP/feature-attribution artifact was exported for this model.</p>
                    )}
                    {shapFactors.map((item) => (
                      <div key={item.factor} className="space-y-1">
                        <div className="flex justify-between items-center text-[10px]">
                          <span className="text-slate-300 font-bold">{item.factor}</span>
                          <span className={item.type === 'delay' ? 'text-[#EF4444] font-extrabold' : 'text-emerald-400 font-extrabold'}>
                            {item.impact}
                          </span>
                        </div>
                        <div className="w-full bg-[#070D1E] h-1.5 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full ${item.type === 'delay' ? 'bg-[#EF4444]' : 'bg-emerald-400'}`}
                            style={{ width: item.width }}
                          />
                        </div>
                        <p className="text-[8px] text-slate-500">{item.desc}</p>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Meteorological Telemetry at Ship Coordinates */}
                <div className="bg-[#0B132B]/80 rounded-xl p-3 border border-[#1E293B] space-y-2">
                  <div className="border-b border-[#1E293B] pb-1.5 flex justify-between items-center">
                    <span className="text-[10px] font-bold text-white uppercase tracking-wider flex items-center gap-1.5">
                      <Wind className="w-3.5 h-3.5 text-[#00F0FF]" /> ROUTE METEOROLOGICAL TELEMETRY
                    </span>
                    <span className="text-[8px] text-emerald-400">LIVE METOC</span>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-[11px]">
                    <div>
                      <span className="text-slate-400 text-[10px]">Wind Velocity:</span>
                      <p className="text-white font-bold">{weather.windKnots || 28} kn (Force 6)</p>
                    </div>
                    <div>
                      <span className="text-slate-400 text-[10px]">Wave Swell Height:</span>
                      <p className="text-amber-400 font-bold">{weather.wavesM || 4.2}m Moderate-Rough</p>
                    </div>
                    <div>
                      <span className="text-slate-400 text-[10px]">Barometric Pressure:</span>
                      <p className="text-white font-bold">{weather.pressureHpa || 988} hPa</p>
                    </div>
                    <div>
                      <span className="text-slate-400 text-[10px]">Optical Visibility:</span>
                      <p className="text-emerald-400 font-bold">{weather.visibilityNm || 8.5} NM</p>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* ── TAB 4: FLEET TRACKING SWITCHER ── */}
            {activeTab === 'fleet' && (
              <div className="space-y-3">
                {/* Search & Filter Inputs */}
                <div className="space-y-2">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-slate-400" />
                    <input
                      type="text"
                      placeholder="Search ship name, MMSI, port..."
                      value={fleetSearch}
                      onChange={(e) => setFleetSearch(e.target.value)}
                      className="w-full bg-[#0B132B] border border-[#1E293B] rounded-lg pl-8 pr-3 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-[#00F0FF]"
                    />
                  </div>

                  <div className="flex gap-1">
                    {['ALL', 'TRANSIT', 'PORT'].map((flt) => (
                      <button
                        key={flt}
                        onClick={() => setFleetFilter(flt)}
                        className={`flex-1 py-1 text-[9px] font-bold rounded border transition-colors ${
                          fleetFilter === flt
                            ? 'bg-[#00F0FF] text-black border-cyan-400'
                            : 'bg-[#0B132B] text-slate-400 border-[#1E293B] hover:text-white'
                        }`}
                      >
                        {flt === 'ALL' ? 'ALL FLEET' : flt === 'TRANSIT' ? 'OCEAN TRANSIT' : 'PORT & ANCHOR'}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Fleet Vessel Cards */}
                <div className="space-y-2">
                  {filteredFleet.map((v) => {
                    const isSelected = v.id === active.id;
                    const vArrived = !!v.isArrived || (v.progressRatio !== undefined && v.progressRatio >= 0.995);
                    const vProgress = vArrived ? 100 : Math.round((v.progressRatio || 0.45) * 100);
                    return (
                      <div
                        key={v.id}
                        onClick={() => setSelectedVesselId(v.id)}
                        className={`p-2.5 rounded-xl border cursor-pointer transition-all ${
                          isSelected
                            ? 'bg-cyan-950/60 border-[#00F0FF] shadow-[0_0_15px_rgba(0,240,255,0.2)]'
                            : 'bg-[#0B132B]/80 border-[#1E293B] hover:border-slate-700'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <span className={`w-2 h-2 rounded-full ${vArrived ? 'bg-emerald-400' : v.isAnchored ? 'bg-amber-400' : 'bg-cyan-400'}`} />
                            <span className="font-extrabold text-white text-xs">{v.name}</span>
                          </div>
                          <span className={`text-[8px] font-bold px-1.5 py-0.2 rounded ${
                            vArrived ? 'bg-emerald-950 text-emerald-300 border border-emerald-500/50' :
                            v.riskStatus === 'CRITICAL' ? 'bg-red-950 text-red-400 border border-red-500/40' :
                            v.riskStatus === 'HIGH' ? 'bg-amber-950 text-amber-400 border border-amber-500/40' :
                            'bg-cyan-950 text-[#00F0FF] border border-cyan-500/40'
                          }`}>
                            {vArrived ? 'REACHED' : (v.riskStatus || 'LOW RISK')}
                          </span>
                        </div>

                        <div className="flex items-center justify-between text-[10px] text-slate-400 mt-1.5">
                          <span>{v.origin} ➔ {v.destination}</span>
                          <span className={vArrived ? "text-emerald-400 font-bold" : "text-white font-bold"}>
                            {vArrived ? '0.0 kn (Moored)' : `${v.speed || 0} kn`}
                          </span>
                        </div>

                        {/* Mini progress track */}
                        <div className="w-full bg-[#070D1E] h-1.5 rounded-full mt-2 overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all duration-300 ${vArrived ? 'bg-emerald-400' : 'bg-[#00F0FF]'}`}
                            style={{ width: `${vProgress}%` }}
                          />
                        </div>

                        <div className="flex justify-between text-[9px] text-slate-400 mt-1">
                          <span className={vArrived ? "text-emerald-400 font-bold" : ""}>
                            {vArrived ? `Arrived at ${v.destination}` : `ETA: ${v.etaPredicted ? v.etaPredicted.substring(5, 16) : 'Sep 04'}`}
                          </span>
                          <span>{vArrived ? '0 NM remaining' : `${v.remainingDistanceNm || 800} NM to go`}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
