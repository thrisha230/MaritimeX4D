export const API_BASE = (import.meta.env.VITE_API_BASE_URL || '/api/v1').replace(/\/$/, '');
const TOKEN_KEY = 'maritimex_access_token';
const SESSION_VERSION_KEY = 'maritimex_auth_version';
const SESSION_VERSION = '2';

export function storedToken() {
  if (typeof window === 'undefined') return null;
  // Remove the former cross-browser-session token so the login gate is shown
  // after this authentication update instead of silently restoring old access.
  localStorage.removeItem(TOKEN_KEY);
  if (sessionStorage.getItem(SESSION_VERSION_KEY) !== SESSION_VERSION) {
    sessionStorage.removeItem(TOKEN_KEY);
    sessionStorage.setItem(SESSION_VERSION_KEY, SESSION_VERSION);
  }
  return sessionStorage.getItem(TOKEN_KEY);
}

async function request(path, options = {}) {
  const token = storedToken();
  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {}),
    },
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload.detail || `Authentication request failed (${response.status})`);
  return payload;
}

export const authApi = {
  hasToken: () => Boolean(storedToken()),
  login: async (username, password, role = 'VIEWER') => {
    const token = await request('/auth/login', { method: 'POST', body: JSON.stringify({ username, password, role }) });
    sessionStorage.setItem(TOKEN_KEY, token.access_token);
    sessionStorage.setItem(SESSION_VERSION_KEY, SESSION_VERSION);
    return token;
  },
  me: () => request('/auth/me'),
  switchRole: async (role) => {
    const token = await request('/auth/switch-role', {
      method: 'POST',
      body: JSON.stringify({ role }),
    });
    sessionStorage.setItem(TOKEN_KEY, token.access_token);
    return token;
  },
  logout: () => {
    localStorage.removeItem(TOKEN_KEY);
    sessionStorage.removeItem(TOKEN_KEY);
    sessionStorage.removeItem('maritimex_local_safety_token');
  },
};

export default authApi;
