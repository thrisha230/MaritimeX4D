import assert from 'node:assert/strict';
import test from 'node:test';
import {
  COMMAND_CENTER_DETAIL_PAGES,
  commandCenterRecommendationFor,
} from '../commandCenterRecommendations.jsx';

const ports = [
  { name: 'Singapore', congestion: 'Moderate', queue: 8, waitHours: 3.5 },
  { name: 'Colombo', congestion: 'High', queue: 14, waitHours: 6.3 },
];

const vessels = Array.from({ length: 18 }, (_, index) => ({
  id: `VESSEL-${String(index + 1).padStart(3, '0')}`,
  name: `VESSEL ${index + 1}`,
  destination: index >= 7 ? 'Colombo' : 'Singapore',
  navStatus: index === 9 || index === 17 ? 'Engaged in Towing / Escort' : 'Underway using engine',
  isPortVessel: index >= 7,
  isAnchored: index >= 10 && index <= 15,
  waitQueueRank: index >= 10 && index <= 15 ? index - 9 : undefined,
  waitHours: index >= 10 && index <= 15 ? 5 + index : undefined,
  anchorageZone: index >= 10 && index <= 15 ? 'Assigned Anchorage' : undefined,
}));

test('every Command Center vessel has a cause, AI solution, and valid detail page', () => {
  vessels.forEach(vessel => {
    const analysis = commandCenterRecommendationFor(vessel, ports);
    assert.ok(analysis.category);
    assert.ok(analysis.cause.length > 20);
    assert.ok(analysis.recommendation.length > 20);
    assert.ok(analysis.pageLabel);
    assert.ok(COMMAND_CENTER_DETAIL_PAGES.includes(analysis.pagePath));
  });
});

test('specialized operational causes link to their corresponding analysis pages', () => {
  assert.equal(commandCenterRecommendationFor(vessels[0], ports).pagePath, '/logistics/collision');
  assert.equal(commandCenterRecommendationFor(vessels[1], ports).pagePath, '/logistics/routes');
  assert.equal(commandCenterRecommendationFor(vessels[2], ports).pagePath, '/logistics/congestion');
  assert.equal(commandCenterRecommendationFor(vessels[3], ports).pagePath, '/logistics/weather');
  assert.equal(commandCenterRecommendationFor(vessels[4], ports).pagePath, '/logistics/delay');
});

test('anchored and escort vessels receive port-specific recommendations', () => {
  const anchored = commandCenterRecommendationFor(vessels[10], ports);
  const escort = commandCenterRecommendationFor(vessels[17], ports);
  assert.equal(anchored.category, 'Anchorage Queue');
  assert.match(anchored.cause, /queue position/i);
  assert.equal(escort.category, 'Port Operations');
  assert.match(escort.recommendation, /escort corridor/i);
});
