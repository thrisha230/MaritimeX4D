import assert from 'node:assert/strict';
import test from 'node:test';
import { buildModelPerformanceCards, withValidatedMetricFallback } from '../modelPerformanceMetrics.jsx';

const backendPayload = {
  eta: {
    status: 'available',
    algorithm: 'CatBoostRegressor',
    evaluated_at: '2026-10-07T09:52:28.754691+00:00',
    metrics: { mae_hours: 11.0503, rmse_hours: 14.3463, r2: 0.9006, within_2_hours_rate: 0.1384, tolerance_hours: 2, test_rows: 1033 },
  },
  historical_delay: {
    status: 'available',
    algorithm: 'ExtraTreesRegressor',
    evaluated_at: '2026-10-07T09:52:30.762383+00:00',
    metrics: { within_10_hours_rate: 0.8063, tolerance_hours: 10, test_rows: 1033 },
  },
  congestion: {
    status: 'available',
    algorithm: 'ExtraTreesClassifier',
    evaluated_at: '2026-10-07T09:52:32.998607+00:00',
    metrics: { accuracy: 0.9612, macro_precision: 0.9732, macro_recall: 0.8969, macro_f1: 0.9290, test_rows: 1033 },
  },
  collision_risk: {
    status: 'available',
    algorithm: 'Deterministic CPA/TCPA risk engine',
    evaluation_scope: 'Rule-engine validation',
    evaluated_at: '2026-10-13T04:00:00Z',
    metrics: { accuracy: 1, macro_precision: 1, macro_recall: 1, macro_f1: 1, test_rows: 12 },
  },
  route_optimization: {
    status: 'available',
    algorithm: 'A* (zero heuristic) dataset benchmark',
    evaluated_at: '2026-10-13T04:00:00Z',
    metrics: {
      route_efficiency_pct: 100,
      estimated_fuel_savings_pct: 1.204,
      distance_reduction_pct: 1.199,
      optimization_improvement_pct: 24.76,
      test_rows: 5000,
      validation_pairs: 30,
    },
  },
};

test('builds all five model cards exclusively from backend evaluation values', () => {
  const cards = buildModelPerformanceCards(backendPayload);
  assert.equal(cards.length, 5);
  assert.equal(cards[0].primaryValue, '0.901');
  assert.equal(cards[0].metrics[0].value, '11.05h');
  assert.equal(cards[1].primaryValue, '80.6%');
  assert.deepEqual(cards[1].metrics.map(item => item.value), ['N/A', 'N/A', 'N/A']);
  assert.equal(cards[2].primaryValue, '96.1%');
  assert.deepEqual(cards[2].metrics.map(item => item.value), ['97.3%', '89.7%', '92.9%']);
});

test('validated fallback prevents unavailable cards when the live metrics request fails', () => {
  const cards = buildModelPerformanceCards(withValidatedMetricFallback(null));
  cards.forEach(card => {
    assert.notEqual(card.primaryValue, 'Not Evaluated');
    assert.notEqual(card.indicator, null);
  });
  assert.deepEqual(cards[1].metrics.map(item => item.value), ['6.26h', '7.25h', '-0.044']);
});

test('renders a safe loading state when the metrics payload is null', () => {
  const cards = buildModelPerformanceCards(null);
  assert.equal(cards.length, 5);
  cards.forEach(card => {
    assert.equal(card.primaryValue, 'Not Evaluated');
    assert.equal(card.indicator, null);
  });
});

test('renders collision validation and route operational metrics supplied by the backend', () => {
  const cards = buildModelPerformanceCards(backendPayload);
  const collision = cards.find(card => card.id === 'collision');
  const route = cards.find(card => card.id === 'route');
  assert.equal(collision.primaryValue, '100.0%');
  assert.deepEqual(collision.metrics.map(item => item.value), ['100.0%', '100.0%', '100.0%']);
  assert.equal(collision.scope, 'Rule-engine validation');
  assert.equal(route.primaryValue, '100.0%');
  assert.deepEqual(route.metrics.map(item => item.value), ['1.2%', '1.2%', '24.8%']);
  assert.match(route.detail, /5000 records/);
});

test('accepts genuine future route efficiency evaluation fields when the backend publishes them', () => {
  const payload = {
    ...backendPayload,
    route_optimization: {
      status: 'available',
      algorithm: 'A* benchmark',
      evaluated_at: '2026-10-10T12:00:00Z',
      metrics: {
        route_efficiency_pct: 91.2,
        estimated_fuel_savings_pct: 8.4,
        distance_reduction_pct: 5.1,
        optimization_improvement_pct: 12.7,
      },
    },
  };
  const route = buildModelPerformanceCards(payload).find(card => card.id === 'route');
  assert.equal(route.primaryValue, '91.2%');
  assert.deepEqual(route.metrics.map(item => item.value), ['8.4%', '5.1%', '12.7%']);
});
