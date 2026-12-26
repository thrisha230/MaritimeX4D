import { DEMO_BERTHS, DEMO_VESSELS } from './portScenarioData.jsx';
import { evaluateBerthCompatibility } from './berthSimulation.jsx';

const severityFor = score => score >= 80 ? 'CRITICAL' : score >= 60 ? 'HIGH' : score >= 35 ? 'MODERATE' : 'LOW';
const unique = values => [...new Set(values.filter(Boolean))];

export function buildCauseAnalysis(metrics, assignments = null) {
  const assignedByVessel = new Map((assignments || []).map(item => [item.vessel_id, item]));
  const effective = DEMO_VESSELS.map(vessel => ({
    ...vessel,
    effectiveBerth: assignedByVessel.get(vessel.id)?.berth_id || vessel.berth,
    effectiveWait: assignedByVessel.get(vessel.id)?.wait_hours ?? vessel.waitingHours,
  }));
  const queued = effective.filter(vessel => vessel.status !== 'MOORED');
  const waiting = queued.filter(vessel => vessel.effectiveWait > 0.01);
  const arrivalConflictWindowHours = 2;
  const arrivalConflictVessels = queued.filter(vessel => queued.some(other => other.id !== vessel.id && Math.abs(other.arrivalHour - vessel.arrivalHour) <= arrivalConflictWindowHours));
  const occupiedBerths = DEMO_BERTHS.filter(berth => ['OCCUPIED', 'RESERVED'].includes(berth.status) || berth.occupancyPct >= 70);
  const maintenanceBerths = DEMO_BERTHS.filter(berth => berth.status === 'MAINTENANCE');
  const handlingPressure = queued.map(vessel => {
    const berth = DEMO_BERTHS.find(item => item.id === vessel.effectiveBerth);
    const requiredRate = vessel.cargo / vessel.handlingHours * 24;
    return { vessel, berth, ratio: berth ? requiredRate / berth.cargoCapacity : 1 };
  });
  const handlingAffected = handlingPressure.filter(item => item.ratio >= 0.85);
  const compatibilityPressure = queued.map(vessel => {
    const compatible = DEMO_BERTHS.filter(berth => !evaluateBerthCompatibility(vessel, berth).reasons.length);
    return { vessel, compatible };
  });
  const compatibilityAffected = compatibilityPressure.filter(item => item.compatible.length <= 2);
  const meanHandlingPressure = handlingPressure.reduce((sum, item) => sum + Math.min(item.ratio, 1), 0) / Math.max(handlingPressure.length, 1) * 100;

  const definitions = [
    {
      id: 'arrivals', name: 'Vessel arrival conflicts', score: arrivalConflictVessels.length / Math.max(queued.length, 1) * 100,
      vessels: arrivalConflictVessels.map(vessel => vessel.id), berths: unique(arrivalConflictVessels.map(vessel => vessel.effectiveBerth)),
      waitingImpact: arrivalConflictVessels.reduce((sum, vessel) => sum + vessel.effectiveWait, 0),
      formula: `${arrivalConflictVessels.length} of ${queued.length} queued vessels arrive within ${arrivalConflictWindowHours}h of another call`,
    },
    {
      id: 'occupancy', name: 'Berth unavailability / high occupancy', score: metrics.utilization,
      vessels: effective.filter(vessel => occupiedBerths.some(berth => berth.id === vessel.effectiveBerth)).map(vessel => vessel.id),
      berths: occupiedBerths.map(berth => berth.id),
      waitingImpact: waiting.filter(vessel => occupiedBerths.some(berth => berth.id === vessel.effectiveBerth)).reduce((sum, vessel) => sum + vessel.effectiveWait, 0),
      formula: `scheduled handling hours / allocatable berth-hours = ${metrics.utilization.toFixed(1)}%`,
    },
    {
      id: 'anchorage', name: 'Anchorage queue buildup', score: waiting.length / Math.max(queued.length, 1) * 100,
      vessels: waiting.map(vessel => vessel.id), berths: unique(waiting.map(vessel => vessel.effectiveBerth)),
      waitingImpact: waiting.reduce((sum, vessel) => sum + vessel.effectiveWait, 0),
      formula: `${waiting.length} waiting / ${queued.length} queued vessels × 100`,
    },
    {
      id: 'maintenance', name: 'Berth maintenance restriction', score: maintenanceBerths.length / DEMO_BERTHS.length * 100,
      vessels: effective.filter(vessel => maintenanceBerths.some(berth => berth.id === vessel.effectiveBerth)).map(vessel => vessel.id),
      berths: maintenanceBerths.map(berth => berth.id),
      waitingImpact: effective.filter(vessel => maintenanceBerths.some(berth => berth.id === vessel.effectiveBerth)).reduce((sum, vessel) => sum + vessel.effectiveWait, 0),
      formula: `${maintenanceBerths.length} restricted / ${DEMO_BERTHS.length} configured berths × 100`,
    },
    {
      id: 'cargo', name: 'Cargo handling delays', score: meanHandlingPressure,
      vessels: handlingAffected.map(item => item.vessel.id), berths: unique(handlingAffected.map(item => item.berth?.id)),
      waitingImpact: handlingAffected.reduce((sum, item) => sum + item.vessel.effectiveWait, 0),
      formula: `mean required cargo rate / assigned berth rate = ${meanHandlingPressure.toFixed(1)}%`,
    },
    {
      id: 'compatibility', name: 'Vessel and berth compatibility issues', score: compatibilityAffected.length / Math.max(queued.length, 1) * 100,
      vessels: compatibilityAffected.map(item => item.vessel.id),
      berths: unique(compatibilityAffected.flatMap(item => item.compatible.map(berth => berth.id))),
      waitingImpact: compatibilityAffected.reduce((sum, item) => sum + item.vessel.effectiveWait, 0),
      formula: `${compatibilityAffected.length} vessels with ≤2 compatible berths / ${queued.length} queued × 100`,
    },
    {
      id: 'scheduling', name: 'Inefficient berth scheduling',
      score: Math.min(100, waiting.reduce((sum, vessel) => sum + vessel.effectiveWait, 0) / Math.max(queued.length * 8, 1) * 100),
      vessels: waiting.map(vessel => vessel.id), berths: unique(waiting.map(vessel => vessel.effectiveBerth)),
      waitingImpact: waiting.reduce((sum, vessel) => sum + vessel.effectiveWait, 0),
      formula: `${waiting.reduce((sum, vessel) => sum + vessel.effectiveWait, 0).toFixed(1)} waiting hours / (${queued.length} queued × 8h alert window) × 100`,
    },
    {
      id: 'long_wait', name: 'Long vessel waiting times',
      score: waiting.filter(vessel => vessel.effectiveWait >= 2).length / Math.max(queued.length, 1) * 100,
      vessels: waiting.filter(vessel => vessel.effectiveWait >= 2).map(vessel => vessel.id),
      berths: unique(waiting.filter(vessel => vessel.effectiveWait >= 2).map(vessel => vessel.effectiveBerth)),
      waitingImpact: waiting.filter(vessel => vessel.effectiveWait >= 2).reduce((sum, vessel) => sum + vessel.effectiveWait, 0),
      formula: `${waiting.filter(vessel => vessel.effectiveWait >= 2).length} vessels waiting ≥2h / ${queued.length} queued × 100`,
    },
  ];
  const total = definitions.reduce((sum, cause) => sum + cause.score, 0) || 1;
  return definitions.map(cause => ({
    ...cause,
    estimatedContribution: cause.score / total * 100,
    severity: severityFor(cause.score),
    affectedVesselCount: cause.vessels.length,
    affectedBerthCount: cause.berths.length,
  }));
}
