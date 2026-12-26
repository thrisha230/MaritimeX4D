import test from 'node:test';
import assert from 'node:assert/strict';
import { buildBerthSimulationPayload, evaluateBerthCompatibility, simulateBerthSchedule, validateBerthScenario, validateSimulationResult } from '../berthSimulation.jsx';
import { buildCauseAnalysis } from '../scenarioAnalysis.jsx';
import { buildCongestionEvents, buildCongestionZoneGeoJson, clusterVesselsByProximity, congestionEventsAtTime, createInitialScenarioState, findCongestionEventForFeature, playbackSnapshot, scenarioReducer, SIMULATION_STATUS } from '../scenarioModel.jsx';
import { buildNavigableRoute, pointAlongRoute, routeGeoJson, validateConfiguredRoute, vesselRouteState } from '../portNavigation.jsx';
import { buildCongestionForecast } from '../congestionForecast.jsx';
import { DEMO_BERTHS, DEMO_DATA_VALIDATION, DEMO_NAVIGABLE_WATER, DEMO_SCENARIO_META, DEMO_VESSELS } from '../portScenarioData.jsx';
import { coordinateInAnyPolygon, PORT_OF_COLOMBO_REFERENCE, validateVesselRecords, validateWgs84Coordinate, worldFromWgs84 } from '../geoValidation.jsx';

const metrics = result => ({
  waiting: result.optimized_metrics.waiting,
  utilization: result.optimized_metrics.utilization,
  anchorage: result.optimized_metrics.anchorage,
  anchoragePressure: result.optimized_metrics.anchorage_pressure,
  congestionPercent: result.optimized_metrics.congestion_percent,
});

test('cause selection and congestion marker selection share the same event location', () => {
  const result = simulateBerthSchedule(buildBerthSimulationPayload('berth-reallocation'));
  const causes = buildCauseAnalysis(metrics(result), result.assignments);
  const events = buildCongestionEvents(causes, result.assignments);
  const event = events.find(item => item.affectedVesselIds.length);
  assert.ok(event);
  assert.equal(event.coordinates.length, 2);
  let state = scenarioReducer(createInitialScenarioState(), { type: 'SELECT_CAUSE', causeId: event.causeId });
  state = scenarioReducer(state, { type: 'SELECT_EVENT', causeId: event.causeId, eventId: event.id });
  assert.equal(state.selectedCauseId, event.causeId);
  assert.equal(state.selectedEventId, event.id);
  assert.equal(findCongestionEventForFeature(events, causes, { type: 'VESSEL', id: event.affectedVesselIds[0] })?.causeId, event.causeId);
  const zones = buildCongestionZoneGeoJson(events);
  assert.equal(zones.features.length, events.length);
  assert.ok(zones.features.every(feature => feature.properties.intensity > 0 && feature.properties.intensity <= 1));
  assert.ok(event.affectedBerthIds.length >= 0);
});

test('congestion causes and scheduling recommendations are calculated from scenario evidence', () => {
  const result = simulateBerthSchedule(buildBerthSimulationPayload('berth-reallocation'));
  const causes = buildCauseAnalysis(metrics(result), result.assignments);
  const scheduling = causes.find(cause => cause.id === 'scheduling');
  assert.ok(scheduling);
  assert.ok(scheduling.score >= 0 && scheduling.score <= 100);
  assert.match(scheduling.formula, /waiting hours/);
  assert.equal(scheduling.affectedVesselCount, scheduling.vessels.length);
});

test('all selectable strategies produce validated, non-overlapping assignments', () => {
  for (const solutionId of ['rescheduling', 'crane-yard', 'anchorage-optimization', 'berth-reallocation']) {
    const payload = buildBerthSimulationPayload(solutionId);
    assert.equal(validateBerthScenario(payload), true);
    const result = simulateBerthSchedule(payload);
    assert.equal(validateSimulationResult(result, payload), true);
    assert.equal(result.processed_vessels, payload.vessels.length);
    for (const assignment of result.assignments) {
      assert.ok(assignment.start_hour >= assignment.arrival_hour);
      assert.ok(Object.values(assignment.constraint_checks).every(Boolean));
      assert.ok(assignment.explanation);
    }
  }
});

test('before and after metrics use the same population and window', () => {
  const payload = buildBerthSimulationPayload('berth-reallocation');
  const result = simulateBerthSchedule(payload);
  assert.equal(result.baseline_metrics.measurement_window_hours, result.optimized_metrics.measurement_window_hours);
  assert.equal(result.baseline_metrics.waiting, result.baseline_metrics.total_waiting / payload.vessels.length);
  assert.equal(result.optimized_metrics.waiting, result.optimized_metrics.total_waiting / payload.vessels.length);
});

test('play, pause and reset update the authoritative scenario state', () => {
  const result = simulateBerthSchedule(buildBerthSimulationPayload('berth-reallocation'));
  let state = scenarioReducer(createInitialScenarioState(), { type: 'COMPLETED', result, source: 'fallback', solutionId: 'berth-reallocation' });
  state = scenarioReducer(state, { type: 'PLAY' });
  assert.equal(state.playbackState, 'playing');
  state = scenarioReducer(state, { type: 'TICK', progress: 0.5 });
  const snapshot = playbackSnapshot(result, result.optimized_metrics.measurement_window_hours * state.playbackProgress);
  assert.ok(Array.isArray(snapshot.waitingVesselIds));
  const causes = buildCauseAnalysis(metrics(result), result.assignments);
  const events = buildCongestionEvents(causes, result.assignments);
  assert.ok(congestionEventsAtTime(events, snapshot, snapshot.clockHour).length <= events.length);
  state = scenarioReducer(state, { type: 'PAUSE' });
  assert.equal(state.playbackState, 'paused');
  state = scenarioReducer(state, { type: 'SET_PLAYBACK_SPEED', speed: 2 });
  assert.equal(state.playbackSpeed, 2);
  state = scenarioReducer(state, { type: 'SEEK', progress: 0.75 });
  assert.equal(state.playbackProgress, 0.75);
  assert.equal(state.playbackState, 'paused');
  state = scenarioReducer(state, { type: 'REPLAY' });
  assert.equal(state.playbackProgress, 0);
  assert.equal(state.playbackState, 'playing');
  state = scenarioReducer(state, { type: 'RESET' });
  assert.equal(state.status, SIMULATION_STATUS.IDLE);
  assert.equal(state.result, null);
  assert.equal(state.playbackProgress, 0);
  assert.equal(state.mapScheduleMode, 'baseline');
  assert.equal(state.selectedFeature, null);
  assert.equal(state.selectedAllocation, null);
});

test('simulation completion atomically starts deterministic 4D playback', () => {
  const result = simulateBerthSchedule(buildBerthSimulationPayload('berth-reallocation'));
  const state = scenarioReducer(createInitialScenarioState(), { type: 'COMPLETED_AND_PLAY', result, source: 'fallback', solutionId: 'berth-reallocation' });
  assert.equal(state.status, SIMULATION_STATUS.COMPLETED);
  assert.equal(state.playbackState, 'playing');
  assert.equal(state.playbackProgress, 0);
  assert.equal(state.mapScheduleMode, 'optimized');
  assert.equal(state.result, result);
});

test('run lifecycle prevents partial state from replacing the last valid result', () => {
  const result = simulateBerthSchedule(buildBerthSimulationPayload('berth-reallocation'));
  let state = createInitialScenarioState();
  state = scenarioReducer(state, { type: 'VALIDATING' });
  assert.equal(state.status, SIMULATION_STATUS.VALIDATING);
  state = scenarioReducer(state, { type: 'RUNNING', baselinePayload: buildBerthSimulationPayload('berth-reallocation') });
  assert.equal(state.status, SIMULATION_STATUS.RUNNING);
  state = scenarioReducer(state, { type: 'COMPLETED', result, source: 'fallback', solutionId: 'berth-reallocation' });
  const validResult = state.result;
  state = scenarioReducer(state, { type: 'FAILED', error: 'test failure' });
  assert.equal(state.status, SIMULATION_STATUS.FAILED);
  assert.equal(state.result, validResult);
});

test('strategy preview preserves the last valid result until replacement succeeds', () => {
  const result = simulateBerthSchedule(buildBerthSimulationPayload('berth-reallocation'));
  let state = scenarioReducer(createInitialScenarioState(), { type: 'COMPLETED', result, source: 'fallback', solutionId: 'berth-reallocation' });
  state = scenarioReducer(state, { type: 'SELECT_STRATEGY', solutionId: 'crane-yard' });
  assert.equal(state.mapScheduleMode, 'proposal');
  assert.equal(state.result, result);
  assert.equal(state.simulationSolutionId, 'berth-reallocation');
  state = scenarioReducer(state, { type: 'FAILED', error: 'replacement failed' });
  assert.equal(state.result, result);
});

test('missing inputs and infeasible schedules return explicit diagnostics', () => {
  const missing = buildBerthSimulationPayload('berth-reallocation');
  missing.vessels[0].vessel_draft_m = 0;
  assert.throws(() => validateBerthScenario(missing), /invalid dimensions/);

  const infeasible = buildBerthSimulationPayload('berth-reallocation');
  infeasible.berths = infeasible.berths.map(berth => ({ ...berth, operational_status: 'CLOSED' }));
  const result = simulateBerthSchedule(infeasible);
  assert.equal(result.assignments.length, 0);
  assert.equal(result.unscheduled.length, infeasible.vessels.length);
  assert.ok(result.unscheduled.every(item => item.status === 'NO_FEASIBLE_BERTH' && item.rejections));
});

test('chart-referenced simulation routes animate without being presented as navigation guidance', () => {
  const result = simulateBerthSchedule(buildBerthSimulationPayload('berth-reallocation'));
  for (const item of result.assignments) {
    const vessel = DEMO_VESSELS.find(candidate => candidate.id === item.vessel_id);
    const berth = DEMO_BERTHS.find(candidate => candidate.id === item.berth_id);
    const route = buildNavigableRoute(vessel, berth);
    assert.ok(route.length >= 4);
    assert.deepEqual(route[0], vessel.coordinates);
    assert.deepEqual(route.at(-1), berth.coordinates);
    const halfway = pointAlongRoute(route, 0.5);
    assert.equal(halfway.coordinates.length, 2);
    assert.ok(halfway.heading >= 0 && halfway.heading < 360);
    const validation = validateConfiguredRoute(vessel, berth, route);
    assert.equal(validation.canAnimate, true);
    assert.equal(validation.simulationAuthorized, true);
    assert.equal(validation.geometryVerified, false);
    assert.equal(validation.waterWaypointsValid, true);
    assert.equal(validation.status, 'WATER_CORRIDOR_VALIDATED_DEMO_ROUTE');
    assert.ok(validation.issues.includes('UNVERIFIED_NAVIGATION_GEOMETRY'));
    const routeState = vesselRouteState(vessel, berth, item, item.start_hour - 0.2);
    assert.equal(routeState.animationBlocked, undefined);
    assert.notDeepEqual(routeState.coordinates, vessel.coordinates);
  }
  const routes = routeGeoJson(result.assignments, DEMO_VESSELS, DEMO_BERTHS, 'OPTIMIZED');
  assert.equal(routes.features.length, result.assignments.length);
  assert.ok(routes.features.every(feature => feature.properties.simulationOnly === true && feature.properties.geometryVerified === false));
});

test('coordinates use WGS84 longitude-latitude order inside Colombo bounds', () => {
  assert.equal(validateWgs84Coordinate(PORT_OF_COLOMBO_REFERENCE.officialReferencePoint).valid, true);
  assert.equal(validateWgs84Coordinate([6.9514, 79.8478]).code, 'LIKELY_SWAPPED');
  assert.equal(validateWgs84Coordinate([80.5, 7]).code, 'OUTSIDE_COLOMBO_BOUNDS');
  assert.deepEqual(worldFromWgs84(PORT_OF_COLOMBO_REFERENCE.officialReferencePoint), [0, 0, 0]);
  assert.ok(DEMO_VESSELS.every(vessel => vessel.validation.coordinateValidation.valid));
  assert.ok(DEMO_BERTHS.every(berth => berth.validation.coordinateValidation.valid));
});

test('the map camera uses a fixed Colombo Harbour overview independent of demo markers', () => {
  const { center, zoom, pitch, bearing } = PORT_OF_COLOMBO_REFERENCE.harborOverview;
  const [west, south, east, north] = PORT_OF_COLOMBO_REFERENCE.operationalBounds;
  assert.deepEqual(center, [79.8388, 6.9498]);
  assert.equal(validateWgs84Coordinate(center).valid, true);
  assert.equal(center[0] >= west && center[0] <= east, true);
  assert.equal(center[1] >= south && center[1] <= north, true);
  assert.equal(zoom >= 13 && zoom <= 15, true);
  assert.equal(pitch >= 0 && pitch <= 60, true);
  assert.equal(bearing >= -180 && bearing <= 180, true);
});

test('waiting vessels stay in configured water and every berth is aligned to a quay reference', () => {
  const waiting = DEMO_VESSELS.filter(vessel => vessel.status !== 'MOORED');
  assert.ok(waiting.length > 0);
  assert.ok(waiting.every(vessel => coordinateInAnyPolygon(vessel.coordinates, DEMO_NAVIGABLE_WATER)));
  assert.ok(DEMO_BERTHS.every(berth => berth.validation.quayAligned));
  assert.ok(DEMO_BERTHS.every(berth => Array.isArray(berth.quayLine) && berth.quayLine.length >= 2));
});

test('an allocated vessel approaches, slows, aligns and becomes berth occupancy', () => {
  const result = simulateBerthSchedule(buildBerthSimulationPayload('berth-reallocation'));
  const assignment = result.assignments[0];
  const vessel = DEMO_VESSELS.find(item => item.id === assignment.vessel_id);
  const berth = DEMO_BERTHS.find(item => item.id === assignment.berth_id);
  const docking = vesselRouteState(vessel, berth, assignment, assignment.start_hour - 0.05);
  assert.equal(docking.status, 'DOCKING');
  assert.ok(docking.dockingProgress > 0.5);
  assert.ok(docking.sog < 2);
  const berthed = vesselRouteState(vessel, berth, assignment, assignment.start_hour);
  assert.equal(berthed.status, 'BERTHED');
  assert.deepEqual(berthed.coordinates, berth.coordinates);
  assert.equal(berthed.heading, berth.heading);
  const snapshot = playbackSnapshot(result, assignment.start_hour + 0.01);
  assert.equal(snapshot.berthOccupancy[berth.id], vessel.id);
});

test('duplicate, invalid and stale AIS-style records are rejected before render', () => {
  const source = DEMO_VESSELS[0];
  const result = validateVesselRecords([
    source,
    { ...source },
    { ...source, id: 'invalid', coordinates: [6.95, 79.84] },
    { ...source, id: 'stale', positionTimestamp: '2026-10-09T00:00:00+05:30' },
  ], { asOf: DEMO_SCENARIO_META.generatedAt, freshnessHours: 6 });
  assert.equal(result.accepted.length, 1);
  assert.ok(result.rejected.some(record => record.validation.issues.includes('DUPLICATE_ID')));
  assert.ok(result.rejected.some(record => record.validation.issues.includes('LIKELY_SWAPPED')));
  assert.ok(result.rejected.some(record => record.validation.issues.includes('STALE_POSITION')));
  assert.equal(DEMO_DATA_VALIDATION.rejectedVesselCount, 0);
});

test('unverified berths stay in bounds but are never represented as verified geometry', () => {
  assert.ok(DEMO_BERTHS.every(berth => berth.validation.coordinateValidation.valid));
  assert.ok(DEMO_BERTHS.every(berth => berth.validation.geometryVerified === false));
  assert.equal(DEMO_DATA_VALIDATION.berths.allGeometryVerified, false);
});

test('congestion clusters are calculated from vessel proximity', () => {
  const clusters = clusterVesselsByProximity(DEMO_VESSELS.filter(vessel => vessel.status !== 'MOORED'), 3);
  assert.ok(clusters.length >= 1);
  assert.equal(clusters.flat().length, DEMO_VESSELS.filter(vessel => vessel.status !== 'MOORED').length);
  assert.equal(new Set(clusters.flat().map(vessel => vessel.id)).size, clusters.flat().length);
});

test('6, 12 and 24 hour forecasts are deterministic and explicitly rule based', () => {
  const result = simulateBerthSchedule(buildBerthSimulationPayload('berth-reallocation'));
  const first = buildCongestionForecast(result);
  const second = buildCongestionForecast(result);
  assert.deepEqual(first, second);
  assert.equal(first.source, 'RULE_BASED_BASELINE');
  assert.deepEqual(first.horizons.map(item => item.horizon), [6, 12, 24]);
  assert.ok(first.horizons.every(item => item.congestionProbability >= 0 && item.congestionProbability <= 100));
  assert.equal(first.calibratedProbabilityAvailable, false);
});

test('beam incompatibility is reported instead of silently allocating a vessel', () => {
  const payload = buildBerthSimulationPayload('berth-reallocation');
  payload.berths = payload.berths.map(berth => ({ ...berth, max_vessel_beam_m: 10 }));
  const result = simulateBerthSchedule(payload);
  assert.equal(result.assignments.length, 0);
  assert.ok(result.unscheduled.every(item => Object.values(item.rejections).every(reasons => reasons.includes('beam'))));
});

test('cause analysis and scheduler use the same complete compatibility rules', () => {
  const vessel = DEMO_VESSELS.find(item => item.id === 'evergiven');
  const berth = { ...DEMO_BERTHS.find(item => item.id === 'B4'), maxBeam: 10 };
  const evaluation = evaluateBerthCompatibility(vessel, berth);
  assert.equal(evaluation.checks.beam, false);
  assert.ok(evaluation.reasons.includes('beam'));
});

test('optimized assignments report calculated waiting-time savings', () => {
  const result = simulateBerthSchedule(buildBerthSimulationPayload('berth-reallocation'));
  const baselineByVessel = new Map(result.baseline_assignments.map(item => [item.vessel_id, item]));
  for (const assignment of result.assignments) {
    const expected = Math.max(0, baselineByVessel.get(assignment.vessel_id).wait_hours - assignment.wait_hours);
    assert.equal(assignment.waiting_saved_hours, expected);
  }
  assert.ok(
    result.assignments.reduce((sum, item) => sum + item.waiting_saved_hours, 0)
      >= result.baseline_metrics.total_waiting - result.optimized_metrics.total_waiting,
  );
});

test('vessel-driven congestion hotspots remain at supporting vessel positions', () => {
  const result = simulateBerthSchedule(buildBerthSimulationPayload('berth-reallocation'));
  const causes = buildCauseAnalysis(metrics(result), result.assignments);
  const events = buildCongestionEvents(causes, result.assignments);
  const vesselDriven = events.filter(event => ['arrivals', 'anchorage', 'compatibility', 'scheduling', 'long_wait'].includes(event.causeId));
  assert.ok(vesselDriven.length > 0);
  for (const event of vesselDriven) {
    assert.ok(event.affectedVesselIds.length > 0);
    assert.match(event.locationType, /VESSEL_CLUSTER/);
    const vessels = event.affectedVesselIds.map(id => DEMO_VESSELS.find(vessel => vessel.id === id));
    assert.ok(event.coordinates[0] >= Math.min(...vessels.map(vessel => vessel.coordinates[0])));
    assert.ok(event.coordinates[0] <= Math.max(...vessels.map(vessel => vessel.coordinates[0])));
    assert.ok(event.coordinates[1] >= Math.min(...vessels.map(vessel => vessel.coordinates[1])));
    assert.ok(event.coordinates[1] <= Math.max(...vessels.map(vessel => vessel.coordinates[1])));
  }
});

test('terminal restrictions and non-negative waiting times are enforced', () => {
  const payload = buildBerthSimulationPayload('berth-reallocation');
  const constrained = structuredClone(payload);
  constrained.vessels[0].allowed_terminal_ids = ['NON_EXISTENT_TERMINAL'];
  const result = simulateBerthSchedule(constrained);
  const rejected = result.unscheduled.find(item => item.vessel_id === constrained.vessels[0].vessel_id);
  assert.ok(rejected);
  assert.ok(Object.values(rejected.rejections).every(reasons => reasons.includes('terminal')));
  assert.ok(result.assignments.every(item => item.wait_hours >= 0));
});

test('allocation row selection synchronizes vessel and destination berth state', () => {
  const result = simulateBerthSchedule(buildBerthSimulationPayload('berth-reallocation'));
  const assignment = result.assignments[0];
  const state = scenarioReducer(createInitialScenarioState(), { type: 'SELECT_ALLOCATION', allocation: { vesselId: assignment.vessel_id, berthId: assignment.berth_id } });
  assert.deepEqual(state.selectedAllocation, { vesselId: assignment.vessel_id, berthId: assignment.berth_id });
  assert.deepEqual(state.selectedFeature, { type: 'VESSEL', id: assignment.vessel_id });
});
