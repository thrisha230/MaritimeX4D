import { DEMO_BERTHS, DEMO_SCENARIO_META, DEMO_VESSELS } from './portScenarioData.jsx';

export const STRATEGY_BY_SOLUTION = {
  'berth-reallocation': 'SMART_BALANCED',
  rescheduling: 'ARRIVAL_ORDER',
  'anchorage-optimization': 'ANCHORAGE_PRIORITY',
  'crane-yard': 'THROUGHPUT',
};

export function buildBerthSimulationPayload(solutionId) {
  return {
    port_id: 'LKCMB',
    strategy: STRATEGY_BY_SOLUTION[solutionId] || 'SMART_BALANCED',
    measurement_window_hours: DEMO_SCENARIO_META.measurementWindowHours,
    berths: DEMO_BERTHS.map(berth => ({
      berth_id: berth.id,
      terminal_id: berth.terminalId,
      channel_depth_m: berth.depth,
      max_vessel_length_m: berth.maxLength,
      max_vessel_beam_m: berth.maxBeam,
      cargo_handling_capacity_mt_day: berth.cargoCapacity,
      cargo_types: berth.cargoTypes,
      operational_status: berth.status,
      available_from_hours: berth.availableFromHours,
      maintenance_end_hours: berth.maintenanceEndHours ?? null,
    })),
    vessels: DEMO_VESSELS.filter(vessel => vessel.status !== 'MOORED').map(vessel => ({
      vessel_id: vessel.id,
      vessel_name: vessel.name,
      allowed_terminal_ids: vessel.allowedTerminals,
      arrival_hour: vessel.arrivalHour,
      vessel_length_m: vessel.length,
      vessel_beam_m: vessel.beam,
      vessel_draft_m: vessel.draft,
      cargo_requirement_mt: vessel.cargo,
      cargo_type: vessel.cargoType,
      handling_hours: vessel.handlingHours,
      current_wait_hours: vessel.waitingHours,
      current_berth_id: vessel.berth,
      priority: vessel.priority ?? 5,
    })),
  };
}

export function validateBerthScenario(payload) {
  const errors = [];
  if (!payload?.vessels?.length) errors.push('At least one vessel is required');
  if (!payload?.berths?.length) errors.push('At least one berth is required');
  const berthIds = new Set();
  payload?.berths?.forEach((berth, index) => {
    if (!berth.berth_id) errors.push(`Berth ${index + 1} is missing an ID`);
    if (berthIds.has(berth.berth_id)) errors.push(`Duplicate berth ID ${berth.berth_id}`);
    berthIds.add(berth.berth_id);
    if (!(berth.channel_depth_m > 0) || !(berth.max_vessel_length_m > 0) || !(berth.max_vessel_beam_m > 0) || !(berth.cargo_handling_capacity_mt_day > 0)) errors.push(`Berth ${berth.berth_id || index + 1} has invalid physical limits`);
    if (!Array.isArray(berth.cargo_types) || !berth.cargo_types.length) errors.push(`Berth ${berth.berth_id || index + 1} has no cargo compatibility data`);
    if (!berth.terminal_id) errors.push(`Berth ${berth.berth_id || index + 1} is missing terminal restrictions`);
  });
  const vesselIds = new Set();
  payload?.vessels?.forEach((vessel, index) => {
    if (!vessel.vessel_id) errors.push(`Vessel ${index + 1} is missing an ID`);
    if (vesselIds.has(vessel.vessel_id)) errors.push(`Duplicate vessel ID ${vessel.vessel_id}`);
    vesselIds.add(vessel.vessel_id);
    if (vessel.arrival_hour < 0 || !(vessel.handling_hours > 0)) errors.push(`Vessel ${vessel.vessel_id || index + 1} has invalid timing data`);
    if (!(vessel.vessel_length_m > 0) || !(vessel.vessel_beam_m > 0) || !(vessel.vessel_draft_m > 0)) errors.push(`Vessel ${vessel.vessel_id || index + 1} has invalid dimensions`);
    if (!vessel.cargo_type) errors.push(`Vessel ${vessel.vessel_id || index + 1} is missing cargo type`);
    if (!Array.isArray(vessel.allowed_terminal_ids) || !vessel.allowed_terminal_ids.length) errors.push(`Vessel ${vessel.vessel_id || index + 1} is missing terminal restrictions`);
  });
  if (errors.length) throw new Error(errors.join('; '));
  return true;
}

const compareTuple = (left, right) => {
  for (let index = 0; index < Math.max(left.length, right.length); index += 1) {
    if (left[index] < right[index]) return -1;
    if (left[index] > right[index]) return 1;
  }
  return 0;
};

export function evaluateBerthCompatibility(vessel, berth) {
  const vesselDraft = vessel.vessel_draft_m ?? vessel.draft;
  const vesselLength = vessel.vessel_length_m ?? vessel.length;
  const vesselBeam = vessel.vessel_beam_m ?? vessel.beam;
  const cargoRequirement = vessel.cargo_requirement_mt ?? vessel.cargo;
  const handlingHours = vessel.handling_hours ?? vessel.handlingHours;
  const cargoType = vessel.cargo_type ?? vessel.cargoType;
  const allowedTerminals = vessel.allowed_terminal_ids ?? vessel.allowedTerminals;
  const berthStatus = berth.operational_status ?? berth.status;
  const maintenanceEnd = berth.maintenance_end_hours ?? berth.maintenanceEndHours;
  const berthDepth = berth.channel_depth_m ?? berth.depth;
  const maxLength = berth.max_vessel_length_m ?? berth.maxLength;
  const maxBeam = berth.max_vessel_beam_m ?? berth.maxBeam;
  const terminalId = berth.terminal_id ?? berth.terminalId;
  const cargoTypes = berth.cargo_types ?? berth.cargoTypes ?? [];
  const cargoCapacity = berth.cargo_handling_capacity_mt_day ?? berth.cargoCapacity;
  const requiredDepth = vesselDraft * 1.1;
  const requiredRate = cargoRequirement ? cargoRequirement / handlingHours * 24 : 0;
  const checks = {
    operational: berthStatus !== 'CLOSED' && (berthStatus !== 'MAINTENANCE' || maintenanceEnd != null),
    depth: berthDepth >= requiredDepth,
    length: maxLength >= vesselLength,
    beam: maxBeam == null || vesselBeam == null || maxBeam >= vesselBeam,
    terminal: !allowedTerminals?.length || allowedTerminals.includes(terminalId),
    cargo_type: cargoTypes.map(value => value.toUpperCase()).includes(cargoType.toUpperCase()),
    cargo_rate: cargoCapacity >= requiredRate,
  };
  return { checks, reasons: Object.entries(checks).filter(([, passed]) => !passed).map(([name]) => name), requiredDepth, requiredRate };
}

function assignment(vessel, berth, start, status, checks) {
  const changed = berth.berth_id !== vessel.current_berth_id;
  return {
    vessel_id: vessel.vessel_id,
    vessel_name: vessel.vessel_name,
    berth_id: berth.berth_id,
    previous_berth_id: vessel.current_berth_id,
    arrival_hour: vessel.arrival_hour,
    start_hour: start,
    end_hour: start + vessel.handling_hours,
    wait_hours: start - vessel.arrival_hour,
    handling_hours: vessel.handling_hours,
    changed,
    status,
    cargo_type: vessel.cargo_type,
    vessel_beam_m: vessel.vessel_beam_m,
    terminal_id: berth.terminal_id,
    required_depth_m: vessel.vessel_draft_m * 1.1,
    required_cargo_rate_mt_day: vessel.cargo_requirement_mt ? vessel.cargo_requirement_mt / vessel.handling_hours * 24 : 0,
    constraint_checks: checks,
    explanation: changed
      ? `${berth.berth_id} is available at T+${start.toFixed(1)}h and satisfies terminal, length, beam, depth, ${vessel.cargo_type.toLowerCase()} handling and throughput constraints.`
      : `${berth.berth_id} retains the current plan and satisfies all physical and operational constraints.`,
  };
}

function baselineSchedule(payload) {
  const berthById = Object.fromEntries(payload.berths.map(berth => [berth.berth_id, berth]));
  const berthClock = Object.fromEntries(payload.berths.map(berth => [berth.berth_id, Math.max(berth.available_from_hours, berth.maintenance_end_hours || 0)]));
  const assignments = [];
  const unscheduled = [];
  [...payload.vessels].sort((a, b) => (a.arrival_hour + a.current_wait_hours) - (b.arrival_hour + b.current_wait_hours) || a.vessel_id.localeCompare(b.vessel_id)).forEach(vessel => {
    const berth = berthById[vessel.current_berth_id];
    if (!berth) {
      unscheduled.push({ vessel_id: vessel.vessel_id, vessel_name: vessel.vessel_name, status: 'MISSING_CURRENT_BERTH' });
      return;
    }
    const { checks, reasons } = evaluateBerthCompatibility(vessel, berth);
    const start = Math.max(vessel.arrival_hour + vessel.current_wait_hours, berthClock[berth.berth_id]);
    const item = assignment(vessel, berth, start, reasons.length ? 'BASELINE_CONSTRAINT_BREACH' : 'BASELINE', checks);
    item.rejection_reasons = reasons;
    berthClock[berth.berth_id] = item.end_hour;
    assignments.push(item);
  });
  return { assignments, unscheduled };
}

function capacityHours(payload, windowHours) {
  return Math.max(1, payload.berths.filter(berth => berth.operational_status !== 'CLOSED').reduce((sum, berth) => sum + Math.max(0, windowHours - Math.max(berth.available_from_hours, berth.maintenance_end_hours || 0)), 0));
}

function calculateMetrics(payload, assignments, unscheduled, windowHours) {
  const waitById = Object.fromEntries(assignments.map(item => [item.vessel_id, item.wait_hours]));
  const unscheduledIds = new Set(unscheduled.map(item => item.vessel_id));
  const waits = payload.vessels.map(vessel => waitById[vessel.vessel_id] ?? (unscheduledIds.has(vessel.vessel_id) ? Math.max(0, windowHours - vessel.arrival_hour) : 0));
  const scheduledIds = new Set(assignments.map(item => item.vessel_id));
  const cargo = payload.vessels.filter(vessel => scheduledIds.has(vessel.vessel_id)).reduce((sum, vessel) => sum + vessel.cargo_requirement_mt, 0);
  const handling = assignments.reduce((sum, item) => sum + item.handling_hours, 0);
  const totalWaiting = waits.reduce((sum, value) => sum + value, 0);
  const waitingCount = waits.filter(value => value > 0.01).length;
  const utilization = handling / capacityHours(payload, windowHours) * 100;
  const anchoragePressure = waitingCount / Math.max(payload.vessels.length, 1) * 100;
  const congestion = Math.min(100, utilization * 0.55 + anchoragePressure * 0.45);
  return {
    waiting: totalWaiting / Math.max(waits.length, 1),
    total_waiting: totalWaiting,
    utilization,
    anchorage: waitingCount,
    anchorage_pressure: anchoragePressure,
    congestion_percent: congestion,
    congestion_level: congestion >= 80 ? 'CRITICAL' : congestion >= 60 ? 'HIGH' : congestion >= 35 ? 'MODERATE' : 'LOW',
    throughput: cargo / windowHours * 24,
    schedule_duration: Math.max(0, ...assignments.map(item => item.end_hour)),
    measurement_window_hours: windowHours,
  };
}

export function withWaitingSavings(result) {
  const baselineWaitByVessel = new Map((result?.baseline_assignments || []).map(item => [item.vessel_id, item.wait_hours]));
  return {
    ...result,
    assignments: (result?.assignments || []).map(item => ({
      ...item,
      waiting_saved_hours: Math.max(0, (baselineWaitByVessel.get(item.vessel_id) ?? item.wait_hours) - item.wait_hours),
    })),
  };
}

function priorityFor(payload, vessel) {
  const compatibleCount = payload.berths.filter(berth => !evaluateBerthCompatibility(vessel, berth).reasons.length).length;
  if (payload.strategy === 'ARRIVAL_ORDER') return [vessel.arrival_hour, vessel.vessel_id];
  if (payload.strategy === 'ANCHORAGE_PRIORITY') return [vessel.priority ?? 5, -vessel.current_wait_hours, vessel.arrival_hour, vessel.vessel_id];
  if (payload.strategy === 'THROUGHPUT') return [vessel.handling_hours, vessel.arrival_hour, vessel.vessel_id];
  if (payload.strategy === 'PRIORITY') return [vessel.priority ?? 5, vessel.arrival_hour, vessel.vessel_id];
  return [compatibleCount, -vessel.current_wait_hours, vessel.arrival_hour, vessel.vessel_id];
}

function optionsFor(payload, vessel, berthClock) {
  const rejected = {};
  const candidates = payload.berths.flatMap(berth => {
    const result = evaluateBerthCompatibility(vessel, berth);
    if (result.reasons.length) {
      rejected[berth.berth_id] = result.reasons;
      return [];
    }
    const start = Math.max(vessel.arrival_hour, berthClock[berth.berth_id]);
    const end = start + vessel.handling_hours;
    return [{ berth, start, end, checks: result.checks, fitPenalty: berth.channel_depth_m - result.requiredDepth + (berth.max_vessel_length_m - vessel.vessel_length_m) / 100, preferredPenalty: berth.berth_id === vessel.current_berth_id ? 0 : 1 }];
  });
  return { candidates, rejected };
}

function smartSchedule(payload, ordered, initialClock) {
  if (ordered.length > 8) return null;
  let best = null;
  let bestAssignments = null;
  const search = (index, clocks, current, totalWait) => {
    if (best && totalWait > best[0]) return;
    if (index === ordered.length) {
      const objective = [totalWait, Math.max(0, ...current.map(item => item.end_hour)), current.filter(item => item.changed).length, current.map(item => item.berth_id).join('|')];
      if (!best || compareTuple(objective, best) < 0) { best = objective; bestAssignments = current; }
      return;
    }
    const vessel = ordered[index];
    const { candidates } = optionsFor(payload, vessel, clocks);
    candidates.sort((a, b) => compareTuple([a.start, a.fitPenalty, a.preferredPenalty, a.berth.berth_id], [b.start, b.fitPenalty, b.preferredPenalty, b.berth.berth_id])).forEach(candidate => {
      const nextClock = { ...clocks, [candidate.berth.berth_id]: candidate.end };
      const item = assignment(vessel, candidate.berth, candidate.start, 'ALLOCATED', candidate.checks);
      search(index + 1, nextClock, [...current, item], totalWait + item.wait_hours);
    });
  };
  search(0, initialClock, [], 0);
  return bestAssignments;
}

export function simulateBerthSchedule(payload) {
  validateBerthScenario(payload);
  const baseline = baselineSchedule(payload);
  const berthClock = Object.fromEntries(payload.berths.map(berth => [berth.berth_id, Math.max(berth.available_from_hours, berth.maintenance_end_hours || 0)]));
  const assignments = [];
  const unscheduled = [];
  const ordered = [...payload.vessels].sort((a, b) => compareTuple(priorityFor(payload, a), priorityFor(payload, b)));
  const smartAssignments = payload.strategy === 'SMART_BALANCED' ? smartSchedule(payload, ordered, berthClock) : null;
  if (smartAssignments) assignments.push(...smartAssignments);
  else ordered.forEach(vessel => {
    const { candidates, rejected } = optionsFor(payload, vessel, berthClock);
    if (!candidates.length) {
      unscheduled.push({ vessel_id: vessel.vessel_id, vessel_name: vessel.vessel_name, status: 'NO_FEASIBLE_BERTH', rejections: rejected });
      return;
    }
    candidates.sort((a, b) => {
      const left = payload.strategy === 'THROUGHPUT' ? [a.end, a.start, a.fitPenalty, a.berth.berth_id] : payload.strategy === 'ARRIVAL_ORDER' ? [a.start, a.preferredPenalty, a.fitPenalty, a.berth.berth_id] : [a.start, a.fitPenalty, a.preferredPenalty, a.berth.berth_id];
      const right = payload.strategy === 'THROUGHPUT' ? [b.end, b.start, b.fitPenalty, b.berth.berth_id] : payload.strategy === 'ARRIVAL_ORDER' ? [b.start, b.preferredPenalty, b.fitPenalty, b.berth.berth_id] : [b.start, b.fitPenalty, b.preferredPenalty, b.berth.berth_id];
      return compareTuple(left, right);
    });
    const selected = candidates[0];
    const item = assignment(vessel, selected.berth, selected.start, 'ALLOCATED', selected.checks);
    berthClock[selected.berth.berth_id] = item.end_hour;
    assignments.push(item);
  });
  baseline.assignments.sort((a, b) => a.start_hour - b.start_hour || a.vessel_id.localeCompare(b.vessel_id));
  assignments.sort((a, b) => a.start_hour - b.start_hour || a.vessel_id.localeCompare(b.vessel_id));
  const measurementWindow = Math.max(payload.measurement_window_hours, ...baseline.assignments.map(item => item.end_hour), ...assignments.map(item => item.end_hour));
  return withWaitingSavings({
    port_id: payload.port_id,
    strategy: payload.strategy,
    baseline_assignments: baseline.assignments,
    assignments,
    baseline_unscheduled: baseline.unscheduled,
    unscheduled,
    baseline_metrics: calculateMetrics(payload, baseline.assignments, baseline.unscheduled, measurementWindow),
    optimized_metrics: calculateMetrics(payload, assignments, unscheduled, measurementWindow),
    processed_vessels: assignments.length + unscheduled.length,
    method: 'deterministic_constraint_scheduler_v3_local',
    constraints_evaluated: ['arrival', 'priority', 'berth release', 'terminal', 'length', 'beam', 'draft with under-keel margin', 'cargo type', 'cargo handling rate'],
    geometry_mode: DEMO_SCENARIO_META.coordinateAccuracy,
    operational_disclaimer: 'Demonstration allocation only; requires live AIS, berth status and pilot-approved navigation geometry for operations.',
  });
}

export function validateSimulationResult(result, payload) {
  const errors = [];
  const assignments = result?.assignments || [];
  const accountedFor = new Set([...assignments.map(item => item.vessel_id), ...(result?.unscheduled || []).map(item => item.vessel_id)]);
  if (accountedFor.size !== payload.vessels.length) errors.push('Result does not account for every vessel');
  const berthById = new Map(payload.berths.map(berth => [berth.berth_id, berth]));
  const vesselById = new Map(payload.vessels.map(vessel => [vessel.vessel_id, vessel]));
  assignments.forEach(item => {
    const berth = berthById.get(item.berth_id);
    const vessel = vesselById.get(item.vessel_id);
    if (!berth || !vessel) { errors.push(`Assignment ${item.vessel_id} references unknown input data`); return; }
    if (item.start_hour < vessel.arrival_hour || item.end_hour <= item.start_hour) errors.push(`${item.vessel_id} has an invalid service window`);
    if (evaluateBerthCompatibility(vessel, berth).reasons.length) errors.push(`${item.vessel_id} is incompatible with ${item.berth_id}`);
  });
  payload.berths.forEach(berth => {
    const windows = assignments.filter(item => item.berth_id === berth.berth_id).sort((a, b) => a.start_hour - b.start_hour);
    for (let index = 1; index < windows.length; index += 1) {
      if (windows[index].start_hour < windows[index - 1].end_hour) errors.push(`${berth.berth_id} is double-booked`);
    }
  });
  if (errors.length) throw new Error(errors.join('; '));
  return true;
}
