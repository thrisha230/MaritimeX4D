export const DEFAULT_COLLISION_THRESHOLDS = Object.freeze({
  criticalCpaNm: 0.5,
  warningCpaNm: 2,
  criticalTcpaMinutes: 30,
  warningTcpaMinutes: 120,
  highRelativeSpeedKnots: 12,
});

const finiteNumber = (value, fallback = 0) => {
  const numeric = Number(value);
  return Number.isFinite(numeric) ? numeric : fallback;
};

export function collisionAlert(encounter, thresholds = DEFAULT_COLLISION_THRESHOLDS) {
  if (!encounter || encounter.encounterState !== 'CONVERGING') return 'SAFE';

  const cpaNm = finiteNumber(encounter.cpa ?? encounter.cpaNm, Number.POSITIVE_INFINITY);
  const tcpaMinutes = finiteNumber(encounter.tcpa ?? encounter.tcpaMinutes, Number.POSITIVE_INFINITY);
  if (tcpaMinutes < 0 || tcpaMinutes > thresholds.warningTcpaMinutes) return 'SAFE';

  if (cpaNm <= thresholds.criticalCpaNm && tcpaMinutes <= thresholds.criticalTcpaMinutes) {
    return 'CRITICAL';
  }
  if (cpaNm <= thresholds.warningCpaNm) return 'WARNING';
  return 'SAFE';
}

export function relativeMotionLabel(encounter) {
  if (!encounter || encounter.encounterState === 'ZERO_RELATIVE_VELOCITY') return 'STATIONARY';
  if (encounter.encounterState !== 'CONVERGING') return 'DIVERGING';

  const courseDifference = finiteNumber(encounter.courseDifference);
  if (courseDifference >= 150) return 'HEAD-ON';
  if (courseDifference <= 20) return 'OVERTAKING';
  if (courseDifference >= 45) return 'CROSSING';
  return 'CONVERGING';
}

export function supportedCollisionCauses(encounter, thresholds = DEFAULT_COLLISION_THRESHOLDS) {
  if (!encounter) return [];

  const cpaNm = finiteNumber(encounter.cpa ?? encounter.cpaNm, Number.POSITIVE_INFINITY);
  const tcpaMinutes = finiteNumber(encounter.tcpa ?? encounter.tcpaMinutes, Number.POSITIVE_INFINITY);
  const relativeSpeed = finiteNumber(encounter.relativeSpeed ?? encounter.relativeClosingSpeedKnots);
  const relativeMotion = relativeMotionLabel(encounter);
  const causes = [];

  if (encounter.encounterState === 'CONVERGING') {
    causes.push({
      id: 'converging',
      title: 'Converging trajectories',
      detail: `Relative motion closes at ${relativeSpeed.toFixed(1)} kn.`,
      severity: 'warning',
    });
  }

  if (encounter.encounterState === 'CONVERGING' && cpaNm <= thresholds.warningCpaNm) {
    causes.push({
      id: 'unsafe-cpa',
      title: 'Unsafe CPA',
      detail: `${cpaNm.toFixed(2)} NM is below the ${thresholds.warningCpaNm.toFixed(1)} NM warning threshold.`,
      severity: cpaNm <= thresholds.criticalCpaNm ? 'critical' : 'warning',
    });
  }

  if (encounter.encounterState === 'CONVERGING' && tcpaMinutes <= thresholds.criticalTcpaMinutes) {
    causes.push({
      id: 'short-tcpa',
      title: 'Short TCPA',
      detail: `Closest approach is projected in ${tcpaMinutes.toFixed(1)} minutes.`,
      severity: 'critical',
    });
  }

  if (['CROSSING', 'HEAD-ON', 'OVERTAKING'].includes(relativeMotion)) {
    causes.push({
      id: 'encounter-geometry',
      title: `${relativeMotion.replace('-', ' ')} encounter`,
      detail: `Course separation is ${finiteNumber(encounter.courseDifference).toFixed(0)}° and requires COLREGs review.`,
      severity: relativeMotion === 'HEAD-ON' ? 'critical' : 'warning',
    });
  }

  if (
    encounter.encounterState === 'CONVERGING'
    && relativeSpeed >= thresholds.highRelativeSpeedKnots
    && cpaNm <= thresholds.warningCpaNm
  ) {
    causes.push({
      id: 'speed-heading-conflict',
      title: 'Speed and heading conflict',
      detail: `${relativeSpeed.toFixed(1)} kn relative speed compounds the low-CPA geometry.`,
      severity: 'warning',
    });
  }

  return causes;
}

const EARTH_RADIUS_NM = 3440.065;

const haversineNm = (left, right) => {
  const toRadians = degrees => degrees * Math.PI / 180;
  const latitudeDelta = toRadians(right[1] - left[1]);
  const longitudeDelta = toRadians(right[0] - left[0]);
  const leftLatitude = toRadians(left[1]);
  const rightLatitude = toRadians(right[1]);
  const haversine = Math.sin(latitudeDelta / 2) ** 2
    + Math.cos(leftLatitude) * Math.cos(rightLatitude) * Math.sin(longitudeDelta / 2) ** 2;
  return 2 * EARTH_RADIUS_NM * Math.asin(Math.min(1, Math.sqrt(haversine)));
};

const validCoordinate = coordinate => Array.isArray(coordinate)
  && coordinate.length >= 2
  && Number.isFinite(Number(coordinate[0]))
  && Number.isFinite(Number(coordinate[1]))
  && Math.abs(Number(coordinate[0])) <= 180
  && Math.abs(Number(coordinate[1])) <= 90;

export function validateCollisionSimulationRoute(
  liveState,
  result,
  ports = [],
  nearbyImpact = {},
  maneuver = {},
) {
  const trajectory = Array.isArray(result?.projectedTrajectory) ? result.projectedTrajectory : [];
  const validCoordinates = trajectory.length >= 2 && trajectory.every(validCoordinate);
  const startsAtLivePosition = validCoordinates
    && validCoordinate(liveState?.ownPosition)
    && haversineNm(trajectory[0], liveState.ownPosition) <= 0.05;
  const configuredPorts = (ports || [])
    .map(port => [Number(port.lon ?? port.longitude), Number(port.lat ?? port.latitude)])
    .filter(validCoordinate);
  const minimumConfiguredPortClearanceNm = configuredPorts.length && validCoordinates
    ? Math.min(...trajectory.flatMap(point => configuredPorts.map(port => haversineNm(point, port))))
    : null;
  const offshoreClearanceNm = 2;
  const offshoreCorridorClear = minimumConfiguredPortClearanceNm !== null
    && minimumConfiguredPortClearanceNm >= offshoreClearanceNm;
  const nearbyTrafficClear = finiteNumber(nearbyImpact?.conflictCount) === 0;
  const vesselFeasible = maneuver?.vesselFeasible !== false;
  const calculatedAlert = collisionAlert(result, liveState?.thresholds || DEFAULT_COLLISION_THRESHOLDS);
  const baselineAlert = collisionAlert(liveState, liveState?.thresholds || DEFAULT_COLLISION_THRESHOLDS);
  const collisionResolved = calculatedAlert === 'SAFE';
  const cpaImprovementNm = finiteNumber(result?.cpaNm) - finiteNumber(liveState?.cpaNm);
  const meaningfulCpaImprovement = cpaImprovementNm >= 0.05;
  const spatiallyDistinctRoute = Math.abs(finiteNumber(result?.courseChangeDegrees)) >= 1;
  const canSimulate = validCoordinates
    && startsAtLivePosition
    && offshoreCorridorClear
    && nearbyTrafficClear
    && vesselFeasible;
  const passesSafetyChecks = canSimulate
    && baselineAlert !== 'SAFE'
    && collisionResolved
    && meaningfulCpaImprovement
    && spatiallyDistinctRoute;
  const issues = [
    ...(validCoordinates ? [] : ['INVALID_ROUTE_COORDINATES']),
    ...(startsAtLivePosition ? [] : ['ROUTE_START_MISMATCH']),
    ...(offshoreCorridorClear ? [] : ['OFFSHORE_CLEARANCE_NOT_CONFIRMED']),
    ...(nearbyTrafficClear ? [] : ['NEARBY_TRAFFIC_CONFLICT']),
    ...(vesselFeasible ? [] : ['VESSEL_MANEUVER_LIMIT']),
    ...(collisionResolved ? [] : ['COLLISION_RISK_REMAINS']),
    ...(meaningfulCpaImprovement ? [] : ['NO_MEANINGFUL_CPA_IMPROVEMENT']),
    ...(spatiallyDistinctRoute ? [] : ['NO_SPATIALLY_DISTINCT_ROUTE']),
  ];

  return {
    validCoordinates,
    startsAtLivePosition,
    offshoreCorridorClear,
    offshoreClearanceNm,
    minimumConfiguredPortClearanceNm,
    nearbyTrafficClear,
    vesselFeasible,
    calculatedAlert,
    baselineAlert,
    collisionResolved,
    cpaImprovementNm,
    meaningfulCpaImprovement,
    spatiallyDistinctRoute,
    canSimulate,
    passesSafetyChecks,
    statusLabel: passesSafetyChecks
      ? 'SIMULATED SAFE ROUTE'
      : canSimulate
        ? 'NO VERIFIED SAFE ROUTE'
        : 'SIMULATION WITHHELD',
    issues,
  };
}

const RISK_SCORE = { SAFE: 0, LOW: 1, MODERATE: 2, MEDIUM: 2, HIGH: 3, CRITICAL: 4 };

export function rankCollisionAlternatives(alternatives, liveState) {
  if (!Array.isArray(alternatives) || alternatives.length === 0) return [];
  const currentSpeed = finiteNumber(liveState?.ownSpeedKnots);
  const vesselLengthM = finiteNumber(liveState?.ownVesselLengthM);
  const maximumReviewTurn = vesselLengthM >= 300 ? 30 : vesselLengthM >= 250 ? 35 : 45;
  const minimumReviewSpeed = Math.max(4, currentSpeed * (vesselLengthM >= 300 ? 0.6 : 0.5));

  return alternatives
    .map(option => {
      const courseChange = Math.abs(finiteNumber(option.courseChangeDegrees));
      const simulatedSpeed = finiteNumber(option.result.speedKnots);
      const vesselFeasible = courseChange <= maximumReviewTurn && simulatedSpeed >= minimumReviewSpeed;
      const riskPenalty = (RISK_SCORE[option.result.riskLevel] ?? 5) * 1000;
      const nearbyPenalty = finiteNumber(option.nearbyImpact?.conflictCount) * 600;
      const portPenalty = finiteNumber(option.courseChangeDegrees) < 0 ? 180 : 0;
      const feasibilityPenalty = vesselFeasible ? 0 : 10000;
      const maneuverPenalty = courseChange * 1.5
        + Math.abs(simulatedSpeed - currentSpeed) * 5;
      const clearanceCredit = Math.min(5, finiteNumber(option.result.cpaNm)) * 80;
      return {
        ...option,
        vesselFeasible,
        feasibilityReason: vesselFeasible
          ? `Within ${maximumReviewTurn}° turn and ${minimumReviewSpeed.toFixed(1)} kn review limits for this vessel`
          : `Outside ${maximumReviewTurn}° turn or ${minimumReviewSpeed.toFixed(1)} kn minimum review limit`,
        score: riskPenalty + nearbyPenalty + portPenalty + feasibilityPenalty + maneuverPenalty - clearanceCredit,
      };
    })
    .sort((left, right) => left.score - right.score)
    .map((option, index) => ({ ...option, isRecommended: index === 0 }));
}

const hasFiniteField = (record, keys) => keys.some(key => Number.isFinite(Number(record?.[key])));

export function encounterCalculationQuality(encounter) {
  if (!encounter) return {
    inputCompletenessPercent: 0,
    qualityScorePercent: 0,
    confidence: 'LOW',
    method: 'Unavailable',
    validationStatus: 'No encounter data',
  };

  const own = encounter.vesselARecord || {};
  const target = encounter.vesselBRecord || {};
  const checks = [
    hasFiniteField(own, ['lat', 'latitude']),
    hasFiniteField(own, ['lon', 'longitude']),
    hasFiniteField(own, ['speed', 'sog', 'sog_knots']),
    hasFiniteField(own, ['course', 'cog', 'cog_degrees', 'heading']),
    hasFiniteField(target, ['lat', 'latitude']),
    hasFiniteField(target, ['lon', 'longitude']),
    hasFiniteField(target, ['speed', 'sog', 'sog_knots']),
    hasFiniteField(target, ['course', 'cog', 'cog_degrees', 'heading']),
  ];
  const inputCompletenessPercent = Math.round((checks.filter(Boolean).length / checks.length) * 100);
  const relativeSpeed = finiteNumber(encounter.relativeSpeed ?? encounter.relativeClosingSpeedKnots);
  const tcpaMinutes = finiteNumber(encounter.tcpa ?? encounter.tcpaMinutes, Number.POSITIVE_INFINITY);
  let qualityScorePercent = inputCompletenessPercent;
  if (relativeSpeed < 0.5) qualityScorePercent -= 25;
  else if (relativeSpeed < 2) qualityScorePercent -= 10;
  if (tcpaMinutes > 120) qualityScorePercent -= 15;
  else if (tcpaMinutes > 60) qualityScorePercent -= 5;
  if (encounter.encounterState === 'ZERO_RELATIVE_VELOCITY') qualityScorePercent -= 20;
  qualityScorePercent = Math.max(0, Math.min(100, Math.round(qualityScorePercent)));

  return {
    inputCompletenessPercent,
    qualityScorePercent,
    confidence: qualityScorePercent >= 90 ? 'HIGH' : qualityScorePercent >= 70 ? 'MEDIUM' : 'LOW',
    method: encounter.method || 'deterministic_cpa_tcpa',
    validationStatus: 'Awaiting observed CPA',
  };
}
