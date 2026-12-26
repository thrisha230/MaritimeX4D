import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Crosshair,
  Play,
  Radio,
  RotateCcw,
  Settings2,
  Sparkles,
} from 'lucide-react';
import RealMaritimeMap from '../components/RealMaritimeMap';
import CollisionSimulationWorkspace from '../components/simulation/CollisionSimulationWorkspace';
import {
  calculateCollisionAlternatives,
  calculateCollisionSimulation,
  calculateCollisionSimulationFrame,
} from '../simulation/simulationEngine';
import {
  collisionAlert,
  DEFAULT_COLLISION_THRESHOLDS,
  rankCollisionAlternatives,
  relativeMotionLabel,
  supportedCollisionCauses,
  validateCollisionSimulationRoute,
} from '../simulation/collisionDecisionSupport';
import useSimulationSession from '../simulation/useSimulationSession';
import { COLLISION_ENCOUNTER_CATALOG } from '../collisionEncounterCatalog';
import { useMaritime } from '../../context/MaritimeContext';
import {
  bearingToCardinal,
  calculateBearingDeg,
  calculateVesselEncounter,
  hasValidVesselPosition,
  haversineDistanceNm,
} from '../../utils/maritimeGeo';

const ENCOUNTER_RANGE_NM = 25;
const OPEN_SEA_DISPLAY_RANGE_NM = 150;
const MAX_VISIBLE_ENCOUNTERS = 5;
const PRIMARY_COLLISION_PAIR_IDS = Object.freeze(['VESSEL-001', 'VESSEL-006']);
const RISK_PRIORITY = { CRITICAL: 0, HIGH: 1, WARNING: 2, MEDIUM: 2, MODERATE: 2, LOW: 3, SAFE: 4 };
const AIS_FRESHNESS_WINDOW_MS = 15 * 60 * 1000;

const cloneSnapshot = value => {
  if (typeof structuredClone === 'function') return structuredClone(value);
  return JSON.parse(JSON.stringify(value));
};

const hasFreshAisTimestamp = vessel => {
  const timestamp = new Date(vessel?.timestamp || vessel?.lastUpdate || vessel?.updatedAt || '').getTime();
  return Number.isFinite(timestamp) && Math.abs(Date.now() - timestamp) <= AIS_FRESHNESS_WINDOW_MS;
};

const isPrimaryCollisionPair = pair => (
  PRIMARY_COLLISION_PAIR_IDS.includes(String(pair?.vesselAId))
  && PRIMARY_COLLISION_PAIR_IDS.includes(String(pair?.vesselBId))
);

const isOpenSeaVessel = vessel => (
  hasValidVesselPosition(vessel)
  && !vessel?.isPortVessel
  && !vessel?.isAnchored
  && !vessel?.isArrived
  && Number(vessel?.speed ?? vessel?.sog_knots ?? vessel?.sog ?? 0) >= 2
);

const currentSeaMidpoint = (own, target) => ([
  (Number(own.lon ?? own.longitude) + Number(target.lon ?? target.longitude)) / 2,
  (Number(own.lat ?? own.latitude) + Number(target.lat ?? target.latitude)) / 2,
]);

// Long-range CPA projections can cross a coastline even though both current
// AIS positions are offshore. Use the calculated CPA inside the warning
// horizon; otherwise keep the encounter focus between the underway vessels.
const openSeaRiskPosition = (assessment, own, target) => {
  const tcpaMinutes = Number(assessment?.tcpaMinutes);
  if (
    assessment?.encounterState === 'CONVERGING'
    && Number.isFinite(tcpaMinutes)
    && tcpaMinutes >= 0
    && tcpaMinutes <= DEFAULT_COLLISION_THRESHOLDS.warningTcpaMinutes
    && Array.isArray(assessment?.closestApproachPosition)
  ) {
    return assessment.closestApproachPosition.map(Number);
  }
  return currentSeaMidpoint(own, target).map(value => Number(value.toFixed(5)));
};

const toneForRisk = risk => {
  if (risk === 'CRITICAL') return 'text-red-400';
  if (risk === 'HIGH' || risk === 'WARNING' || risk === 'MEDIUM' || risk === 'MODERATE') return 'text-amber-300';
  if (risk === 'LOW') return 'text-cyan-300';
  return 'text-emerald-300';
};

const surfaceForRisk = risk => {
  if (risk === 'CRITICAL') return 'border-red-500/45 bg-red-950/25';
  if (risk === 'WARNING' || risk === 'HIGH' || risk === 'MEDIUM' || risk === 'MODERATE') return 'border-amber-500/35 bg-amber-950/20';
  return 'border-emerald-500/30 bg-emerald-950/15';
};

const riskColor = risk => ({
  CRITICAL: '#EF4444', HIGH: '#F97316', MEDIUM: '#F59E0B', LOW: '#38BDF8', SAFE: '#10B981',
}[risk] || '#10B981');

const riskDisplayLabel = risk => {
  if (risk === 'CRITICAL' || risk === 'HIGH') return 'HIGH RISK';
  if (risk === 'WARNING' || risk === 'MEDIUM' || risk === 'MODERATE') return 'WARNING';
  return 'SAFE';
};

const pairZoom = separationNm => {
  if (separationNm <= 1) return 14.2;
  if (separationNm <= 3) return 13.2;
  if (separationNm <= 8) return 11.8;
  if (separationNm <= 15) return 10.4;
  return 9.3;
};

const encounterCamera = pair => {
  const collisionPosition = pair?.collisionPosition;
  if (!Array.isArray(collisionPosition) || collisionPosition.length < 2) {
    return { center: [79.760, 6.950], zoom: 9.3 };
  }
  const center = collisionPosition.map(Number);
  const contextRangeNm = Math.max(1, Math.min(25, Number(pair?.separation || 0)));
  return { center, zoom: pairZoom(contextRangeNm) };
};

const colregRuleFor = relativeMotion => ({
  'HEAD-ON': 'Rule 14',
  CROSSING: 'Rule 15',
  OVERTAKING: 'Rule 13',
}[relativeMotion] || 'Continuous watch');

const nearestPortContext = (coordinates, ports) => {
  if (!Array.isArray(coordinates) || !Array.isArray(ports) || ports.length === 0) {
    return { label: 'Open water · nearest port unavailable', distanceNm: null, port: null };
  }
  const [longitude, latitude] = coordinates.map(Number);
  const candidates = ports
    .filter(port => Number.isFinite(Number(port.lat)) && Number.isFinite(Number(port.lon)))
    .map(port => ({
      port,
      distanceNm: haversineDistanceNm(latitude, longitude, Number(port.lat), Number(port.lon)),
    }))
    .sort((left, right) => left.distanceNm - right.distanceNm);
  if (!candidates.length) return { label: 'Open water · nearest port unavailable', distanceNm: null, port: null };
  const nearest = candidates[0];
  const bearing = calculateBearingDeg(Number(nearest.port.lat), Number(nearest.port.lon), latitude, longitude);
  return {
    ...nearest,
    bearing,
    cardinal: bearingToCardinal(bearing),
    label: `${nearest.distanceNm.toFixed(1)} NM ${bearingToCardinal(bearing)} of ${nearest.port.name} (${nearest.port.code})`,
  };
};

const maneuverTitle = (option, currentSpeed) => {
  const courseChange = Number(option.courseChangeDegrees || 0);
  const speedChange = Number(option.result.speedKnots) - Number(currentSpeed);
  if (Math.abs(courseChange) >= 0.5) {
    return `${courseChange > 0 ? 'Starboard' : 'Port'} ${Math.abs(courseChange).toFixed(0)}° · ${option.result.speedKnots.toFixed(1)} kn`;
  }
  if (speedChange < -0.5) return `Reduce speed to ${option.result.speedKnots.toFixed(1)} kn`;
  if (speedChange > 0.5) return `Increase speed to ${option.result.speedKnots.toFixed(1)} kn`;
  return 'Maintain course and monitor';
};

const maneuverTypeLabel = (option, currentSpeed) => {
  const courseChange = Number(option.courseChangeDegrees || 0);
  const proposedSpeed = Number(option.result?.speedKnots ?? currentSpeed);
  if (courseChange > 0.5) return 'Starboard course alteration';
  if (courseChange < -0.5) return 'Port course alteration';
  if (proposedSpeed < Number(currentSpeed) - 0.1) return 'Speed reduction';
  return 'Maintain and monitor';
};

function CollapsiblePanel({ title, icon, open, onToggle, badge, children, tone = 'text-white' }) {
  return (
    <section className="overflow-hidden rounded-xl border border-slate-800/80 bg-[#0A1326]">
      <button type="button" onClick={onToggle} aria-expanded={open} className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left">
        <span className={`flex items-center gap-2 text-xs font-black uppercase tracking-[0.14em] ${tone}`}>{icon}{title}</span>
        <span className="flex items-center gap-2 text-[10px] text-slate-500">{badge}{open ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}</span>
      </button>
      {open && <div className="border-t border-slate-800/70 p-3.5">{children}</div>}
    </section>
  );
}

export default function CollisionRisk() {
  const maritime = useMaritime();
  const stableCollisionVesselsRef = useRef([]);
  if (!Array.isArray(maritime?.vessels)) {
    return (
      <div className="flex h-full min-h-[420px] items-center justify-center bg-[#070D1E] text-slate-300">
        <div className="rounded-xl border border-slate-800 bg-[#0A1225] px-5 py-4 text-sm"><Radio className="mr-2 inline h-4 w-4 animate-pulse text-cyan-300" />Loading AIS vessel positions…</div>
      </div>
    );
  }

  const validPositionCount = maritime.vessels.filter(hasValidVesselPosition).length;
  if (validPositionCount >= 2) {
    stableCollisionVesselsRef.current = maritime.vessels;
  }
  const collisionVessels = validPositionCount >= 2
    ? maritime.vessels
    : stableCollisionVesselsRef.current;
  if (collisionVessels.filter(hasValidVesselPosition).length < 2) {
    return (
      <div className="flex h-full min-h-[420px] items-center justify-center bg-[#070D1E] p-5 text-slate-300">
        <div className="max-w-lg rounded-xl border border-amber-800/60 bg-amber-950/20 px-5 py-4 text-center">
          <AlertTriangle className="mx-auto mb-2 h-5 w-5 text-amber-300" />
          <div className="font-black text-white">No vessel encounters available</div>
          <p className="mt-1 text-sm text-slate-400">At least two AIS vessels with valid latitude and longitude are required.</p>
        </div>
      </div>
    );
  }

  return <CollisionRiskWorkspace maritime={{ ...maritime, vessels: collisionVessels }} />;
}

function CollisionRiskWorkspace({ maritime }) {
  const { vessels, ports, aisStatus, setSelectedVesselId: setSharedSelectedVesselId } = maritime;
  const [selectedPairId, setSelectedPairId] = useState('');
  const [thresholds, setThresholds] = useState({ ...DEFAULT_COLLISION_THRESHOLDS });
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [causesOpen, setCausesOpen] = useState(true);
  const [solutionsOpen, setSolutionsOpen] = useState(true);
  const [selectedSolutionId, setSelectedSolutionId] = useState('');
  const [simulationOpen, setSimulationOpen] = useState(true);
  const [simulationProgress, setSimulationProgress] = useState(0);
  const [isSimulationPlaying, setIsSimulationPlaying] = useState(false);
  const [simulationLock, setSimulationLock] = useState(null);
  const [selectedDemoPairId, setSelectedDemoPairId] = useState(COLLISION_ENCOUNTER_CATALOG[0].id);
  const simulation = useSimulationSession();

  const validVessels = useMemo(
    () => vessels.filter(hasValidVesselPosition),
    [vessels],
  );

  // Use the shared AIS fleet exactly as supplied. The visible encounter list is
  // capped below, so background vessels can support calculations without
  // creating additional selectable collision cases.
  const encounterVessels = validVessels.filter(isOpenSeaVessel);

  const encounters = useMemo(() => {
    const pairs = [];
    for (let ownIndex = 0; ownIndex < encounterVessels.length; ownIndex += 1) {
      for (let targetIndex = ownIndex + 1; targetIndex < encounterVessels.length; targetIndex += 1) {
        const own = encounterVessels[ownIndex];
        const target = encounterVessels[targetIndex];
        const assessment = calculateVesselEncounter(own, target);
        if (!assessment) continue;
        const isPrimaryPair = PRIMARY_COLLISION_PAIR_IDS.includes(String(own.id))
          && PRIMARY_COLLISION_PAIR_IDS.includes(String(target.id));
        if (!isPrimaryPair && assessment.separationNm > OPEN_SEA_DISPLAY_RANGE_NM) continue;
        const ids = [String(own.id), String(target.id)].sort();
        const ownCourse = Number(own.course ?? own.heading ?? 0);
        const targetCourse = Number(target.course ?? target.heading ?? 0);
        const rawCourseDifference = Math.abs(ownCourse - targetCourse) % 360;
        const collisionPosition = openSeaRiskPosition(assessment, own, target);
        const collisionLocation = nearestPortContext(collisionPosition, ports);
        pairs.push({
          id: `ENC-${ids[0]}--${ids[1]}`,
          vesselA: own.name || String(own.id),
          vesselB: target.name || String(target.id),
          vesselAId: own.id,
          vesselBId: target.id,
          vesselARecord: own,
          vesselBRecord: target,
          cpa: assessment.cpaNm,
          tcpa: Math.max(0, assessment.tcpaMinutes ?? 0),
          risk: assessment.riskCategory,
          encounterState: assessment.encounterState,
          separation: assessment.separationNm,
          relativeSpeed: assessment.relativeSpeedKnots,
          ownPosition: [Number(own.lon ?? own.longitude), Number(own.lat ?? own.latitude)],
          targetPosition: [Number(target.lon ?? target.longitude), Number(target.lat ?? target.latitude)],
          collisionPosition,
          collisionLocation,
          ownSpeed: Number(own.speed ?? own.sog_knots ?? own.sog ?? 0),
          ownCourse,
          targetSpeed: Number(target.speed ?? target.sog_knots ?? target.sog ?? 0),
          targetCourse,
          courseDifference: Math.min(rawCourseDifference, 360 - rawCourseDifference),
          method: assessment.method,
          riskColor: riskColor(assessment.riskCategory),
        });
      }
    }

    const rankPairs = candidates => [...candidates].sort((left, right) => (
      (RISK_PRIORITY[left.risk] - RISK_PRIORITY[right.risk])
      || (left.tcpa - right.tcpa)
      || (left.cpa - right.cpa)
      || (left.separation - right.separation)
      || left.id.localeCompare(right.id)
    ));

    const riskPairs = pairs.filter(pair => (
      pair.encounterState === 'CONVERGING'
      && pair.cpa <= thresholds.warningCpaNm
      && pair.tcpa > 0
      && pair.tcpa <= thresholds.warningTcpaMinutes
      && collisionAlert(pair, thresholds) !== 'SAFE'
    ));
    const primaryPair = rankPairs(riskPairs)[0] || rankPairs(pairs)[0];
    const additionalPairLimit = primaryPair ? MAX_VISIBLE_ENCOUNTERS - 1 : MAX_VISIBLE_ENCOUNTERS;
    const rankedDisplayPairs = riskPairs.length ? riskPairs : pairs;
    const nearbyPairs = rankPairs(rankedDisplayPairs.filter(pair => pair.id !== primaryPair?.id));
    const selectedIds = new Set(nearbyPairs.slice(0, additionalPairLimit).map(pair => pair.id));
    if (primaryPair) selectedIds.add(primaryPair.id);
    const supportingPairs = nearbyPairs.slice(0, additionalPairLimit);
    return primaryPair ? [primaryPair, ...supportingPairs] : supportingPairs;
  }, [encounterVessels, ports, thresholds]);

  const demoPairs = useMemo(() => {
    const buildDemoPair = (id, own, target) => {
      const assessment = calculateVesselEncounter(own, target);
      const collisionPosition = openSeaRiskPosition(assessment, own, target);
      const rawCourseDifference = Math.abs(own.course - target.course) % 360;
      return {
        id,
        isDemo: true,
        vesselA: own.name,
        vesselB: target.name,
        vesselAId: own.id,
        vesselBId: target.id,
        vesselARecord: own,
        vesselBRecord: target,
        cpa: assessment.cpaNm,
        tcpa: Math.max(0, assessment.tcpaMinutes ?? 0),
        risk: assessment.riskCategory,
        encounterState: assessment.encounterState,
        separation: assessment.separationNm,
        relativeSpeed: assessment.relativeSpeedKnots,
        ownPosition: [own.lon, own.lat],
        targetPosition: [target.lon, target.lat],
        collisionPosition,
        collisionLocation: nearestPortContext(collisionPosition, ports),
        ownSpeed: own.speed,
        ownCourse: own.course,
        targetSpeed: target.speed,
        targetCourse: target.course,
        courseDifference: Math.min(rawCourseDifference, 360 - rawCourseDifference),
        method: assessment.method,
        riskColor: riskColor(assessment.riskCategory),
      };
    };
    return COLLISION_ENCOUNTER_CATALOG.map(pair => buildDemoPair(pair.id, pair.own, pair.target));
  }, [ports]);
  const selectedDemoPair = demoPairs.find(pair => pair.id === selectedDemoPairId);
  const availableActivePair = selectedDemoPair
    || encounters.find(pair => pair.id === selectedPairId)
    || encounters[0]
    || demoPairs[0];
  const activePair = simulationLock?.pair || availableActivePair;
  const activePairAlert = collisionAlert(activePair, thresholds);
  const selectedEncounterIsRisky = activePairAlert !== 'SAFE';
  const displayedEncounters = [simulationLock?.pair, ...demoPairs]
    .filter(Boolean)
    .filter((pair, index, pairs) => pairs.findIndex(item => item.id === pair.id) === index);
  const collisionPageVessels = useMemo(() => {
    const visibleIds = new Set(displayedEncounters.flatMap(pair => [pair.vesselAId, pair.vesselBId]).map(String));
    return vessels.filter(vessel => visibleIds.has(String(vessel.id)));
  }, [displayedEncounters, vessels]);

  useEffect(() => {
    if (simulation.isActive || simulationLock) return;
    if (availableActivePair && availableActivePair.id !== selectedPairId) {
      setSelectedPairId(availableActivePair.id);
      setSelectedSolutionId('');
    }
  }, [availableActivePair, selectedPairId, simulation.isActive, simulationLock]);

  const [customCenter, setCustomCenter] = useState(() => encounterCamera(activePair).center);
  const [customZoom, setCustomZoom] = useState(() => encounterCamera(activePair).zoom);
  const [cameraTrigger, setCameraTrigger] = useState(0);

  useEffect(() => {
    if (simulation.isActive || simulationLock) return;
    const camera = encounterCamera(activePair);
    setCustomCenter(camera.center);
    setCustomZoom(camera.zoom);
    setCameraTrigger(previous => previous + 1);
  }, [activePair?.id]);

  const relativeMotion = relativeMotionLabel(activePair);
  const colregRule = colregRuleFor(relativeMotion);
  const predictedCollision = activePairAlert;
  const causes = useMemo(() => supportedCollisionCauses(activePair, thresholds), [activePair, thresholds]);

  const liveEncounterState = useMemo(() => ({
    ownVesselId: activePair.vesselAId,
    targetVesselId: activePair.vesselBId,
    ownVesselName: activePair.vesselA,
    targetVesselName: activePair.vesselB,
    ownVesselType: activePair.vesselARecord.type || 'Vessel',
    ownVesselLengthM: Number(activePair.vesselARecord.length || 0),
    ownPosition: [...activePair.ownPosition],
    targetPosition: [...activePair.targetPosition],
    ownSpeedKnots: activePair.ownSpeed,
    ownCourseDegrees: activePair.ownCourse,
    targetSpeedKnots: activePair.targetSpeed,
    targetCourseDegrees: activePair.targetCourse,
    cpaNm: activePair.cpa,
    tcpaMinutes: activePair.tcpa,
    relativeClosingSpeedKnots: activePair.relativeSpeed,
    riskLevel: activePair.risk,
    alertLevel: predictedCollision,
    relativeMotion,
    encounterState: activePair.encounterState,
    colregRule,
    thresholds,
  }), [activePair, colregRule, predictedCollision, relativeMotion, thresholds]);

  const baselineEncounterProjection = useMemo(() => calculateCollisionSimulation(
    liveEncounterState,
    {
      label: 'Original collision trajectory',
      courseChangeDegrees: 0,
      speedKnots: liveEncounterState.ownSpeedKnots,
      startDelayMinutes: 0,
    },
  ), [liveEncounterState]);

  const nearbyEncounterStates = useMemo(() => collisionPageVessels
    .filter(vessel => vessel.id !== activePair.vesselAId && vessel.id !== activePair.vesselBId)
    .map(vessel => {
      const assessment = calculateVesselEncounter(activePair.vesselARecord, vessel);
      if (!assessment || assessment.separationNm > ENCOUNTER_RANGE_NM) return null;
      return {
        ownVesselId: activePair.vesselAId,
        targetVesselId: vessel.id,
        targetVesselName: vessel.name || String(vessel.id),
        ownPosition: [...activePair.ownPosition],
        targetPosition: [Number(vessel.lon ?? vessel.longitude), Number(vessel.lat ?? vessel.latitude)],
        ownSpeedKnots: activePair.ownSpeed,
        ownCourseDegrees: activePair.ownCourse,
        targetSpeedKnots: Number(vessel.speed ?? vessel.sog_knots ?? vessel.sog ?? 0),
        targetCourseDegrees: Number(vessel.course ?? vessel.heading ?? 0),
        cpaNm: assessment.cpaNm,
        tcpaMinutes: Math.max(0, assessment.tcpaMinutes ?? 0),
        relativeClosingSpeedKnots: assessment.relativeSpeedKnots,
        riskLevel: assessment.riskCategory,
        encounterState: assessment.encounterState,
        thresholds,
        colregRule: 'COLREGs',
      };
    })
    .filter(Boolean), [activePair, collisionPageVessels, thresholds]);

  const rankedAlternatives = useMemo(() => (
    selectedEncounterIsRisky
      ? rankCollisionAlternatives(
        calculateCollisionAlternatives(liveEncounterState, nearbyEncounterStates),
        liveEncounterState,
      )
      : []
  ), [liveEncounterState, nearbyEncounterStates, selectedEncounterIsRisky]);
  const solutionOptions = useMemo(() => [
    rankedAlternatives.find(option => Number(option.courseChangeDegrees) > 0),
    rankedAlternatives.find(option => (
      Math.abs(Number(option.courseChangeDegrees)) < 0.5
      && Number(option.result.speedKnots) < Number(liveEncounterState.ownSpeedKnots)
    )),
    rankedAlternatives.find(option => Number(option.courseChangeDegrees) < 0),
  ].filter(Boolean).map(option => {
    const routeAssessment = validateCollisionSimulationRoute(
      liveEncounterState,
      option.result,
      ports,
      option.nearbyImpact,
      option,
    );
    return { ...option, routeAssessment };
  }).filter(option => option.routeAssessment.meaningfulCpaImprovement), [liveEncounterState, ports, rankedAlternatives]);
  const feasibleSolutions = solutionOptions.filter(option => (
    option.vesselFeasible && option.routeAssessment.canSimulate
  ));
  const safeFeasibleSolutions = feasibleSolutions.filter(option => option.routeAssessment.passesSafetyChecks);
  const recommendedManeuver = [...(
    safeFeasibleSolutions.length
      ? safeFeasibleSolutions
      : feasibleSolutions.length
        ? feasibleSolutions
        : solutionOptions
  )]
    .sort((left, right) => left.score - right.score)[0];
  const selectedManeuver = solutionOptions.find(option => option.id === selectedSolutionId)
    || recommendedManeuver;
  const selectedRouteAssessment = selectedManeuver?.routeAssessment || null;

  useEffect(() => {
    if (!selectedManeuver) return;
    if (!solutionOptions.some(option => option.id === selectedSolutionId)) {
      setSelectedSolutionId(selectedManeuver.id);
    }
  }, [selectedManeuver, selectedSolutionId, solutionOptions]);

  const calculatedSimulationResult = useMemo(() => {
    if (!simulation.isActive || !simulation.liveSnapshot || !simulation.parameters) return null;
    return calculateCollisionSimulation(simulation.liveSnapshot, simulation.parameters);
  }, [simulation.isActive, simulation.liveSnapshot, simulation.parameters]);
  const simulationResult = simulationLock?.result || calculatedSimulationResult;
  const simulationSnapshot = simulationLock?.liveState || simulation.liveSnapshot;

  const simulationRouteAssessment = useMemo(() => {
    if (simulationLock?.routeAssessment) return simulationLock.routeAssessment;
    if (!simulationResult || !simulationSnapshot || !selectedManeuver) return selectedRouteAssessment;
    return validateCollisionSimulationRoute(
      simulationSnapshot,
      simulationResult,
      ports,
      selectedManeuver.nearbyImpact,
      selectedManeuver,
    );
  }, [ports, selectedManeuver, selectedRouteAssessment, simulationLock, simulationResult, simulationSnapshot]);

  useEffect(() => {
    if (!import.meta.env.DEV || !simulationLock || !simulationResult) return;
    console.debug('[Collision simulation verification]', {
      encounterId: simulationLock.encounterId,
      ownShip: {
        id: simulationLock.selectedVesselId,
        name: simulationSnapshot.ownVesselName,
        position: simulationSnapshot.ownPosition,
        courseDegrees: simulationSnapshot.ownCourseDegrees,
        speedKnots: simulationSnapshot.ownSpeedKnots,
      },
      targetShip: {
        id: simulationLock.targetVesselId,
        name: simulationSnapshot.targetVesselName,
        position: simulationSnapshot.targetPosition,
        courseDegrees: simulationSnapshot.targetCourseDegrees,
        speedKnots: simulationSnapshot.targetSpeedKnots,
      },
      relativePositionNm: simulationResult.debug?.relativePositionNm,
      relativeVelocityKnots: simulationResult.debug?.initialRelativeVelocityKnots,
      baseline: { cpaNm: simulationSnapshot.cpaNm, tcpaMinutes: simulationSnapshot.tcpaMinutes },
      maneuver: simulationLock.maneuver,
      simulated: {
        cpaNm: simulationResult.cpaNm,
        tcpaMinutes: simulationResult.tcpaMinutes,
        cpaImprovementNm: simulationResult.cpaNm - simulationSnapshot.cpaNm,
        risk: simulationRouteAssessment?.calculatedAlert || simulationResult.riskLevel,
      },
    });
  }, [simulationLock, simulationResult, simulationRouteAssessment, simulationSnapshot]);

  const simulationFrame = useMemo(() => {
    if (!simulation.isActive || !simulationSnapshot || !simulationResult) return null;
    return calculateCollisionSimulationFrame(
      simulationSnapshot,
      simulationResult,
      simulationProgress,
    );
  }, [simulation.isActive, simulationSnapshot, simulationProgress, simulationResult]);

  const simulatedAlert = simulationFrame
    ? collisionAlert({ cpaNm: simulationFrame.cpaNm, tcpaMinutes: simulationFrame.tcpaMinutes, encounterState: simulationFrame.encounterState }, thresholds)
    : null;
  const collisionRiskLabel = riskDisplayLabel(predictedCollision);
  const simulatedRiskLabel = simulationFrame ? riskDisplayLabel(simulatedAlert || simulationFrame.riskLevel) : null;

  useEffect(() => {
    if (!simulation.isActive || !isSimulationPlaying) return undefined;
    const timer = window.setInterval(() => {
      setSimulationProgress(previous => {
        const next = Math.min(1, previous + (100 / 12000));
        if (next >= 1) setIsSimulationPlaying(false);
        return next;
      });
    }, 100);
    return () => window.clearInterval(timer);
  }, [isSimulationPlaying, simulation.isActive]);

  const focusEncounter = useCallback(() => {
    const camera = encounterCamera(activePair);
    setCustomCenter(camera.center);
    setCustomZoom(camera.zoom);
    setCameraTrigger(previous => previous + 1);
  }, [activePair]);

  const selectEncounter = useCallback(pairId => {
    const pair = displayedEncounters.find(item => item.id === pairId);
    if (!pair) return;
    setSimulationLock(null);
    setSelectedDemoPairId(pair.isDemo ? pair.id : null);
    setSelectedPairId(pairId);
    setSelectedSolutionId('');
    setSharedSelectedVesselId(pair.vesselAId);
    simulation.exitSimulation();
    setSimulationProgress(0);
    setIsSimulationPlaying(false);
    const camera = encounterCamera(pair);
    setCustomCenter(camera.center);
    setCustomZoom(camera.zoom);
    setCameraTrigger(previous => previous + 1);
  }, [displayedEncounters, setSharedSelectedVesselId, simulation.exitSimulation]);

  const selectVesselEncounter = useCallback(vessel => {
    const vesselId = String(vessel?.id || '');
    const pair = encounters.find(item => (
      String(item.vesselAId) === vesselId || String(item.vesselBId) === vesselId
    ));
    if (pair) selectEncounter(pair.id);
  }, [encounters, selectEncounter]);

  const selectSolution = useCallback(solutionId => {
    if (simulation.isActive) return;
    setSelectedSolutionId(solutionId);
  }, [simulation.isActive]);

  const startSimulation = useCallback(option => {
    const selected = option || selectedManeuver;
    if (!selected) return;
    const parameters = {
      label: selected.label,
      courseChangeDegrees: selected.courseChangeDegrees,
      speedKnots: selected.result?.speedKnots ?? selected.speedKnots ?? liveEncounterState.ownSpeedKnots,
      startDelayMinutes: selected.startDelayMinutes || 0,
    };
    const capturedLiveState = cloneSnapshot(liveEncounterState);
    const baselineResult = calculateCollisionSimulation(capturedLiveState, {
      label: 'Original predicted trajectory',
      courseChangeDegrees: 0,
      speedKnots: capturedLiveState.ownSpeedKnots,
      startDelayMinutes: 0,
    });
    const liveStateSnapshot = Object.freeze({
      ...capturedLiveState,
      cpaNm: baselineResult.cpaNm,
      tcpaMinutes: baselineResult.tcpaMinutes,
      relativeClosingSpeedKnots: baselineResult.relativeClosingSpeedKnots,
      encounterState: baselineResult.encounterState,
      relativeMotion: baselineResult.relativeMotion,
      riskLevel: baselineResult.riskLevel,
      alertLevel: collisionAlert(baselineResult, thresholds),
      originalPredictedTrajectory: cloneSnapshot(baselineResult.projectedTrajectory),
    });
    const pairSnapshot = {
      ...cloneSnapshot(activePair),
      cpa: baselineResult.cpaNm,
      tcpa: baselineResult.tcpaMinutes,
      encounterState: baselineResult.encounterState,
      risk: baselineResult.riskLevel,
      relativeSpeed: baselineResult.relativeClosingSpeedKnots,
      collisionPosition: cloneSnapshot(baselineResult.closestApproachPosition),
    };
    const resultSnapshot = calculateCollisionSimulation(liveStateSnapshot, parameters);
    const routeAssessmentSnapshot = validateCollisionSimulationRoute(
      liveStateSnapshot,
      resultSnapshot,
      cloneSnapshot(ports),
      cloneSnapshot(selected.nearbyImpact),
      cloneSnapshot(selected),
    );
    const originalRoute = cloneSnapshot(
      activePair.vesselARecord.plannedRoute
      || activePair.vesselARecord.predictedRoute
      || [],
    );
    setSimulationLock({
      sessionId: `${activePair.id}-${Date.now()}`,
      encounterId: activePair.id,
      selectedVesselId: activePair.vesselAId,
      targetVesselId: activePair.vesselBId,
      pair: pairSnapshot,
      liveState: liveStateSnapshot,
      originalRoute,
      maneuver: cloneSnapshot(selected),
      baselineResult,
      result: resultSnapshot,
      routeAssessment: routeAssessmentSnapshot,
      mapViewport: {
        center: cloneSnapshot(customCenter),
        zoom: customZoom,
        bearing: 20,
        pitch: 55,
      },
    });
    simulation.startSimulation(liveStateSnapshot, parameters);
    setSimulationOpen(true);
    setSimulationProgress(0);
    setIsSimulationPlaying(true);
  }, [activePair, customCenter, customZoom, liveEncounterState, ports, selectedManeuver, simulation.startSimulation, thresholds]);

  const replaySimulation = () => {
    setSimulationProgress(0);
    setIsSimulationPlaying(true);
  };

  const resetSimulation = () => {
    setSimulationLock(null);
    simulation.exitSimulation();
    setSimulationProgress(0);
    setIsSimulationPlaying(false);
  };

  const mapPair = {
    id: activePair.id,
    label: `${activePair.vesselA} vs ${activePair.vesselB}`,
    vesselA: activePair.vesselAId,
    vesselB: activePair.vesselBId,
    vesselAName: activePair.vesselA,
    vesselBName: activePair.vesselB,
    cpa: `${activePair.cpa.toFixed(2)} NM`,
    tcpa: `${activePair.tcpa.toFixed(1)} min`,
    risk: activePair.risk,
    alert: predictedCollision,
    coords: activePair.collisionPosition,
    vesselACoords: activePair.ownPosition,
    vesselBCoords: activePair.targetPosition,
    ownSpeed: activePair.ownSpeed,
    ownCourse: activePair.ownCourse,
    targetSpeed: activePair.targetSpeed,
    targetCourse: activePair.targetCourse,
    locationName: activePair.collisionLocation.label,
    separation: activePair.separation,
    warningCpaNm: thresholds.warningCpaNm,
    riskColor: predictedCollision === 'CRITICAL' ? '#EF4444' : predictedCollision === 'WARNING' ? '#F59E0B' : '#22D3EE',
    vesselACurrentRoute: simulationLock?.baselineResult?.projectedTrajectory
      || baselineEncounterProjection.projectedTrajectory,
    vesselBPredictedRoute: simulationLock?.baselineResult?.targetProjectedTrajectory
      || baselineEncounterProjection.targetProjectedTrajectory,
  };
  const mapPairs = displayedEncounters.map(pair => ({
    ...pair,
    warningCpaNm: thresholds.warningCpaNm,
    selected: pair.id === activePair.id,
  }));

  const isRecordedData = !aisStatus?.isLive
    || !activePair.vesselARecord.isLiveAIS
    || !activePair.vesselBRecord.isLiveAIS
    || !hasFreshAisTimestamp(activePair.vesselARecord)
    || !hasFreshAisTimestamp(activePair.vesselBRecord);

  return (
    <div className="h-full w-full overflow-y-auto bg-[#070D1E] font-mono text-slate-100 custom-scrollbar">
      <header className="border-b border-slate-900/90 bg-[#071022] px-4 py-3 lg:px-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <span className={`h-2.5 w-2.5 rounded-full ${predictedCollision === 'CRITICAL' ? 'bg-red-500' : predictedCollision === 'WARNING' ? 'bg-amber-400' : 'bg-emerald-400'} shadow-[0_0_12px_currentColor]`} />
              <h1 className="text-base font-black uppercase tracking-[0.09em] text-white lg:text-lg">Collision Risk Analysis</h1>
              <span className={`rounded-full border px-2.5 py-1 text-[10px] font-black ${surfaceForRisk(predictedCollision)} ${toneForRisk(predictedCollision)}`}>Risk level: {collisionRiskLabel}</span>
              {predictedCollision === 'SAFE' && <span className="rounded-full border border-emerald-700/60 bg-emerald-950/40 px-2.5 py-1 text-[10px] font-black text-emerald-300">NO ACTIVE COLLISION RISK</span>}
              {activePair.isDemo && <span className="rounded-full border border-violet-500/60 bg-violet-950/50 px-2.5 py-1 text-[10px] font-black text-violet-200">DEMO COLLISION SCENARIO</span>}
              {isPrimaryCollisionPair(activePair) && <span className="rounded-full border border-cyan-400/60 bg-cyan-950/70 px-2 py-1 text-[9px] font-black text-cyan-200">PRIMARY · MSC LONDON / ATLANTIC CARRIER</span>}
              <span className={`rounded-full border px-2 py-1 text-[9px] font-black ${isRecordedData ? 'border-amber-700/60 bg-amber-950/40 text-amber-300' : 'border-emerald-800/60 bg-emerald-950/40 text-emerald-300'}`}>{isRecordedData ? 'RECORDED AIS' : 'LIVE AIS'} · {displayedEncounters.length} OPEN-SEA PAIRS</span>
            </div>
            <p className="mt-1 text-xs text-slate-400">Geographic AIS positions preserved · {activePair.vesselA} vs {activePair.vesselB}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label className="sr-only" htmlFor="collision-encounter-select">Selected vessel encounter</label>
            <select id="collision-encounter-select" value={activePair.id} onChange={event => selectEncounter(event.target.value)} className="max-w-[330px] rounded-lg border border-slate-700 bg-[#0B1529] px-3 py-2 text-xs font-bold text-white outline-none focus:border-cyan-400">
              {displayedEncounters.map(pair => <option key={pair.id} value={pair.id}>{pair.isDemo ? 'DEMO PAIR · ' : isPrimaryCollisionPair(pair) ? '★ PRIMARY · ' : ''}{pair.vesselA} vs {pair.vesselB} · {riskDisplayLabel(collisionAlert(pair, thresholds))} · CPA {pair.cpa.toFixed(2)} NM · TCPA {pair.encounterState === 'CONVERGING' ? `${pair.tcpa.toFixed(1)} min` : 'Diverging'}</option>)}
            </select>
            <button type="button" onClick={focusEncounter} className="rounded-lg border border-slate-700 bg-[#0B1529] p-2 text-slate-300 hover:border-cyan-700 hover:text-cyan-200" title="Focus selected encounter"><Crosshair className="h-4 w-4" /></button>
            <div className="relative">
              <button type="button" onClick={() => setSettingsOpen(previous => !previous)} aria-expanded={settingsOpen} className="rounded-lg border border-slate-700 bg-[#0B1529] p-2 text-slate-300 hover:border-cyan-700 hover:text-cyan-200" title="Configure collision thresholds"><Settings2 className="h-4 w-4" /></button>
              {settingsOpen && (
                <div className="absolute right-0 top-full z-50 mt-2 w-72 rounded-xl border border-slate-700 bg-[#0A1428] p-4 shadow-2xl">
                  <div className="text-[10px] font-black uppercase tracking-[0.14em] text-white">Risk thresholds</div>
                  <div className="mt-3 grid grid-cols-2 gap-3">
                    {[
                      ['criticalCpaNm', 'Critical CPA', 'NM', 0.1],
                      ['warningCpaNm', 'Warning CPA', 'NM', 0.1],
                      ['criticalTcpaMinutes', 'Critical TCPA', 'min', 1],
                      ['warningTcpaMinutes', 'Warning horizon', 'min', 5],
                    ].map(([key, label, unit, step]) => (
                      <label key={key} className="text-[9px] uppercase text-slate-400">{label}
                        <span className="mt-1 flex items-center gap-1 rounded-lg border border-slate-700 bg-[#071020] px-2">
                          <input type="number" min={step} step={step} value={thresholds[key]} onChange={event => setThresholds(previous => ({ ...previous, [key]: Math.max(step, Number(event.target.value) || step) }))} className="w-full bg-transparent py-2 text-xs font-bold text-white outline-none" />
                          <span className="text-[9px] text-slate-500">{unit}</span>
                        </span>
                      </label>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      <main className="space-y-3 p-3 lg:px-5 lg:pb-6 lg:pt-4">
        <section className="grid min-h-[700px] grid-cols-1 gap-3 xl:grid-cols-[minmax(0,4.5fr)_minmax(280px,1fr)]" aria-label="Collision decision workspace">
          <div className="space-y-2">
          <div className="relative h-[72vh] min-h-[650px] max-h-[900px] overflow-hidden rounded-xl border border-slate-800/80 bg-[#081020] shadow-[0_18px_55px_rgba(0,0,0,0.35)]">
            <RealMaritimeMap
              mode="collision"
              height="100%"
              showControls={true}
              customCenter={customCenter}
              customZoom={customZoom}
              customPitch={55}
              customBearing={20}
              cameraTrigger={cameraTrigger}
              overrideVessels={collisionPageVessels}
              collisionPair={mapPair}
              collisionPairs={mapPairs}
              collisionSolution={null}
              isManeuverEngaged={simulation.isActive}
              maneuverType="SIMULATION"
              collisionSimulation={simulationResult}
              collisionSimulationSafety={simulationRouteAssessment}
              collisionSimulationProgress={simulationProgress}
              onLocateCollision={focusEncounter}
              onSelectVessel={selectVesselEncounter}
            />

            <div className="pointer-events-none absolute left-3 top-3 z-30 max-w-[calc(100%-1.5rem)] rounded-lg border border-slate-700/70 bg-[#050B18]/92 px-3 py-2 shadow-xl backdrop-blur">
              <div className="flex flex-wrap items-center gap-2 text-[9px] font-black uppercase tracking-wider text-slate-400">
                <span className="text-cyan-300">Selected open-sea encounter · {displayedEncounters.length} pairs</span><span>·</span><span>{activePair.separation.toFixed(2)} NM apart</span>
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-3 text-[10px] text-slate-300">
                <span className={`flex items-center gap-1.5 ${predictedCollision === 'SAFE' ? 'text-cyan-300' : 'text-red-300'}`}><i className={`w-5 border-t-[3px] border-dashed ${predictedCollision === 'SAFE' ? 'border-cyan-400' : 'border-red-500'}`} /> {predictedCollision === 'SAFE' ? 'CURRENT NAVIGATION PATH' : 'COLLISION RISK PATH'}</span>
                {simulation.isActive && simulationRouteAssessment?.passesSafetyChecks && <span className="flex items-center gap-1.5 text-[#7CFFAC]"><i className="w-5 border-t-[5px] border-[#00FF66] shadow-[0_0_7px_#00FF66]" /> VALIDATED SAFE SIMULATION PATH</span>}
                {simulation.isActive && !simulationRouteAssessment?.passesSafetyChecks && <span className="font-black text-amber-300">REVIEW · SAFE CLEARANCE NOT VERIFIED</span>}
              </div>
            </div>

            {simulation.isActive && simulationResult && (
              <div className="pointer-events-none absolute bottom-3 left-3 z-30 rounded-lg border border-cyan-800/60 bg-cyan-950/85 px-3 py-2 shadow-xl backdrop-blur">
                <div className="text-[9px] font-black uppercase tracking-wider text-cyan-200">Simulation {simulationProgress >= 1 ? 'completed' : isSimulationPlaying ? 'running' : 'paused'} · {Math.round(simulationProgress * 100)}%</div>
                <div className="mt-1 text-[10px] text-white">Live CPA {simulationFrame?.cpaNm.toFixed(2)} NM · TCPA {simulationFrame?.encounterState === 'CONVERGING' ? `${simulationFrame.tcpaMinutes.toFixed(1)} min` : 'Diverging'} · {simulatedRiskLabel}</div>
              </div>
            )}
          </div>
          </div>

          <aside className="flex min-h-0 flex-col gap-3 xl:h-[72vh] xl:min-h-[650px] xl:max-h-[900px] xl:overflow-y-auto xl:pr-1 custom-scrollbar">
            <CollapsiblePanel title="CAUSES" icon={<AlertTriangle className="h-4 w-4" />} open={causesOpen} onToggle={() => setCausesOpen(previous => !previous)} badge={`${causes.length} calculated`} tone={causes.length ? 'text-red-300' : 'text-emerald-300'}>
              <div className="mb-3 rounded-lg border border-cyan-900/50 bg-cyan-950/15 p-3">
                <div className="grid grid-cols-2 gap-2 text-[9px]">
                  <span className="text-slate-500">Ship 1<strong className="mt-1 block truncate text-[10px] text-white">{activePair.vesselA}</strong></span>
                  <span className="text-slate-500">Ship 2<strong className="mt-1 block truncate text-[10px] text-white">{activePair.vesselB}</strong></span>
                </div>
                <div className="mt-3 grid grid-cols-2 gap-2 border-t border-cyan-900/40 pt-2">
                  <span className="text-[8px] font-black uppercase text-slate-500">CPA<strong className={`mt-0.5 block text-sm ${toneForRisk(predictedCollision)}`}>{activePair.cpa.toFixed(2)} NM</strong></span>
                  <span className="text-[8px] font-black uppercase text-slate-500">TCPA<strong className={`mt-0.5 block text-sm ${toneForRisk(predictedCollision)}`}>{activePair.encounterState === 'CONVERGING' ? `${activePair.tcpa.toFixed(1)} min` : 'Diverging'}</strong></span>
                </div>
              </div>
              {causes.length ? (
                <div className="space-y-2">
                  {causes.map((cause, index) => (
                    <div key={cause.id} className={`flex gap-3 rounded-lg border px-3 py-2.5 ${cause.severity === 'critical' ? 'border-red-800/50 bg-red-950/20' : 'border-slate-800 bg-[#081122]'}`}>
                      <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-[10px] font-black ${cause.severity === 'critical' ? 'border-red-500/60 bg-red-500/20 text-red-200' : 'border-cyan-700/60 bg-cyan-950/60 text-cyan-200'}`}>{index + 1}</span>
                      <div>
                        <div className={`text-[10px] font-black ${cause.severity === 'critical' ? 'text-red-300' : 'text-white'}`}>{cause.title}</div>
                        <p className="mt-1 text-[9px] leading-relaxed text-slate-400">{cause.detail}</p>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="rounded-lg border border-emerald-800/40 bg-emerald-950/15 p-3 text-xs font-black leading-relaxed text-emerald-200">NO COLLISION RISK DETECTED</div>
              )}
            </CollapsiblePanel>

            <CollapsiblePanel title="SOLUTIONS" icon={<Sparkles className="h-4 w-4" />} open={solutionsOpen} onToggle={() => setSolutionsOpen(previous => !previous)} badge={`${solutionOptions.length} calculated`} tone="text-emerald-300">
              <div className="space-y-1.5">
                {solutionOptions.map((option, index) => (
                  <button type="button" key={option.id} disabled={simulation.isActive} onClick={() => selectSolution(option.id)} className={`group flex w-full items-start gap-3 rounded-lg border px-3 py-2.5 text-left transition disabled:cursor-not-allowed disabled:opacity-75 ${option.id === recommendedManeuver?.id && option.routeAssessment.passesSafetyChecks ? 'border-emerald-500/70 bg-emerald-950/25 shadow-[0_0_16px_rgba(16,185,129,0.12)]' : option.id === recommendedManeuver?.id ? 'border-amber-500/60 bg-amber-950/20' : selectedManeuver?.id === option.id ? 'border-cyan-500/70 bg-cyan-950/20' : 'border-slate-800 bg-[#081122] hover:border-cyan-800/70 hover:bg-[#0D1A31]'}`}>
                    <span className={`mt-0.5 h-4 w-4 shrink-0 rounded-full border-2 ${selectedManeuver?.id === option.id ? 'border-cyan-300 bg-cyan-300 shadow-[inset_0_0_0_3px_#081122]' : 'border-slate-500'}`} />
                    <span className="min-w-0 flex-1">
                      <span className="block text-[8px] font-black uppercase text-slate-500">Solution {index + 1} · {activePair.vesselA}</span>
                      <span className="mt-0.5 block text-[10px] font-bold text-white">{index === 2 ? 'Alternative course adjustment' : maneuverTypeLabel(option, activePair.ownSpeed)} {option.id === recommendedManeuver?.id ? option.routeAssessment.passesSafetyChecks ? '· SAFEST FEASIBLE' : '· BEST AVAILABLE — VALIDATION REQUIRED' : ''}</span>
                      <span className="mt-0.5 block text-[9px] text-cyan-200">{maneuverTitle(option, activePair.ownSpeed)}</span>
                      <span className="mt-1 block text-[9px] text-slate-400">Course {activePair.ownCourse.toFixed(0)}° → {option.result.courseDegrees.toFixed(0)}° · Speed {option.result.speedKnots.toFixed(1)} kn</span>
                      <span className="mt-2 grid grid-cols-2 gap-1.5">
                        <span className="rounded border border-red-900/50 bg-red-950/20 p-1.5">
                          <span className="block text-[7px] font-black uppercase tracking-wide text-red-300">Before solution</span>
                          <span className="mt-0.5 block text-[8px] text-slate-300">CPA <strong className="text-white">{activePair.cpa.toFixed(2)} NM</strong></span>
                          <span className="block text-[8px] text-slate-300">TCPA <strong className="text-white">{activePair.encounterState === 'CONVERGING' ? `${activePair.tcpa.toFixed(1)} min` : 'Diverging'}</strong></span>
                        </span>
                        <span className="rounded border border-emerald-900/50 bg-emerald-950/20 p-1.5">
                          <span className="block text-[7px] font-black uppercase tracking-wide text-emerald-300">After solution</span>
                          <span className="mt-0.5 block text-[8px] text-slate-300">CPA <strong className="text-white">{option.result.cpaNm.toFixed(2)} NM</strong></span>
                          <span className="block text-[8px] text-slate-300">TCPA <strong className="text-white">{option.result.encounterState === 'CONVERGING' ? `${option.result.tcpaMinutes.toFixed(1)} min` : 'Diverging'}</strong></span>
                        </span>
                      </span>
                      <span className="mt-1 block text-[8px] text-slate-400">Calculated CPA change: {(option.result.cpaNm - activePair.cpa) >= 0 ? '+' : ''}{(option.result.cpaNm - activePair.cpa).toFixed(2)} NM · Risk {collisionRiskLabel} → {riskDisplayLabel(option.routeAssessment.calculatedAlert)}</span>
                      <span className={`mt-1 block text-[8px] ${option.routeAssessment.passesSafetyChecks ? 'text-emerald-400' : option.routeAssessment.canSimulate ? 'text-amber-300' : 'text-red-300'}`}>{option.routeAssessment.canSimulate ? option.routeAssessment.statusLabel : 'REVIEW SIMULATION · CONSTRAINTS PRESENT'}</span>
                    </span>
                    <span className={`shrink-0 text-[9px] font-black ${toneForRisk(option.routeAssessment.passesSafetyChecks ? 'SAFE' : option.routeAssessment.calculatedAlert)}`}>{option.routeAssessment.passesSafetyChecks ? 'SAFE' : option.routeAssessment.calculatedAlert === 'SAFE' ? 'REVIEW' : riskDisplayLabel(option.routeAssessment.calculatedAlert)}</span>
                  </button>
                ))}
              </div>

              {!selectedEncounterIsRisky && (
                <div className="rounded-lg border border-emerald-800/40 bg-emerald-950/15 p-3 text-center text-[10px] font-black text-emerald-200">NO AVOIDANCE SOLUTION REQUIRED</div>
              )}
              {selectedEncounterIsRisky && !solutionOptions.some(option => option.routeAssessment.passesSafetyChecks) && (
                <div className="mt-2 rounded-lg border border-amber-700/50 bg-amber-950/20 p-3 text-center text-[10px] font-black text-amber-200">NO VERIFIED SAFE SOLUTION FOUND</div>
              )}

              <p className="mt-3 rounded-lg border border-slate-800 bg-[#071020] p-2.5 text-[9px] leading-relaxed text-slate-500">Ranked from calculated CPA/TCPA, COLREGs preference, vessel limits, configured offshore clearance, and nearby traffic. Decision support only.</p>
            </CollapsiblePanel>
          </aside>
        </section>

        <section className="overflow-hidden rounded-xl border border-slate-800/80 bg-[#091225]" aria-label="Simulation of solution panel">
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
            <button type="button" onClick={() => setSimulationOpen(previous => !previous)} className="flex items-center gap-2 text-left">
              <span className="rounded-lg bg-cyan-950/60 p-2 text-cyan-300"><Activity className="h-4 w-4" /></span>
              <span><span className="block text-xs font-black uppercase tracking-[0.14em] text-white">Simulation of solution</span><span className="mt-0.5 block text-[10px] text-slate-500">Same-map animation · live AIS remains unchanged</span></span>
              {simulationOpen ? <ChevronUp className="h-4 w-4 text-slate-500" /> : <ChevronDown className="h-4 w-4 text-slate-500" />}
            </button>
            <div className="flex items-center gap-2">
              {simulation.isActive && simulationResult ? (
                <>
                  <span className={`rounded-md px-2 py-1 text-[9px] font-black ${surfaceForRisk(simulatedAlert)} ${toneForRisk(simulatedAlert)}`}>{collisionRiskLabel} → {simulatedRiskLabel}</span>
                  <button type="button" onClick={replaySimulation} className="rounded-lg border border-slate-700 bg-[#101B31] p-2 text-slate-300 hover:text-cyan-200" title="Replay"><RotateCcw className="h-3.5 w-3.5" /></button>
                </>
              ) : (
                <button type="button" disabled={!selectedManeuver} onClick={() => startSimulation(selectedManeuver)} className="flex items-center gap-2 rounded-lg bg-cyan-400 px-3 py-2 text-[10px] font-black uppercase text-slate-950 hover:bg-cyan-300 disabled:cursor-not-allowed disabled:bg-slate-700 disabled:text-slate-400"><Play className="h-3.5 w-3.5 fill-current" /> Simulate solution</button>
              )}
            </div>
          </div>

          {simulationOpen && simulation.isActive && simulationResult && (
            <CollisionSimulationWorkspace
              liveState={simulationSnapshot}
              result={simulationResult}
              playbackFrame={simulationFrame}
              routeAssessment={simulationRouteAssessment}
              isPlaying={isSimulationPlaying}
              progress={simulationProgress}
              onReset={resetSimulation}
              onReplay={replaySimulation}
              onTogglePlayback={() => setIsSimulationPlaying(previous => !previous)}
              onCollapse={() => setSimulationOpen(false)}
            />
          )}

          {simulationOpen && !simulation.isActive && (
            <div className="border-t border-slate-800/70 px-4 py-4 text-center">
              <p className="text-xs text-slate-400">Select a calculated maneuver, then simulate both named vessels on the existing map without changing AIS state.</p>
              {selectedRouteAssessment && <p className={`mt-2 text-[10px] font-black ${selectedRouteAssessment.canSimulate ? 'text-cyan-300' : 'text-amber-300'}`}>{selectedRouteAssessment.canSimulate ? selectedRouteAssessment.statusLabel : 'SIMULATION AVAILABLE FOR REVIEW · RESULT WILL NOT BE MARKED SAFE'}</p>}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
