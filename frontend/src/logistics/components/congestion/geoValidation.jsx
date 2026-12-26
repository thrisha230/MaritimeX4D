export const PORT_OF_COLOMBO_REFERENCE = Object.freeze({
  crs: 'EPSG:4326',
  coordinateOrder: '[longitude, latitude]',
  officialReferencePoint: [79.8478, 6.9514],
  operationalBounds: [79.812, 6.934, 79.861, 6.963],
  harborOverview: Object.freeze({
    center: Object.freeze([79.8388, 6.9498]),
    zoom: 14.72,
    pitch: 43,
    bearing: -8,
    label: 'Colombo container-terminal basin',
    accuracy: 'CHART_AND_SATELLITE_ALIGNED_DEMO',
  }),
  source: 'Sri Lanka Ports Authority — Port of Colombo location',
  sourceUrl: 'https://www.slpa.lk/port-colombo/location',
  terminalSourceUrl: 'https://www.slpa.lk/port-colombo/terminals',
  hydrographicSourceUrl: 'https://nho.gov.lk/assets/nautical_products/pdf/lkr4001.pdf',
  openQuayReferenceUrl: 'https://www.openstreetmap.org/way/419827600',
});

const finitePair = coordinates => Array.isArray(coordinates)
  && coordinates.length === 2
  && coordinates.every(Number.isFinite);

export function validateWgs84Coordinate(coordinates, bounds = PORT_OF_COLOMBO_REFERENCE.operationalBounds) {
  if (!finitePair(coordinates)) return { valid: false, code: 'INVALID_PAIR', message: 'Expected two finite WGS84 numbers.' };
  const [longitude, latitude] = coordinates;
  const [west, south, east, north] = bounds;
  if (longitude >= south && longitude <= north && latitude >= west && latitude <= east) return { valid: false, code: 'LIKELY_SWAPPED', message: 'Coordinate appears to be [latitude, longitude].' };
  if (Math.abs(longitude) <= 90 && Math.abs(latitude) > 90) return { valid: false, code: 'LIKELY_SWAPPED', message: 'Coordinate appears to be [latitude, longitude].' };
  if (longitude < -180 || longitude > 180 || latitude < -90 || latitude > 90) return { valid: false, code: 'OUTSIDE_WGS84', message: 'Coordinate exceeds WGS84 limits.' };
  if (longitude < west || longitude > east || latitude < south || latitude > north) return { valid: false, code: 'OUTSIDE_COLOMBO_BOUNDS', message: 'Coordinate is outside configured Port of Colombo operational bounds.' };
  return { valid: true, code: 'VALID_WGS84_LON_LAT', message: 'Valid EPSG:4326 [longitude, latitude] coordinate inside Colombo bounds.' };
}

export function validateVesselRecords(records, { asOf, freshnessHours = 6 } = {}) {
  const referenceTime = new Date(asOf || Date.now()).getTime();
  const seenIds = new Set();
  const accepted = [];
  const rejected = [];
  records.forEach(record => {
    const issues = [];
    if (!record.id || seenIds.has(record.id)) issues.push(seenIds.has(record.id) ? 'DUPLICATE_ID' : 'MISSING_ID');
    if (record.id) seenIds.add(record.id);
    const coordinateValidation = validateWgs84Coordinate(record.coordinates);
    if (!coordinateValidation.valid) issues.push(coordinateValidation.code);
    const timestamp = new Date(record.positionTimestamp).getTime();
    const ageHours = Number.isFinite(timestamp) ? Math.max(0, (referenceTime - timestamp) / 3600000) : Infinity;
    if (!Number.isFinite(timestamp)) issues.push('INVALID_TIMESTAMP');
    else if (ageHours > freshnessHours) issues.push('STALE_POSITION');
    const validation = { coordinateValidation, ageHours, freshnessHours, issues, valid: issues.length === 0 };
    const enriched = { ...record, validation };
    if (validation.valid) accepted.push(enriched); else rejected.push(enriched);
  });
  return { accepted, rejected, valid: rejected.length === 0 };
}

export function validateBerthRecords(records) {
  const seenIds = new Set();
  const accepted = [];
  const rejected = [];
  records.forEach(record => {
    const issues = [];
    if (!record.id || seenIds.has(record.id)) issues.push(seenIds.has(record.id) ? 'DUPLICATE_ID' : 'MISSING_ID');
    if (record.id) seenIds.add(record.id);
    const coordinateValidation = validateWgs84Coordinate(record.coordinates);
    if (!coordinateValidation.valid) issues.push(coordinateValidation.code);
    const quayAligned = coordinateNearLine(record.coordinates, record.quayLine || []);
    if (!quayAligned) issues.push('BERTH_NOT_ALIGNED_TO_QUAY_REFERENCE');
    const geometryVerified = record.geometryVerified === true && Boolean(record.geometrySourceUrl);
    if (!geometryVerified) issues.push('UNVERIFIED_BERTH_GEOMETRY');
    const validation = { coordinateValidation, quayAligned, geometryVerified, issues, renderable: coordinateValidation.valid && quayAligned };
    const enriched = { ...record, validation };
    if (validation.renderable) accepted.push(enriched); else rejected.push(enriched);
  });
  return { accepted, rejected, valid: rejected.length === 0, allGeometryVerified: accepted.every(record => record.validation.geometryVerified) };
}

export function validateNavigationRoute(route, vessel, berth, metadata = {}) {
  const coordinateChecks = (route || []).map(coordinates => validateWgs84Coordinate(coordinates));
  const endpointsMatch = Boolean(route?.length)
    && route[0][0] === vessel?.coordinates?.[0]
    && route[0][1] === vessel?.coordinates?.[1]
    && route.at(-1)[0] === berth?.coordinates?.[0]
    && route.at(-1)[1] === berth?.coordinates?.[1];
  const geometryVerified = metadata.geometryVerified === true && Boolean(metadata.sourceUrl);
  const simulationAuthorized = metadata.simulationAuthorized === true && Boolean(metadata.sourceUrl);
  const issues = [
    ...(coordinateChecks.every(item => item.valid) ? [] : ['INVALID_ROUTE_COORDINATE']),
    ...(endpointsMatch ? [] : ['ROUTE_ENDPOINT_MISMATCH']),
    ...(geometryVerified ? [] : ['UNVERIFIED_NAVIGATION_GEOMETRY']),
  ];
  return {
    validCoordinates: coordinateChecks.every(item => item.valid),
    endpointsMatch,
    geometryVerified,
    simulationAuthorized,
    canAnimate: coordinateChecks.every(item => item.valid) && endpointsMatch && (geometryVerified || simulationAuthorized),
    status: geometryVerified ? 'VERIFIED_NAVIGABLE_ROUTE' : simulationAuthorized ? 'CHART_REFERENCED_SIMULATION_ROUTE' : 'ROUTE_WITHHELD',
    issues,
  };
}

function squaredDistanceToSegment(point, start, end) {
  const segmentX = end[0] - start[0];
  const segmentY = end[1] - start[1];
  const lengthSquared = segmentX * segmentX + segmentY * segmentY;
  if (!lengthSquared) return (point[0] - start[0]) ** 2 + (point[1] - start[1]) ** 2;
  const projection = Math.max(0, Math.min(1,
    ((point[0] - start[0]) * segmentX + (point[1] - start[1]) * segmentY) / lengthSquared,
  ));
  const closest = [start[0] + projection * segmentX, start[1] + projection * segmentY];
  return (point[0] - closest[0]) ** 2 + (point[1] - closest[1]) ** 2;
}

export function coordinateNearLine(coordinates, line = [], toleranceDegrees = 0.00045) {
  if (!validateWgs84Coordinate(coordinates).valid || line.length < 2) return false;
  return line.slice(1).some((point, index) => squaredDistanceToSegment(coordinates, line[index], point) <= toleranceDegrees ** 2);
}

export function pointInPolygon(coordinates, polygon = []) {
  if (!finitePair(coordinates) || polygon.length < 3) return false;
  const [x, y] = coordinates;
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i, i += 1) {
    const [xi, yi] = polygon[i];
    const [xj, yj] = polygon[j];
    const intersects = ((yi > y) !== (yj > y))
      && (x < ((xj - xi) * (y - yi)) / ((yj - yi) || Number.EPSILON) + xi);
    if (intersects) inside = !inside;
  }
  return inside;
}

export function coordinateInAnyPolygon(coordinates, polygons = []) {
  return polygons.some(polygon => pointInPolygon(coordinates, polygon));
}

export function worldFromWgs84([longitude, latitude], origin = PORT_OF_COLOMBO_REFERENCE.officialReferencePoint, scale = 520) {
  const x = (longitude - origin[0]) * scale;
  const z = -(latitude - origin[1]) * scale;
  return [Object.is(x, -0) ? 0 : x, 0, Object.is(z, -0) ? 0 : z];
}
