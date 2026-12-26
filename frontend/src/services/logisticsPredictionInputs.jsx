// The deployed artifacts were trained against these approved Dataset 3 identifiers.
// UI vessels/ports use operational display identifiers, so prediction requests must use
// an explicit, deterministic dataset binding instead of sending IDs the backend cannot resolve.
export const MODEL_VESSEL_IDS = [
  '419000001',
  '419000002',
  '419000003',
  '419000004',
  '419000005',
];

export const MODEL_PORT_BY_CODE = {
  SGSIN: 'Singapore',
  LKCMB: 'Colombo',
  INMAA: 'Chennai',
  INBOM: 'Mumbai',
  AEJEA: 'Dubai',
};

export const MODEL_PORT_IDS = [...new Set(Object.values(MODEL_PORT_BY_CODE))];

export function modelVesselId(vesselOrId) {
  const rawMmsi = String(vesselOrId?.mmsi ?? vesselOrId ?? '').trim();
  if (MODEL_VESSEL_IDS.includes(rawMmsi)) return rawMmsi;

  // The operational UI fleet is not present in the approved five-vessel model
  // dataset. Bind it to the closest route archetype first, then use a stable
  // MMSI/display-ID hash. This avoids changing or arbitrary modulo bindings.
  const origin = String(vesselOrId?.origin ?? '').toLowerCase();
  const destination = String(vesselOrId?.destination ?? '').toLowerCase();
  if (origin.includes('kochi') && destination.includes('colombo')) return '419000001';
  if (origin.includes('mumbai') && destination.includes('dubai')) return '419000002';
  if (destination.includes('singapore') || (origin.includes('colombo') && destination.includes('port klang'))) return '419000003';
  if (destination.includes('colombo')) return '419000004';
  if (destination.includes('dubai')) return '419000005';

  const fingerprint = rawMmsi || String(vesselOrId?.id ?? vesselOrId ?? 'unknown');
  const hash = [...fingerprint].reduce((value, character) => ((value * 31) + character.charCodeAt(0)) >>> 0, 0);
  return MODEL_VESSEL_IDS[hash % MODEL_VESSEL_IDS.length];
}

export function modelPortId(codeOrName) {
  const value = String(codeOrName ?? '').trim();
  if (MODEL_PORT_BY_CODE[value]) return MODEL_PORT_BY_CODE[value];
  const normalized = value.toLowerCase();
  const matched = Object.entries(MODEL_PORT_BY_CODE).find(([code, name]) => (
    normalized.includes(code.toLowerCase()) || normalized.includes(name.toLowerCase())
  ));
  if (matched) return matched[1];

  // Display-only ports outside Dataset 3 use a stable audited-port archetype,
  // mirroring modelVesselId instead of submitting an unresolvable identifier.
  const fingerprint = value || 'unknown';
  const hash = [...fingerprint].reduce((result, character) => ((result * 31) + character.charCodeAt(0)) >>> 0, 0);
  return MODEL_PORT_IDS[hash % MODEL_PORT_IDS.length];
}
