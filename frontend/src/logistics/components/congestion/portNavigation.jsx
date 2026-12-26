import { DEMO_NAVIGABLE_WATER, DEMO_SCENARIO_META } from './portScenarioData.jsx';
import { coordinateInAnyPolygon, validateNavigationRoute } from './geoValidation.jsx';

// Simulation-only corridors aligned to the LK4001 harbour overview. Every
// intermediate waypoint is kept in the conservative demo water envelopes.
export const DEMO_HARBOR_CORRIDOR = Object.freeze({
  id: 'LKCMB-LK4001-ALIGNED-SIMULATION-CORRIDOR-V2',
  source: 'Sri Lanka National Hydrographic Office LK4001 + MaritimeX water-envelope validation',
  coordinateAccuracy: 'CHART_AND_SATELLITE_ALIGNED_SIMULATION_ONLY',
  geometryVerified: false,
  simulationAuthorized: true,
  sourceUrl: DEMO_SCENARIO_META.hydrographicSourceUrl,
  outerEntry: [79.8255, 6.9490],
  westBasin: [79.8338, 6.9520],
  northWestTurn: [79.8363, 6.9562],
  northEastTurn: [79.8422, 6.9570],
  eastChannel: [79.8458, 6.9524],
  sagtTurn: [79.8354, 6.9481],
});

const near = (left, right) => Math.abs(left[0] - right[0]) < 0.000001 && Math.abs(left[1] - right[1]) < 0.000001;
const distance = (left, right) => {
  const latitude = (left[1] + right[1]) * Math.PI / 360;
  const dx = (right[0] - left[0]) * Math.cos(latitude);
  const dy = right[1] - left[1];
  return Math.hypot(dx, dy);
};

const appendUnique = (route, ...points) => {
  points.filter(Boolean).forEach(point => {
    if (!route.length || !near(route.at(-1), point)) route.push(point);
  });
  return route;
};

export function buildNavigableRoute(vessel, berth) {
  if (!vessel || !berth) return [];
  if (vessel.status === 'MOORED' || near(vessel.coordinates, berth.coordinates)) return [vessel.coordinates, berth.coordinates];

  const route = [vessel.coordinates];
  const startsOutside = vessel.coordinates[0] < 79.8290;
  const startsEast = vessel.coordinates[0] > 79.8415;
  const targetEast = berth.terminalId === 'JCT';

  if (startsOutside) appendUnique(route, DEMO_HARBOR_CORRIDOR.outerEntry, DEMO_HARBOR_CORRIDOR.westBasin);

  if (targetEast) {
    if (!startsEast) appendUnique(route, DEMO_HARBOR_CORRIDOR.westBasin, DEMO_HARBOR_CORRIDOR.northWestTurn, DEMO_HARBOR_CORRIDOR.northEastTurn);
    appendUnique(route, DEMO_HARBOR_CORRIDOR.eastChannel, berth.approachCoordinates, berth.coordinates);
    return route;
  }

  if (startsEast) {
    appendUnique(route, DEMO_HARBOR_CORRIDOR.eastChannel, DEMO_HARBOR_CORRIDOR.northEastTurn, DEMO_HARBOR_CORRIDOR.northWestTurn, DEMO_HARBOR_CORRIDOR.westBasin);
  } else if (!startsOutside) {
    appendUnique(route, DEMO_HARBOR_CORRIDOR.westBasin);
  }

  if (berth.terminalId === 'SAGT') appendUnique(route, DEMO_HARBOR_CORRIDOR.sagtTurn);
  appendUnique(route, berth.approachCoordinates, berth.coordinates);
  return route;
}

export function validateConfiguredRoute(vessel, berth, route = buildNavigableRoute(vessel, berth)) {
  const base = validateNavigationRoute(route, vessel, berth, DEMO_HARBOR_CORRIDOR);
  const waterWaypointsValid = route.slice(0, -1).every(point => coordinateInAnyPolygon(point, DEMO_NAVIGABLE_WATER));
  const issues = [...base.issues, ...(waterWaypointsValid ? [] : ['ROUTE_WAYPOINT_OUTSIDE_DEMO_WATER'])];
  return {
    ...base,
    waterWaypointsValid,
    canAnimate: base.canAnimate && waterWaypointsValid,
    status: base.canAnimate && waterWaypointsValid ? 'WATER_CORRIDOR_VALIDATED_DEMO_ROUTE' : 'ROUTE_WITHHELD',
    issues,
  };
}

export function pointAlongRoute(route, progress) {
  if (!route?.length) return { coordinates: null, heading: 0, segmentIndex: 0 };
  if (route.length === 1) return { coordinates: route[0], heading: 0, segmentIndex: 0 };
  const lengths = route.slice(1).map((point, index) => distance(route[index], point));
  const total = lengths.reduce((sum, value) => sum + value, 0) || 1;
  let remaining = Math.max(0, Math.min(1, progress)) * total;
  let segmentIndex = 0;
  while (segmentIndex < lengths.length - 1 && remaining > lengths[segmentIndex]) {
    remaining -= lengths[segmentIndex];
    segmentIndex += 1;
  }
  const start = route[segmentIndex];
  const end = route[segmentIndex + 1];
  const local = lengths[segmentIndex] ? remaining / lengths[segmentIndex] : 1;
  const coordinates = [start[0] + (end[0] - start[0]) * local, start[1] + (end[1] - start[1]) * local];
  const heading = (Math.atan2((end[0] - start[0]) * Math.cos(coordinates[1] * Math.PI / 180), end[1] - start[1]) * 180 / Math.PI + 360) % 360;
  return { coordinates, heading, segmentIndex };
}

export function vesselRouteState(vessel, berth, assignment, clockHour) {
  const route = buildNavigableRoute(vessel, berth);
  if (!assignment || !berth) return { route, coordinates: vessel.coordinates, heading: vessel.heading, sog: vessel.sog, progress: 0, dockingProgress: 0, status: vessel.status };
  const routeValidation = validateConfiguredRoute(vessel, berth, route);
  const approachStart = Math.max(0, assignment.start_hour - 1.5);
  if (!routeValidation.canAnimate) {
    const status = clockHour < approachStart ? 'WAITING'
      : clockHour < assignment.start_hour ? 'ALLOCATION PLANNED'
        : clockHour < assignment.end_hour ? 'SCHEDULED - ROUTE WITHHELD' : 'SCHEDULE COMPLETE';
    return { route, routeValidation, coordinates: vessel.coordinates, heading: vessel.heading, sog: 0, progress: 0, dockingProgress: 0, status, animationBlocked: true };
  }
  if (clockHour < approachStart) return { route, routeValidation, coordinates: vessel.coordinates, heading: vessel.heading, sog: 0, progress: 0, dockingProgress: 0, status: 'WAITING' };
  if (clockHour < assignment.start_hour) {
    const raw = (clockHour - approachStart) / Math.max(assignment.start_hour - approachStart, 0.25);
    const eased = raw * raw * (3 - 2 * raw);
    const point = pointAlongRoute(route, eased);
    const dockingProgress = Math.max(0, (eased - 0.78) / 0.22);
    const normalSpeed = Math.max(2.2, vessel.sog || 5.5);
    const sog = Math.max(0.35, normalSpeed * (1 - 0.94 * dockingProgress));
    return { route, routeValidation, ...point, progress: eased, dockingProgress, sog, status: dockingProgress > 0 ? 'DOCKING' : 'APPROACHING' };
  }
  if (clockHour < assignment.end_hour) return { route, routeValidation, coordinates: berth.coordinates, heading: berth.heading, sog: 0, progress: 1, dockingProgress: 1, status: 'BERTHED' };
  const departureRaw = Math.min(1, (clockHour - assignment.end_hour) / 1.25);
  const departure = departureRaw * departureRaw * (3 - 2 * departureRaw);
  const point = pointAlongRoute(route, 1 - departure);
  return { route, routeValidation, ...point, heading: (point.heading + 180) % 360, sog: departureRaw >= 1 ? 0 : Math.max(1.2, (vessel.sog || 5.5) * departure), progress: 1 - departure, dockingProgress: 0, status: departureRaw >= 1 ? 'DEPARTED' : 'DEPARTING' };
}

export function routeGeoJson(assignments, vessels, berths, status) {
  return {
    type: 'FeatureCollection',
    features: assignments.flatMap(item => {
      const vessel = vessels.find(candidate => candidate.id === item.vessel_id);
      const berth = berths.find(candidate => candidate.id === item.berth_id);
      const route = buildNavigableRoute(vessel, berth);
      const validation = validateConfiguredRoute(vessel, berth, route);
      return validation.canAnimate && route.length > 1 ? [{
        type: 'Feature',
        properties: {
          status,
          vesselId: item.vessel_id,
          berthId: item.berth_id,
          routeSource: DEMO_HARBOR_CORRIDOR.id,
          coordinateAccuracy: DEMO_HARBOR_CORRIDOR.coordinateAccuracy,
          geometryVerified: false,
          waterWaypointsValid: validation.waterWaypointsValid,
          simulationOnly: true,
        },
        geometry: { type: 'LineString', coordinates: route },
      }] : [];
    }),
  };
}
