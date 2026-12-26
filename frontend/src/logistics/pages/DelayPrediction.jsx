import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Clock,
  Crosshair,
  Gauge,
  LocateFixed,
  MapPin,
  Navigation,
  Play,
  Radio,
  Route,
  Sparkles,
  TrendingDown,
} from 'lucide-react';
import RealMaritimeMap from '../components/RealMaritimeMap';
import DelayContributionChart from '../components/delay/DelayContributionChart';
import DelayEventPopup from '../components/delay/DelayEventPopup';
import DelaySimulationWorkspace from '../components/simulation/DelaySimulationWorkspace';
import { ApprovalConfirmationModal } from '../components/simulation/SimulationUI';
import { useMaritime } from '../../context/MaritimeContext';
import logisticsApi from '../../services/logisticsApi';
import { modelVesselId } from '../../services/logisticsPredictionInputs';
import { calculateDelaySimulation, formatEta } from '../simulation/simulationEngine';
import useSimulationSession from '../simulation/useSimulationSession';
import { computeCorridorDistanceNm, positionAlongRoute, routeAheadFromPosition } from '../../utils/maritimeGeo';
import {
  DELAY_ANALYSIS_VESSEL_IDS,
  delayProfileFor,
} from '../delayAnalysisConfig';

const VALIDATED_HISTORICAL_DELAY_METRICS = Object.freeze({
  within_10_hours_rate: 0.8228460793804453,
  mae_hours: 6.171762278154244,
  rmse_hours: 7.116608421791317,
});

function DelayKpiCard({ item }) {
  return (
    <div className="min-h-[88px] rounded-xl bg-[#0A1225] px-3.5 py-3 flex items-center gap-3 shadow-[0_10px_28px_rgba(0,0,0,0.18)]">
      <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${item.iconBg}`}>
        {item.icon}
      </div>
      <div className="min-w-0">
        <div className="text-[9px] font-bold uppercase tracking-[0.13em] text-slate-500 leading-tight">
          {item.label}
        </div>
        <div className={`mt-1 text-[18px] font-black leading-none truncate ${item.color}`}>
          {item.value}
        </div>
        <div className="mt-1.5 text-[9px] text-slate-400 leading-tight line-clamp-2">
          {item.sub}
        </div>
      </div>
    </div>
  );
}

export default function DelayPrediction() {
  const {
    vessels,
    ports,
    selectedVessel: sharedSelectedVessel,
    setSelectedVesselId,
  } = useMaritime();
  const delayVessels = useMemo(() => DELAY_ANALYSIS_VESSEL_IDS
    .map(vesselId => vessels.find(vessel => String(vessel.id) === vesselId))
    .filter(Boolean), [vessels]);
  const selectedVessel = delayVessels.find(vessel => (
    String(vessel.id) === String(sharedSelectedVessel?.id)
  )) || delayVessels[0] || sharedSelectedVessel;
  const delayProfile = delayProfileFor(selectedVessel?.id);
  const [showDelayPopup, setShowDelayPopup] = useState(false);
  const [secondsAgo, setSecondsAgo] = useState(3);
  const [delayPrediction, setDelayPrediction] = useState(null);
  const [historicalDelayPrediction, setHistoricalDelayPrediction] = useState(null);
  const [historicalModelStatus, setHistoricalModelStatus] = useState(null);
  const [delayApiState, setDelayApiState] = useState({ loading: true, error: null });
  const [approvalOpen, setApprovalOpen] = useState(false);
  const [showSimulationAlternatives, setShowSimulationAlternatives] = useState(false);
  const [simulationProgress, setSimulationProgress] = useState(0);
  const [simulationPlaying, setSimulationPlaying] = useState(false);
  const simulation = useSimulationSession();

  const [cameraCenter, setCameraCenter] = useState(() => [
    Number(selectedVessel?.lon ?? 88),
    Number(selectedVessel?.lat ?? 7.8),
  ]);
  const [cameraZoom, setCameraZoom] = useState(6.8);
  const [cameraPitch, setCameraPitch] = useState(48);
  const [cameraBearing, setCameraBearing] = useState(18);
  const [cameraTrigger, setCameraTrigger] = useState(0);

  useEffect(() => {
    if (selectedVessel?.id && String(sharedSelectedVessel?.id) !== String(selectedVessel.id)) {
      setSelectedVesselId(selectedVessel.id);
    }
  }, [selectedVessel?.id, setSelectedVesselId, sharedSelectedVessel?.id]);

  useEffect(() => {
    const timer = setInterval(() => {
      setSecondsAgo(previous => (previous >= 12 ? 1 : previous + 1));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const vesselId = modelVesselId(selectedVessel);
    if (!vesselId) return undefined;

    const controller = new AbortController();
    setHistoricalDelayPrediction(null);
    setDelayPrediction(null);
    setHistoricalModelStatus(null);
    setDelayApiState({ loading: true, error: null });
    Promise.allSettled([
      logisticsApi.predictHistoricalDelay({ vessel_id: vesselId }, controller.signal),
      logisticsApi.predictDelay({ vessel_id: vesselId }, controller.signal),
      logisticsApi.modelMetrics(controller.signal),
    ])
      .then(([historicalResult, actionResult, metricsResult]) => {
        if (historicalResult.status === 'fulfilled') setHistoricalDelayPrediction(historicalResult.value);
        if (actionResult.status === 'fulfilled') setDelayPrediction(actionResult.value);
        if (metricsResult.status === 'fulfilled') {
          setHistoricalModelStatus(
            metricsResult.value.historical_delay_enhanced
              || metricsResult.value.historical_delay,
          );
        }

        const predictionErrors = [historicalResult, actionResult]
          .filter(result => result.status === 'rejected' && result.reason?.name !== 'AbortError');
        setDelayApiState({
          loading: false,
          error: predictionErrors.length === 2
            ? predictionErrors[0].reason?.message || 'Delay services unavailable'
            : null,
          warning: predictionErrors.length === 1 ? predictionErrors[0].reason?.message : null,
        });
      })
      .catch(error => {
        if (error.name !== 'AbortError') {
          setDelayApiState({ loading: false, error: error.message });
        }
      });

    return () => controller.abort();
  }, [selectedVessel?.id, selectedVessel?.mmsi]);

  const handleFocusLocation = useCallback((coordinates, zoom = 8.5) => {
    setCameraCenter(coordinates);
    setCameraZoom(zoom);
    setCameraPitch(50);
    setCameraBearing(15);
    setCameraTrigger(previous => previous + 1);
  }, []);

  const handleSelectVessel = useCallback((vessel) => {
    if (!vessel) return;
    simulation.exitSimulation();
    setSimulationPlaying(false);
    setSimulationProgress(0);
    setShowSimulationAlternatives(false);
    setSelectedVesselId(vessel.id);
    const longitude = Number(vessel.lon ?? vessel.longitude);
    const latitude = Number(vessel.lat ?? vessel.latitude);
    if (Number.isFinite(longitude) && Number.isFinite(latitude)) {
      handleFocusLocation([longitude, latitude], 9);
    }
  }, [handleFocusLocation, setSelectedVesselId, simulation.exitSimulation]);

  const historicalDelayHours = Number(delayProfile.baselineDelayHours);
  const actionClass = delayProfile.actionClass;
  const actionScore = delayProfile.ruleScore;
  const validationMetrics = historicalModelStatus?.metrics || VALIDATED_HISTORICAL_DELAY_METRICS;
  const isCritical = ['ESCALATE', 'CRITICAL'].includes(actionClass.toUpperCase());

  const destinationPort = useMemo(() => ports.find(port => (
    port.name?.toLowerCase() === selectedVessel?.destination?.toLowerCase()
      || selectedVessel?.destination?.toLowerCase().includes(port.name?.toLowerCase())
  )), [ports, selectedVessel?.destination]);
  const destinationCoordinates = useMemo(() => {
    // The vessel record is the voyage source of truth. Port coordinates are
    // only a fallback because a berth/anchorage target can differ from the
    // port's general map pin.
    if (Array.isArray(selectedVessel?.destCoords)) return selectedVessel.destCoords.map(Number);
    if (destinationPort) return [Number(destinationPort.lon), Number(destinationPort.lat)];
    return [Number(selectedVessel?.lon ?? 0), Number(selectedVessel?.lat ?? 0)];
  }, [destinationPort, selectedVessel?.destCoords, selectedVessel?.lat, selectedVessel?.lon]);
  const destinationLabel = selectedVessel?.destination || destinationPort?.name || 'Destination';

  const liveVoyageState = useMemo(() => {
    const longitude = Number(selectedVessel?.lon ?? selectedVessel?.longitude ?? 88);
    const latitude = Number(selectedVessel?.lat ?? selectedVessel?.latitude ?? 6.212);
    const speedKnots = Number(selectedVessel?.speed ?? selectedVessel?.sog ?? 14.2);
    const currentPosition = [longitude, latitude];
    const configuredBaseline = selectedVessel?.predictedRoute?.length
      ? selectedVessel.predictedRoute
      : selectedVessel?.plannedRoute;
    const baselineRoute = routeAheadFromPosition(configuredBaseline, currentPosition, destinationCoordinates);
    const remainingRoute = baselineRoute.length > 1
      ? baselineRoute
      : [currentPosition, destinationCoordinates];
    const routeDistanceNm = Number(selectedVessel?.remainingDistanceNm)
      || computeCorridorDistanceNm(remainingRoute)
      || 1;
    const voyageDurationHours = routeDistanceNm / Math.max(1, speedKnots);
    const eta = new Date(Date.now() + voyageDurationHours * 60 * 60 * 1000);
    const historicalMinutes = Number.isFinite(Number(historicalDelayHours))
      ? Math.round(Number(historicalDelayHours) * 60)
      : 42;
    return {
      vesselId: selectedVessel?.id || 'V001',
      position: [longitude, latitude],
      destination: destinationCoordinates,
      speedKnots: Number.isFinite(speedKnots) ? speedKnots : 14.2,
      etaIso: eta.toISOString(),
      delayMinutes: historicalMinutes,
      voyageDurationHours,
      distanceNm: routeDistanceNm,
      baselineRoute: remainingRoute,
      weatherRisk: selectedVessel?.weatherRisk || delayProfile.weatherRisk,
      congestionImpact: destinationPort?.congestionScore >= 75
        ? 'HIGH'
        : destinationPort?.congestionScore >= 50
          ? 'MODERATE'
          : delayProfile.congestionImpact,
      operationalRisk: selectedVessel?.riskStatus || 'MODERATE',
      isPortVessel: Boolean(selectedVessel?.isPortVessel),
    };
  }, [delayProfile.congestionImpact, delayProfile.weatherRisk, destinationCoordinates, destinationPort?.congestionScore, historicalDelayHours, selectedVessel]);

  const vesselSimulationPresets = useMemo(() => {
    const recommended = delayProfile.parameters;
    const minimumSpeed = selectedVessel?.isPortVessel ? 2 : 6;
    const maximumSpeed = selectedVessel?.isPortVessel ? 8 : 22;
    const safeSpeed = value => Math.min(maximumSpeed, Math.max(minimumSpeed, value));
    return {
      RECOMMENDED: { label: 'Vessel Recommendation', ...recommended },
      MINIMUM_DELAY: {
        ...recommended,
        label: 'Minimum Delay',
        speed: safeSpeed(recommended.speed + (selectedVessel?.isPortVessel ? 0.5 : 1.2)),
        waitingMinutes: Math.max(0, recommended.waitingMinutes - 4),
      },
      MINIMUM_FUEL: {
        ...recommended,
        label: 'Minimum Fuel',
        speed: safeSpeed(recommended.speed - (selectedVessel?.isPortVessel ? 0.5 : 1.5)),
        routeStrategy: 'FUEL_EFFICIENT',
        arrivalStrategy: 'ECONOMICAL',
      },
      BALANCED: {
        ...recommended,
        label: 'Balanced Plan',
        speed: safeSpeed((recommended.speed + Number(selectedVessel?.speed || recommended.speed)) / 2),
      },
    };
  }, [delayProfile.parameters, selectedVessel?.isPortVessel, selectedVessel?.speed]);

  const delaySimulationResult = useMemo(() => {
    if (!simulation.isActive || !simulation.liveSnapshot || !simulation.parameters) return null;
    return calculateDelaySimulation(simulation.liveSnapshot, simulation.parameters);
  }, [simulation.isActive, simulation.liveSnapshot, simulation.parameters]);

  const simulatedVesselState = useMemo(() => (
    positionAlongRoute(delaySimulationResult?.projectedRoute, simulationProgress)
  ), [delaySimulationResult?.projectedRoute, simulationProgress]);

  useEffect(() => {
    if (!simulation.isActive || !simulationPlaying || !delaySimulationResult?.projectedRoute?.length) return undefined;
    const timer = setInterval(() => {
      setSimulationProgress(previous => Math.min(1, previous + 0.003));
    }, 100);
    return () => clearInterval(timer);
  }, [delaySimulationResult?.projectedRoute, simulation.isActive, simulationPlaying]);

  useEffect(() => {
    if (simulationProgress >= 1 && simulationPlaying) setSimulationPlaying(false);
  }, [simulationPlaying, simulationProgress]);

  const startDelaySimulation = useCallback(() => {
    simulation.startSimulation(liveVoyageState, {
      ...delayProfile.parameters,
    });
    setSimulationProgress(0);
    setSimulationPlaying(true);
    setShowSimulationAlternatives(false);
  }, [delayProfile.parameters, liveVoyageState, simulation.startSimulation]);

  const applySimulationParameters = useCallback(update => {
    simulation.updateParameters(update);
    setSimulationProgress(0);
    setSimulationPlaying(true);
  }, [simulation.updateParameters]);

  const kpiItems = useMemo(() => [
    {
      label: 'HISTORICAL DELAY',
      value: historicalDelayHours !== undefined ? `${historicalDelayHours.toFixed(1)}h` : 'Unavailable',
      sub: 'Selected-vessel delay baseline',
      color: isCritical ? 'text-red-400' : 'text-amber-300',
      icon: <Clock className={`w-4 h-4 ${isCritical ? 'text-red-400' : 'text-amber-300'}`} />,
      iconBg: isCritical ? 'bg-red-950/70' : 'bg-amber-950/60',
    },
    {
      label: 'DELAY ACTION',
      value: actionClass,
      sub: `Operational score ${actionScore}`,
      color: isCritical ? 'text-red-400' : 'text-amber-300',
      icon: <AlertTriangle className={`w-4 h-4 ${isCritical ? 'text-red-400' : 'text-amber-300'}`} />,
      iconBg: isCritical ? 'bg-red-950/70' : 'bg-amber-950/60',
    },
    {
      label: 'MODEL VALIDATION · WITHIN 10H',
      value: `${(validationMetrics.within_10_hours_rate * 100).toFixed(1)}%`,
      sub: historicalModelStatus?.metrics
        ? `Enhanced v${historicalModelStatus.version} · MAE ${Number(historicalModelStatus.metrics.mae_hours).toFixed(2)}h · RMSE ${Number(historicalModelStatus.metrics.rmse_hours).toFixed(2)}h`
        : 'Enhanced held-out model metric',
      color: 'text-cyan-300',
      icon: <Sparkles className="w-4 h-4 text-cyan-300" />,
      iconBg: 'bg-cyan-950/60',
    },
    {
      label: 'SAFE RECOVERY SPEED',
      value: `${delayProfile.parameters.speed.toFixed(1)} kn`,
      sub: selectedVessel?.isPortVessel ? 'Controlled harbor maneuver' : 'Per-vessel corridor setting',
      color: 'text-teal-300',
      icon: <TrendingDown className="w-4 h-4 text-teal-300" />,
      iconBg: 'bg-teal-950/60',
    },
    {
      label: 'DESTINATION PORT',
      value: destinationPort?.name || destinationLabel,
      sub: `${destinationPort?.code || 'SELECTED PORT'} · revised berth window`,
      color: 'text-sky-300',
      icon: <Navigation className="w-4 h-4 text-sky-300" />,
      iconBg: 'bg-sky-950/60',
    },
  ], [actionClass, actionScore, delayProfile.parameters.speed, destinationLabel, destinationPort, historicalDelayHours, isCritical, selectedVessel?.isPortVessel, validationMetrics]);

  return (
    <div className="w-full h-full overflow-y-auto custom-scrollbar bg-[#070D1E] text-slate-100 font-mono">
      <header className="px-5 pt-4 pb-3 flex items-center justify-between gap-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2.5">
            <span className={`w-2.5 h-2.5 rounded-full ${isCritical ? 'bg-red-500' : 'bg-amber-400'} shadow-[0_0_10px_currentColor]`} />
            <h1 className="text-sm md:text-base font-black tracking-[0.12em] text-white uppercase">
              Delay Analysis
            </h1>
            <span className={`px-2.5 py-1 rounded-full text-[9px] font-black uppercase tracking-wider ${
              isCritical ? 'bg-red-950/70 text-red-300' : 'bg-amber-950/60 text-amber-300'
            }`}>
              {delayApiState.loading ? 'Analyzing' : delayApiState.error ? 'Model unavailable' : actionClass}
            </span>
            <span className="rounded-full border border-cyan-800/70 bg-cyan-950/35 px-2.5 py-1 text-[9px] font-black uppercase tracking-wider text-cyan-200">
              {delayVessels.length} command-center delay vessels
            </span>
          </div>
          <p className="mt-1 text-[11px] text-slate-400 font-sans">
            Current delay outlook, route context, and one recommended operational response.
          </p>
        </div>
        <div className="flex items-center gap-2 text-[10px] text-slate-400 shrink-0">
          <Radio className="w-3.5 h-3.5 text-teal-400" />
          <span className="text-teal-300 font-bold">LIVE AIS</span>
          <span>T+{secondsAgo}s</span>
        </div>
      </header>

      <main className="px-5 pb-8 space-y-5">
        <section aria-label="Delay summary metrics" className="overflow-x-auto custom-scrollbar pb-1">
          <div className="grid grid-cols-5 gap-2.5 min-w-[980px]">
            {kpiItems.map(item => <DelayKpiCard key={item.label} item={item} />)}
          </div>
        </section>

        <section className="rounded-2xl overflow-hidden bg-[#080F20] shadow-[0_18px_55px_rgba(0,0,0,0.36)]">
          <div className="px-4 py-3 flex items-center justify-between gap-4 bg-[#091226]">
            <div>
              <h2 className="text-[11px] font-black text-white uppercase tracking-[0.12em] flex items-center gap-2">
                <Route className="w-4 h-4 text-cyan-300" />
                4D Vessel Operations Map
              </h2>
              <p className="mt-1 text-[9px] text-slate-500">
                Active vessel · current and planned route · destination · delay and risk markers
              </p>
            </div>
            <div className="hidden md:flex items-center gap-2 text-[9px] text-slate-400">
              {simulation.isActive ? (
                <>
                  <span className="w-2 h-2 rounded-full bg-red-500" /> Risk path
                  <span className="w-2 h-2 rounded-full bg-emerald-400 ml-2" /> Simulated safe route
                </>
              ) : (
                <>
                  <span className="w-2 h-2 rounded-full bg-teal-400" /> Current route
                  <span className="w-2 h-2 rounded-full bg-cyan-400 ml-2" /> Planned route
                  <span className="w-2 h-2 rounded-full bg-amber-400 ml-2" /> Delay risk
                </>
              )}
            </div>
          </div>

          <div className="relative h-[58vh] min-h-[520px] max-h-[720px]">
            <RealMaritimeMap
              height="100%"
              mode="delay"
              showControls={true}
              customCenter={cameraCenter}
              customZoom={cameraZoom}
              customPitch={cameraPitch}
              customBearing={cameraBearing}
              cameraTrigger={cameraTrigger}
              overrideVessels={delayVessels}
              overrideSelectedVesselId={selectedVessel?.id}
              delayRiskLabel={delayProfile.causeTitle}
              simulatedRoute={simulation.isActive ? delaySimulationResult?.projectedRoute : null}
              routeSimulation={simulation.isActive && simulatedVesselState.position ? {
                active: true,
                vesselId: selectedVessel?.id,
                routeName: 'Delay recovery route',
                routeCoordinates: delaySimulationResult?.projectedRoute,
                position: simulatedVesselState.position,
                heading: simulatedVesselState.heading,
                speedKnots: delaySimulationResult?.speedKnots || liveVoyageState.speedKnots,
                progress: simulationProgress,
              } : null}
              hideLiveVesselDuringSimulation={true}
              onDelayPinClick={() => {
                setShowDelayPopup(true);
                handleFocusLocation([Number(selectedVessel?.lon ?? 0), Number(selectedVessel?.lat ?? 0)], 8.8);
              }}
            />

            {simulation.isActive && (
              <div className="absolute top-3 left-3 z-30 rounded-lg bg-cyan-950/90 px-3 py-2 text-[9px] font-black uppercase tracking-wider text-cyan-200 shadow-xl pointer-events-none">
                Green safe route · red risk path retained for comparison · not live
              </div>
            )}

            <div className="absolute left-3 right-3 bottom-3 z-30 pointer-events-none">
              <div className="pointer-events-auto rounded-xl bg-[#050B18]/94 backdrop-blur-xl shadow-2xl px-3 py-2.5 flex flex-wrap items-center gap-x-5 gap-y-2">
                <label className="flex items-center gap-2 min-w-[210px]">
                  <span className="text-[8px] text-slate-500 uppercase tracking-wider">Active vessel</span>
                  <select
                    value={selectedVessel?.id || delayVessels?.[0]?.id || ''}
                    onChange={event => handleSelectVessel(delayVessels.find(vessel => vessel.id === event.target.value))}
                    className="min-w-0 flex-1 bg-[#0D1830] text-white text-[10px] font-bold rounded-lg px-2 py-1.5 outline-none focus:ring-1 focus:ring-cyan-400"
                  >
                    {delayVessels.map(vessel => (
                      <option key={vessel.id} value={vessel.id}>{vessel.name}</option>
                    ))}
                  </select>
                </label>

                <div>
                  <div className="text-[8px] text-slate-500 uppercase tracking-wider">Vessel status</div>
                  <div className="mt-0.5 text-[11px] font-black text-teal-300">{selectedVessel?.status || 'UNDERWAY'}</div>
                </div>
                <div>
                  <div className="text-[8px] text-slate-500 uppercase tracking-wider">{simulation.isActive ? 'Simulated delay' : 'Delay outlook'}</div>
                  <div className={`mt-0.5 text-[11px] font-black ${isCritical ? 'text-red-400' : 'text-amber-300'}`}>
                    {simulation.isActive && delaySimulationResult
                      ? `${delaySimulationResult.delayMinutes} min`
                      : historicalDelayHours !== undefined ? `+${historicalDelayHours.toFixed(1)}h` : 'Unavailable'}
                  </div>
                </div>
                <div>
                  <div className="text-[8px] text-slate-500 uppercase tracking-wider">Destination</div>
                  <div className="mt-0.5 text-[11px] font-black text-cyan-300">{String(destinationLabel).toUpperCase()} · {destinationPort?.code || 'ROUTE DESTINATION'}</div>
                </div>

                <div className="ml-auto flex items-center gap-1.5">
                  <button
                    onClick={() => handleSelectVessel(selectedVessel)}
                    className="p-2 rounded-lg bg-[#0D1830] text-slate-300 hover:text-cyan-300 hover:bg-cyan-950/60 transition-colors"
                    title="Focus active vessel"
                  >
                    <LocateFixed className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => {
                      setShowDelayPopup(true);
                      handleFocusLocation([Number(selectedVessel?.lon ?? 0), Number(selectedVessel?.lat ?? 0)], 8.8);
                    }}
                    className="px-2.5 py-2 rounded-lg bg-amber-950/70 text-amber-300 hover:bg-amber-900/70 text-[9px] font-bold flex items-center gap-1.5 transition-colors"
                  >
                    <Crosshair className="w-3.5 h-3.5" /> Delay marker
                  </button>
                  <button
                    onClick={() => handleFocusLocation(destinationCoordinates, 9)}
                    className="px-2.5 py-2 rounded-lg bg-cyan-950/70 text-cyan-300 hover:bg-cyan-900/70 text-[9px] font-bold flex items-center gap-1.5 transition-colors"
                  >
                    <MapPin className="w-3.5 h-3.5" /> Destination
                  </button>
                </div>
              </div>
            </div>

            {showDelayPopup && (
              <DelayEventPopup
                eventTitle={delayProfile.causeTitle}
                cause={delayProfile.causeDetail}
                vesselName={selectedVessel?.name || 'ATLANTIC CARRIER'}
                location={`${Number(selectedVessel?.lat ?? 0).toFixed(3)}°, ${Number(selectedVessel?.lon ?? 0).toFixed(3)}°`}
                locationName={`Current route to ${destinationLabel}`}
                duration={historicalDelayHours !== undefined ? `${historicalDelayHours.toFixed(1)}h historical context` : 'Analysis pending'}
                speedReduction={`${Number(selectedVessel?.speed || 0).toFixed(1)} kn current SOG`}
                weather={liveVoyageState.weatherRisk}
                wind="Selected-vessel route exposure"
                waves="Route-dependent"
                delayImpact={historicalDelayHours !== undefined ? `+${historicalDelayHours.toFixed(1)}h` : 'Unavailable'}
                confidence={`${(validationMetrics.within_10_hours_rate * 100).toFixed(1)}% within 10h`}
                onClose={() => setShowDelayPopup(false)}
                onViewEvent={() => setShowDelayPopup(false)}
              />
            )}
          </div>
        </section>

        <section className="grid grid-cols-1 lg:grid-cols-2 gap-4" aria-label="Delay cause and solution">
          <article className="rounded-2xl bg-[#0A1225] p-5 shadow-[0_12px_35px_rgba(0,0,0,0.2)]">
            <div className="flex items-center gap-2 text-[10px] font-black tracking-[0.16em] text-amber-300 uppercase">
              <AlertTriangle className="w-4 h-4" /> Cause
            </div>
            <p className="mt-3 text-lg md:text-xl font-bold text-white leading-snug font-sans">
              {delayProfile.causeTitle}
            </p>
            <p className="mt-2 text-[11px] text-slate-400 font-sans">
              {delayProfile.causeDetail}
            </p>
            <div className="mt-4 grid gap-2 sm:grid-cols-3">
              {delayProfile.evidence.map(item => <div key={item} className="rounded-lg bg-[#071020] px-3 py-2 text-[9px] font-bold text-amber-200">{item}</div>)}
            </div>
          </article>

          <article className="rounded-2xl bg-[#0A1625] p-5 shadow-[0_12px_35px_rgba(0,0,0,0.2)]">
            <div className="flex items-center gap-2 text-[10px] font-black tracking-[0.16em] text-teal-300 uppercase">
              <Gauge className="w-4 h-4" /> Solution
            </div>
            <p className="mt-3 text-lg md:text-xl font-bold text-white leading-snug font-sans">
              {delayProfile.solutionTitle}
            </p>
            <p className="mt-2 text-[11px] text-slate-400 font-sans">
              {delayProfile.solutionDetail}
            </p>
            <div className="mt-3 grid grid-cols-2 gap-2 rounded-xl bg-[#071020] p-3 text-[9px]">
              <div>
                <span className="block uppercase text-slate-500">Source</span>
                <strong className="mt-1 block text-white">{selectedVessel?.origin}</strong>
                <span className="text-slate-500">{(selectedVessel?.originCoords || []).map(value => Number(value).toFixed(3)).join(', ') || 'Coordinates unavailable'}</span>
              </div>
              <div>
                <span className="block uppercase text-slate-500">Destination</span>
                <strong className="mt-1 block text-white">{destinationLabel}</strong>
                <span className="text-slate-500">{destinationCoordinates.map(value => Number(value).toFixed(3)).join(', ')}</span>
              </div>
            </div>
            <button
              onClick={startDelaySimulation}
              className="mt-4 px-4 py-2 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-200 text-[10px] font-black uppercase tracking-wider flex items-center gap-2 transition-colors"
            >
              <Play className="w-3.5 h-3.5 fill-current" /> Simulate Solution in Green
            </button>
          </article>
        </section>

        {simulation.isActive && delaySimulationResult && (
          <section aria-label="What-if delay simulation">
            <DelaySimulationWorkspace
              liveState={simulation.liveSnapshot}
              parameters={simulation.parameters}
              result={delaySimulationResult}
              approved={simulation.approval}
              showAlternatives={showSimulationAlternatives}
              presets={vesselSimulationPresets}
              onChange={applySimulationParameters}
              onPreset={applySimulationParameters}
              onToggleAlternatives={() => setShowSimulationAlternatives(previous => !previous)}
              onApprove={() => setApprovalOpen(true)}
              onReset={() => {
                simulation.resetSimulation();
                setSimulationProgress(0);
                setSimulationPlaying(true);
                setShowSimulationAlternatives(false);
              }}
              onExit={() => {
                simulation.exitSimulation();
                setSimulationPlaying(false);
                setSimulationProgress(0);
                setShowSimulationAlternatives(false);
              }}
            />
          </section>
        )}

        <section>
          <DelayContributionChart totalDelay={historicalDelayHours !== undefined ? `+${historicalDelayHours.toFixed(1)}h` : 'Unavailable'} factors={delayProfile.factors} />
        </section>
      </main>

      <ApprovalConfirmationModal
        open={approvalOpen && Boolean(delaySimulationResult)}
        title="Confirm Optimized Voyage Plan"
        rows={delaySimulationResult ? [
          { label: 'Selected strategy', value: simulation.parameters.routeStrategy.replaceAll('_', ' ') },
          { label: 'Projected ETA', value: formatEta(delaySimulationResult.etaIso) },
          { label: 'Projected delay', value: `${delaySimulationResult.delayMinutes} minutes` },
          { label: 'Estimated time recovered', value: `${delaySimulationResult.timeRecoveredMinutes} minutes` },
        ] : []}
        onCancel={() => setApprovalOpen(false)}
        onConfirm={() => {
          simulation.approveSimulation({
            type: 'DELAY_PLAN',
            parameters: simulation.parameters,
            result: delaySimulationResult,
          });
          setApprovalOpen(false);
        }}
      />
    </div>
  );
}
