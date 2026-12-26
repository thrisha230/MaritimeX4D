export const DELAY_ANALYSIS_VESSEL_IDS = Object.freeze([
  'VESSEL-006',
  'VESSEL-005',
  'VESSEL-007',
  'VESSEL-008',
  'VESSEL-009',
]);

export const DELAY_ANALYSIS_PROFILES = Object.freeze({
  'VESSEL-006': {
    baselineDelayHours: 1.8, actionClass: 'RECOVER_SPEED', ruleScore: 89,
    weatherRisk: 'MODERATE', congestionImpact: 'MODERATE',
    causeTitle: 'Reduced transit speed and Port Klang arrival-window pressure',
    causeDetail: 'ATLANTIC CARRIER is making 12.0 kn toward Port Klang while the destination reports a moderate vessel queue. The lower transit speed and berth-window timing are the supported delay drivers.',
    evidence: ['12.0 kn current SOG', 'Port Klang queue', 'Moderate destination congestion'],
    solutionTitle: 'Use the deep-channel recovery corridor and synchronize the berth window',
    solutionDetail: 'Increase only to the modeled safe recovery speed, retain the configured sea corridor, and request a revised Port Klang arrival slot.',
    parameters: { speed: 14.0, routeStrategy: 'AI_OPTIMIZED', departureAdjustment: 0, waitingMinutes: 8, arrivalStrategy: 'REVISED_WINDOW', weatherStrategy: 'AI_OPTIMIZED', congestionStrategy: 'REDUCED_WAIT' },
    factors: [
      { name: 'Reduced transit speed', value: 40, delay: 'Primary', color: '#14B8A6' },
      { name: 'Port Klang queue', value: 32, delay: '3.0h wait context', color: '#F59E0B' },
      { name: 'Arrival-window mismatch', value: 20, delay: 'Operational', color: '#F97316' },
      { name: 'Route exposure', value: 8, delay: 'Secondary', color: '#22D3EE' },
    ],
  },
  'VESSEL-005': {
    baselineDelayHours: 6.3, actionClass: 'RETIME_ARRIVAL', ruleScore: 82,
    weatherRisk: 'MODERATE', congestionImpact: 'HIGH',
    causeTitle: 'Colombo berth queue conflicts with the current arrival window',
    causeDetail: 'CMA CGM JACQUES SAADE is approaching Colombo from Singapore while Colombo is marked congested with a high congestion score and an active berth queue.',
    evidence: ['Colombo congestion', '14-vessel queue context', 'Berth-window mismatch'],
    solutionTitle: 'Retime the Colombo arrival on the configured southern approach corridor',
    solutionDetail: 'Use a corridor-following recovery route and economical speed so the vessel reaches Colombo after the forecast queue peak.',
    parameters: { speed: 16.5, routeStrategy: 'FUEL_EFFICIENT', departureAdjustment: 0, waitingMinutes: 8, arrivalStrategy: 'REVISED_WINDOW', weatherStrategy: 'AI_OPTIMIZED', congestionStrategy: 'REDUCED_WAIT' },
    factors: [
      { name: 'Port congestion', value: 62, delay: '6.3h wait context', color: '#F59E0B' },
      { name: 'Arrival-window mismatch', value: 20, delay: 'Operational', color: '#F97316' },
      { name: 'Weather exposure', value: 10, delay: 'Secondary', color: '#FB7185' },
      { name: 'Route adjustment', value: 8, delay: 'Recovery', color: '#22D3EE' },
    ],
  },
  'VESSEL-007': {
    baselineDelayHours: 4.7, actionClass: 'AVOID_WEATHER', ruleScore: 86,
    weatherRisk: 'HIGH', congestionImpact: 'HIGH',
    causeTitle: 'Colombo congestion plus weather exposure on the direct approach',
    causeDetail: 'ONE APUS is inbound from Singapore to congested Colombo. Its route alternatives identify storm exposure on the direct track, while the destination queue adds berth waiting time.',
    evidence: ['Direct-track weather risk', 'Colombo congestion', 'Berth queue'],
    solutionTitle: 'Use the weather-clear southern corridor and revised Colombo slot',
    solutionDetail: 'Follow the configured storm-clearance corridor, maintain a controlled recovery speed, and synchronize arrival with the revised berth window.',
    parameters: { speed: 16.0, routeStrategy: 'WEATHER_AVOIDANCE', departureAdjustment: 0, waitingMinutes: 8, arrivalStrategy: 'REVISED_WINDOW', weatherStrategy: 'AVOID_SEVERE', congestionStrategy: 'REDUCED_WAIT' },
    factors: [
      { name: 'Port congestion', value: 48, delay: '6.3h wait context', color: '#F59E0B' },
      { name: 'Adverse weather', value: 30, delay: 'Direct-track exposure', color: '#F97316' },
      { name: 'Arrival-window mismatch', value: 14, delay: 'Operational', color: '#14B8A6' },
      { name: 'Route adjustment', value: 8, delay: 'Recovery', color: '#22D3EE' },
    ],
  },
  'VESSEL-008': {
    baselineDelayHours: 2.4, actionClass: 'HOLD_FOR_BERTH', ruleScore: 78,
    weatherRisk: 'LOW', congestionImpact: 'HIGH',
    causeTitle: 'Colombo outer-anchorage queue is holding the berth approach',
    causeDetail: 'KMTC BUSAN is already on the Colombo anchorage approach at 4.8 kn. Its destination explicitly identifies the anchorage queue, so berth clearance—not ocean transit—is the supported delay cause.',
    evidence: ['Anchorage queue', '4.8 kn controlled approach', 'Berth clearance pending'],
    solutionTitle: 'Use the designated queue-to-berth approach at controlled speed',
    solutionDetail: 'Follow the configured short harbor corridor, preserve safe maneuvering speed, and enter only when the revised berth slot is confirmed.',
    parameters: { speed: 6.0, routeStrategy: 'AI_OPTIMIZED', departureAdjustment: 0, waitingMinutes: 4, arrivalStrategy: 'REVISED_WINDOW', weatherStrategy: 'CURRENT', congestionStrategy: 'REDUCED_WAIT' },
    factors: [
      { name: 'Anchorage queue', value: 70, delay: 'Primary', color: '#F59E0B' },
      { name: 'Berth readiness', value: 20, delay: 'Clearance pending', color: '#F97316' },
      { name: 'Approach control', value: 10, delay: '4.8 kn SOG', color: '#14B8A6' },
    ],
  },
  'VESSEL-009': {
    baselineDelayHours: 0.8, actionClass: 'SEQUENCE_BERTH', ruleScore: 74,
    weatherRisk: 'LOW', congestionImpact: 'MODERATE',
    causeTitle: 'CICT berth sequencing is delaying the final maneuver',
    causeDetail: 'COLOMBO TRADER is maneuvering to CICT Berth 02 at 3.5 kn. The remaining delay is tied to terminal berth sequencing and final-approach clearance.',
    evidence: ['CICT Berth 02', '3.5 kn maneuvering speed', 'Final clearance pending'],
    solutionTitle: 'Use the verified short approach and revised CICT berth slot',
    solutionDetail: 'Keep the solution inside the configured harbor approach, use a controlled maneuvering speed, and proceed after berth-sequence clearance.',
    parameters: { speed: 4.5, routeStrategy: 'AI_OPTIMIZED', departureAdjustment: 0, waitingMinutes: 3, arrivalStrategy: 'REVISED_WINDOW', weatherStrategy: 'CURRENT', congestionStrategy: 'REDUCED_WAIT' },
    factors: [
      { name: 'Berth sequencing', value: 74, delay: 'Primary', color: '#F59E0B' },
      { name: 'Terminal clearance', value: 18, delay: 'Pending', color: '#F97316' },
      { name: 'Safe maneuvering speed', value: 8, delay: '3.5 kn SOG', color: '#14B8A6' },
    ],
  },
});

export const delayProfileFor = vesselId => DELAY_ANALYSIS_PROFILES[String(vesselId)]
  || DELAY_ANALYSIS_PROFILES['VESSEL-006'];

export const isCommandCenterDelayVessel = vesselId => (
  DELAY_ANALYSIS_VESSEL_IDS.includes(String(vesselId))
);
