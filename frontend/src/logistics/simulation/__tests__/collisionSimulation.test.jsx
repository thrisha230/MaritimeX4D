import assert from 'node:assert/strict';
import test from 'node:test';
import {
  collisionAlert,
  DEFAULT_COLLISION_THRESHOLDS,
  validateCollisionSimulationRoute,
} from '../collisionDecisionSupport.jsx';
import {
  calculateCollisionAlternatives,
  calculateCollisionSimulation,
  calculateCollisionSimulationFrame,
} from '../simulationEngine.jsx';
import { COLLISION_ENCOUNTER_CATALOG } from '../../collisionEncounterCatalog.jsx';

const headOnState = () => ({
  ownVesselName: 'OWN SHIP',
  targetVesselName: 'TARGET SHIP',
  ownPosition: [0, 0],
  targetPosition: [0.1, 0],
  ownCourseDegrees: 90,
  targetCourseDegrees: 270,
  ownSpeedKnots: 10,
  targetSpeedKnots: 10,
  ownVesselLengthM: 250,
  cpaNm: 0,
  tcpaMinutes: 18,
  encounterState: 'CONVERGING',
  alertLevel: 'CRITICAL',
  thresholds: { ...DEFAULT_COLLISION_THRESHOLDS },
  colregRule: 'Rule 14',
});

test('course-only maneuver recalculates trajectory and closest approach while preserving speed', () => {
  const liveState = headOnState();
  const original = structuredClone(liveState);
  const result = calculateCollisionSimulation(liveState, {
    courseChangeDegrees: 20,
    speedKnots: liveState.ownSpeedKnots,
    startDelayMinutes: 0,
  });

  assert.equal(result.courseDegrees, 110);
  assert.equal(result.speedKnots, liveState.ownSpeedKnots);
  assert.notEqual(result.cpaNm, liveState.cpaNm);
  assert.ok(Number.isFinite(result.tcpaMinutes));
  assert.ok(result.projectedTrajectory.length > 2);
  assert.deepEqual(liveState, original);
});

test('speed maneuver updates speed and recalculates closest approach', () => {
  const liveState = headOnState();
  const result = calculateCollisionSimulation(liveState, {
    courseChangeDegrees: 0,
    speedKnots: 6,
    startDelayMinutes: 0,
  });

  assert.equal(result.speedKnots, 6);
  assert.notEqual(result.tcpaMinutes, liveState.tcpaMinutes);
});

test('diverging encounter reports CPA in the past without a collision alert', () => {
  const liveState = {
    ...headOnState(),
    ownCourseDegrees: 270,
    targetCourseDegrees: 90,
  };
  const result = calculateCollisionSimulation(liveState, {
    courseChangeDegrees: 0,
    speedKnots: 10,
    startDelayMinutes: 0,
  });

  assert.equal(result.encounterState, 'DIVERGING');
  assert.equal(result.tcpaMinutes, 0);
  assert.equal(collisionAlert(result), 'SAFE');
});

test('zero relative velocity is classified explicitly', () => {
  const liveState = {
    ...headOnState(),
    ownCourseDegrees: 90,
    targetCourseDegrees: 90,
  };
  const result = calculateCollisionSimulation(liveState, {
    courseChangeDegrees: 0,
    speedKnots: 10,
    startDelayMinutes: 0,
  });

  assert.equal(result.encounterState, 'ZERO_RELATIVE_VELOCITY');
  assert.equal(result.relativeMotion, 'STATIONARY');
  assert.equal(collisionAlert(result), 'SAFE');
});

test('risk classification follows configured CPA and TCPA thresholds', () => {
  assert.equal(collisionAlert({ encounterState: 'CONVERGING', cpaNm: 0.4, tcpaMinutes: 20 }), 'CRITICAL');
  assert.equal(collisionAlert({ encounterState: 'CONVERGING', cpaNm: 1.2, tcpaMinutes: 40 }), 'WARNING');
  assert.equal(collisionAlert({ encounterState: 'CONVERGING', cpaNm: 3, tcpaMinutes: 40 }), 'SAFE');
  assert.equal(collisionAlert({ encounterState: 'DIVERGING', cpaNm: 0.1, tcpaMinutes: 0 }), 'SAFE');
});

test('playback uses the calculated maneuver without mutating the result', () => {
  const liveState = headOnState();
  const result = calculateCollisionSimulation(liveState, {
    courseChangeDegrees: 24,
    speedKnots: 8,
    startDelayMinutes: 0,
  });
  const originalResult = structuredClone(result);
  const frame = calculateCollisionSimulationFrame(liveState, result, 0.5);

  assert.ok(frame);
  assert.equal(frame.courseDegrees, result.courseDegrees);
  assert.equal(frame.speedKnots, result.speedKnots);
  assert.deepEqual(result, originalResult);
});

test('risky encounter reports real CPA improvement after a successful maneuver', () => {
  const liveState = headOnState();
  const baseline = calculateCollisionSimulation(liveState, {
    courseChangeDegrees: 0,
    speedKnots: liveState.ownSpeedKnots,
    startDelayMinutes: 0,
  });
  const result = calculateCollisionSimulation({
    ...liveState,
    cpaNm: baseline.cpaNm,
    tcpaMinutes: baseline.tcpaMinutes,
  }, {
    courseChangeDegrees: 30,
    speedKnots: liveState.ownSpeedKnots,
    startDelayMinutes: 0,
  });

  assert.equal(collisionAlert(baseline), 'CRITICAL');
  assert.ok(result.cpaNm > baseline.cpaNm + 0.05);
  assert.notDeepEqual(result.projectedTrajectory, baseline.projectedTrajectory);
});

test('failed maneuver is not reported as a safe route', () => {
  const liveState = headOnState();
  const baseline = calculateCollisionSimulation(liveState, {
    courseChangeDegrees: 0,
    speedKnots: liveState.ownSpeedKnots,
    startDelayMinutes: 0,
  });
  const assessment = validateCollisionSimulationRoute({
    ...liveState,
    cpaNm: baseline.cpaNm,
    tcpaMinutes: baseline.tcpaMinutes,
    encounterState: baseline.encounterState,
  }, baseline, [{ lon: 100, lat: 50 }], { conflictCount: 0 }, { vesselFeasible: true });

  assert.equal(assessment.passesSafetyChecks, false);
  assert.ok(assessment.issues.includes('NO_MEANINGFUL_CPA_IMPROVEMENT'));
});

test('safe diverging encounter does not fabricate an avoidance success', () => {
  const liveState = {
    ...headOnState(),
    ownCourseDegrees: 270,
    targetCourseDegrees: 90,
  };
  const result = calculateCollisionSimulation(liveState, {
    courseChangeDegrees: 0,
    speedKnots: liveState.ownSpeedKnots,
    startDelayMinutes: 0,
  });
  const assessment = validateCollisionSimulationRoute({
    ...liveState,
    cpaNm: result.cpaNm,
    tcpaMinutes: result.tcpaMinutes,
    encounterState: result.encounterState,
  }, result, [{ lon: 100, lat: 50 }], { conflictCount: 0 }, { vesselFeasible: true });

  assert.equal(collisionAlert(result), 'SAFE');
  assert.equal(assessment.passesSafetyChecks, false);
  assert.equal(assessment.baselineAlert, 'SAFE');
});

test('maneuver that conflicts with nearby traffic cannot produce a green safe route', () => {
  const liveState = headOnState();
  const baseline = calculateCollisionSimulation(liveState, {
    courseChangeDegrees: 0,
    speedKnots: liveState.ownSpeedKnots,
    startDelayMinutes: 0,
  });
  const baselineState = {
    ...liveState,
    cpaNm: baseline.cpaNm,
    tcpaMinutes: baseline.tcpaMinutes,
    encounterState: baseline.encounterState,
  };
  const result = calculateCollisionSimulation(baselineState, {
    courseChangeDegrees: 30,
    speedKnots: liveState.ownSpeedKnots,
    startDelayMinutes: 0,
  });
  const assessment = validateCollisionSimulationRoute(
    baselineState,
    result,
    [{ lon: 100, lat: 50 }],
    { conflictCount: 1 },
    { vesselFeasible: true },
  );

  assert.equal(assessment.nearbyTrafficClear, false);
  assert.equal(assessment.passesSafetyChecks, false);
  assert.ok(assessment.issues.includes('NEARBY_TRAFFIC_CONFLICT'));
});

test('all demo collision pairs produce genuine risk and independently calculated improvements', () => {
  const demoPairs = COLLISION_ENCOUNTER_CATALOG.map(pair => ({
    ...headOnState(),
    ownVesselName: pair.own.name,
    targetVesselName: pair.target.name,
    ownPosition: [pair.own.lon, pair.own.lat],
    targetPosition: [pair.target.lon, pair.target.lat],
    ownCourseDegrees: pair.own.course,
    targetCourseDegrees: pair.target.course,
    ownSpeedKnots: pair.own.speed,
    targetSpeedKnots: pair.target.speed,
    ownVesselLengthM: pair.own.length,
  }));

  demoPairs.forEach(pair => {
    const baseline = calculateCollisionSimulation(pair, {
      courseChangeDegrees: 0,
      speedKnots: pair.ownSpeedKnots,
      startDelayMinutes: 0,
    });
    const alternatives = calculateCollisionAlternatives({
      ...pair,
      cpaNm: baseline.cpaNm,
      tcpaMinutes: baseline.tcpaMinutes,
      encounterState: baseline.encounterState,
    });

    assert.notEqual(collisionAlert(baseline), 'SAFE', `${pair.ownVesselName} baseline must be risky`);
    assert.ok(
      alternatives.some(option => option.result.cpaNm >= baseline.cpaNm + 0.05),
      `${pair.ownVesselName} must have a calculated improving maneuver`,
    );
    assert.ok(
      alternatives.some(option => collisionAlert(option.result) === 'SAFE'),
      `${pair.ownVesselName} must have a genuinely safe calculated maneuver`,
    );
  });
});

test('shared collision catalog contains three offshore risky pairs', () => {
  const alerts = COLLISION_ENCOUNTER_CATALOG.map(pair => {
    const state = {
      ownPosition: [pair.own.lon, pair.own.lat],
      targetPosition: [pair.target.lon, pair.target.lat],
      ownCourseDegrees: pair.own.course,
      targetCourseDegrees: pair.target.course,
      ownSpeedKnots: pair.own.speed,
      targetSpeedKnots: pair.target.speed,
      ownVesselLengthM: pair.own.length,
      thresholds: { ...DEFAULT_COLLISION_THRESHOLDS },
    };
    const result = calculateCollisionSimulation(state, {
      courseChangeDegrees: 0,
      speedKnots: pair.own.speed,
      startDelayMinutes: 0,
    });
    return collisionAlert(result);
  });

  assert.equal(alerts.filter(alert => alert !== 'SAFE').length, 3);
  assert.equal(alerts.filter(alert => alert === 'SAFE').length, 0);
});
