const API_BASE = (import.meta.env.VITE_API_BASE_URL || '/api/v1').replace(/\/$/, '');

export class LogisticsApiError extends Error {
  constructor(message, status, details) {
    super(message);
    this.name = 'LogisticsApiError';
    this.status = status;
    this.details = details;
  }
}

async function request(path, { method = 'GET', body, signal, cache } = {}) {
  const token = typeof window === 'undefined'
    ? null
    : (localStorage.getItem('maritimex_access_token') || localStorage.getItem('access_token'));
  const response = await fetch(`${API_BASE}${path}`, {
    method,
    signal,
    cache,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new LogisticsApiError(payload.detail || `Logistics API request failed (${response.status})`, response.status, payload);
  }
  return payload;
}

const post = (path, body, signal) => request(path, { method: 'POST', body, signal });

export const logisticsApi = {
  predictETA: (payload, signal) => post('/logistics/eta/predict', payload, signal),
  predictHistoricalDelay: (payload, signal) => post('/logistics/historical-delay/predict', payload, signal),
  predictDelay: (payload, signal) => post('/logistics/delay/predict', payload, signal),
  predictCongestion: (payload, signal) => post('/logistics/congestion/predict', payload, signal),
  allocateBerth: (payload, signal) => post('/logistics/berths/allocate', payload, signal),
  simulateBerths: (payload, signal) => post('/logistics/berths/simulate', payload, signal),
  assessCollision: (payload, signal) => post('/logistics/collision/assess', payload, signal),
  collisionEncounters: (signal) => request('/logistics/collision-risk?all_pairs=true', { signal }),
  collisionAvoidance: (payload, signal) => post('/logistics/collision/avoidance', payload, signal),
  optimizeRoutes: (payload, signal) => post('/logistics/routes/optimize', payload, signal),
  decisionSupport: (payload, signal) => post('/logistics/decision-support', payload, signal),
  getPortDetails: (portId, signal) => request(`/logistics/ports/${encodeURIComponent(portId)}`, { signal }),
  simulateDelay: (payload, signal) => post('/logistics/delay/simulate', payload, signal),
  submitOperationalPlan: (payload, signal) => post('/logistics/operational-plan', payload, signal),
  submitTurnaroundDecision: (payload, signal) => post('/turnaround/decision', payload, signal),
  modelMetrics: (signal) => request('/logistics/models/metrics', { signal, cache: 'no-store' }),
  health: (signal) => request('/health', { signal }),
};

export default logisticsApi;
