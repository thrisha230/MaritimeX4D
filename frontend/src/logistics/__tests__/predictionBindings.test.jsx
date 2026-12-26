import assert from 'node:assert/strict';
import test from 'node:test';

import {
  MODEL_PORT_IDS,
  MODEL_VESSEL_IDS,
  modelPortId,
  modelVesselId,
} from '../../services/logisticsPredictionInputs.jsx';

test('display-fleet vessels bind deterministically to an audited model vessel', () => {
  const vessel = { mmsi: 248219000, origin: 'Singapore', destination: 'Chennai' };
  const first = modelVesselId(vessel);
  const second = modelVesselId(vessel);
  assert.equal(first, second);
  assert.ok(MODEL_VESSEL_IDS.includes(first));
});

test('dataset vessel IDs and port codes retain their production identities', () => {
  assert.equal(modelVesselId('419000003'), '419000003');
  assert.equal(modelPortId('AEJEA'), 'Dubai');
  assert.equal(modelPortId('Colombo'), 'Colombo');
  assert.equal(modelPortId('Colombo (Anchorage Queue #1)'), 'Colombo');
  assert.ok(MODEL_PORT_IDS.includes(modelPortId('Port Klang')));
});
