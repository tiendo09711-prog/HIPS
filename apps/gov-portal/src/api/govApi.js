const API_BASE_URL = import.meta.env.VITE_API_BASE || 'http://localhost:4000/api';
const TENANT_ID = import.meta.env.VITE_TENANT_ID || '';
const TOKEN_KEY = 'hips_gov_token';
const USER_KEY = 'hips_gov_user';

function buildUrl(path, params = {}) {
  const url = new URL(`${API_BASE_URL}${path}`);
  if (TENANT_ID && !url.searchParams.get('tenantId')) {
    url.searchParams.set('tenantId', TENANT_ID);
  }
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      url.searchParams.set(key, value);
    }
  });
  return url.toString();
}

function getToken() {
  return localStorage.getItem(TOKEN_KEY) || '';
}

function saveAuth(payload) {
  if (payload?.accessToken) localStorage.setItem(TOKEN_KEY, payload.accessToken);
  if (payload?.user) localStorage.setItem(USER_KEY, JSON.stringify(payload.user));
}

function clearAuth() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
}

function getSavedUser() {
  try {
    return JSON.parse(localStorage.getItem(USER_KEY) || 'null');
  } catch {
    return null;
  }
}

async function request(path, options = {}, query = {}) {
  const token = getToken();
  const response = await fetch(buildUrl(path, query), {
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {}),
    },
    ...options,
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.message || 'Request failed');
  return data;
}

async function login(emailOrUsername, password) {
  const payload = await request('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ emailOrUsername, password }),
  });
  saveAuth(payload);
  return payload;
}

function me() {
  return request('/auth/me');
}

function getDashboard() {
  return request('/gov/dashboard');
}

function getReports(params = {}) {
  return request('/gov/reports', {}, params);
}

function getEpidemicSignals(params = {}) {
  return request('/gov/epidemic-signals', {}, params);
}

function getExportSummary(params = {}) {
  return request('/gov/export-summary', {}, params);
}

function getAuditLogs(params = {}) {
  return request('/gov/audit-logs', {}, params);
}

export const govApi = {
  TOKEN_KEY,
  USER_KEY,
  login,
  me,
  getDashboard,
  getReports,
  getEpidemicSignals,
  getExportSummary,
  getAuditLogs,
  clearAuth,
  getSavedUser,
};
