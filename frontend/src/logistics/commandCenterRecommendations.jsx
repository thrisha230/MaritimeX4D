import { delayProfileFor, isCommandCenterDelayVessel } from './delayAnalysisConfig.jsx';

const SPECIALIZED_RECOMMENDATIONS = Object.freeze({
  'VESSEL-001': {
    category: 'Collision Risk',
    cause: 'The current encounter geometry places MSC LONDON in the active CPA/TCPA conflict monitored by the collision engine.',
    recommendation: 'Review the encounter pair, simulate the starboard avoidance maneuver, and authorize it only after the projected CPA is safe.',
    pageLabel: 'Collision Risk',
    pagePath: '/logistics/collision',
  },
  'VESSEL-002': {
    category: 'Route Deviation',
    cause: 'The predicted Mumbai-Dubai track differs from the planned corridor, while the coastal alternative carries traffic and shallow-water exposure.',
    recommendation: 'Compare the available corridors and retain the deep-sea safe route unless the route optimizer validates a better passage.',
    pageLabel: 'Route Optimization',
    pagePath: '/logistics/routes',
  },
  'VESSEL-003': {
    category: 'Port Congestion',
    cause: 'Singapore reports moderate congestion, an eight-vessel queue, and a 3.5-hour wait context for the vessel arrival plan.',
    recommendation: 'Recalculate the arrival window against berth availability and use the congestion scheduler before increasing transit speed.',
    pageLabel: 'Port Congestion',
    pagePath: '/logistics/congestion',
  },
  'VESSEL-004': {
    category: 'Weather Risk',
    cause: 'The Suez-Rotterdam voyage requires a long-range weather review before the vessel enters exposed Mediterranean and Atlantic legs.',
    recommendation: 'Run the 48-hour weather projection and apply the lowest-exposure corridor and speed profile returned by the weather simulation.',
    pageLabel: 'Weather Risk',
    pagePath: '/logistics/weather',
  },
});

function destinationPortFor(vessel, ports = []) {
  const destination = String(vessel?.destination || '').toLowerCase();
  return ports.find(port => destination === String(port.name || '').toLowerCase()
    || destination.includes(String(port.name || '').toLowerCase()));
}

function portOperationsRecommendation(vessel, ports) {
  const destinationPort = destinationPortFor(vessel, ports);
  if (vessel?.isAnchored) {
    const queuePosition = vessel.waitQueueRank ? `queue position ${vessel.waitQueueRank}` : 'the berth queue';
    const waitContext = Number.isFinite(Number(vessel.waitHours)) ? ` after ${Number(vessel.waitHours).toFixed(1)} hours of waiting` : '';
    return {
      category: 'Anchorage Queue',
      cause: `${vessel.name} is holding at ${vessel.anchorageZone || 'the assigned anchorage'} in ${queuePosition}${waitContext}.`,
      recommendation: 'Maintain the assigned anchorage and safe separation, then use berth sequencing to release the vessel only when its berth and approach corridor are clear.',
      pageLabel: 'Port Congestion',
      pagePath: '/logistics/congestion',
    };
  }

  if (/towing|escort/i.test(String(vessel?.navStatus || ''))) {
    return {
      category: 'Port Operations',
      cause: `${vessel.name} is engaged in an escort/towing task where fairway separation and controlled maneuvering speed are required.`,
      recommendation: 'Keep the assigned escort corridor, coordinate the rendezvous window, and hold controlled harbor speed until the fairway is clear.',
      pageLabel: 'Port Congestion',
      pagePath: '/logistics/congestion',
    };
  }

  if (vessel?.isPortVessel) {
    const congestionContext = destinationPort
      ? `${destinationPort.name} is ${String(destinationPort.congestion || 'under review').toLowerCase()} with a ${destinationPort.queue}-vessel queue.`
      : 'The vessel is operating inside a controlled port approach.';
    return {
      category: 'Port Operations',
      cause: `${congestionContext} ${vessel.name} is currently ${String(vessel.navStatus || 'on the port approach').toLowerCase()}.`,
      recommendation: 'Maintain the designated fairway and controlled approach speed, then synchronize entry with berth and tug availability.',
      pageLabel: 'Port Congestion',
      pagePath: '/logistics/congestion',
    };
  }

  return {
    category: 'Operational Review',
    cause: `${vessel?.name || 'The vessel'} requires review of its current AIS state, ETA, and destination constraints.`,
    recommendation: 'Validate the ETA and operational constraints before changing course, speed, or arrival window.',
    pageLabel: 'ETA Prediction',
    pagePath: '/logistics/eta',
  };
}

export function commandCenterRecommendationFor(vessel, ports = []) {
  const vesselId = String(vessel?.id || '');
  if (vessel?.isCollisionCatalogVessel) {
    const isSafePair = vessel.riskStatus === 'LOW';
    return {
      category: isSafePair ? 'Collision Watch · Safe Pair' : 'Collision Risk · High',
      cause: isSafePair
        ? `${vessel.collisionPairLabel} is safely separated and diverging; no active CPA/TCPA conflict is detected.`
        : `${vessel.collisionPairLabel} has a calculated future close approach below the configured CPA threshold.`,
      recommendation: isSafePair
        ? 'Continue AIS monitoring; no avoidance maneuver is currently required.'
        : 'Open Collision Risk, select this pair, and simulate the calculated avoidance solutions before operational review.',
      pageLabel: 'Collision Risk',
      pagePath: '/logistics/collision',
    };
  }
  if (SPECIALIZED_RECOMMENDATIONS[vesselId]) return SPECIALIZED_RECOMMENDATIONS[vesselId];

  if (isCommandCenterDelayVessel(vesselId)) {
    const delayProfile = delayProfileFor(vesselId);
    return {
      category: 'Delay Risk',
      cause: delayProfile.causeDetail,
      recommendation: delayProfile.solutionDetail,
      pageLabel: 'Delay Analysis',
      pagePath: '/logistics/delay',
    };
  }

  return portOperationsRecommendation(vessel, ports);
}

export const COMMAND_CENTER_DETAIL_PAGES = Object.freeze([
  '/logistics/collision',
  '/logistics/routes',
  '/logistics/congestion',
  '/logistics/weather',
  '/logistics/delay',
  '/logistics/eta',
]);
