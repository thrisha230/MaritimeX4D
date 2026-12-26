import assert from 'node:assert/strict';
import test from 'node:test';
import { buildVesselRouteAnalysis } from '../routeDecisionAnalysis.jsx';

const currentRoute = {
  id: 'ROUTE_A',
  role: 'CURRENT',
  weatherSummary: 'a southern storm-gale band',
  trafficSummary: 'high westbound commercial traffic',
};

const recommendedRoute = { id: 'ROUTE_C', role: 'SAFE' };
const metrics = { timeSavedHours: 3.5, fuelSavedTonnes: 12.2 };

test('ships sharing a corridor receive vessel-specific causes and solutions', () => {
  const fastShip = buildVesselRouteAnalysis({
    vessel: {
      id: 'V005', name: 'CMA CGM JACQUES SAADE', speed: 17.5,
      heading: 292, course: 290, origin: 'Singapore', destination: 'Colombo',
      riskStatus: 'LOW', riskScore: 25, length: 400,
    },
    currentRoute,
    recommendedRoute,
    decisionMetrics: metrics,
  });
  const standardShip = buildVesselRouteAnalysis({
    vessel: {
      id: 'V007', name: 'ONE APUS', speed: 15.4,
      heading: 282, course: 280, origin: 'Singapore', destination: 'Colombo',
      riskStatus: 'LOW', riskScore: 35, length: 364,
    },
    currentRoute,
    recommendedRoute,
    decisionMetrics: metrics,
  });

  assert.notEqual(fastShip.causeTitle, standardShip.causeTitle);
  assert.notEqual(fastShip.causeDetail, standardShip.causeDetail);
  assert.notEqual(fastShip.solutionTitle, standardShip.solutionTitle);
  assert.notEqual(fastShip.solutionDetail, standardShip.solutionDetail);
  assert.match(fastShip.causeDetail, /17\.5 kn/);
  assert.match(standardShip.causeDetail, /15\.4 kn/);
});

test('critical and slow vessels receive different operational drivers', () => {
  const critical = buildVesselRouteAnalysis({
    vessel: { name: 'MSC LONDON', speed: 14.2, riskStatus: 'CRITICAL', riskScore: 84.5 },
    currentRoute,
    recommendedRoute,
    decisionMetrics: metrics,
  });
  const slow = buildVesselRouteAnalysis({
    vessel: { name: 'OOCL HONG KONG', speed: 12.6, riskStatus: 'HIGH', riskScore: 65 },
    currentRoute,
    recommendedRoute,
    decisionMetrics: metrics,
  });

  assert.match(critical.causeTitle, /Critical AIS risk/);
  assert.match(slow.causeTitle, /Lower transit speed/);
  assert.notDeepEqual(critical.contributingFactors, slow.contributingFactors);
});

