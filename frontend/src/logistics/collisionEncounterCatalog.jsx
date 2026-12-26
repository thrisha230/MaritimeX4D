export const COLLISION_ENCOUNTER_CATALOG = Object.freeze([
  {
    id: 'COLLISION-PAIR-1',
    label: 'High-risk head-on pair',
    own: { id: 'COLLISION-1-A', name: 'PACIFIC VOYAGER', lon: 80, lat: 6, speed: 10, course: 90, length: 220, type: 'Cargo vessel', riskStatus: 'HIGH' },
    target: { id: 'COLLISION-1-B', name: 'OCEAN SENTINEL', lon: 80.1, lat: 6, speed: 10, course: 270, length: 180, type: 'Cargo vessel', riskStatus: 'HIGH' },
  },
  {
    id: 'COLLISION-PAIR-2',
    label: 'High-risk crossing pair',
    own: { id: 'COLLISION-2-A', name: 'MARITIME STAR', lon: 80.4, lat: 5.7, speed: 12, course: 0, length: 245, type: 'Tanker', riskStatus: 'HIGH' },
    target: { id: 'COLLISION-2-B', name: 'EASTERN HORIZON', lon: 80.3, lat: 5.8, speed: 12, course: 90, length: 195, type: 'Container vessel', riskStatus: 'HIGH' },
  },
  {
    id: 'COLLISION-PAIR-3',
    label: 'High-risk offshore head-on pair',
    own: { id: 'COLLISION-3-A', name: 'COASTAL HARMONY', lon: 80.7, lat: 5.65, speed: 10, course: 90, length: 165, type: 'General cargo vessel', riskStatus: 'HIGH' },
    target: { id: 'COLLISION-3-B', name: 'BLUE MERIDIAN', lon: 80.8, lat: 5.65, speed: 10, course: 270, length: 170, type: 'General cargo vessel', riskStatus: 'HIGH' },
  },
]);

export const COLLISION_COMMAND_CENTER_VESSELS = Object.freeze(
  COLLISION_ENCOUNTER_CATALOG.flatMap((pair, pairIndex) => [pair.own, pair.target].map((vessel, vesselIndex) => ({
    ...vessel,
    collisionPairId: pair.id,
    collisionPairLabel: pair.label,
    mmsi: `99000${pairIndex + 1}${vesselIndex + 1}`,
    origin: 'Open Sea',
    destination: 'Collision Watch',
    etaPredicted: '2026-10-17T22:00:00Z',
    status: 'Underway',
    isCollisionCatalogVessel: true,
  }))),
);

export const COLLISION_COMMAND_CENTER_IDS = new Set(
  COLLISION_COMMAND_CENTER_VESSELS.map(vessel => vessel.id),
);
