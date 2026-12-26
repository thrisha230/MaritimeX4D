import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle, CheckCircle2, ChevronDown, ChevronLeft, ChevronRight,
  CloudRain, Eye, Fuel, Gauge, Layers, Pause, Play, RotateCcw,
  ShieldAlert, ShieldCheck, Sparkles, Wind, Waves,
} from 'lucide-react';
import RealMaritimeMap from '../components/RealMaritimeMap';
import MaritimePageLayout from '../components/shared/MaritimePageLayout';
import VesselTrackingPanel from '../components/shared/VesselTrackingPanel';
import KpiStrip from '../components/shared/KpiStrip';
import WeatherAnalyticsDrawer from '../components/weather/WeatherAnalyticsDrawer';
import { useMaritime } from '../../context/MaritimeContext';
import {
  buildHazardAvoidanceRoute,
  calculateBearingDeg,
  computeCorridorDistanceNm,
  haversineDistanceKm,
  routeAheadFromPosition,
  routeDistanceFromPointNm,
} from '../../utils/maritimeGeo';

const BASE_WEATHER = Object.freeze({ wind: 28.4, wave: 4.5, visibility: 6, delay: 42 });
const WEATHER_HAZARD = Object.freeze({ center: [88, 8.5], radiusNm: 140, clearanceNm: 260 });
const EXCLUDED_WEATHER_VESSEL_IDS = new Set(['VESSEL-002', 'VESSEL-004']);

const ROUTE_PROFILES = Object.freeze({
  CURRENT: {
    label: 'Current Route', shortLabel: 'Direct Corridor', routeId: 'ROUTE_A',
    windFactor: 1, waveFactor: 1, visibilityGain: 0, delay: 42, fuel: 0,
  },
  AVOIDANCE: {
    label: 'Weather Avoidance Route B', shortLabel: 'Avoidance B', routeId: 'ROUTE_C',
    windFactor: 0.55, waveFactor: 0.47, visibilityGain: 3.1, delay: 12, fuel: 3.4,
  },
  FUEL: {
    label: 'Fuel Efficient Alternative', shortLabel: 'Fuel Alternative', routeId: 'ROUTE_B',
    windFactor: 0.68, waveFactor: 0.62, visibilityGain: 2.2, delay: 19, fuel: -2.1,
  },
});

const PRIORITY_FACTORS = Object.freeze({
  SAFETY: { exposure: 0.9, delay: 0, fuel: 1.2 },
  DELAY: { exposure: 1.08, delay: -4, fuel: 1.6 },
  FUEL: { exposure: 1.04, delay: 3, fuel: -1.8 },
  BALANCED: { exposure: 1, delay: 0, fuel: 0 },
});

const normalizeVesselId = id => String(id || '').replace('VESSEL-', 'V');

const normalizeStatus = status => {
  const value = String(status || '').toUpperCase();
  if (value.includes('UNDERWAY')) return 'UNDERWAY';
  if (value.includes('ANCHOR')) return 'ANCHORED';
  if (value.includes('APPROACH')) return 'APPROACHING';
  return 'BERTHED';
};

const pointAlongRoute = (coordinates, progress) => {
  if (!coordinates?.length) return { position: [88, 8.5], heading: 0 };
  if (coordinates.length === 1) return { position: coordinates[0], heading: 0 };

  const lengths = coordinates.slice(1).map((point, index) => (
    haversineDistanceKm(coordinates[index][1], coordinates[index][0], point[1], point[0])
  ));
  const total = lengths.reduce((sum, length) => sum + length, 0) || 1;
  const target = Math.max(0, Math.min(1, progress)) * total;
  let covered = 0;

  for (let index = 0; index < lengths.length; index += 1) {
    if (covered + lengths[index] >= target || index === lengths.length - 1) {
      const start = coordinates[index];
      const end = coordinates[index + 1];
      const fraction = Math.max(0, Math.min(1, (target - covered) / (lengths[index] || 1)));
      return {
        position: [
          start[0] + (end[0] - start[0]) * fraction,
          start[1] + (end[1] - start[1]) * fraction,
        ],
        heading: calculateBearingDeg(start[1], start[0], end[1], end[0]),
      };
    }
    covered += lengths[index];
  }

  return { position: coordinates.at(-1), heading: 0 };
};

const metricArrow = (current, simulated, suffix = '') => `${current}${suffix} → ${simulated}${suffix}`;

const routeRiskFromClearance = clearanceNm => (
  clearanceNm <= WEATHER_HAZARD.radiusNm
    ? 'HIGH'
    : clearanceNm <= WEATHER_HAZARD.clearanceNm
      ? 'MODERATE'
      : 'LOW'
);

const weatherForRouteRisk = risk => {
  if (risk === 'HIGH') return BASE_WEATHER;
  if (risk === 'MODERATE') return { wind: 22.1, wave: 3.2, visibility: 8.2, delay: 24 };
  return { wind: 15.6, wave: 1.8, visibility: 10.5, delay: 8 };
};

const routeForVessel = (vessel, routeId, fallback = []) => {
  const current = [Number(vessel?.lon), Number(vessel?.lat)];
  const alternative = vessel?.routeAlternatives?.find(route => route.id === routeId);
  const source = alternative?.coords?.length ? alternative.coords : fallback;
  const destination = Array.isArray(vessel?.destCoords)
    ? vessel.destCoords.map(Number)
    : source?.at(-1) || current;
  return {
    ...(alternative || {}),
    id: routeId,
    coords: routeAheadFromPosition(source, current, destination),
  };
};

const sourceRouteForVessel = vessel => (
  vessel?.plannedRoute?.length > 1
    ? vessel.plannedRoute
    : vessel?.predictedRoute?.length > 1
      ? vessel.predictedRoute
      : []
);

const hasUsableWeatherRoute = vessel => {
  const latitude = Number(vessel?.lat);
  const longitude = Number(vessel?.lon);
  const route = sourceRouteForVessel(vessel);
  return !vessel?.isPortVessel
    && !vessel?.isAnchored
    && Number.isFinite(latitude)
    && Number.isFinite(longitude)
    && route.length > 1
    && computeCorridorDistanceNm(route) > 10;
};

const currentWeatherRouteForVessel = vessel => routeForVessel(
  vessel,
  'ROUTE_A',
  sourceRouteForVessel(vessel),
);

export default function WeatherRisk() {
  const {
    vessels,
    selectedVessel,
    setSelectedVesselId: setSharedSelectedVesselId,
    mapLayers,
    toggleMapLayer,
  } = useMaritime();
  const [selectedVesselId, setSelectedVesselId] = useState(() => normalizeVesselId(selectedVessel?.id || 'V001'));
  const [secondsAgo, setSecondsAgo] = useState(3);
  const [simulationActive, setSimulationActive] = useState(false);
  const [simulationPlaying, setSimulationPlaying] = useState(false);
  const [simulationRoute, setSimulationRoute] = useState('AVOIDANCE');
  const [simulatedSpeed, setSimulatedSpeed] = useState(15.4);
  const [forecastHour, setForecastHour] = useState(0);
  const [playbackSpeed, setPlaybackSpeed] = useState(1);
  const [priority, setPriority] = useState('SAFETY');
  const [mapOptionsOpen, setMapOptionsOpen] = useState(false);
  const [alternativesOpen, setAlternativesOpen] = useState(false);
  const [showCurrentRoute, setShowCurrentRoute] = useState(true);
  const [showAvoidanceRoute, setShowAvoidanceRoute] = useState(true);
  const [showFuelRoute, setShowFuelRoute] = useState(false);
  const [approved, setApproved] = useState(false);
  const [advancedTab, setAdvancedTab] = useState('ROUTE_ANALYSIS');

  const customCenter = WEATHER_HAZARD.center;
  const customZoom = 5.4;
  const [customPitch] = useState(45);
  const [customBearing] = useState(15);
  const [cameraTrigger, setCameraTrigger] = useState(0);

  useEffect(() => {
    const ticker = setInterval(() => setSecondsAgo(value => value >= 12 ? 1 : value + 1), 1000);
    return () => clearInterval(ticker);
  }, []);

  useEffect(() => {
    if (!simulationActive || !simulationPlaying) return undefined;
    const ticker = setInterval(() => {
      setForecastHour(hour => {
        const next = Math.min(48, hour + playbackSpeed);
        if (next >= 48) setSimulationPlaying(false);
        return next;
      });
    }, 800);
    return () => clearInterval(ticker);
  }, [playbackSpeed, simulationActive, simulationPlaying]);

  const weatherVessels = useMemo(
    () => vessels.filter(vessel => (
      !EXCLUDED_WEATHER_VESSEL_IDS.has(vessel.id) && hasUsableWeatherRoute(vessel)
    )),
    [vessels],
  );

  const weatherFleet = useMemo(() => weatherVessels
    .map((vessel, index) => {
      const route = currentWeatherRouteForVessel(vessel);
      const weatherRisk = routeRiskFromClearance(
        routeDistanceFromPointNm(route.coords, WEATHER_HAZARD.center),
      );
      return {
      id: normalizeVesselId(vessel.id),
      name: vessel.name,
      flag: '🚢',
      type: vessel.type,
      imo: vessel.imo,
      mmsi: vessel.mmsi,
      callSign: vessel.callSign || vessel.callsign || 'N/A',
      lat: Number(vessel.lat),
      lon: Number(vessel.lon),
      speed: Number(vessel.speed || 0),
      course: Number(vessel.course || 0),
      heading: Number(vessel.heading ?? vessel.course ?? 0),
      origin: vessel.origin,
      destination: vessel.destination,
      status: normalizeStatus(vessel.navStatus),
      eta: vessel.etaPredicted || '--',
      riskLevel: weatherRisk === 'MODERATE' ? 'MEDIUM' : weatherRisk,
      color: vessel.color,
      length: vessel.length,
      beam: vessel.width,
      draught: vessel.draught,
      gt: vessel.grossTonnage,
      aisAge: (secondsAgo + index) % 12,
      };
    }), [secondsAgo, weatherVessels]);

  const activeVessel = useMemo(() => weatherVessels.find(
    vessel => normalizeVesselId(vessel.id) === selectedVesselId,
  ) || weatherVessels[0], [selectedVesselId, weatherVessels]);

  useEffect(() => {
    if (!weatherVessels.length) return;
    const selectedIsAvailable = weatherVessels.some(
      vessel => normalizeVesselId(vessel.id) === selectedVesselId,
    );
    if (selectedIsAvailable) return;
    const fallbackVessel = weatherVessels[0];
    setSelectedVesselId(normalizeVesselId(fallbackVessel.id));
    setSharedSelectedVesselId(fallbackVessel.id);
  }, [selectedVesselId, setSharedSelectedVesselId, weatherVessels]);

  useEffect(() => {
    if (activeVessel?.speed) setSimulatedSpeed(Number(activeVessel.speed));
  }, [activeVessel?.id]);

  const routes = useMemo(() => {
    const current = currentWeatherRouteForVessel(activeVessel);
    const destination = Array.isArray(activeVessel?.destCoords)
      ? activeVessel.destCoords.map(Number)
      : current.coords.at(-1);
    const configuredAvoidance = routeForVessel(activeVessel, 'ROUTE_C', current.coords);
    const configuredClearance = routeDistanceFromPointNm(configuredAvoidance.coords, WEATHER_HAZARD.center);
    const avoidance = {
      ...configuredAvoidance,
      coords: configuredClearance >= WEATHER_HAZARD.clearanceNm
        ? configuredAvoidance.coords
        : buildHazardAvoidanceRoute(
          [Number(activeVessel?.lon), Number(activeVessel?.lat)],
          destination,
          WEATHER_HAZARD.center,
          WEATHER_HAZARD.clearanceNm + 25,
        ),
    };
    const fuel = routeForVessel(
      activeVessel,
      'ROUTE_B',
      activeVessel?.predictedRoute?.length ? activeVessel.predictedRoute : current.coords,
    );
    return { CURRENT: current, AVOIDANCE: avoidance, FUEL: fuel };
  }, [activeVessel]);

  const routeClearances = useMemo(() => Object.fromEntries(
    Object.entries(routes).map(([key, route]) => [
      key,
      routeDistanceFromPointNm(route?.coords, WEATHER_HAZARD.center),
    ]),
  ), [routes]);
  const currentRouteRisk = routeRiskFromClearance(routeClearances.CURRENT);
  const currentWeather = weatherForRouteRisk(currentRouteRisk);

  const simulationResult = useMemo(() => {
    const profile = ROUTE_PROFILES[simulationRoute];
    const priorityFactor = PRIORITY_FACTORS[priority];
    const forecastFactor = 1 + Math.sin((forecastHour / 48) * Math.PI) * 0.08;
    const liveSpeed = Number(activeVessel?.speed || 15.4);
    const speedDelay = Math.max(-5, Math.min(12, (liveSpeed - simulatedSpeed) * 2.2));
    const wind = currentWeather.wind * profile.windFactor * priorityFactor.exposure * forecastFactor;
    const wave = currentWeather.wave * profile.waveFactor * priorityFactor.exposure * forecastFactor;
    const visibility = Math.max(2, Math.min(12, currentWeather.visibility + profile.visibilityGain - (forecastFactor - 1) * 7));
    const routeDelayChange = profile.delay - BASE_WEATHER.delay;
    const delay = Math.max(4, Math.round(currentWeather.delay + routeDelayChange + priorityFactor.delay + speedDelay + forecastHour * 0.035));
    const speedFuel = (Math.pow(simulatedSpeed / Math.max(1, liveSpeed), 3) - 1) * 8;
    const fuel = profile.fuel + priorityFactor.fuel + speedFuel;
    const exposureRisk = routeRiskFromClearance(routeClearances[simulationRoute]);
    const conditionsRisk = wave <= 2.6 && wind <= 20 ? 'LOW' : wave <= 3.5 && wind <= 25 ? 'MODERATE' : 'HIGH';
    const riskRank = { LOW: 0, MODERATE: 1, HIGH: 2 };
    const risk = riskRank[exposureRisk] >= riskRank[conditionsRisk] ? exposureRisk : conditionsRisk;
    return { wind, wave, visibility, delay, fuel, risk };
  }, [activeVessel?.speed, currentWeather, forecastHour, priority, routeClearances, simulatedSpeed, simulationRoute]);

  const selectedRoute = routes[simulationRoute] || routes.AVOIDANCE;
  const routeCoordinates = selectedRoute?.coords || activeVessel?.predictedRoute || [];
  const liveSpeed = Number(activeVessel?.speed || 15.4);
  const voyageHours = Math.max(1, computeCorridorDistanceNm(routeCoordinates) / Math.max(1, simulatedSpeed));
  const simulationProgress = Math.min(1, forecastHour / voyageHours);
  const simulatedVessel = useMemo(
    () => pointAlongRoute(routeCoordinates, simulationProgress),
    [routeCoordinates, simulationProgress],
  );

  const activeRoutesOverlay = useMemo(() => ({
    riskSegments: currentRouteRisk !== 'LOW' && routes.CURRENT?.coords?.length > 1 ? [{
      id: 'WEATHER_EXPOSURE',
      name: `Forecast ${currentRouteRisk.toLowerCase()} weather-exposure corridor`,
      coordinates: routes.CURRENT.coords,
    }] : [],
    routes: [
      showCurrentRoute && routes.CURRENT ? { id: 'ROUTE_A', name: 'Direct Corridor', coordinates: routes.CURRENT.coords, weatherRisk: currentRouteRisk } : null,
      showAvoidanceRoute && routes.AVOIDANCE ? { id: 'ROUTE_C', name: 'Weather Avoidance B', coordinates: routes.AVOIDANCE.coords, weatherRisk: routeRiskFromClearance(routeClearances.AVOIDANCE) } : null,
      showFuelRoute && routes.FUEL ? { id: 'ROUTE_B', name: 'Fuel Efficient Alternative', coordinates: routes.FUEL.coords, weatherRisk: routeRiskFromClearance(routeClearances.FUEL) } : null,
    ].filter(Boolean),
  }), [currentRouteRisk, routeClearances, routes, showAvoidanceRoute, showCurrentRoute, showFuelRoute]);

  const routeSimulation = useMemo(() => ({
    active: simulationActive,
    position: simulatedVessel.position,
    heading: simulatedVessel.heading,
    speedKnots: simulatedSpeed,
    progress: simulationProgress,
    routeName: ROUTE_PROFILES[simulationRoute].label,
    routeCoordinates,
  }), [routeCoordinates, simulatedSpeed, simulatedVessel, simulationActive, simulationProgress, simulationRoute]);

  const kpis = useMemo(() => {
    const simulated = simulationActive;
    return [
      {
        label: 'SUSTAINED WIND SPEED',
        value: simulated ? metricArrow(currentWeather.wind.toFixed(1), simulationResult.wind.toFixed(1), ' kn') : `${currentWeather.wind.toFixed(1)} kn`,
        sub: simulated ? `FORECAST +${forecastHour}H` : `${currentRouteRisk} ROUTE EXPOSURE`,
        color: 'text-amber-300', icon: <Wind className="h-4 w-4 text-amber-300" />, border: 'border-amber-500/30',
      },
      {
        label: 'SIGNIFICANT WAVE HEIGHT',
        value: simulated ? metricArrow(currentWeather.wave.toFixed(1), simulationResult.wave.toFixed(1), ' m') : `${currentWeather.wave.toFixed(1)} m`,
        sub: simulated ? 'CURRENT → SIMULATED' : `${currentRouteRisk} WAVE EXPOSURE`,
        color: 'text-cyan-300', icon: <Waves className="h-4 w-4 text-cyan-300" />, border: 'border-cyan-500/30',
      },
      {
        label: 'HORIZONTAL VISIBILITY',
        value: simulated ? metricArrow(currentWeather.visibility.toFixed(1), simulationResult.visibility.toFixed(1), ' NM') : `${currentWeather.visibility.toFixed(1)} NM`,
        sub: simulated ? 'CURRENT → SIMULATED' : 'ROUTE-BASED VISIBILITY',
        color: 'text-slate-200', icon: <Eye className="h-4 w-4 text-slate-300" />,
      },
      {
        label: 'WEATHER RISK LEVEL',
        value: simulated ? `${currentRouteRisk} → ${simulationResult.risk}` : currentRouteRisk,
        sub: simulated ? 'SIMULATED ESTIMATE' : 'FORECAST EXPOSURE',
        color: simulated && simulationResult.risk === 'LOW' ? 'text-emerald-300' : 'text-red-400',
        icon: <ShieldAlert className="h-4 w-4 text-red-400" />, border: 'border-red-500/30',
      },
      {
        label: 'PREDICTED ETA DELAY',
        value: simulated ? `+${currentWeather.delay} → +${simulationResult.delay} min` : `+${currentWeather.delay} min`,
        sub: simulated ? 'CURRENT → SIMULATED' : 'WEATHER-INDUCED SPEED LOSS',
        color: simulated ? 'text-emerald-300' : 'text-red-400', icon: <Gauge className="h-4 w-4 text-red-400" />,
      },
      {
        label: 'ACTIONABLE SOLUTION',
        value: simulated ? ROUTE_PROFILES[simulationRoute].shortLabel : 'Avoid Storm Corridor',
        sub: simulated ? 'SELECTED SIMULATION ROUTE' : 'AI WEATHER ROUTING',
        color: 'text-emerald-300', icon: <Sparkles className="h-4 w-4 text-emerald-300" />, border: 'border-emerald-500/30', wrap: true,
      },
    ];
  }, [currentRouteRisk, currentWeather, forecastHour, simulationActive, simulationResult, simulationRoute]);

  const resetSimulation = () => {
    setSimulationPlaying(false);
    setSimulationRoute('AVOIDANCE');
    setForecastHour(0);
    setPlaybackSpeed(1);
    setPriority('SAFETY');
    setSimulatedSpeed(Number(activeVessel?.speed || 15.4));
    setApproved(false);
  };

  const startSimulation = () => {
    resetSimulation();
    setSimulationActive(true);
    setShowAvoidanceRoute(true);
    setShowCurrentRoute(true);
  };

  const exitSimulation = () => {
    resetSimulation();
    setSimulationActive(false);
  };

  const approveSolution = () => {
    const confirmed = window.confirm(
      `Approve ${ROUTE_PROFILES[simulationRoute].label} as the weather-routing recommendation?\n\nThis records the operator decision only. The live vessel route will not be changed automatically.`,
    );
    if (!confirmed) return;
    setApproved(true);
    setSimulationPlaying(false);
  };

  const selectVessel = vessel => {
    setSelectedVesselId(vessel.id);
    const sharedVessel = vessels.find(item => normalizeVesselId(item.id) === normalizeVesselId(vessel.id));
    if (sharedVessel) setSharedSelectedVesselId(sharedVessel.id);
    setCameraTrigger(value => value + 1);
    exitSimulation();
  };

  const selectSimulationRoute = routeKey => {
    setSimulationRoute(routeKey);
    if (routeKey === 'FUEL') setShowFuelRoute(true);
    setApproved(false);
  };

  const mapOptionItems = [
    { key: 'weatherHeatmap', label: 'Weather risk gradient' },
    { key: 'storms', label: 'Storm and cyclone zones' },
    { key: 'wind', label: 'Wind vectors' },
    { key: 'waves', label: 'Wave-height contours' },
  ];

  return (
    <MaritimePageLayout
      accentColor="#F59E0B"
      title="WEATHER RISK & METEOROLOGICAL ROUTING"
      subtitle={`${activeVessel?.name || 'Selected vessel'} · ${activeVessel?.origin || 'Origin'} → ${activeVessel?.destination || 'Destination'} · deterministic 48h forecast scenario`}
      badge={simulationActive ? '4D SIMULATION · NOT LIVE' : `${currentRouteRisk} WEATHER RISK`}
      badgeClass={simulationActive
        ? 'bg-cyan-950/80 border-cyan-500/50 text-cyan-300'
        : currentRouteRisk === 'HIGH'
          ? 'bg-red-950/80 border-red-500/50 text-red-300'
          : currentRouteRisk === 'MODERATE'
            ? 'bg-amber-950/80 border-amber-500/50 text-amber-300'
            : 'bg-emerald-950/80 border-emerald-500/50 text-emerald-300'}
      secondsAgo={secondsAgo}
      keepKpisVisibleInMapFocus
      headerRight={approved && (
        <span className="flex items-center gap-1 rounded-lg border border-emerald-500/40 bg-emerald-950/50 px-2 py-1 text-[9px] font-black text-emerald-300">
          <CheckCircle2 className="h-3.5 w-3.5" /> RECOMMENDATION APPROVED
        </span>
      )}
      kpiStrip={<KpiStrip kpis={kpis} equalWidth />}
      leftPanelTitle={`WEATHER-ROUTED VESSELS (${weatherFleet.length})`}
      leftWidth={220}
      defaultLeftCollapsed={typeof window !== 'undefined' && window.innerWidth < 900}
      leftPanel={(
        <VesselTrackingPanel
          fleet={weatherFleet}
          selectedVesselId={selectedVesselId}
          onSelectVessel={selectVessel}
          secondsAgo={secondsAgo}
        />
      )}
      mapContent={(
        <RealMaritimeMap
          mode="weather"
          height="100%"
          overrideVessels={weatherVessels}
          showControls={false}
          showRouteLegendRibbon={false}
          showRouteBadges={false}
          overrideSelectedVesselId={selectedVesselId}
          customCenter={customCenter}
          customZoom={customZoom}
          customPitch={customPitch}
          customBearing={customBearing}
          cameraTrigger={cameraTrigger}
          activeRoutesOverlay={activeRoutesOverlay}
          liveVesselTracking={{
            vesselId: selectedVesselId,
            vesselName: `${activeVessel?.name || 'Selected vessel'} · LIVE AIS`,
            lon: Number(activeVessel?.lon),
            lat: Number(activeVessel?.lat),
            heading: Number(activeVessel?.heading ?? activeVessel?.course ?? 0),
            speed: Number(activeVessel?.speed || 0),
            routeId: 'ROUTE_A',
            routeName: 'Direct Corridor',
            role: 'CURRENT',
            roleLabel: 'LIVE AIS · POSITION UNCHANGED',
            color: '#F59E0B',
          }}
          routeSimulation={routeSimulation}
          weatherForecast={{ hours: simulationActive ? forecastHour : 0 }}
          focusSelectedVesselOnly
          showRouteWeatherRisks
        />
      )}
      mapOverlays={(
        <>
          <div className="absolute right-3 top-3 pointer-events-auto font-mono">
            <button
              type="button"
              onClick={() => setCameraTrigger(value => value + 1)}
              className="mb-2 ml-auto block rounded-lg border border-amber-500/60 bg-[#070D1E]/95 px-3 py-2 text-[9px] font-black uppercase tracking-wider text-amber-300 shadow-xl hover:bg-amber-500/15"
            >
              Focus weather region
            </button>
            <button
              type="button"
              onClick={() => setMapOptionsOpen(open => !open)}
              className="ml-auto flex items-center gap-2 rounded-lg border border-slate-700 bg-[#070D1E]/95 px-3 py-2 text-[9px] font-black uppercase tracking-wider text-slate-200 shadow-xl backdrop-blur-md hover:border-amber-500/60"
            >
              <Layers className="h-3.5 w-3.5 text-amber-300" /> Map Options
              <ChevronDown className={`h-3 w-3 transition-transform ${mapOptionsOpen ? 'rotate-180' : ''}`} />
            </button>
            {mapOptionsOpen && (
              <div className="mt-2 w-64 rounded-xl border border-slate-700 bg-[#070D1E]/97 p-3 text-[9px] shadow-2xl backdrop-blur-xl">
                {mapOptionItems.map(option => (
                  <label key={option.key} className="flex cursor-pointer items-center justify-between border-b border-slate-800 py-2 text-slate-300 last:border-0">
                    <span>{option.label}</span>
                    <input
                      type="checkbox"
                      checked={mapLayers?.[option.key] !== false}
                      onChange={() => toggleMapLayer(option.key)}
                      className="accent-amber-400"
                    />
                  </label>
                ))}
                <label className="flex cursor-pointer items-center justify-between border-t border-slate-800 py-2 text-slate-300">
                  <span>Current route</span>
                  <input type="checkbox" checked={showCurrentRoute} onChange={event => setShowCurrentRoute(event.target.checked)} className="accent-amber-400" />
                </label>
                <label className="flex cursor-pointer items-center justify-between py-2 text-slate-300">
                  <span>Avoidance route</span>
                  <input type="checkbox" checked={showAvoidanceRoute} onChange={event => setShowAvoidanceRoute(event.target.checked)} className="accent-emerald-400" />
                </label>
                <label className="flex cursor-pointer items-center justify-between border-t border-slate-800 py-2 text-slate-300">
                  <span>Rainfall and cloud cover</span>
                  <input type="checkbox" checked={mapLayers?.precipitation !== false} onChange={() => toggleMapLayer('precipitation')} className="accent-cyan-400" />
                </label>
              </div>
            )}
          </div>

          <div className="absolute left-3 top-3 flex items-center gap-2 rounded-full border border-slate-700 bg-[#070D1E]/90 px-3 py-1.5 text-[8px] font-bold text-slate-300 shadow-lg backdrop-blur">
            <span className="h-2 w-2 rounded-full bg-purple-500" /> Extreme
            <span className="h-2 w-2 rounded-full bg-red-500" /> Severe
            <span className="h-2 w-2 rounded-full bg-orange-500" /> High
            <span className="h-2 w-2 rounded-full bg-yellow-400" /> Moderate
            <span className="h-2 w-2 rounded-full bg-emerald-400" /> Low
          </div>

          {mapLayers?.wind !== false && (
            <div className="absolute left-[42%] top-[28%] flex gap-5 opacity-70">
              {[0, 1, 2].map(index => (
                <motion.span
                  key={index}
                  className="text-lg text-amber-200"
                  animate={{ x: [0, 12, 0], opacity: [0.35, 0.9, 0.35] }}
                  transition={{ duration: 2.2, repeat: Infinity, delay: index * 0.35 }}
                  style={{ transform: 'rotate(115deg)' }}
                >➜</motion.span>
              ))}
            </div>
          )}

          {simulationActive && (
            <div className="absolute bottom-3 left-1/2 w-[min(760px,calc(100%-24px))] -translate-x-1/2 pointer-events-auto rounded-xl border border-cyan-500/40 bg-[#050B18]/95 px-3 py-2 font-mono shadow-2xl backdrop-blur-xl">
              <div className="mb-1.5 flex items-center justify-between text-[8px] font-black uppercase tracking-wider">
                <span className="text-cyan-300">4D weather forecast timeline · not live</span>
                <span className="text-white">T+{forecastHour}h · {playbackSpeed}×</span>
              </div>
              <div className="flex items-center gap-2">
                <button type="button" onClick={() => setForecastHour(hour => Math.max(0, hour - 6))} className="rounded border border-slate-700 p-1.5 text-slate-300 hover:text-white" aria-label="Previous forecast step"><ChevronLeft className="h-3.5 w-3.5" /></button>
                <button type="button" onClick={() => setSimulationPlaying(value => !value)} className="rounded bg-cyan-400 p-1.5 text-slate-950" aria-label={simulationPlaying ? 'Pause forecast' : 'Play forecast'}>{simulationPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}</button>
                <button type="button" onClick={() => setForecastHour(hour => Math.min(48, hour + 6))} className="rounded border border-slate-700 p-1.5 text-slate-300 hover:text-white" aria-label="Next forecast step"><ChevronRight className="h-3.5 w-3.5" /></button>
                <span className="text-[8px] text-slate-500">0h</span>
                <input type="range" min="0" max="48" step="1" value={forecastHour} onChange={event => setForecastHour(Number(event.target.value))} className="min-w-0 flex-1 accent-cyan-400" aria-label="Forecast hour" />
                <span className="text-[8px] text-slate-500">48h</span>
                <div className="flex gap-1">
                  {[1, 2, 4].map(speed => <button key={speed} type="button" onClick={() => setPlaybackSpeed(speed)} className={`rounded px-1.5 py-1 text-[8px] font-black ${playbackSpeed === speed ? 'bg-cyan-400 text-slate-950' : 'bg-slate-800 text-slate-300'}`}>{speed}×</button>)}
                </div>
              </div>
            </div>
          )}
        </>
      )}
      rightPanel={null}
      defaultBottomCollapsed={false}
      bottomHeight={simulationActive ? 430 : 330}
      bottomContent={(
        <div className="mx-auto max-w-[1500px] space-y-3 font-mono text-xs">
          <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="space-y-3">
                <section className="rounded-xl border border-red-500/30 bg-red-950/15 p-4">
                  <h3 className="flex items-center gap-2 text-[11px] font-black uppercase tracking-wider text-red-300"><AlertTriangle className="h-4 w-4" /> Cause — Why is this vessel at weather risk?</h3>
                  <div className="mt-3 rounded-lg bg-[#070D1E]/70 p-3">
                    <div className="text-[9px] font-black uppercase text-slate-500">Primary cause</div>
                    <p className="mt-1 text-[11px] leading-relaxed text-white">{currentRouteRisk === 'HIGH' ? 'The current route intersects the forecast high-wave and strong-wind corridor.' : currentRouteRisk === 'MODERATE' ? 'The current route passes near the forecast weather corridor and needs monitoring.' : 'The selected vessel route remains outside the forecast high-risk weather corridor.'}</p>
                  </div>
                  <div className="mt-3 grid gap-3 sm:grid-cols-2">
                    <div>
                      <div className="text-[9px] font-black uppercase text-slate-500">Contributing factors</div>
                      <ul className="mt-1.5 space-y-1 text-[9px] text-slate-300">
                        <li>• Sustained winds: {currentWeather.wind.toFixed(1)} kn</li><li>• Significant waves: {currentWeather.wave.toFixed(1)} m</li><li>• Visibility: {currentWeather.visibility.toFixed(1)} NM</li><li>• Storm clearance: {routeClearances.CURRENT.toFixed(0)} NM</li>
                      </ul>
                    </div>
                    <div>
                      <div className="text-[9px] font-black uppercase text-slate-500">Predicted impact</div>
                      <ul className="mt-1.5 space-y-1 text-[9px] text-slate-300">
                        <li>• Navigational risk and speed loss</li><li>• Additional ETA delay</li><li>• Higher fuel consumption</li><li>• Cargo-motion risk</li>
                      </ul>
                    </div>
                  </div>
                </section>

                <section className="rounded-xl border border-emerald-500/30 bg-emerald-950/10 p-4">
                  <h3 className="flex items-center gap-2 text-[11px] font-black uppercase tracking-wider text-emerald-300"><Sparkles className="h-4 w-4" /> AI recommended weather avoidance</h3>
                  <div className="mt-3 text-[13px] font-black text-white">ALTER ROUTE TO AVOID HIGH-RISK WEATHER ZONE</div>
                  <p className="mt-2 text-[10px] leading-relaxed text-slate-300">Follow Weather Avoidance Route B to bypass the forecast storm corridor and reduce exposure to high waves and strong winds.</p>
                  <div className="mt-3 grid grid-cols-2 gap-2 text-[9px]">
                    <div className="rounded-lg bg-[#070D1E]/70 p-2 text-slate-400">Current route<strong className="block text-amber-300">Direct Corridor</strong></div>
                    <div className="rounded-lg bg-[#070D1E]/70 p-2 text-slate-400">Recommended route<strong className="block text-emerald-300">Weather Avoidance B</strong></div>
                    <div className="rounded-lg bg-[#070D1E]/70 p-2 text-slate-400">Expected risk<strong className="block text-white">{currentRouteRisk} → {simulationResult.risk}</strong></div>
                    <div className="rounded-lg bg-[#070D1E]/70 p-2 text-slate-400">Expected wave exposure<strong className="block text-white">{currentWeather.wave.toFixed(1)} m → {simulationResult.wave.toFixed(1)} m</strong></div>
                    <div className="rounded-lg bg-[#070D1E]/70 p-2 text-slate-400">Predicted ETA impact<strong className="block text-white">+{simulationResult.delay} min</strong></div>
                    <div className="rounded-lg bg-[#070D1E]/70 p-2 text-slate-400">Estimated fuel impact<strong className="block text-white">{simulationResult.fuel >= 0 ? '+' : ''}{simulationResult.fuel.toFixed(1)}%</strong></div>
                  </div>
                  {!simulationActive ? (
                    <div className="mt-4 flex flex-wrap gap-2">
                      <button type="button" onClick={startSimulation} className="flex items-center gap-2 rounded-lg bg-emerald-400 px-5 py-2 text-[10px] font-black uppercase text-slate-950 shadow-lg hover:bg-emerald-300"><Play className="h-4 w-4" /> Simulate Solution</button>
                      <button type="button" onClick={() => setAlternativesOpen(open => !open)} className="rounded-lg border border-slate-700 px-4 py-2 text-[9px] font-bold uppercase text-slate-300 hover:border-cyan-500 hover:text-white">View Alternatives</button>
                    </div>
                  ) : (
                    <div className="mt-4 inline-flex items-center gap-2 rounded-lg border border-cyan-500/30 bg-cyan-950/30 px-3 py-2 text-[9px] font-bold uppercase text-cyan-200"><span className="h-1.5 w-1.5 animate-pulse rounded-full bg-cyan-300" /> Solution simulation active below</div>
                  )}
                  {alternativesOpen && <div className="mt-2 rounded-lg border border-slate-800 bg-[#070D1E]/70 p-2 text-[9px] text-slate-400">Fuel Efficient Alternative reduces fuel by an estimated 2.1%, but retains moderate wave exposure and adds approximately 19 minutes.</div>}
                </section>
          </motion.div>

          <AnimatePresence>
            {simulationActive && (
              <motion.div key="simulation" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} className="space-y-3">
                <section className="rounded-xl border border-cyan-500/35 bg-cyan-950/10 p-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div><h3 className="text-[11px] font-black uppercase tracking-wider text-cyan-300">4D Weather Simulation — Not Live</h3><p className="mt-1 text-[9px] text-slate-400">Hypothetical weather-avoidance scenario. Live vessel data remains unchanged.</p></div>
                    <span className="rounded border border-cyan-500/30 bg-cyan-950 px-2 py-1 text-[8px] font-black text-cyan-200">FORECAST T+{forecastHour}H</span>
                  </div>
                  <div className="mt-3 grid gap-3 lg:grid-cols-[1.4fr_1fr_1fr]">
                    <div><label className="text-[8px] font-black uppercase text-slate-500">Route selection</label><div className="mt-1 flex flex-wrap gap-1">{Object.entries(ROUTE_PROFILES).map(([key, profile]) => <button key={key} type="button" onClick={() => selectSimulationRoute(key)} className={`rounded-lg border px-2.5 py-1.5 text-[8px] font-bold ${simulationRoute === key ? 'border-cyan-400 bg-cyan-400 text-slate-950' : 'border-slate-700 bg-[#070D1E] text-slate-300'}`}>{profile.label}</button>)}</div></div>
                    <div><div className="flex justify-between text-[8px] font-black uppercase text-slate-500"><label htmlFor="weather-speed">Vessel speed · live {liveSpeed.toFixed(1)} kn</label><span className="text-white">{simulatedSpeed.toFixed(1)} kn</span></div><input id="weather-speed" type="range" min="8" max="22" step="0.1" value={simulatedSpeed} onChange={event => { setSimulatedSpeed(Number(event.target.value)); setApproved(false); }} className="mt-2 w-full accent-cyan-400" /></div>
                    <div><label htmlFor="weather-priority" className="text-[8px] font-black uppercase text-slate-500">Simulation priority</label><select id="weather-priority" value={priority} onChange={event => { setPriority(event.target.value); setApproved(false); }} className="mt-1 w-full rounded-lg border border-slate-700 bg-[#070D1E] px-2 py-1.5 text-[9px] font-bold text-white outline-none"><option value="SAFETY">Maximum Safety</option><option value="DELAY">Minimum Delay</option><option value="FUEL">Minimum Fuel</option><option value="BALANCED">Balanced</option></select></div>
                  </div>
                  <div className="mt-3 flex flex-wrap items-center gap-1.5">
                    <span className="mr-1 text-[8px] font-black uppercase text-slate-500">Weather forecast time</span>
                    {[0, 6, 12, 24, 48].map(hour => (
                      <button key={hour} type="button" onClick={() => { setForecastHour(hour); setApproved(false); }} className={`rounded border px-2 py-1 text-[8px] font-bold ${forecastHour === hour ? 'border-cyan-400 bg-cyan-400 text-slate-950' : 'border-slate-700 bg-[#070D1E] text-slate-300'}`}>
                        {hour === 0 ? 'Now' : `+${hour} hours`}
                      </button>
                    ))}
                  </div>
                </section>

                <div className="grid gap-3 lg:grid-cols-[1.25fr_0.75fr]">
                  <section className="overflow-hidden rounded-xl border border-slate-700 bg-[#070D1E]/75">
                    <div className="border-b border-slate-800 px-3 py-2 text-[9px] font-black uppercase text-white">Current vs simulated result</div>
                    <div className="grid grid-cols-[1.25fr_1fr_1fr] text-[9px]">
                      <div className="bg-slate-900/70 px-3 py-1.5 font-black text-slate-500">Metric</div><div className="bg-slate-900/70 px-3 py-1.5 font-black text-amber-300">Current</div><div className="bg-slate-900/70 px-3 py-1.5 font-black text-emerald-300">Simulated</div>
                      {[
                        ['Route', 'Direct Corridor', ROUTE_PROFILES[simulationRoute].shortLabel],
                        ['Weather Risk', currentRouteRisk, simulationResult.risk],
                        ['Wave Exposure', `${currentWeather.wave.toFixed(1)} m`, `${simulationResult.wave.toFixed(1)} m`],
                        ['Wind Exposure', `${currentWeather.wind.toFixed(1)} kn`, `${simulationResult.wind.toFixed(1)} kn`],
                        ['ETA Delay', `+${currentWeather.delay} min`, `+${simulationResult.delay} min`],
                        ['Fuel Impact', 'Baseline', `${simulationResult.fuel >= 0 ? '+' : ''}${simulationResult.fuel.toFixed(1)}%`],
                        ['Navigation Risk', currentRouteRisk, simulationResult.risk],
                      ].map(row => <React.Fragment key={row[0]}><div className="border-t border-slate-800 px-3 py-1.5 text-slate-400">{row[0]}</div><div className="border-t border-slate-800 px-3 py-1.5 text-white">{row[1]}</div><div className="border-t border-slate-800 px-3 py-1.5 font-bold text-emerald-300">{row[2]}</div></React.Fragment>)}
                    </div>
                  </section>

                  <section className="rounded-xl border border-emerald-500/25 bg-emerald-950/10 p-3">
                    <h3 className="flex items-center gap-2 text-[9px] font-black uppercase text-emerald-300"><ShieldCheck className="h-4 w-4" /> AI simulation assessment</h3>
                    <p className="mt-2 text-[9px] leading-relaxed text-slate-300">Simulation indicates that {ROUTE_PROFILES[simulationRoute].label} changes projected weather exposure from {currentRouteRisk} to {simulationResult.risk}, with wave exposure estimated at {simulationResult.wave.toFixed(1)} m and ETA delay at {simulationResult.delay} minutes. These are simulated estimates and do not guarantee voyage safety.</p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <button type="button" onClick={approveSolution} className="rounded-lg bg-emerald-400 px-3 py-2 text-[9px] font-black uppercase text-slate-950 hover:bg-emerald-300">Approve Weather Route</button>
                      <button type="button" onClick={resetSimulation} className="flex items-center gap-1 rounded-lg border border-slate-700 px-3 py-2 text-[9px] font-bold uppercase text-slate-300 hover:text-white"><RotateCcw className="h-3.5 w-3.5" /> Reset</button>
                      <button type="button" onClick={exitSimulation} className="rounded-lg border border-red-500/40 px-3 py-2 text-[9px] font-bold uppercase text-red-300 hover:bg-red-950/40">Exit Simulation</button>
                    </div>
                  </section>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          <details className="rounded-xl border border-slate-800 bg-[#070D1E]/70">
            <summary className="cursor-pointer px-3 py-2 text-[9px] font-black uppercase tracking-wider text-slate-400 hover:text-white">Advanced weather analysis</summary>
            <div className="border-t border-slate-800 p-2">
              <div className="mb-2 flex gap-1">{[
                ['ROUTE_ANALYSIS', 'Route profiles'], ['FORECAST', 'Wind & waves'], ['ETA_IMPACT', 'ETA & fuel'],
              ].map(([id, label]) => <button key={id} type="button" onClick={() => setAdvancedTab(id)} className={`rounded px-2 py-1 text-[8px] font-bold ${advancedTab === id ? 'bg-amber-400 text-slate-950' : 'bg-slate-800 text-slate-300'}`}>{label}</button>)}</div>
              <WeatherAnalyticsDrawer activeTab={advancedTab} onTabChange={setAdvancedTab} hideTabs />
            </div>
          </details>
        </div>
      )}
    />
  );
}
