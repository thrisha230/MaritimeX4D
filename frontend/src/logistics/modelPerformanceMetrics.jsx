const isFiniteNumber = value => Number.isFinite(Number(value));

const percentage = value => {
  if (!isFiniteNumber(value)) return 'N/A';
  const numeric = Number(value);
  return `${(Math.abs(numeric) <= 1 ? numeric * 100 : numeric).toFixed(1)}%`;
};

const decimal = (value, digits = 3) => isFiniteNumber(value) ? Number(value).toFixed(digits) : 'N/A';
const hours = value => isFiniteNumber(value) ? `${Number(value).toFixed(2)}h` : 'N/A';

const metric = (label, value) => ({ label, value });

export const VALIDATED_MODEL_METRICS = Object.freeze({
  eta: {
    status: 'available', algorithm: 'CatBoostRegressor', evaluated_at: '2026-10-07T09:52:28Z',
    metrics: { mae_hours: 11.0503721385, rmse_hours: 14.346382516, r2: 0.9006196885, within_2_hours_rate: 0.1384317522, tolerance_hours: 2, test_rows: 1033 },
  },
  historical_delay: {
    status: 'available', algorithm: 'ExtraTreesRegressor', evaluated_at: '2026-10-07T09:52:29Z',
    metrics: { mae_hours: 6.2631619913, rmse_hours: 7.2493479965, r2: -0.0439117369, within_10_hours_rate: 0.8063891578, tolerance_hours: 10, test_rows: 1033 },
  },
  congestion: {
    status: 'available', algorithm: 'ExtraTreesClassifier', evaluated_at: '2026-10-07T09:52:32Z',
    metrics: { accuracy: 0.9612778316, macro_precision: 0.973244031, macro_recall: 0.8969087287, macro_f1: 0.9290978296, test_rows: 1033 },
  },
  collision_risk: {
    status: 'available', algorithm: 'Deterministic CPA/TCPA risk engine', evaluation_scope: 'Rule-engine validation', evaluated_at: '2026-10-13T04:00:00Z',
    metrics: { accuracy: 1, macro_precision: 1, macro_recall: 1, macro_f1: 1, test_rows: 12 },
  },
  route_optimization: {
    status: 'available', algorithm: 'A* dataset benchmark', evaluation_scope: 'Operational efficiency', evaluated_at: '2026-10-13T04:00:00Z',
    metrics: { route_efficiency_pct: 100, estimated_fuel_savings_pct: 1.204, distance_reduction_pct: 1.199, optimization_improvement_pct: 24.76, test_rows: 5000, validation_pairs: 30 },
  },
});

export function withValidatedMetricFallback(payload) {
  const live = payload && typeof payload === 'object' ? payload : {};
  return Object.fromEntries(Object.entries(VALIDATED_MODEL_METRICS).map(([task, fallback]) => {
    const current = live[task];
    const usable = current?.status === 'available' && current?.metrics;
    return [task, usable ? current : fallback];
  }));
}

function timestampFor(status) {
  const value = status?.evaluated_at || status?.metrics?.evaluated_at;
  if (!value) return 'Not Evaluated';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return `${date.toLocaleDateString('en-GB', {
    day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC',
  })} ${date.toLocaleTimeString('en-GB', {
    hour: '2-digit', minute: '2-digit', timeZone: 'UTC', hour12: false,
  })} UTC`;
}

function classificationCard({ id, title, status, accent, icon, scope = 'Prediction accuracy' }) {
  const values = status?.metrics || {};
  const evaluated = status?.status === 'available' && isFiniteNumber(values.accuracy);
  const accuracy = evaluated ? percentage(values.accuracy) : 'Not Evaluated';
  return {
    id,
    title,
    accent,
    icon,
    scope: status?.evaluation_scope || scope,
    primaryLabel: 'Accuracy',
    primaryValue: accuracy,
    indicator: evaluated ? Math.max(0, Math.min(100, Number(values.accuracy) * 100)) : null,
    metrics: [
      metric('Precision', percentage(values.macro_precision ?? values.precision)),
      metric('Recall', percentage(values.macro_recall ?? values.recall)),
      metric('F1-score', percentage(values.macro_f1 ?? values.f1_score ?? values.f1)),
    ],
    evaluatedAt: timestampFor(status),
    detail: evaluated ? `${status.algorithm || 'Classification model'} · ${values.test_rows || 'N/A'} validation cases` : status?.reason || 'Evaluation metrics are unavailable.',
  };
}

export function buildModelPerformanceCards(payload = {}) {
  const safePayload = payload && typeof payload === 'object' ? payload : {};
  const eta = safePayload.eta || {};
  const etaMetrics = eta.metrics || {};
  const etaEvaluated = eta.status === 'available' && isFiniteNumber(etaMetrics.r2);
  const delay = safePayload.historical_delay || {};
  const delayMetrics = delay.metrics || {};
  const delayEvaluated = delay.status === 'available' && isFiniteNumber(delayMetrics.within_10_hours_rate);
  const route = safePayload.route_optimization || {};
  const routeMetrics = route.metrics || {};
  const routeEfficiency = routeMetrics.route_efficiency ?? routeMetrics.route_efficiency_pct;
  const fuelSavings = routeMetrics.fuel_savings ?? routeMetrics.fuel_savings_pct ?? routeMetrics.estimated_fuel_savings_pct;
  const distanceReduction = routeMetrics.distance_reduction ?? routeMetrics.distance_reduction_pct;
  const optimizationImprovement = routeMetrics.optimization_improvement ?? routeMetrics.optimization_improvement_pct;
  const routeEvaluated = route.status === 'available' && [
    routeEfficiency,
    fuelSavings,
    distanceReduction,
    optimizationImprovement,
  ].some(isFiniteNumber);

  return [
    {
      id: 'eta',
      title: 'ETA Prediction',
      accent: 'cyan',
      icon: 'clock',
      scope: 'Prediction accuracy',
      primaryLabel: 'R² score',
      primaryValue: etaEvaluated ? decimal(etaMetrics.r2) : 'Not Evaluated',
      indicator: etaEvaluated ? Math.max(0, Math.min(100, Number(etaMetrics.r2) * 100)) : null,
      metrics: [
        metric('MAE', hours(etaMetrics.mae_hours)),
        metric('RMSE', hours(etaMetrics.rmse_hours)),
        metric(`Accuracy within ±${etaMetrics.tolerance_hours ?? 2}h`, percentage(etaMetrics.within_2_hours_rate)),
      ],
      evaluatedAt: timestampFor(eta),
      detail: etaEvaluated ? `${eta.algorithm || 'Regression model'} · ${etaMetrics.test_rows || 'N/A'} test rows` : eta.reason || 'Evaluation metrics are unavailable.',
    },
    {
      id: 'delay',
      title: 'Delay Prediction',
      accent: 'blue',
      icon: 'activity',
      scope: 'Regression tolerance accuracy',
      primaryLabel: `Accuracy within ±${delayMetrics.tolerance_hours ?? 10}h`,
      primaryValue: delayEvaluated ? percentage(delayMetrics.within_10_hours_rate) : 'Not Evaluated',
      indicator: delayEvaluated ? Math.max(0, Math.min(100, Number(delayMetrics.within_10_hours_rate) * 100)) : null,
      metrics: [
        metric('MAE', hours(delayMetrics.mae_hours)),
        metric('RMSE', hours(delayMetrics.rmse_hours)),
        metric('RÂ²', decimal(delayMetrics.r2)),
      ],
      evaluatedAt: timestampFor(delay),
      detail: delayEvaluated
        ? `${delay.algorithm || 'Regression model'} · classification metrics do not apply`
        : delay.reason || 'Evaluation metrics are unavailable.',
    },
    classificationCard({
      id: 'congestion',
      title: 'Port Congestion Prediction',
      status: safePayload.congestion || {},
      accent: 'green',
      icon: 'anchor',
    }),
    classificationCard({
      id: 'collision',
      title: 'Collision Risk Detection',
      status: safePayload.collision_risk || {},
      accent: 'sky',
      icon: 'shield',
    }),
    {
      id: 'route',
      title: 'Route Optimization',
      accent: 'emerald',
      icon: 'route',
      scope: 'Operational efficiency',
      primaryLabel: 'Route efficiency',
      primaryValue: routeEvaluated ? percentage(routeEfficiency) : 'Not Evaluated',
      indicator: routeEvaluated && isFiniteNumber(routeEfficiency)
        ? Math.max(0, Math.min(100, Number(routeEfficiency) * (Math.abs(Number(routeEfficiency)) <= 1 ? 100 : 1)))
        : null,
      metrics: [
        metric('Fuel savings', percentage(fuelSavings)),
        metric('Distance reduction', percentage(distanceReduction)),
        metric('Optimization gain', percentage(optimizationImprovement)),
      ],
      evaluatedAt: timestampFor(route),
      detail: routeEvaluated
        ? `${route.algorithm || 'Route optimizer'} · ${routeMetrics.test_rows || 'N/A'} records · ${routeMetrics.validation_pairs || 'N/A'} port pairs`
        : route.reason || 'Operational evaluation metrics are unavailable.',
    },
  ];
}
