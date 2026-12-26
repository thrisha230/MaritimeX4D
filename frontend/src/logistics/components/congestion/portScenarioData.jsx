import { validateBerthRecords, validateVesselRecords } from './geoValidation.jsx';

// This is a reproducible demonstration scenario. Terminal identity and published
// constraints come from SLPA. Harbour/channel alignment is referenced to the NHO
// LK4001 chart, OpenStreetMap quay geometry and Esri World Imagery. Vessel
// identities, positions, occupancy and schedules are simulated.
export const DEMO_SCENARIO_META = {
  id: 'LKCMB-DEMO-2026-10-10-B',
  portId: 'LKCMB',
  generatedAt: '2026-10-10T08:30:00+05:30',
  source: 'MaritimeX chart-aligned demonstration scenario',
  dataMode: 'SIMULATED',
  coordinateAccuracy: 'CHART_AND_SATELLITE_ALIGNED_DEMO',
  measurementWindowHours: 36,
  vesselFreshnessHours: 6,
  berthGeometrySource: 'OSM_QUAY_REFERENCE_CROSS_CHECKED_WITH_SLPA_AND_ESRI_IMAGERY',
  navigationGeometrySource: 'SRI_LANKA_NHO_LK4001_CHART_REFERENCED_SIMULATION',
  routeAnimationAuthorized: true,
  officialPortReference: {
    coordinates: [79.8478, 6.9514],
    source: 'Sri Lanka Ports Authority',
    sourceUrl: 'https://www.slpa.lk/port-colombo/location',
  },
  terminalSourceUrl: 'https://www.slpa.lk/port-colombo/terminals',
  hydrographicSourceUrl: 'https://nho.gov.lk/assets/nautical_products/pdf/lkr4001.pdf',
  openQuayReferenceUrl: 'https://www.openstreetmap.org/way/419827600',
};

export const DEMO_ANCHORAGES = [
  { id: 'ANCH-W', name: 'Outer harbour holding area', coordinates: [79.8234, 6.9472] },
  { id: 'ANCH-I', name: 'Inner harbour holding area', coordinates: [79.8343, 6.9512] },
];

export const DEMO_QUAY_WALLS = [
  { id: 'QUAY-CICT', name: 'CICT quay face', terminalId: 'CICT', coordinates: [[79.82910, 6.95480], [79.82902, 6.94675]], source: 'Satellite-aligned terminal quay reference' },
  { id: 'QUAY-SAGT', name: 'SAGT quay face', terminalId: 'SAGT', coordinates: [[79.82756, 6.94580], [79.83842, 6.94582]], source: 'OpenStreetMap quay way 419827600' },
  { id: 'QUAY-ECT', name: 'ECT quay face', terminalId: 'ECT', coordinates: [[79.83904, 6.95465], [79.83924, 6.94730]], source: 'Satellite-aligned terminal quay reference' },
  { id: 'QUAY-JCT', name: 'JCT quay face', terminalId: 'JCT', coordinates: [[79.85055, 6.95275], [79.84775, 6.94465]], source: 'Satellite-aligned terminal quay reference' },
];

export const DEMO_TERMINAL_LABELS = [
  { id: 'CICT', name: 'CICT', coordinates: [79.8269, 6.9506] },
  { id: 'SAGT', name: 'SAGT', coordinates: [79.8344, 6.9438] },
  { id: 'ECT', name: 'ECT', coordinates: [79.8410, 6.9506] },
  { id: 'JCT', name: 'JCT', coordinates: [79.8522, 6.9484] },
];

// Conservative water envelopes for validating only the paths used in this demo.
// They are not electronic navigational chart data and are never exposed as advice.
export const DEMO_NAVIGABLE_WATER = [
  [[79.8182, 6.9430], [79.8252, 6.9430], [79.8300, 6.9462], [79.8300, 6.9558], [79.8250, 6.9582], [79.8182, 6.9560]],
  [[79.8290, 6.9460], [79.8389, 6.9460], [79.8390, 6.9554], [79.8350, 6.9582], [79.8300, 6.9558]],
  [[79.8388, 6.9552], [79.8420, 6.9578], [79.8507, 6.9550], [79.8510, 6.9438], [79.8422, 6.9442], [79.8420, 6.9546]],
];

const RAW_DEMO_BERTHS = [
  { id: 'B1', name: 'JCT-1', coordinates: [79.84955, 6.94985], approachCoordinates: [79.84880, 6.94955], quayId: 'QUAY-JCT', depth: 15.2, maxLength: 350, maxBeam: 51, heading: 341, capacity: 4, cargoCapacity: 18500, cargoTypes: ['CONTAINER'], occupancyPct: 100, waitHours: 1.8, status: 'OCCUPIED', availableFromHours: 5.0, assignedVesselId: 'aurora' },
  { id: 'B2', name: 'JCT-2', coordinates: [79.84855, 6.94695], approachCoordinates: [79.84785, 6.94720], quayId: 'QUAY-JCT', depth: 15.0, maxLength: 340, maxBeam: 50, heading: 341, capacity: 4, cargoCapacity: 17800, cargoTypes: ['CONTAINER'], occupancyPct: 78, waitHours: 1.2, status: 'RESERVED', availableFromHours: 0, assignedVesselId: 'maersk' },
  { id: 'B3', name: 'SAGT-1', coordinates: [79.83560, 6.94581], approachCoordinates: [79.83560, 6.94665], quayId: 'QUAY-SAGT', depth: 15.5, maxLength: 365, maxBeam: 52, heading: 90, capacity: 5, cargoCapacity: 22000, cargoTypes: ['CONTAINER'], occupancyPct: 100, waitHours: 2.4, status: 'OCCUPIED', availableFromHours: 5.0, assignedVesselId: 'virgo' },
  { id: 'B4', name: 'CICT-1', coordinates: [79.82907, 6.95215], approachCoordinates: [79.82990, 6.95215], quayId: 'QUAY-CICT', depth: 18.0, maxLength: 400, maxBeam: 62, heading: 180, capacity: 6, cargoCapacity: 26000, cargoTypes: ['CONTAINER'], occupancyPct: 35, waitHours: 0.4, status: 'AVAILABLE', availableFromHours: 0, assignedVesselId: null },
  { id: 'B5', name: 'CICT-2', coordinates: [79.82905, 6.94875], approachCoordinates: [79.82990, 6.94875], quayId: 'QUAY-CICT', depth: 18.0, maxLength: 400, maxBeam: 62, heading: 180, capacity: 6, cargoCapacity: 26000, cargoTypes: ['CONTAINER'], occupancyPct: 65, waitHours: 1.7, status: 'RESERVED', availableFromHours: 0, assignedVesselId: 'evergiven' },
  { id: 'B6', name: 'ECT-1', coordinates: [79.83912, 6.95155], approachCoordinates: [79.83830, 6.95155], quayId: 'QUAY-ECT', depth: 18.0, maxLength: 450, maxBeam: 62, heading: 0, capacity: 5, cargoCapacity: 24000, cargoTypes: ['CONTAINER'], occupancyPct: 0, waitHours: 3.67, status: 'MAINTENANCE', availableFromHours: 8, maintenanceEndHours: 8, assignedVesselId: 'yangming' },
];

RAW_DEMO_BERTHS.forEach(berth => {
  berth.geometryVerified = false;
  berth.geometrySource = DEMO_SCENARIO_META.berthGeometrySource;
  berth.geometrySourceUrl = DEMO_SCENARIO_META.openQuayReferenceUrl;
  berth.quayLine = DEMO_QUAY_WALLS.find(quay => quay.id === berth.quayId)?.coordinates || [];
});

const TERMINAL_BY_BERTH = { B1: 'JCT', B2: 'JCT', B3: 'SAGT', B4: 'CICT', B5: 'CICT', B6: 'ECT' };
RAW_DEMO_BERTHS.forEach(berth => { berth.terminalId = TERMINAL_BY_BERTH[berth.id]; });

const RAW_DEMO_VESSELS = [
  { id: 'aurora', name: 'MSC Aurora', imo: 'IMO 9387421', berth: 'B1', eta: '09:20', etd: '18:40', status: 'MOORED', color: '#ef4444', coordinates: [79.84892, 6.94963], arrivalHour: 0, handlingHours: 9.33, length: 300, beam: 46, draft: 13.1, cargo: 9200, cargoType: 'CONTAINER', vesselType: 'Container ship', sog: 0, cog: 341, heading: 341, positionSource: 'SIMULATED_QUAY_ALIGNED', positionTimestamp: '2026-10-10T08:30:00+05:30', waitingHours: 0 },
  { id: 'maersk', name: 'Maersk Star', imo: 'MMSI 219482000', berth: 'B2', anchorageId: 'ANCH-W', eta: '11:15', etd: '21:30', status: 'WAITING', color: '#f59e0b', coordinates: [79.82340, 6.94720], arrivalHour: 1.92, handlingHours: 10.25, length: 330, beam: 48, draft: 13.4, cargo: 8600, cargoType: 'CONTAINER', vesselType: 'Container ship', sog: 0.2, cog: 84, heading: 84, positionSource: 'SIMULATED_WATER_VALIDATED', positionTimestamp: '2026-10-10T08:30:00+05:30', waitingHours: 1.1, priority: 2 },
  { id: 'virgo', name: 'CMA CGM Virgo', imo: 'IMO 9451727', berth: 'B3', eta: '07:10', etd: '16:25', status: 'MOORED', color: '#ef4444', coordinates: [79.83560, 6.94630], arrivalHour: 0, handlingHours: 9.25, length: 335, beam: 49, draft: 14.0, cargo: 10400, cargoType: 'CONTAINER', vesselType: 'Container ship', sog: 0, cog: 90, heading: 90, positionSource: 'SIMULATED_QUAY_ALIGNED', positionTimestamp: '2026-10-10T08:30:00+05:30', waitingHours: 0 },
  { id: 'orion', name: 'MSC Orion', imo: 'IMO 9763842', berth: 'B4', anchorageId: 'ANCH-I', eta: '10:35', etd: '20:10', status: 'WAITING', color: '#f59e0b', coordinates: [79.83205, 6.95025], arrivalHour: 1.25, handlingHours: 9.58, length: 294, beam: 43, draft: 12.2, cargo: 8100, cargoType: 'CONTAINER', vesselType: 'Container ship', sog: 0.3, cog: 172, heading: 172, positionSource: 'SIMULATED_WATER_VALIDATED', positionTimestamp: '2026-10-10T08:30:00+05:30', waitingHours: 2.4, priority: 3 },
  { id: 'evergiven', name: 'Ever Given', imo: 'IMO 9811000', berth: 'B5', anchorageId: 'ANCH-I', eta: '12:05', etd: '23:45', status: 'WAITING', color: '#f59e0b', coordinates: [79.83445, 6.95320], arrivalHour: 2.75, handlingHours: 11.67, length: 400, beam: 59, draft: 15.7, cargo: 11800, cargoType: 'CONTAINER', vesselType: 'Ultra-large container ship', sog: 0.2, cog: 186, heading: 186, positionSource: 'SIMULATED_WATER_VALIDATED', positionTimestamp: '2026-10-10T08:30:00+05:30', waitingHours: 1.9, priority: 1 },
  { id: 'yangming', name: 'Yang Ming', imo: 'MMSI 416728000', berth: 'B6', anchorageId: 'ANCH-I', eta: '13:40', etd: '01:20', status: 'APPROACHING', color: '#38bdf8', coordinates: [79.84420, 6.94920], arrivalHour: 4.33, handlingHours: 11.67, length: 345, beam: 51, draft: 14.2, cargo: 9400, cargoType: 'CONTAINER', vesselType: 'Container ship', sog: 5.8, cog: 340, heading: 340, positionSource: 'SIMULATED_WATER_VALIDATED', positionTimestamp: '2026-10-10T08:30:00+05:30', waitingHours: 3.67, priority: 4 },
];

const TERMINAL_RESTRICTIONS = {
  aurora: ['JCT'], maersk: ['JCT', 'CICT'], virgo: ['SAGT'],
  orion: ['SAGT', 'CICT'], evergiven: ['CICT'], yangming: ['ECT', 'CICT'],
};
RAW_DEMO_VESSELS.forEach(vessel => { vessel.allowedTerminals = TERMINAL_RESTRICTIONS[vessel.id]; });

const vesselValidation = validateVesselRecords(RAW_DEMO_VESSELS, {
  asOf: DEMO_SCENARIO_META.generatedAt,
  freshnessHours: DEMO_SCENARIO_META.vesselFreshnessHours,
});
const berthValidation = validateBerthRecords(RAW_DEMO_BERTHS);

export const DEMO_VESSELS = vesselValidation.accepted;
export const DEMO_BERTHS = berthValidation.accepted;
export const DEMO_DATA_VALIDATION = Object.freeze({
  vessels: vesselValidation,
  berths: berthValidation,
  rejectedVesselCount: vesselValidation.rejected.length,
  rejectedBerthCount: berthValidation.rejected.length,
  warnings: [
    ...vesselValidation.rejected.flatMap(record => record.validation.issues.map(issue => `${record.id || 'unknown vessel'}: ${issue}`)),
    ...berthValidation.accepted.filter(record => !record.validation.geometryVerified).map(record => `${record.id}: DEMO_QUAY_ALIGNMENT_NOT_SURVEY_GRADE`),
    ...berthValidation.rejected.flatMap(record => record.validation.issues.map(issue => `${record.id || 'unknown berth'}: ${issue}`)),
  ],
});
