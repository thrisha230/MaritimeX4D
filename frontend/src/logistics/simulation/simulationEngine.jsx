const MINUTES_PER_HOUR = 60;
const NM_PER_LAT_DEGREE = 60;

const clamp = (value, minimum, maximum) => Math.min(maximum, Math.max(minimum, value));
const round = (value, digits = 1) => Number(value.toFixed(digits));
const toRadians = degrees => degrees * Math.PI / 180;
const toDegrees = radians => radians * 180 / Math.PI;

export const DELAY_PRESETS = {
  MINIMUM_DELAY: {
    label: 'Minimum Delay', speed: 16.2, routeStrategy: 'AI_OPTIMIZED', departureAdjustment: 0,
    waitingMinutes: 8, arrivalStrategy: 'REVISED_WINDOW', weatherStrategy: 'AI_OPTIMIZED', congestionStrategy: 'REDUCED_WAIT',
  },
  MINIMUM_FUEL: {
    label: 'Minimum Fuel', speed: 12.8, routeStrategy: 'FUEL_EFFICIENT', departureAdjustment: 10,
    waitingMinutes: 18, arrivalStrategy: 'ECONOMICAL', weatherStrategy: 'CURRENT', congestionStrategy: 'ALTERNATIVE_WINDOW',
  },
  WEATHER_AVOIDANCE: {
    label: 'Weather Avoidance', speed: 14.4, routeStrategy: 'WEATHER_AVOIDANCE', departureAdjustment: 5,
    waitingMinutes: 12, arrivalStrategy: 'REVISED_WINDOW', weatherStrategy: 'AVOID_SEVERE', congestionStrategy: 'ALTERNATIVE_WINDOW',
  },
  BALANCED: {
    label: 'Balanced Plan', speed: 15.2, routeStrategy: 'AI_OPTIMIZED', departureAdjustment: 5,
    waitingMinutes: 10, arrivalStrategy: 'REVISED_WINDOW', weatherStrategy: 'AI_OPTIMIZED', congestionStrategy: 'REDUCED_WAIT',
  },
};

const DELAY_ROUTE_PROFILES = {
  CURRENT: { distance: 1, delay: 0, fuel: 1, risk: 0 },
  AI_OPTIMIZED: { distance: 0.995, delay: -4, fuel: 1, risk: -1 },
  WEATHER_AVOIDANCE: { distance: 1.02, delay: -4, fuel: 1.02, risk: -1 },
  SHORTEST: { distance: 0.99, delay: -3, fuel: 1.01, risk: 1 },
  FUEL_EFFICIENT: { distance: 1.01, delay: 3, fuel: 0.94, risk: 0 },
};

const RISK_LEVELS = ['LOW', 'MODERATE', 'HIGH', 'CRITICAL'];

function shiftRisk(level, amount) {
  const index = Math.max(0, RISK_LEVELS.indexOf(level));
  return RISK_LEVELS[clamp(index + amount, 0, RISK_LEVELS.length - 1)];
}

function delayRoute(start, destination, strategy, baselineRoute = []) {
  const safeDestination = Array.isArray(destination) && destination.length >= 2
    && Number.isFinite(Number(destination[0])) && Number.isFinite(Number(destination[1]))
    ? [Number(destination[0]), Number(destination[1])]
    : start;
  const normalizedBaseline = (baselineRoute || [])
    .filter(point => Array.isArray(point) && point.length >= 2
      && Number.isFinite(Number(point[0])) && Number.isFinite(Number(point[1])))
    .map(point => [Number(point[0]), Number(point[1])]);
  if (strategy === 'CURRENT' && normalizedBaseline.length > 1) return normalizedBaseline;

  const deltaLongitude = safeDestination[0] - start[0];
  const deltaLatitude = safeDestination[1] - start[1];
  const vectorLength = Math.hypot(deltaLongitude, deltaLatitude) || 1;
  const perpendicular = [-deltaLatitude / vectorLength, deltaLongitude / vectorLength];
  const offsets = {
    CURRENT: 0, AI_OPTIMIZED: 1, WEATHER_AVOIDANCE: 1.3,
    SHORTEST: 0.55, FUEL_EFFICIENT: 0.75,
  };
  const baselineMidpoint = normalizedBaseline[Math.floor(normalizedBaseline.length * 0.6)];
  const baselineCross = baselineMidpoint
    ? deltaLongitude * (baselineMidpoint[1] - start[1]) - deltaLatitude * (baselineMidpoint[0] - start[0])
    : 0;
  // Stay on the same side as the configured maritime corridor. This preserves
  // its land-avoidance geometry while making the green recovery route visibly
  // distinct. Short harbor approaches receive only a few-thousandths of a
  // degree of clearance; ocean corridors are capped at a modest offset.
  const safeSide = baselineCross >= 0 ? 1 : -1;
  const corridorScale = Math.min(0.3, Math.max(0.003, vectorLength * 0.015));
  const offset = (offsets[strategy] ?? offsets.AI_OPTIMIZED) * corridorScale * safeSide;

  if (normalizedBaseline.length > 2) {
    const backbone = normalizedBaseline.map(point => [...point]);
    if (Math.hypot(backbone[0][0] - start[0], backbone[0][1] - start[1]) > 0.0001) {
      backbone.unshift([Number(start[0]), Number(start[1])]);
    } else {
      backbone[0] = [Number(start[0]), Number(start[1])];
    }
    if (Math.hypot(backbone.at(-1)[0] - safeDestination[0], backbone.at(-1)[1] - safeDestination[1]) > 0.0001) {
      backbone.push(safeDestination);
    } else {
      backbone[backbone.length - 1] = safeDestination;
    }
    return backbone.map((point, index) => {
      if (index === 0 || index === backbone.length - 1) return point;
      const previous = backbone[index - 1];
      const next = backbone[index + 1];
      const tangentX = next[0] - previous[0];
      const tangentY = next[1] - previous[1];
      const tangentLength = Math.hypot(tangentX, tangentY) || 1;
      const routeNormal = [-tangentY / tangentLength, tangentX / tangentLength];
      const envelope = Math.sin(Math.PI * (index / (backbone.length - 1)));
      return [
        point[0] + routeNormal[0] * offset * envelope,
        point[1] + routeNormal[1] * offset * envelope,
      ];
    });
  }

  const fractions = [0, 0.18, 0.42, 0.68, 0.88, 1];
  const offsetEnvelope = [0, 0.65, 1, 1, 0.58, 0];

  return fractions.map((fraction, index) => [
    start[0] + deltaLongitude * fraction + perpendicular[0] * offset * offsetEnvelope[index],
    start[1] + deltaLatitude * fraction + perpendicular[1] * offset * offsetEnvelope[index],
  ]);
}

export function calculateDelaySimulation(liveState, parameters) {
  const profile = DELAY_ROUTE_PROFILES[parameters.routeStrategy] || DELAY_ROUTE_PROFILES.CURRENT;
  const currentSpeed = Number(liveState.speedKnots || 14.2);
  const minimumSafeSpeed = liveState.isPortVessel ? 2 : 6;
  const maximumSafeSpeed = liveState.isPortVessel ? 8 : 22;
  const simulatedSpeed = clamp(Number(parameters.speed || currentSpeed), minimumSafeSpeed, maximumSafeSpeed);
  const currentDistance = Number(liveState.distanceNm || 435);
  const simulatedDistance = currentDistance * profile.distance;
  const currentDuration = Number(liveState.voyageDurationHours || currentDistance / currentSpeed);
  const routeDurationDelta = (simulatedDistance - currentDistance) / currentSpeed;
  const speedDurationDelta = -((simulatedSpeed - currentSpeed) / currentSpeed) * 3;
  const simulatedDuration = Math.max(0.5, currentDuration + routeDurationDelta + speedDurationDelta);

  const weatherAdjustment = parameters.weatherStrategy === 'AVOID_SEVERE' ? -5 : parameters.weatherStrategy === 'AI_OPTIMIZED' ? -3 : 0;
  const congestionAdjustment = parameters.congestionStrategy === 'REDUCED_WAIT' ? -10 : parameters.congestionStrategy === 'ALTERNATIVE_WINDOW' ? -6 : 0;
  const arrivalAdjustment = parameters.arrivalStrategy === 'REVISED_WINDOW' ? -5 : parameters.arrivalStrategy === 'ECONOMICAL' ? 2 : 0;
  const durationAdjustment = (simulatedDuration - currentDuration) * MINUTES_PER_HOUR;
  const simulatedDelay = clamp(
    Number(liveState.delayMinutes || 42) + durationAdjustment + profile.delay + weatherAdjustment
      + congestionAdjustment + arrivalAdjustment + Number(parameters.waitingMinutes || 0) + Number(parameters.departureAdjustment || 0),
    0,
    360,
  );
  const timeRecovered = Number(liveState.delayMinutes || 42) - simulatedDelay;
  const speedFuelRatio = Math.pow(simulatedSpeed / currentSpeed, 2.6);
  const affectedVoyageShare = Math.min(0.2, 3 / currentDuration);
  const fuelRatio = (1 + (speedFuelRatio - 1) * affectedVoyageShare)
    * profile.fuel * (simulatedDistance / currentDistance);
  const fuelImpactPercent = (fuelRatio - 1) * 100;

  let weatherRisk = liveState.weatherRisk || 'MODERATE';
  if (parameters.weatherStrategy !== 'CURRENT' || parameters.routeStrategy === 'WEATHER_AVOIDANCE') weatherRisk = shiftRisk(weatherRisk, -1);
  let congestionImpact = liveState.congestionImpact || 'HIGH';
  if (parameters.congestionStrategy === 'REDUCED_WAIT') congestionImpact = 'LOW';
  else if (parameters.congestionStrategy === 'ALTERNATIVE_WINDOW') congestionImpact = 'MODERATE';

  const riskDelta = profile.risk + (simulatedSpeed > currentSpeed + 2 ? 1 : 0)
    - (parameters.weatherStrategy === 'CURRENT' ? 0 : 1);
  const operationalRisk = shiftRisk(liveState.operationalRisk || 'MODERATE', riskDelta);
  const liveEta = new Date(liveState.etaIso);
  const simulatedEta = new Date(liveEta.getTime() + (simulatedDelay - Number(liveState.delayMinutes || 42)) * 60000);

  return {
    etaIso: simulatedEta.toISOString(),
    delayMinutes: round(simulatedDelay, 0),
    timeRecoveredMinutes: round(timeRecovered, 0),
    speedKnots: round(simulatedSpeed),
    voyageDurationHours: round(simulatedDuration),
    distanceNm: round(simulatedDistance),
    fuelImpactPercent: round(fuelImpactPercent),
    weatherRisk,
    congestionImpact,
    operationalRisk,
    arrivalStatus: simulatedDelay <= 10 ? 'NEAR SCHEDULE' : simulatedDelay <= 30 ? 'MINOR DELAY' : 'DELAYED',
    projectedRoute: delayRoute(
      liveState.position,
      liveState.destination,
      parameters.routeStrategy,
      liveState.baselineRoute,
    ),
  };
}

export const COLLISION_PRESETS = {
  MAINTAIN_MONITOR: { label: 'Maintain & Monitor', courseChangeDegrees: 0, speedKnots: null, startDelayMinutes: 0 },
  AI_RECOMMENDED: { label: 'Starboard 24°', courseChangeDegrees: 24, speedKnots: null, startDelayMinutes: 0 },
  MAXIMUM_CPA: { label: 'Maximum CPA', courseChangeDegrees: 45, speedKnots: 13.5, startDelayMinutes: 0 },
  MINIMUM_CHANGE: { label: 'Minimum Course Change', courseChangeDegrees: 10, speedKnots: 14.2, startDelayMinutes: 0 },
  PORT_ALTERATION: { label: 'Port 25°', courseChangeDegrees: -25, speedKnots: null, startDelayMinutes: 0 },
  SPEED_REDUCTION: { label: 'Speed Reduction', courseChangeDegrees: 0, speedKnots: 10.5, startDelayMinutes: 0 },
  BALANCED: { label: 'Balanced Maneuver', courseChangeDegrees: 15, speedKnots: 12.5, startDelayMinutes: 1 },
};

function localPosition(position, referenceLatitude) {
  return {
    x: position[0] * NM_PER_LAT_DEGREE * Math.cos(toRadians(referenceLatitude)),
    y: position[1] * NM_PER_LAT_DEGREE,
  };
}

function geoPosition(local, referenceLatitude) {
  return [
    local.x / (NM_PER_LAT_DEGREE * Math.cos(toRadians(referenceLatitude))),
    local.y / NM_PER_LAT_DEGREE,
  ];
}

function velocity(speedKnots, courseDegrees) {
  const course = toRadians(courseDegrees);
  return { x: speedKnots * Math.sin(course), y: speedKnots * Math.cos(course) };
}

function advance(position, vesselVelocity, minutes) {
  const hours = minutes / MINUTES_PER_HOUR;
  return { x: position.x + vesselVelocity.x * hours, y: position.y + vesselVelocity.y * hours };
}

function vectorMagnitude(vector) {
  return Math.hypot(vector.x, vector.y);
}

function timelinePositionAtMinutes(timeline, elapsedMinutes) {
  if (!Array.isArray(timeline) || timeline.length === 0) return null;
  if (timeline.length === 1) return timeline[0].position;

  const boundedMinutes = Math.max(0, Number(elapsedMinutes) || 0);
  const nextIndex = timeline.findIndex(point => Number(point.minutes) >= boundedMinutes);
  if (nextIndex < 0) return timeline[timeline.length - 1].position;
  if (nextIndex === 0) return timeline[0].position;

  const start = timeline[nextIndex - 1];
  const end = timeline[nextIndex];
  const segmentMinutes = Math.max(0.0001, Number(end.minutes) - Number(start.minutes));
  const ratio = clamp((boundedMinutes - Number(start.minutes)) / segmentMinutes, 0, 1);
  return [
    start.position[0] + (end.position[0] - start.position[0]) * ratio,
    start.position[1] + (end.position[1] - start.position[1]) * ratio,
  ];
}

export function calculateCollisionSimulation(liveState, parameters) {
  const referenceLatitude = (liveState.ownPosition[1] + liveState.targetPosition[1]) / 2;
  let ownPosition = localPosition(liveState.ownPosition, referenceLatitude);
  let targetPosition = localPosition(liveState.targetPosition, referenceLatitude);
  const ownLiveVelocity = velocity(liveState.ownSpeedKnots, liveState.ownCourseDegrees);
  const targetVelocity = velocity(liveState.targetSpeedKnots, liveState.targetCourseDegrees);
  const startDelayMinutes = clamp(Number(parameters.startDelayMinutes || 0), 0, 15);
  const courseChange = clamp(Number(parameters.courseChangeDegrees || 0), -45, 45);
  const simulatedCourse = (Number(liveState.ownCourseDegrees) + courseChange + 360) % 360;
  const requestedSpeed = Number(parameters.speedKnots ?? liveState.ownSpeedKnots);
  const simulatedSpeed = clamp(Number.isFinite(requestedSpeed) ? requestedSpeed : Number(liveState.ownSpeedKnots), 0.5, 30);
  const rawCourseDifference = Math.abs(simulatedCourse - liveState.targetCourseDegrees) % 360;
  const simulatedCourseDifference = Math.min(rawCourseDifference, 360 - rawCourseDifference);
  const criticalCpaNm = Number(liveState.thresholds?.criticalCpaNm ?? 0.5);
  const warningCpaNm = Number(liveState.thresholds?.warningCpaNm ?? 2);
  const criticalTcpaMinutes = Number(liveState.thresholds?.criticalTcpaMinutes ?? 30);
  const warningTcpaMinutes = Number(liveState.thresholds?.warningTcpaMinutes ?? 120);
  const initialRelativeVelocity = {
    x: targetVelocity.x - ownLiveVelocity.x,
    y: targetVelocity.y - ownLiveVelocity.y,
  };
  const relativeClosingSpeedKnots = vectorMagnitude(initialRelativeVelocity);
  const initialSeparationNm = vectorMagnitude({
    x: targetPosition.x - ownPosition.x,
    y: targetPosition.y - ownPosition.y,
  });

  // The report and map use this same sampled trajectory. Course changes are
  // rate-limited and speed changes ramp gradually, so CPA is measured across
  // the curved manoeuvre instead of against an instantaneous final heading.
  const vesselLengthM = Number(liveState.ownVesselLengthM || 0);
  const turnRateDegreesPerMinute = clamp(10 - vesselLengthM / 80, 2.5, 8);
  const turnDurationMinutes = Math.abs(courseChange) / turnRateDegreesPerMinute;
  const accelerationKnotsPerMinute = 1;
  const speedChangeDurationMinutes = Math.abs(simulatedSpeed - Number(liveState.ownSpeedKnots)) / accelerationKnotsPerMinute;
  const maneuverDurationMinutes = Math.max(turnDurationMinutes, speedChangeDurationMinutes, 0.01);
  const baselineTcpaMinutes = Number(liveState.tcpaMinutes);
  const projectionMinutes = clamp(
    Math.max(30, warningTcpaMinutes, Number.isFinite(baselineTcpaMinutes) ? baselineTcpaMinutes + 20 : 0),
    30,
    180,
  );
  const stepMinutes = 0.25;
  const projectedTimeline = [{ position: geoPosition(ownPosition, referenceLatitude), minutes: 0 }];
  const targetProjectedTimeline = [{ position: geoPosition(targetPosition, referenceLatitude), minutes: 0 }];
  let minimumSeparationNm = initialSeparationNm;
  let minimumSeparationMinutes = 0;
  let closestApproachPosition = projectedTimeline[0].position;
  let targetClosestPosition = targetProjectedTimeline[0].position;
  let previousMinute = 0;

  for (let elapsedMinutes = stepMinutes; elapsedMinutes <= projectionMinutes + 1e-9; elapsedMinutes += stepMinutes) {
    const deltaMinutes = elapsedMinutes - previousMinute;
    const maneuverElapsed = Math.max(0, elapsedMinutes - startDelayMinutes);
    const turnProgress = elapsedMinutes <= startDelayMinutes ? 0 : clamp(maneuverElapsed / maneuverDurationMinutes, 0, 1);
    const currentCourse = Number(liveState.ownCourseDegrees) + courseChange * turnProgress;
    const currentSpeed = Number(liveState.ownSpeedKnots)
      + (simulatedSpeed - Number(liveState.ownSpeedKnots)) * turnProgress;
    ownPosition = advance(ownPosition, velocity(currentSpeed, currentCourse), deltaMinutes);
    targetPosition = advance(targetPosition, targetVelocity, deltaMinutes);
    const ownGeoPosition = geoPosition(ownPosition, referenceLatitude);
    const targetGeoPosition = geoPosition(targetPosition, referenceLatitude);
    projectedTimeline.push({ position: ownGeoPosition, minutes: round(elapsedMinutes, 2) });
    targetProjectedTimeline.push({ position: targetGeoPosition, minutes: round(elapsedMinutes, 2) });
    const separationNm = vectorMagnitude({
      x: targetPosition.x - ownPosition.x,
      y: targetPosition.y - ownPosition.y,
    });
    if (separationNm < minimumSeparationNm) {
      minimumSeparationNm = separationNm;
      minimumSeparationMinutes = elapsedMinutes;
      closestApproachPosition = ownGeoPosition;
      targetClosestPosition = targetGeoPosition;
    }
    previousMinute = elapsedMinutes;
  }

  const hasRelativeMotion = relativeClosingSpeedKnots > 1e-4;
  const encounterState = !hasRelativeMotion
    ? 'ZERO_RELATIVE_VELOCITY'
    : minimumSeparationMinutes > 0 && minimumSeparationNm < initialSeparationNm - 1e-4
      ? 'CONVERGING'
      : 'DIVERGING';
  const relativeMotion = encounterState === 'ZERO_RELATIVE_VELOCITY'
    ? 'STATIONARY'
    : encounterState === 'DIVERGING'
      ? 'DIVERGING'
      : simulatedCourseDifference >= 150
        ? 'HEAD-ON'
        : simulatedCourseDifference <= 20
          ? 'OVERTAKING'
          : simulatedCourseDifference >= 45
            ? 'CROSSING'
            : 'CONVERGING';
  let riskLevel = 'SAFE';
  if (encounterState === 'CONVERGING' && minimumSeparationMinutes <= warningTcpaMinutes) {
    if (minimumSeparationNm <= criticalCpaNm && minimumSeparationMinutes <= criticalTcpaMinutes) riskLevel = 'CRITICAL';
    else if (minimumSeparationNm <= Math.max(1, criticalCpaNm * 2)) riskLevel = 'HIGH';
    else if (minimumSeparationNm <= warningCpaNm) riskLevel = 'MODERATE';
    else if (minimumSeparationNm <= warningCpaNm + 1) riskLevel = 'LOW';
  }
  const colregRule = String(liveState.colregRule || 'Rule 15').toUpperCase();
  const colregStatus = courseChange > 0
    ? `${colregRule} · STARBOARD MANEUVER FOR REVIEW`
    : courseChange < 0
      ? `${colregRule} · REVIEW PORT ALTERATION`
      : `${colregRule} · SPEED ACTION FOR REVIEW`;
  return {
    courseDegrees: round(simulatedCourse, 0),
    courseChangeDegrees: round(courseChange, 0),
    speedKnots: round(simulatedSpeed),
    cpaNm: round(minimumSeparationNm, 2),
    tcpaMinutes: round(minimumSeparationMinutes, 1),
    relativeClosingSpeedKnots: round(relativeClosingSpeedKnots, 1),
    encounterState,
    relativeMotion,
    closestApproachPosition,
    targetClosestPosition,
    safetyMarginNm: round(minimumSeparationNm - 1, 2),
    riskLevel,
    colregStatus,
    startDelayMinutes,
    projectionMinutes,
    projectedTrajectory: projectedTimeline.map(point => point.position),
    projectedTimeline,
    targetProjectedTrajectory: targetProjectedTimeline.map(point => point.position),
    targetProjectedTimeline,
    debug: {
      relativePositionNm: {
        x: round(localPosition(liveState.targetPosition, referenceLatitude).x - localPosition(liveState.ownPosition, referenceLatitude).x, 3),
        y: round(localPosition(liveState.targetPosition, referenceLatitude).y - localPosition(liveState.ownPosition, referenceLatitude).y, 3),
      },
      initialRelativeVelocityKnots: {
        x: round(initialRelativeVelocity.x, 3),
        y: round(initialRelativeVelocity.y, 3),
      },
      sampleIntervalMinutes: stepMinutes,
    },
  };
}

export function calculateCollisionSimulationFrame(liveState, simulationResult, progress = 0) {
  if (!liveState || !simulationResult) return null;

  const boundedProgress = clamp(Number(progress) || 0, 0, 1);
  const durationMinutes = Math.max(0.1, Number(simulationResult.projectionMinutes) || 20);
  const elapsedMinutes = boundedProgress * durationMinutes;
  const ownPosition = timelinePositionAtMinutes(simulationResult.projectedTimeline, elapsedMinutes);
  const targetPosition = timelinePositionAtMinutes(simulationResult.targetProjectedTimeline, elapsedMinutes);
  if (!ownPosition || !targetPosition) return null;

  const maneuverStarted = elapsedMinutes >= Number(simulationResult.startDelayMinutes || 0);
  const ownCourseDegrees = maneuverStarted
    ? Number(simulationResult.courseDegrees)
    : Number(liveState.ownCourseDegrees);
  const ownSpeedKnots = maneuverStarted
    ? Number(simulationResult.speedKnots)
    : Number(liveState.ownSpeedKnots);
  const recalculated = calculateCollisionSimulation({
    ...liveState,
    ownPosition,
    targetPosition,
    ownCourseDegrees,
    ownSpeedKnots,
  }, {
    label: 'Playback recalculation',
    courseChangeDegrees: 0,
    speedKnots: ownSpeedKnots,
    startDelayMinutes: 0,
  });

  return {
    ...recalculated,
    elapsedMinutes: round(elapsedMinutes, 1),
    progress: boundedProgress,
    ownPosition,
    targetPosition,
    maneuverStarted,
  };
}

export function calculateCollisionAlternatives(liveState, nearbyStates = []) {
  return Object.entries(COLLISION_PRESETS).map(([id, preset]) => {
    const currentSpeed = Number(liveState.ownSpeedKnots);
    const requestedSpeed = id === 'SPEED_REDUCTION'
      ? Math.max(0.5, currentSpeed * 0.7)
      : preset.speedKnots;
    const parameters = {
      ...preset,
      speedKnots: requestedSpeed !== null && Number.isFinite(Number(requestedSpeed))
        ? Number(requestedSpeed)
        : currentSpeed,
    };
    const result = calculateCollisionSimulation(liveState, parameters);
    const nearbyAssessments = nearbyStates.map(nearbyState => {
      const nearbyResult = calculateCollisionSimulation(nearbyState, parameters);
      const warningCpaNm = Number(nearbyState.thresholds?.warningCpaNm ?? 2);
      const warningTcpaMinutes = Number(nearbyState.thresholds?.warningTcpaMinutes ?? 120);
      const isConflict = nearbyResult.encounterState === 'CONVERGING'
        && nearbyResult.cpaNm <= warningCpaNm
        && nearbyResult.tcpaMinutes <= warningTcpaMinutes;
      return {
        vesselId: nearbyState.targetVesselId,
        vesselName: nearbyState.targetVesselName,
        cpaNm: nearbyResult.cpaNm,
        tcpaMinutes: nearbyResult.tcpaMinutes,
        riskLevel: nearbyResult.riskLevel,
        isConflict,
      };
    });

    return {
      id,
      ...parameters,
      result,
      nearbyImpact: {
        assessedVessels: nearbyAssessments.length,
        conflictCount: nearbyAssessments.filter(item => item.isConflict).length,
        minimumCpaNm: nearbyAssessments.length
          ? Math.min(...nearbyAssessments.map(item => item.cpaNm))
          : null,
        assessments: nearbyAssessments,
      },
    };
  });
}

export function formatEta(isoValue) {
  return new Date(isoValue).toLocaleString([], {
    month: 'short', day: '2-digit', hour: '2-digit', minute: '2-digit',
  });
}

export function formatSigned(value, suffix = '') {
  const numeric = Number(value);
  return `${numeric > 0 ? '+' : ''}${round(numeric)}${suffix}`;
}
