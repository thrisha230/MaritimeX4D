import { DEMO_ANCHORAGES, DEMO_BERTHS, DEMO_SCENARIO_META, DEMO_VESSELS } from './portScenarioData.jsx';

export const SIMULATION_STATUS = Object.freeze({
  IDLE: 'idle',
  VALIDATING: 'validating',
  RUNNING: 'running',
  COMPLETED: 'completed',
  FAILED: 'failed',
  CANCELLED: 'cancelled',
});

const RECOMMENDATIONS = {
  arrivals: 'Use optimized berth scheduling and arrival-slot coordination.',
  occupancy: 'Reallocate compatible waiting vessels to the earliest feasible berth.',
  anchorage: 'Apply queue priority while preserving berth compatibility.',
  maintenance: 'Exclude the maintenance window and reassign impacted vessels.',
  cargo: 'Sequence shorter compatible handling jobs and balance crane demand.',
  compatibility: 'Reserve deep/long berths for constrained vessels before flexible calls.',
  scheduling: 'Use the validated optimizer to reduce avoidable queue time and berth idle gaps.',
  long_wait: 'Prioritize vessels already beyond the configured waiting-time alert threshold.',
};

const locationFor = (cause, vessel) => {
  return DEMO_BERTHS.find(item => item.id === vessel?.effectiveBerth || item.id === vessel?.berth)
    || DEMO_BERTHS.find(item => cause.berths?.includes(item.id));
};

const distanceKm = (left, right) => {
  const latitude = (left[1] + right[1]) * Math.PI / 360;
  const dx = (right[0] - left[0]) * Math.cos(latitude) * 111.32;
  const dy = (right[1] - left[1]) * 110.57;
  return Math.hypot(dx, dy);
};

export function clusterVesselsByProximity(vessels, radiusKm = 2.5) {
  const remaining = new Set(vessels.map(vessel => vessel.id));
  const byId = new Map(vessels.map(vessel => [vessel.id, vessel]));
  const clusters = [];
  while (remaining.size) {
    const seed = remaining.values().next().value;
    const queue = [seed];
    const cluster = [];
    remaining.delete(seed);
    while (queue.length) {
      const id = queue.shift();
      const vessel = byId.get(id);
      cluster.push(vessel);
      [...remaining].forEach(candidateId => {
        if (distanceKm(vessel.coordinates, byId.get(candidateId).coordinates) <= radiusKm) {
          remaining.delete(candidateId);
          queue.push(candidateId);
        }
      });
    }
    clusters.push(cluster);
  }
  return clusters;
}

export function buildCongestionEvents(causes, assignments = null) {
  const assignedByVessel = new Map((assignments || []).map(item => [item.vessel_id, item]));
  const vesselById = new Map(DEMO_VESSELS.map(vessel => [vessel.id, {
    ...vessel,
    effectiveBerth: assignedByVessel.get(vessel.id)?.berth_id || vessel.berth,
    effectiveWait: assignedByVessel.get(vessel.id)?.wait_hours ?? vessel.waitingHours,
  }]));
  const events = [];
  causes.filter(cause => cause.score > 0 && (cause.vessels.length || cause.berths.length)).forEach(cause => {
    const grouped = new Map();
    const affectedVessels = cause.vessels.map(vesselId => vesselById.get(vesselId)).filter(Boolean);
    if (['arrivals', 'anchorage', 'compatibility', 'scheduling', 'long_wait'].includes(cause.id)) {
      clusterVesselsByProximity(affectedVessels, 2.5).forEach((vessels, index) => {
        const coordinates = vessels.reduce((sum, vessel) => [sum[0] + vessel.coordinates[0], sum[1] + vessel.coordinates[1]], [0, 0]).map(value => value / vessels.length);
        const anchorageNames = [...new Set(vessels.map(vessel => DEMO_ANCHORAGES.find(item => item.id === vessel.anchorageId)?.name).filter(Boolean))];
        const location = {
          id: `${cause.id.toUpperCase()}-CLUSTER-${index + 1}`,
          name: anchorageNames.length ? anchorageNames.join(' / ') : 'Simulated vessel approach cluster',
          coordinates,
          locationType: cause.id === 'anchorage' ? 'ANCHORAGE_VESSEL_CLUSTER' : 'AFFECTED_VESSEL_CLUSTER',
          coordinateAccuracy: 'DERIVED_FROM_VALIDATED_SIMULATED_POSITIONS',
          geometrySource: 'SPATIAL_CLUSTER_CENTROID',
        };
        grouped.set(location.id, { location, vessels });
      });
    } else affectedVessels.forEach(vessel => {
      const location = locationFor(cause, vessel);
      if (!location) return;
      if (!grouped.has(location.id)) grouped.set(location.id, { location, vessels: [] });
      grouped.get(location.id).vessels.push(vessel);
    });
    if (!grouped.size) {
      cause.berths.forEach(berthId => {
        const location = DEMO_BERTHS.find(berth => berth.id === berthId);
        if (location) grouped.set(location.id, { location, vessels: [] });
      });
    }
    grouped.forEach(({ location, vessels }, locationId) => {
      const waits = vessels.map(vessel => vessel.effectiveWait).filter(Number.isFinite);
      const totalWait = waits.reduce((sum, wait) => sum + wait, 0);
      const berth = DEMO_BERTHS.find(item => item.id === locationId);
      const spatialClusters = clusterVesselsByProximity(vessels);
      const vesselAssignments = vessels.map(vessel => assignedByVessel.get(vessel.id)).filter(Boolean);
      const clearanceHour = Math.max(0, ...vesselAssignments.map(item => cause.id === 'cargo' ? item.end_hour : item.start_hour));
      const locationType = location.locationType || (cause.id === 'cargo' ? 'TERMINAL_PROCESSING' : 'BERTH_OCCUPANCY');
      events.push({
        id: `CG-${cause.id.toUpperCase()}-${locationId}`,
        causeId: cause.id,
        rootCause: cause.name,
        locationId,
        locationName: location.name,
        locationType,
        coordinates: location.coordinates,
        coordinateAccuracy: location.coordinateAccuracy || DEMO_SCENARIO_META.coordinateAccuracy,
        geometrySource: location.geometrySource || berth?.geometrySource || DEMO_SCENARIO_META.berthGeometrySource,
        affectedVesselIds: vessels.map(vessel => vessel.id),
        affectedVesselNames: vessels.map(vessel => vessel.name),
        affectedVesselIdentifiers: vessels.map(vessel => vessel.imo),
        affectedBerthIds: cause.berths,
        waitingVessels: waits.filter(wait => wait > 0.01).length,
        averageWaitingHours: waits.length ? totalWait / waits.length : 0,
        maximumWaitingHours: waits.length ? Math.max(...waits) : 0,
        berthOccupancyPct: berth?.occupancyPct ?? 0,
        estimatedQueueLength: waits.filter(wait => wait > 0.01).length,
        spatialClusterCount: spatialClusters.length,
        largestClusterSize: Math.max(0, ...spatialClusters.map(cluster => cluster.length)),
        estimatedDelayHours: totalWait,
        severity: cause.severity,
        score: cause.score,
        severityScore: cause.score,
        predictedClearanceHour: clearanceHour,
        timestamp: DEMO_SCENARIO_META.generatedAt,
        source: DEMO_SCENARIO_META.source,
        dataMode: DEMO_SCENARIO_META.dataMode,
        evidence: cause.formula,
        recommendation: `${RECOMMENDATIONS[cause.id]}${vessels.length ? ` Applies to ${vessels.map(vessel => vessel.name).join(', ')}.` : ''}`,
      });
    });
  });
  return events;
}

export function buildCongestionZoneGeoJson(events) {
  return {
    type: 'FeatureCollection',
    features: events.map(event => {
      const trafficWeight = Math.min(1, (event.largestClusterSize || event.affectedVesselIds.length) / 4);
      const waitWeight = Math.min(1, event.averageWaitingHours / 8);
      const indicatorWeight = Math.min(1, event.score / 100);
      return {
        type: 'Feature',
        properties: {
          eventId: event.id,
          severity: event.severity,
          intensity: Math.max(0.08, indicatorWeight * 0.5 + trafficWeight * 0.3 + waitWeight * 0.2),
          affectedVessels: event.affectedVesselIds.length,
          waitingHours: event.averageWaitingHours,
          cause: event.rootCause,
        },
        geometry: { type: 'Point', coordinates: event.coordinates },
      };
    }),
  };
}

export function playbackSnapshot(result, clockHour) {
  const assignments = result?.assignments || [];
  const statuses = Object.fromEntries(DEMO_VESSELS.map(vessel => [vessel.id, vessel.status === 'MOORED' ? 'IN_SERVICE' : 'WAITING']));
  const berthOccupancy = Object.fromEntries(DEMO_BERTHS.map(berth => [berth.id, null]));
  assignments.forEach(item => {
    if (clockHour < item.arrival_hour) statuses[item.vessel_id] = 'NOT_ARRIVED';
    else if (clockHour < item.start_hour) statuses[item.vessel_id] = 'WAITING';
    else if (clockHour < item.end_hour) {
      statuses[item.vessel_id] = 'IN_SERVICE';
      berthOccupancy[item.berth_id] = item.vessel_id;
    } else statuses[item.vessel_id] = 'COMPLETED';
  });
  DEMO_VESSELS.filter(vessel => vessel.status === 'MOORED').forEach(vessel => {
    const berth = DEMO_BERTHS.find(item => item.id === vessel.berth);
    if (clockHour < (berth?.availableFromHours || 0)) berthOccupancy[vessel.berth] = vessel.id;
    else statuses[vessel.id] = 'COMPLETED';
  });
  return {
    clockHour,
    vesselStatuses: statuses,
    berthOccupancy,
    waitingVesselIds: Object.entries(statuses).filter(([, status]) => status === 'WAITING').map(([id]) => id),
  };
}

export function congestionEventsAtTime(events, snapshot, clockHour) {
  if (!snapshot) return events;
  return events.filter(event => {
    const statuses = event.affectedVesselIds.map(id => snapshot.vesselStatuses[id]);
    if (event.causeId === 'maintenance') return clockHour <= 8;
    if (event.causeId === 'arrivals') return statuses.some(status => status === 'NOT_ARRIVED' || status === 'WAITING');
    if (event.causeId === 'anchorage') return statuses.some(status => status === 'WAITING');
    return statuses.some(status => status === 'WAITING' || status === 'IN_SERVICE');
  }).map(event => {
    const waitingIds = event.affectedVesselIds.filter(id => snapshot.vesselStatuses[id] === 'WAITING');
    const currentWaits = waitingIds.map(id => {
      const vessel = DEMO_VESSELS.find(item => item.id === id);
      return Math.max(0, clockHour - Number(vessel?.arrivalHour || 0));
    });
    const berthOccupied = event.affectedBerthIds.some(id => Boolean(snapshot.berthOccupancy[id]));
    const queuePressure = waitingIds.length / Math.max(event.affectedVesselIds.length, 1) * 55;
    const occupancyPressure = berthOccupied ? 35 : 0;
    const waitPressure = Math.min(10, (currentWaits.length ? Math.max(...currentWaits) : 0) / 8 * 10);
    const severityScore = Math.min(100, queuePressure + occupancyPressure + waitPressure);
    return {
      ...event,
      waitingVessels: waitingIds.length,
      estimatedQueueLength: waitingIds.length,
      averageWaitingHours: currentWaits.length ? currentWaits.reduce((sum, value) => sum + value, 0) / currentWaits.length : 0,
      maximumWaitingHours: currentWaits.length ? Math.max(...currentWaits) : 0,
      berthOccupancyPct: berthOccupied ? 100 : 0,
      score: severityScore,
      severityScore,
      severity: severityScore >= 80 ? 'CRITICAL' : severityScore >= 60 ? 'HIGH' : severityScore >= 35 ? 'MODERATE' : 'LOW',
    };
  });
}

export function findCongestionEventForFeature(events, causes, feature) {
  return events.find(event => {
    if (feature.type === 'VESSEL') return event.affectedVesselIds.includes(feature.id);
    const cause = causes.find(item => item.id === event.causeId);
    return event.locationId === feature.id || cause?.berths.includes(feature.id);
  }) || null;
}

export function scenarioReducer(state, action) {
  switch (action.type) {
    case 'SELECT_CAUSE': return { ...state, selectedCauseId: action.causeId, selectedEventId: action.eventId || null };
    case 'SELECT_EVENT': return { ...state, selectedCauseId: action.causeId, selectedEventId: action.eventId };
    case 'SELECT_FEATURE': return { ...state, selectedFeature: action.feature, selectedAllocation: null };
    case 'SELECT_ALLOCATION': return { ...state, selectedAllocation: action.allocation, selectedFeature: { type: 'VESSEL', id: action.allocation.vesselId } };
    case 'SELECT_STRATEGY': return {
      ...state,
      selectedSolutionId: action.solutionId,
      status: SIMULATION_STATUS.IDLE,
      error: null,
      playbackState: 'stopped',
      playbackProgress: 0,
      compare: false,
      mapScheduleMode: 'proposal',
    };
    case 'VALIDATING': return { ...state, status: SIMULATION_STATUS.VALIDATING, error: null, playbackState: 'stopped', playbackProgress: 0 };
    case 'RUNNING': return { ...state, status: SIMULATION_STATUS.RUNNING, baselinePayload: action.baselinePayload, error: null };
    case 'COMPLETED': return { ...state, status: SIMULATION_STATUS.COMPLETED, result: action.result, resultSource: action.source, error: action.warning || null, simulationSolutionId: action.solutionId, playbackProgress: 0, playbackState: 'stopped', mapScheduleMode: 'optimized' };
    case 'COMPLETED_AND_PLAY': return { ...state, status: SIMULATION_STATUS.COMPLETED, result: action.result, resultSource: action.source, error: action.warning || null, simulationSolutionId: action.solutionId, playbackProgress: 0, playbackState: 'playing', mapScheduleMode: 'optimized' };
    case 'FAILED': return { ...state, status: SIMULATION_STATUS.FAILED, error: action.error };
    case 'CANCELLED': return { ...state, status: SIMULATION_STATUS.CANCELLED, error: 'Simulation cancelled', playbackState: 'stopped' };
    case 'PLAY': return { ...state, playbackState: 'playing', playbackProgress: state.playbackProgress >= 1 ? 0 : state.playbackProgress };
    case 'REPLAY': return { ...state, playbackState: 'playing', playbackProgress: 0 };
    case 'PAUSE': return { ...state, playbackState: 'paused' };
    case 'SEEK': return { ...state, playbackState: 'paused', playbackProgress: Math.max(0, Math.min(1, action.progress)) };
    case 'SET_PLAYBACK_SPEED': return { ...state, playbackSpeed: action.speed };
    case 'TICK': return { ...state, playbackProgress: action.progress, playbackState: action.progress >= 1 ? 'stopped' : state.playbackState };
    case 'RESET': return createInitialScenarioState();
    case 'TOGGLE_COMPARE': return { ...state, compare: !state.compare };
    default: return state;
  }
}

export function createInitialScenarioState() {
  return {
    selectedCauseId: 'arrivals', selectedEventId: null, selectedFeature: null, selectedAllocation: null,
    selectedSolutionId: 'berth-reallocation', simulationSolutionId: null,
    baselinePayload: null, result: null, resultSource: 'idle', error: null,
    status: SIMULATION_STATUS.IDLE, playbackState: 'stopped', playbackProgress: 0, playbackSpeed: 1, compare: false,
    mapScheduleMode: 'baseline',
  };
}
