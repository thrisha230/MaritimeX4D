import { API_BASE, storedToken } from './authApi';

const LOCAL_API = 'http://127.0.0.1:8000/api/v1';
const LOCAL_TOKEN_KEY = 'maritimex_local_safety_token';
export const usesLocalVideoProcessing = () => window.location.origin === 'https://maritime-x4-d-eight.vercel.app';
const localVideoPath = path => /^\/safety\/(lifejacket|tracking|fire)\/?$/.test(window.location.pathname)
  && /^\/safety\/(videos(?:[/?]|$)|models(?:[/?]|$)|incidents(?:[/?]|$)|alerts(?:[/?]|$))/.test(path);
export const hasLocalSafetyConnection = () => Boolean(sessionStorage.getItem(LOCAL_TOKEN_KEY));
export const disconnectLocalSafety = () => sessionStorage.removeItem(LOCAL_TOKEN_KEY);

export async function connectLocalSafety(username, password) {
  const response = await fetch(`${LOCAL_API}/auth/token`, {
    method: 'POST',
    body: new URLSearchParams({ username, password }),
  });
  const payload = await response.json();
  if (!response.ok) throw new Error(payload.detail || 'Local sign-in failed');
  sessionStorage.setItem(LOCAL_TOKEN_KEY, payload.access_token);
}

function requestTarget(path) {
  if (usesLocalVideoProcessing() && localVideoPath(path)) {
    const token = sessionStorage.getItem(LOCAL_TOKEN_KEY);
    if (!token) throw new Error('Connect to the local video processor first.');
    return { base: LOCAL_API, token };
  }
  return { base: API_BASE, token: storedToken() };
}

export class PassengerSafetyApiError extends Error {
  constructor(message, status, details) {
    super(message);
    this.name = 'PassengerSafetyApiError';
    this.status = status;
    this.details = details;
  }
}

async function request(path, { method = 'GET', body, signal, isFormData = false, cache } = {}) {
  const { base, token } = requestTarget(path);
  const headers = token ? { Authorization: `Bearer ${token}` } : {};
  if (!isFormData) {
    headers['Content-Type'] = 'application/json';
  }

  const response = await fetch(`${base}${path}`, {
    method,
    signal,
    cache,
    headers,
    body: isFormData ? body : body === undefined ? undefined : JSON.stringify(body),
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new PassengerSafetyApiError(
      payload.detail || `Safety API request failed (${response.status})`,
      response.status,
      payload,
    );
  }
  return payload;
}

async function requestBlob(path, signal) {
  const { base, token } = requestTarget(path);
  const response = await fetch(`${base}${path}`, {
    signal,
    cache: 'no-store',
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!response.ok) {
    const payload = await response.json().catch(() => ({}));
    throw new PassengerSafetyApiError(payload.detail || `Download failed (${response.status})`, response.status, payload);
  }
  return response.blob();
}

const get = (path, signal) => request(path, { signal });
const post = (path, body, signal) => request(path, { method: 'POST', body, signal });
const put = (path, body, signal) => request(path, { method: 'PUT', body, signal });

export const passengerSafetyApi = {
  /* ── Health & Metadata ─────────────────────────────── */
  health: (signal) => get('/safety/health', signal),
  cameras: (signal) => get('/safety/cameras', signal),
  models: (signal) => get('/safety/models', signal),
  events: (limit = 50, signal) => get(`/safety/events?limit=${limit}`, signal),
  assessRisk: (payload, signal) => post('/safety/risk/assess', payload, signal),
  detectPerson: (file, confidence = 0.35, cameraCode = '', signal) => {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('confidence', String(confidence));
    if (cameraCode) formData.append('camera_code', cameraCode);
    return request('/safety/person/detect', { method: 'POST', body: formData, signal, isFormData: true });
  },
  detectFireSmoke: (file, confidence = 0.35, cameraCode = '', signal) => {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('confidence', String(confidence));
    if (cameraCode) formData.append('camera_code', cameraCode);
    return request('/safety/fire-smoke/detect', { method: 'POST', body: formData, signal, isFormData: true });
  },
  detectLifeJacket: (file, confidence = 0.35, cameraCode = '', signal) => {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('confidence', String(confidence));
    if (cameraCode) formData.append('camera_code', cameraCode);
    return request('/safety/life-jacket/detect', { method: 'POST', body: formData, signal, isFormData: true });
  },
  datasets: (signal) => get('/safety/datasets', signal),

  /* ── Tracking & Life-Jacket ────────────────────────── */
  tracks: (cameraCode = 'CAM-01', deck = 'Deck 1', signal) =>
    get(`/safety/tracks?camera_code=${encodeURIComponent(cameraCode)}&deck=${encodeURIComponent(deck)}`, signal),
  lifeJacket: (deck = 'Deck 1', signal) =>
    get(`/safety/life-jacket?deck=${encodeURIComponent(deck)}`, signal),

  /* ── Safety Detections ─────────────────────────────── */
  fireEvents: (signal) => get('/safety/fire', signal),
  smokeEvents: (signal) => get('/safety/smoke', signal),
  crowdQueueEvents: (signal) => get('/safety/crowd-queue', signal),
  analyzeCrowdQueue: (payload, signal) => post('/safety/crowd-queue/analyze', payload, signal),
  fallMobEvents: (signal) => get('/safety/fall-mob', signal),
  analyzeFallMob: (payload, signal) => post('/safety/fall-mob/analyze', payload, signal),
  exitObstructionEvents: (signal) => get('/safety/exit-obstruction', signal),
  analyzeExitObstruction: (payload, signal) => post('/safety/exit-obstruction/analyze', payload, signal),

  /* ── Restricted Zones & RBAC ───────────────────────── */
  restrictedZones: (signal) => get('/safety/restricted-zones', signal),
  checkAccess: (payload, signal) => post('/safety/rbac/check', payload, signal),

  /* ── Risk Assessment ───────────────────────────────── */
  predictRisk: (payload, signal) => post('/safety/risk', payload, signal),
  getRisk: (params = {}, signal) => {
    const qs = new URLSearchParams(params).toString();
    return get(`/safety/risk${qs ? '?' + qs : ''}`, signal);
  },

  /* ── Evacuation & What-If ──────────────────────────── */
  evacuation: (source = 'MAIN_ATRIUM', passengerCount = 150, signal) =>
    get(`/safety/evacuation?source=${encodeURIComponent(source)}&passenger_count=${passengerCount}`, signal),
  simulateEvacuation: (payload, signal) => post('/safety/evacuation/simulate', payload, signal),
  whatIf: (payload, signal) => post('/safety/what-if/run', payload, signal),

  /* ── Decision Center ───────────────────────────────── */
  decisionCenter: (signal) => get('/safety/decision-center', signal),
  approveDecision: (payload, signal) => post('/safety/decision/approve', payload, signal),

  /* ── Events & Alerts ───────────────────────────────── */
  acknowledgeAlert: (alertId, signal) => put(`/safety/alerts/${encodeURIComponent(alertId)}/acknowledge`, {}, signal),
  executeSolution: (payload, signal) => post('/safety/alerts/execute-solution', payload, signal),

  /* ── Video Inference ───────────────────────────────── */
  inferVideo: (payload, signal) => post('/safety/infer-video', payload, signal),
  uploadAndInfer: (file, taskType = 'life_jacket', confidence = 0.35, signal) => {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('task_type', taskType);
    formData.append('confidence', String(confidence));
    return request('/safety/videos/upload-and-infer', { method: 'POST', body: formData, signal, isFormData: true });
  },
  uploadVideo: (file, signal) => {
    const formData = new FormData();
    formData.append('file', file);
    return request('/safety/videos/upload', { method: 'POST', body: formData, signal, isFormData: true });
  },

  /* ── Dataset & Annotation ──────────────────────────── */
  datasetInfo: (signal) => get('/safety/passenger-dataset/info', signal),
  datasetFrames: (signal) => get('/safety/passenger-dataset/frames', signal),

  /* ── Audit Log ─────────────────────────────────────── */
  auditLog: (limit = 100, signal) => get(`/safety/audit-log?limit=${limit}`, signal),

  /* Persistent Passenger Safety operations */
  commandCenter: (signal) => get('/safety/command-center', signal),
  videos: (limit = 50, signal) => get(`/safety/videos?limit=${limit}`, signal),
  videoStatus: (videoId, signal) => request(`/safety/videos/${encodeURIComponent(videoId)}/status`, { signal, cache: 'no-store' }),
  videoResult: (videoId, signal) => get(`/safety/videos/${encodeURIComponent(videoId)}/result`, signal),
  incidents: (limit = 100, signal) => get(`/safety/incidents?limit=${limit}`, signal),
  alerts: (activeOnly = false, signal) => get(`/safety/alerts?active_only=${activeOnly}`, signal),
  layouts: (signal) => get('/safety/vessel-layouts', signal),
  createLayout: (payload, signal) => post('/safety/vessel-layouts', payload, signal),
  calculateEvacuation: (payload, signal) => post('/safety/evacuation/calculate', payload, signal),
  downloadProcessedVideo: (videoId, signal) => requestBlob(`/safety/videos/${encodeURIComponent(videoId)}/download`, signal),
  queueVideo: (file, cameraCode = '', taskType = 'life_jacket', signal) => {
    const formData = new FormData();
    formData.append('file', file);
    if (cameraCode) formData.append('camera_code', cameraCode);
    formData.append('task_type', taskType);
    return request('/safety/videos', { method: 'POST', body: formData, signal, isFormData: true });
  },
};

export default passengerSafetyApi;
