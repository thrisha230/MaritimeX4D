import { DEMO_BERTHS, DEMO_SCENARIO_META, DEMO_VESSELS } from './portScenarioData.jsx';

const severityFor = value => value >= 80 ? 'CRITICAL' : value >= 60 ? 'HIGH' : value >= 35 ? 'MODERATE' : 'LOW';
const round = value => Math.round(value * 10) / 10;

export function simulationTimestamp(clockHour = 0) {
  const timestamp = new Date(DEMO_SCENARIO_META.generatedAt);
  timestamp.setTime(timestamp.getTime() + clockHour * 60 * 60 * 1000);
  return timestamp.toISOString();
}

export function buildCongestionForecast(result, backendPrediction = null) {
  const assignments = result?.assignments || [];
  const unscheduled = result?.unscheduled || [];
  const totalBerths = DEMO_BERTHS.length;
  const horizons = [6, 12, 24].map(horizon => {
    const arrived = assignments.filter(item => item.arrival_hour <= horizon);
    const queued = arrived.filter(item => item.start_hour > horizon).length + unscheduled.length;
    const occupied = assignments.filter(item => item.start_hour <= horizon && item.end_hour > horizon).length
      + DEMO_BERTHS.filter(berth => berth.status === 'OCCUPIED' && berth.availableFromHours > horizon).length;
    const utilization = Math.min(100, occupied / Math.max(totalBerths, 1) * 100);
    const waits = arrived.map(item => Math.min(item.wait_hours, Math.max(0, horizon - item.arrival_hour)));
    const predictedWaiting = waits.length ? waits.reduce((sum, value) => sum + value, 0) / waits.length : 0;
    const queuePressure = queued / Math.max(DEMO_VESSELS.length, 1) * 100;
    const congestionProbability = Math.min(99, Math.max(1, utilization * 0.58 + queuePressure * 0.42));
    return {
      horizon,
      congestionProbability: round(congestionProbability),
      predictedWaitingHours: round(predictedWaiting),
      queueLength: queued,
      berthUtilization: round(utilization),
      severity: severityFor(congestionProbability),
      predictedAt: simulationTimestamp(horizon),
    };
  });
  const baselineWait = Number(result?.baseline_metrics?.total_waiting || 0);
  const optimizedWait = Number(result?.optimized_metrics?.total_waiting || 0);
  const releaseForecast = DEMO_BERTHS.map(berth => {
    const end = Math.max(berth.availableFromHours || 0, ...assignments.filter(item => item.berth_id === berth.id).map(item => item.end_hour));
    return { berthId: berth.id, availableHour: end, availableAt: simulationTimestamp(end) };
  }).sort((left, right) => left.availableHour - right.availableHour);
  const clearanceHour = Math.max(0, ...assignments.map(item => item.start_hour), ...unscheduled.map(() => DEMO_SCENARIO_META.measurementWindowHours));
  const vesselFields = ['id', 'coordinates', 'length', 'beam', 'draft', 'arrivalHour', 'handlingHours', 'cargoType'];
  const berthFields = ['id', 'coordinates', 'depth', 'maxLength', 'maxBeam', 'cargoCapacity', 'cargoTypes'];
  const records = [...DEMO_VESSELS.map(item => [item, vesselFields]), ...DEMO_BERTHS.map(item => [item, berthFields])];
  const coverage = records.reduce((count, [record, fields]) => count + fields.filter(field => record[field] != null).length, 0);
  const required = records.reduce((count, [, fields]) => count + fields.length, 0);
  return {
    source: 'RULE_BASED_BASELINE',
    sourceLabel: 'Rule-based schedule forecast (not a trained AI model)',
    inputCoverageConfidence: round(coverage / Math.max(required, 1) * 100),
    calibratedProbabilityAvailable: false,
    backendCurrentPrediction: backendPrediction,
    horizons,
    releaseForecast,
    clearanceHour,
    clearanceAt: simulationTimestamp(clearanceHour),
    allocationImprovementHours: round(Math.max(0, baselineWait - optimizedWait)),
    vesselEtas: assignments.map(item => ({ vesselId: item.vessel_id, berthId: item.berth_id, etaHour: item.start_hour, eta: simulationTimestamp(item.start_hour), waitHours: round(item.wait_hours) })),
    historicalComparisonAvailable: false,
  };
}
