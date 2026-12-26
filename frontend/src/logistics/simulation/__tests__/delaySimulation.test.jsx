import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DELAY_ANALYSIS_PROFILES,
  DELAY_ANALYSIS_VESSEL_IDS,
} from '../../delayAnalysisConfig.jsx';
import { calculateDelaySimulation } from '../simulationEngine.jsx';

const oceanRoute = [
  [92.48, 6.23],
  [95.3, 6.0],
  [98.0, 4.8],
  [100.5, 3.1],
  [101.4, 3.0],
];

test('delay analysis contains exactly the five Command Center delay vessels', () => {
  assert.deepEqual(DELAY_ANALYSIS_VESSEL_IDS, [
    'VESSEL-006',
    'VESSEL-005',
    'VESSEL-007',
    'VESSEL-008',
    'VESSEL-009',
  ]);
  assert.deepEqual(Object.keys(DELAY_ANALYSIS_PROFILES).sort(), [...DELAY_ANALYSIS_VESSEL_IDS].sort());
});

test('every delay vessel has supported cause, solution, parameters, and factors', () => {
  DELAY_ANALYSIS_VESSEL_IDS.forEach(vesselId => {
    const profile = DELAY_ANALYSIS_PROFILES[vesselId];
    assert.ok(profile.causeTitle);
    assert.ok(profile.causeDetail);
    assert.ok(profile.evidence.length >= 3);
    assert.ok(profile.solutionTitle);
    assert.ok(profile.solutionDetail);
    assert.ok(Number.isFinite(profile.parameters.speed));
    assert.ok(Number.isFinite(profile.baselineDelayHours));
    assert.ok(profile.actionClass);
    assert.ok(Number.isFinite(profile.ruleScore));
    assert.ok(profile.weatherRisk);
    assert.ok(profile.congestionImpact);
    assert.equal(profile.factors.reduce((sum, factor) => sum + factor.value, 0), 100);
  });
});

test('delay vessels expose distinct causes and operational answers', () => {
  const profiles = DELAY_ANALYSIS_VESSEL_IDS.map(vesselId => DELAY_ANALYSIS_PROFILES[vesselId]);
  assert.equal(new Set(profiles.map(profile => profile.causeTitle)).size, profiles.length);
  assert.equal(new Set(profiles.map(profile => profile.solutionTitle)).size, profiles.length);
  assert.equal(new Set(profiles.map(profile => profile.actionClass)).size, profiles.length);
  assert.equal(new Set(profiles.map(profile => profile.baselineDelayHours)).size, profiles.length);
});

test('manual parameter changes alter the simulated answer', () => {
  const liveState = {
    position: oceanRoute[0], destination: oceanRoute.at(-1), speedKnots: 12,
    distanceNm: 620, voyageDurationHours: 620 / 12, delayMinutes: 108,
    etaIso: '2026-10-15T00:00:00.000Z', weatherRisk: 'MODERATE',
    congestionImpact: 'MODERATE', operationalRisk: 'MODERATE',
    baselineRoute: oceanRoute, isPortVessel: false,
  };
  const initial = DELAY_ANALYSIS_PROFILES['VESSEL-006'].parameters;
  const initialResult = calculateDelaySimulation(liveState, initial);
  const manualResult = calculateDelaySimulation(liveState, {
    ...initial,
    speed: 16,
    waitingMinutes: 0,
    routeStrategy: 'SHORTEST',
  });

  assert.notEqual(manualResult.delayMinutes, initialResult.delayMinutes);
  assert.notEqual(manualResult.speedKnots, initialResult.speedKnots);
  assert.notDeepEqual(manualResult.projectedRoute, initialResult.projectedRoute);
});

test('ocean solution retains exact endpoints and follows the configured safe corridor', () => {
  const result = calculateDelaySimulation({
    position: oceanRoute[0],
    destination: oceanRoute.at(-1),
    speedKnots: 12,
    distanceNm: 620,
    voyageDurationHours: 620 / 12,
    delayMinutes: 90,
    etaIso: '2026-10-15T00:00:00.000Z',
    weatherRisk: 'MODERATE',
    congestionImpact: 'MODERATE',
    operationalRisk: 'MODERATE',
    baselineRoute: oceanRoute,
    isPortVessel: false,
  }, DELAY_ANALYSIS_PROFILES['VESSEL-006'].parameters);

  assert.deepEqual(result.projectedRoute[0], oceanRoute[0]);
  assert.deepEqual(result.projectedRoute.at(-1), oceanRoute.at(-1));
  assert.equal(result.projectedRoute.length, oceanRoute.length);
  result.projectedRoute.slice(1, -1).forEach((point, index) => {
    const baselinePoint = oceanRoute[index + 1];
    assert.ok(Math.hypot(point[0] - baselinePoint[0], point[1] - baselinePoint[1]) <= 0.31);
  });
});

test('harbor solution preserves a controlled maneuvering speed and exact berth endpoint', () => {
  const harborRoute = [[79.846, 6.942], [79.848, 6.935], [79.845, 6.942]];
  const result = calculateDelaySimulation({
    position: harborRoute[0],
    destination: harborRoute.at(-1),
    speedKnots: 3.5,
    distanceNm: 1.2,
    voyageDurationHours: 1.2 / 3.5,
    delayMinutes: 35,
    etaIso: '2026-10-13T12:00:00.000Z',
    weatherRisk: 'LOW',
    congestionImpact: 'HIGH',
    operationalRisk: 'LOW',
    baselineRoute: harborRoute,
    isPortVessel: true,
  }, DELAY_ANALYSIS_PROFILES['VESSEL-009'].parameters);

  assert.equal(result.speedKnots, 4.5);
  assert.deepEqual(result.projectedRoute[0], harborRoute[0]);
  assert.deepEqual(result.projectedRoute.at(-1), harborRoute.at(-1));
});
