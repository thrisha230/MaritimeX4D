const finiteNumber = (value, fallback = 0) => {
  const number = Number(value);
  return Number.isFinite(number) ? number : fallback;
};

const formatDegrees = value => `${Math.round((finiteNumber(value) + 360) % 360)}°`;

const routeName = route => {
  const letter = route?.role === 'SHORTEST'
    ? 'B'
    : String(route?.id || '').replace('ROUTE_', '');
  return `Route ${letter || '—'}`;
};

const vesselOperatingFactor = vessel => {
  const speed = finiteNumber(vessel?.speed);
  const riskScore = finiteNumber(vessel?.riskScore);
  const riskStatus = String(vessel?.riskStatus || vessel?.riskLevel || 'UNKNOWN').toUpperCase();
  const length = finiteNumber(vessel?.length);

  if (riskStatus === 'CRITICAL' || riskScore >= 80) {
    return {
      causeTitle: 'Critical AIS risk compounds corridor exposure',
      factor: `The vessel's ${riskStatus} AIS risk state (${riskScore.toFixed(0)}) requires wider route-safety margins.`,
      action: 'validate CPA, weather clearance, and traffic separation before authorizing the route change',
    };
  }
  if (speed >= 16.5) {
    return {
      causeTitle: 'High transit speed increases exposure and fuel penalty',
      factor: `${speed.toFixed(1)} kn is the highest-impact operating input for this voyage, increasing fuel demand on exposed legs.`,
      action: 'review an exposed-leg speed reduction while preserving the arrival window',
    };
  }
  if (speed > 0 && speed < 13) {
    return {
      causeTitle: 'Lower transit speed extends the route exposure window',
      factor: `${speed.toFixed(1)} kn increases time spent in the current weather and traffic corridor.`,
      action: 'retime the arrival window and test only a safe, bounded recovery speed',
    };
  }
  if (length >= 390) {
    return {
      causeTitle: 'Large-vessel geometry narrows the safe corridor margin',
      factor: `The ${length.toFixed(0)} m hull requires additional deep-water, turning, and traffic-separation clearance.`,
      action: 'retain deep-water clearance and verify every constrained waypoint',
    };
  }
  return {
    causeTitle: 'Current corridor conditions drive the route risk',
    factor: `${speed.toFixed(1)} kn and the vessel's ${riskStatus} AIS risk state define its present operating envelope.`,
    action: 'hold a vessel-specific speed profile and monitor the next constrained waypoint',
  };
};

export function buildVesselRouteAnalysis({
  vessel,
  currentRoute,
  recommendedRoute,
  decisionMetrics,
}) {
  const safeVessel = vessel || {};
  const name = safeVessel.name || safeVessel.id || 'Selected vessel';
  const speed = finiteNumber(safeVessel.speed);
  const origin = safeVessel.origin || 'the origin port';
  const destination = safeVessel.destination || 'the destination port';
  const currentName = routeName(currentRoute);
  const recommendedName = routeName(recommendedRoute);
  const operating = vesselOperatingFactor(safeVessel);
  const riskStatus = String(safeVessel.riskStatus || safeVessel.riskLevel || 'UNKNOWN').toUpperCase();
  const heading = formatDegrees(safeVessel.heading ?? safeVessel.course);
  const course = formatDegrees(safeVessel.course ?? safeVessel.heading);
  const timeSaved = finiteNumber(decisionMetrics?.timeSavedHours);
  const fuelSaved = finiteNumber(decisionMetrics?.fuelSavedTonnes);

  return {
    causeTitle: `${name}: ${operating.causeTitle}`,
    causeDetail: `${name} is sailing from ${origin} to ${destination} at ${speed.toFixed(1)} kn (heading ${heading}, course ${course}) with ${riskStatus} AIS risk. ${currentName} exposes this ship to ${currentRoute?.weatherSummary || 'the documented corridor hazards'}.`,
    contributingFactors: [
      currentRoute?.trafficSummary || 'Traffic conditions require continuous monitoring.',
      operating.factor,
    ],
    solutionTitle: `${recommendedName} plan for ${name}`,
    solutionDetail: `For ${name}, evaluate ${recommendedName} and ${operating.action}. Before operator approval, the vessel-specific projection shows ${timeSaved >= 0 ? `${Math.abs(timeSaved).toFixed(1)} h saved` : `${Math.abs(timeSaved).toFixed(1)} h added`} and ${fuelSaved >= 0 ? `${Math.abs(fuelSaved).toFixed(1)} t less fuel` : `${Math.abs(fuelSaved).toFixed(1)} t more fuel`}.`,
  };
}
