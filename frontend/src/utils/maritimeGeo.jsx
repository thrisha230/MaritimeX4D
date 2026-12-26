/**
 * Real Maritime Geodetic Intelligence Utilities
 * Calculates Haversine distances in Nautical Miles (NM) and Kilometers (km),
 * relative navigational bearings, closest point of approach (CPA), and fleet separation matrices.
 */

const EARTH_RADIUS_KM = 6371.0;
const KM_TO_NM = 1.0 / 1.852;

/**
 * Calculates geodetic distance in Kilometers between two coordinates [lat, lon]
 */
export function haversineDistanceKm(lat1, lon1, lat2, lon2) {
  if (lat1 === undefined || lon1 === undefined || lat2 === undefined || lon2 === undefined) return 0;
  if (lat1 === lat2 && lon1 === lon2) return 0;

  const toRad = Math.PI / 180.0;
  const dLat = (lat2 - lat1) * toRad;
  const dLon = (lon2 - lon1) * toRad;

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * toRad) * Math.cos(lat2 * toRad) * Math.sin(dLon / 2) * Math.sin(dLon / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(Math.max(0, 1 - a)));
  return parseFloat((EARTH_RADIUS_KM * c).toFixed(2));
}

/**
 * Calculates geodetic distance in Nautical Miles (NM) between two coordinates [lat, lon]
 */
export function haversineDistanceNm(lat1, lon1, lat2, lon2) {
  const km = haversineDistanceKm(lat1, lon1, lat2, lon2);
  return parseFloat((km * KM_TO_NM).toFixed(2));
}

/**
 * Calculates true initial navigational bearing from Point 1 to Point 2 in degrees (000° - 360°)
 */
export function calculateBearingDeg(lat1, lon1, lat2, lon2) {
  if (lat1 === undefined || lon1 === undefined || lat2 === undefined || lon2 === undefined) return 0;
  if (lat1 === lat2 && lon1 === lon2) return 0;

  const toRad = Math.PI / 180.0;
  const phi1 = lat1 * toRad;
  const phi2 = lat2 * toRad;
  const deltaLambda = (lon2 - lon1) * toRad;

  const y = Math.sin(deltaLambda) * Math.cos(phi2);
  const x = Math.cos(phi1) * Math.sin(phi2) - Math.sin(phi1) * Math.cos(phi2) * Math.cos(deltaLambda);

  const theta = Math.atan2(y, x);
  const bearing = (theta * (180.0 / Math.PI) + 360.0) % 360.0;
  return Math.round(bearing);
}

/**
 * Formats compass bearing into a standard 16-wind compass point (e.g. N, NNE, NE, etc.)
 */
export function bearingToCardinal(bearingDeg) {
  const directions = [
    'N', 'NNE', 'NE', 'ENE',
    'E', 'ESE', 'SE', 'SSE',
    'S', 'SSW', 'SW', 'WSW',
    'W', 'WNW', 'NW', 'NNW'
  ];
  const index = Math.round(bearingDeg / 22.5) % 16;
  return directions[index];
}

/**
 * Classifies inter-ship proximity safety level
 * < 3.0 NM: CRITICAL COLLISION HAZARD
 * 3.0 - 15.0 NM: CAUTION / INTERMEDIATE PROXIMITY
 * > 15.0 NM: SAFE SEPARATION
 */
export function getProximityStatus(distanceNm) {
  if (distanceNm <= 3.0) {
    return {
      level: 'CRITICAL',
      label: 'COLLISION HAZARD',
      badgeClass: 'bg-red-950/90 text-red-400 border-red-500/80 shadow-[0_0_8px_rgba(239,68,68,0.5)] animate-pulse',
      color: '#EF4444'
    };
  }
  if (distanceNm <= 15.0) {
    return {
      level: 'CAUTION',
      label: 'CLOSE ENCOUNTER',
      badgeClass: 'bg-amber-950/90 text-amber-400 border-amber-500/70',
      color: '#F59E0B'
    };
  }
  return {
    level: 'SAFE',
    label: 'SAFE SEPARATION',
    badgeClass: 'bg-emerald-950/70 text-emerald-400 border-emerald-500/40',
    color: '#10B981'
  };
}

/**
 * Computes sorted distances and bearings from a target vessel to all other vessels in the fleet
 */
export function computeInterShipDistances(targetVessel, allVessels) {
  if (!targetVessel || !allVessels || !Array.isArray(allVessels)) return [];

  const targetLat = targetVessel.lat !== undefined ? targetVessel.lat : targetVessel.latitude;
  const targetLon = targetVessel.lon !== undefined ? targetVessel.lon : targetVessel.longitude;

  if (targetLat === undefined || targetLon === undefined) return [];

  return allVessels
    .filter(v => v.id !== targetVessel.id)
    .map(other => {
      const otherLat = other.lat !== undefined ? other.lat : other.latitude;
      const otherLon = other.lon !== undefined ? other.lon : other.longitude;

      if (otherLat === undefined || otherLon === undefined) return null;

      const distNm = haversineDistanceNm(targetLat, targetLon, otherLat, otherLon);
      const distKm = haversineDistanceKm(targetLat, targetLon, otherLat, otherLon);
      const bearingDeg = calculateBearingDeg(targetLat, targetLon, otherLat, otherLon);
      const cardinal = bearingToCardinal(bearingDeg);
      const proximity = getProximityStatus(distNm);

      return {
        targetVesselId: targetVessel.id,
        targetVesselName: targetVessel.name,
        vessel: other,
        vesselId: other.id,
        vesselName: other.name,
        vesselType: other.type,
        speedKn: other.speed,
        distNm,
        distKm,
        bearingDeg,
        cardinal,
        proximity
      };
    })
    .filter(Boolean)
    .sort((a, b) => a.distNm - b.distNm);
}

/**
 * Computes a full NxN symmetric pairwise distance matrix for all provided vessels
 */
export function computeFleetDistanceMatrix(vessels) {
  if (!vessels || !Array.isArray(vessels)) return { vessels: [], matrix: {} };

  const validVessels = vessels.filter(v => (v.lat !== undefined || v.latitude !== undefined) && (v.lon !== undefined || v.longitude !== undefined));
  const matrix = {};

  validVessels.forEach(v1 => {
    matrix[v1.id] = {};
    const lat1 = v1.lat !== undefined ? v1.lat : v1.latitude;
    const lon1 = v1.lon !== undefined ? v1.lon : v1.longitude;

    validVessels.forEach(v2 => {
      if (v1.id === v2.id) {
        matrix[v1.id][v2.id] = { distNm: 0, distKm: 0, bearingDeg: 0, proximity: getProximityStatus(0) };
      } else {
        const lat2 = v2.lat !== undefined ? v2.lat : v2.latitude;
        const lon2 = v2.lon !== undefined ? v2.lon : v2.longitude;
        const distNm = haversineDistanceNm(lat1, lon1, lat2, lon2);
        const distKm = haversineDistanceKm(lat1, lon1, lat2, lon2);
        const bearingDeg = calculateBearingDeg(lat1, lon1, lat2, lon2);
        matrix[v1.id][v2.id] = {
          distNm,
          distKm,
          bearingDeg,
          proximity: getProximityStatus(distNm)
        };
      }
    });
  });

  return { vessels: validVessels, matrix };
}

/**
 * Returns true when a vessel exposes a usable WGS84 AIS position.
 */
export function hasValidVesselPosition(vessel) {
  if (!vessel) return false;
  const latitude = Number(vessel.lat ?? vessel.latitude);
  const longitude = Number(vessel.lon ?? vessel.longitude);
  return Number.isFinite(latitude) && Number.isFinite(longitude)
    && latitude >= -90 && latitude <= 90
    && longitude >= -180 && longitude <= 180;
}

const vesselVelocityNmPerMinute = vessel => {
  const speedKnots = Math.max(0, Number(vessel.speed ?? vessel.sog_knots ?? vessel.sog ?? 0));
  const courseDegrees = Number(vessel.course ?? vessel.cog_degrees ?? vessel.cog ?? vessel.heading ?? 0);
  const angle = courseDegrees * (Math.PI / 180);
  return {
    x: (speedKnots / 60) * Math.sin(angle),
    y: (speedKnots / 60) * Math.cos(angle),
    speedKnots,
    courseDegrees: ((courseDegrees % 360) + 360) % 360,
  };
};

const collisionRiskCategory = (cpaNm, tcpaMinutes, encounterState) => {
  if (encounterState !== 'CONVERGING' || tcpaMinutes === null || tcpaMinutes < 0 || tcpaMinutes > 120) return 'SAFE';
  if (cpaNm < 0.5 && tcpaMinutes < 30) return 'CRITICAL';
  if (cpaNm < 1 && tcpaMinutes < 60) return 'HIGH';
  if (cpaNm < 2 && tcpaMinutes < 120) return 'MEDIUM';
  if (cpaNm < 3 && tcpaMinutes < 120) return 'LOW';
  return 'SAFE';
};

/**
 * Deterministic CPA/TCPA calculation matching the backend collision service.
 * Positions come directly from the supplied AIS vessel records; no coordinates
 * or risk values are synthesized.
 */
export function calculateVesselEncounter(ownVessel, targetVessel) {
  if (!hasValidVesselPosition(ownVessel) || !hasValidVesselPosition(targetVessel)) return null;

  const ownLat = Number(ownVessel.lat ?? ownVessel.latitude);
  const ownLon = Number(ownVessel.lon ?? ownVessel.longitude);
  const targetLat = Number(targetVessel.lat ?? targetVessel.latitude);
  const targetLon = Number(targetVessel.lon ?? targetVessel.longitude);
  const meanLatitude = ((ownLat + targetLat) / 2) * (Math.PI / 180);
  const relativeX = (targetLon - ownLon) * 60 * Math.cos(meanLatitude);
  const relativeY = (targetLat - ownLat) * 60;
  const separationNm = Math.hypot(relativeX, relativeY);
  const ownVelocity = vesselVelocityNmPerMinute(ownVessel);
  const targetVelocity = vesselVelocityNmPerMinute(targetVessel);
  const relativeVx = targetVelocity.x - ownVelocity.x;
  const relativeVy = targetVelocity.y - ownVelocity.y;
  const velocitySquared = relativeVx ** 2 + relativeVy ** 2;
  const relativeSpeedKnots = Math.hypot(relativeVx, relativeVy) * 60;

  let tcpaMinutes = null;
  let cpaNm = separationNm;
  let encounterState = 'ZERO_RELATIVE_VELOCITY';
  if (velocitySquared > 1e-12) {
    tcpaMinutes = -((relativeX * relativeVx) + (relativeY * relativeVy)) / velocitySquared;
    encounterState = tcpaMinutes < 0 ? 'DIVERGING' : 'CONVERGING';
    if (tcpaMinutes >= 0) {
      cpaNm = Math.hypot(
        relativeX + relativeVx * tcpaMinutes,
        relativeY + relativeVy * tcpaMinutes,
      );
    }
  }

  const projectionMinutes = Math.max(0, tcpaMinutes ?? 0);
  const ownClosest = [
    ownLon + (ownVelocity.x * projectionMinutes) / (60 * Math.max(0.01, Math.cos(ownLat * Math.PI / 180))),
    ownLat + (ownVelocity.y * projectionMinutes) / 60,
  ];
  const targetClosest = [
    targetLon + (targetVelocity.x * projectionMinutes) / (60 * Math.max(0.01, Math.cos(targetLat * Math.PI / 180))),
    targetLat + (targetVelocity.y * projectionMinutes) / 60,
  ];

  return {
    separationNm: Number(separationNm.toFixed(2)),
    cpaNm: Number(cpaNm.toFixed(2)),
    tcpaMinutes: tcpaMinutes === null ? null : Number(tcpaMinutes.toFixed(1)),
    relativeSpeedKnots: Number(relativeSpeedKnots.toFixed(1)),
    riskCategory: collisionRiskCategory(cpaNm, tcpaMinutes, encounterState),
    encounterState,
    closestApproachPosition: [
      Number(((ownClosest[0] + targetClosest[0]) / 2).toFixed(5)),
      Number(((ownClosest[1] + targetClosest[1]) / 2).toFixed(5)),
    ],
    ownClosestPosition: ownClosest,
    targetClosestPosition: targetClosest,
    method: 'deterministic_cpa_tcpa',
  };
}

/**
 * Projects a point onto a line segment [p1, p2] in 2D coordinates [lon, lat]
 * Returns { point: [lon, lat], t: number (clamped 0..1), distSq: number }
 */
export function projectPointOnSegment(p, a, b) {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) {
    const ddx = p[0] - a[0];
    const ddy = p[1] - a[1];
    return { point: a, t: 0, distSq: ddx * ddx + ddy * ddy };
  }
  let t = ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / lenSq;
  t = Math.max(0, Math.min(1, t));
  const proj = [a[0] + t * dx, a[1] + t * dy];
  const ddx = p[0] - proj[0];
  const ddy = p[1] - proj[1];
  return { point: proj, t, distSq: ddx * ddx + ddy * ddy };
}

/**
 * Finds forward waypoints along a route polyline so the vessel continues forward
 * toward its destination without turning around or backtracking.
 *
 * @param {Array<number>} currentCoord - [lon, lat] of the vessel
 * @param {Array<number>} destCoord - [lon, lat] of the voyage destination (optional)
 * @param {Array<Array<number>>} routeCoords - Array of [lon, lat] waypoints
 * @returns {Array<Array<number>>} Array of forward waypoints for vessel auto-pilot to follow
 */
export function findForwardWaypoints(currentCoord, destCoord, routeCoords) {
  if (!routeCoords || routeCoords.length === 0) {
    return destCoord ? [destCoord] : [currentCoord];
  }
  if (routeCoords.length === 1) {
    return [routeCoords[0]];
  }

  // Find the segment on routeCoords closest to currentCoord
  let bestSegIndex = 0;
  let minDistance = Infinity;

  for (let i = 0; i < routeCoords.length - 1; i++) {
    const a = routeCoords[i];
    const b = routeCoords[i + 1];
    const proj = projectPointOnSegment(currentCoord, a, b);
    if (proj.distSq < minDistance) {
      minDistance = proj.distSq;
      bestSegIndex = i;
    }
  }

  // Segment endpoints
  const segA = routeCoords[bestSegIndex];
  const segB = routeCoords[bestSegIndex + 1];
  const proj = projectPointOnSegment(currentCoord, segA, segB);

  // If vessel is near the end of the segment (t > 0.85), target next segment's forward point
  const forwardStartIndex = proj.t > 0.85 ? bestSegIndex + 2 : bestSegIndex + 1;
  let forwardWps = routeCoords.slice(forwardStartIndex);

  // If no waypoints left ahead, steer directly to destination
  if (forwardWps.length === 0) {
    if (destCoord) {
      forwardWps = [destCoord];
    } else {
      forwardWps = [routeCoords[routeCoords.length - 1]];
    }
  } else if (destCoord) {
    const lastPt = forwardWps[forwardWps.length - 1];
    const distToDest = Math.hypot(lastPt[0] - destCoord[0], lastPt[1] - destCoord[1]);
    if (distToDest > 0.01) {
      forwardWps.push(destCoord);
    }
  }

  return forwardWps;
}

/**
 * Calculates total geodetic distance in Nautical Miles along an array of [lon, lat] coordinates
 */
export function computeCorridorDistanceNm(coords) {
  if (!coords || !Array.isArray(coords) || coords.length < 2) return 0;
  let total = 0;
  for (let i = 0; i < coords.length - 1; i++) {
    const a = coords[i];
    const b = coords[i + 1];
    if (a && b) {
      total += haversineDistanceNm(a[1], a[0], b[1], b[0]);
    }
  }
  return parseFloat(total.toFixed(1));
}

const isWgs84Coordinate = coordinate => Array.isArray(coordinate)
  && coordinate.length >= 2
  && Number.isFinite(Number(coordinate[0]))
  && Number.isFinite(Number(coordinate[1]))
  && Number(coordinate[0]) >= -180
  && Number(coordinate[0]) <= 180
  && Number(coordinate[1]) >= -90
  && Number(coordinate[1]) <= 90;

const toLocalNauticalMiles = (coordinate, reference) => {
  const latitudeRadians = Number(reference[1]) * Math.PI / 180;
  return [
    (Number(coordinate[0]) - Number(reference[0])) * 60 * Math.max(0.15, Math.cos(latitudeRadians)),
    (Number(coordinate[1]) - Number(reference[1])) * 60,
  ];
};

const fromLocalNauticalMiles = (coordinate, reference) => {
  const latitudeRadians = Number(reference[1]) * Math.PI / 180;
  return [
    Number(reference[0]) + Number(coordinate[0]) / (60 * Math.max(0.15, Math.cos(latitudeRadians))),
    Number(reference[1]) + Number(coordinate[1]) / 60,
  ];
};

/** Minimum distance in nautical miles between a WGS84 route and a point. */
export function routeDistanceFromPointNm(route, point) {
  const coordinates = (route || []).filter(isWgs84Coordinate);
  if (!isWgs84Coordinate(point) || !coordinates.length) return Infinity;
  if (coordinates.length === 1) {
    return haversineDistanceNm(coordinates[0][1], coordinates[0][0], point[1], point[0]);
  }

  const localPoint = [0, 0];
  let minimum = Infinity;
  for (let index = 0; index < coordinates.length - 1; index += 1) {
    const start = toLocalNauticalMiles(coordinates[index], point);
    const end = toLocalNauticalMiles(coordinates[index + 1], point);
    const projection = projectPointOnSegment(localPoint, start, end);
    minimum = Math.min(minimum, Math.sqrt(projection.distSq));
  }
  return Number(minimum.toFixed(1));
}

/**
 * Return only the portion of a route ahead of the vessel and pin both endpoints
 * to the current AIS position and selected destination.
 */
export function routeAheadFromPosition(route, currentPosition, destination) {
  if (!isWgs84Coordinate(currentPosition)) return [];
  const coordinates = (route || []).filter(isWgs84Coordinate).map(point => [Number(point[0]), Number(point[1])]);
  const validDestination = isWgs84Coordinate(destination)
    ? [Number(destination[0]), Number(destination[1])]
    : coordinates.at(-1);
  const forward = coordinates.length > 1
    ? findForwardWaypoints(currentPosition, validDestination, coordinates)
    : (validDestination ? [validDestination] : []);
  const result = [[Number(currentPosition[0]), Number(currentPosition[1])]];
  forward.forEach(point => {
    if (!isWgs84Coordinate(point)) return;
    const previous = result.at(-1);
    if (Math.hypot(Number(point[0]) - previous[0], Number(point[1]) - previous[1]) > 0.0001) {
      result.push([Number(point[0]), Number(point[1])]);
    }
  });
  if (validDestination && Math.hypot(validDestination[0] - result.at(-1)[0], validDestination[1] - result.at(-1)[1]) > 0.0001) {
    result.push(validDestination);
  }
  return result;
}

/**
 * Interpolate a vessel position and true heading along a WGS84 polyline.
 * Progress is distance-weighted, so the marker moves at a constant visual
 * speed even when route legs have very different lengths.
 */
export function positionAlongRoute(route, progress = 0) {
  const coordinates = (route || [])
    .filter(isWgs84Coordinate)
    .map(point => [Number(point[0]), Number(point[1])]);
  if (!coordinates.length) return { position: null, heading: 0 };
  if (coordinates.length === 1) return { position: coordinates[0], heading: 0 };

  const segmentDistances = coordinates.slice(1).map((point, index) => (
    haversineDistanceNm(
      coordinates[index][1],
      coordinates[index][0],
      point[1],
      point[0],
    )
  ));
  const totalDistance = segmentDistances.reduce((sum, distance) => sum + distance, 0);
  const boundedProgress = Math.max(0, Math.min(1, Number(progress) || 0));
  const targetDistance = boundedProgress * totalDistance;
  let coveredDistance = 0;

  for (let index = 0; index < segmentDistances.length; index += 1) {
    const segmentDistance = segmentDistances[index];
    if (coveredDistance + segmentDistance >= targetDistance || index === segmentDistances.length - 1) {
      const start = coordinates[index];
      const end = coordinates[index + 1];
      const fraction = segmentDistance > 0
        ? Math.max(0, Math.min(1, (targetDistance - coveredDistance) / segmentDistance))
        : 0;
      return {
        position: [
          start[0] + (end[0] - start[0]) * fraction,
          start[1] + (end[1] - start[1]) * fraction,
        ],
        heading: calculateBearingDeg(start[1], start[0], end[1], end[0]),
      };
    }
    coveredDistance += segmentDistance;
  }

  return { position: coordinates.at(-1), heading: 0 };
}

/**
 * Build a deterministic route around a circular weather hazard. The route is
 * radial to a clearance arc, follows that arc, then rejoins the destination.
 */
export function buildHazardAvoidanceRoute(start, destination, hazardCenter, clearanceNm) {
  if (![start, destination, hazardCenter].every(isWgs84Coordinate)) return [];
  const safeClearance = Math.max(1, Number(clearanceNm) || 1);
  const startLocal = toLocalNauticalMiles(start, hazardCenter);
  const destinationLocal = toLocalNauticalMiles(destination, hazardCenter);
  const directRoute = [start, destination];
  if (routeDistanceFromPointNm(directRoute, hazardCenter) >= safeClearance) return directRoute;

  const startAngle = Math.atan2(startLocal[1], startLocal[0]);
  const destinationAngle = Math.atan2(destinationLocal[1], destinationLocal[0]);
  let angleDelta = destinationAngle - startAngle;
  while (angleDelta > Math.PI) angleDelta -= Math.PI * 2;
  while (angleDelta < -Math.PI) angleDelta += Math.PI * 2;

  // Five-degree chords keep the rendered polyline effectively on the
  // requested clearance arc instead of cutting back through the hazard.
  const arcSteps = Math.max(8, Math.ceil(Math.abs(angleDelta) / (Math.PI / 36)));
  const arc = Array.from({ length: arcSteps + 1 }, (_, index) => {
    const angle = startAngle + angleDelta * (index / arcSteps);
    return fromLocalNauticalMiles([
      Math.cos(angle) * safeClearance,
      Math.sin(angle) * safeClearance,
    ], hazardCenter);
  });

  return routeAheadFromPosition([start, ...arc, destination], start, destination);
}
