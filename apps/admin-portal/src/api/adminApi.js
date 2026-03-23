const API_BASE_URL = import.meta.env.VITE_API_BASE || 'http://localhost:4000/api';
const TOKEN_KEY = 'hips_admin_token';
const USER_KEY = 'hips_admin_user';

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
    const raw = localStorage.getItem(USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

async function request(path, options = {}) {
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };

  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  const response = await fetch(`${API_BASE_URL}${path}`, { ...options, headers });
  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.message || 'Request failed');
  }

  return data;
}

async function login(emailOrUsername, password) {
  const result = await request('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ emailOrUsername, password }),
  });
  saveAuth(result);
  return result;
}

function me() { return request('/auth/me'); }
function getStats() { return request('/admin/stats'); }
function getSettings() { return request('/admin/settings'); }
function updateSettings(payload) { return request('/admin/settings', { method: 'PUT', body: JSON.stringify(payload) }); }
function getUsers() { return request('/admin/users'); }
function createUser(payload) { return request('/admin/users', { method: 'POST', body: JSON.stringify(payload) }); }
function updateUser(id, payload) { return request(`/admin/users/${id}`, { method: 'PUT', body: JSON.stringify(payload) }); }
function deleteUser(id) { return request(`/admin/users/${id}`, { method: 'DELETE' }); }
function getDepartments() { return request('/admin/departments'); }
function createDepartment(payload) { return request('/admin/departments', { method: 'POST', body: JSON.stringify(payload) }); }
function updateDepartment(id, payload) { return request(`/admin/departments/${id}`, { method: 'PUT', body: JSON.stringify(payload) }); }
function deleteDepartment(id) { return request(`/admin/departments/${id}`, { method: 'DELETE' }); }
function getDoctors() { return request('/admin/doctors'); }
function createDoctor(payload) { return request('/admin/doctors', { method: 'POST', body: JSON.stringify(payload) }); }
function updateDoctor(id, payload) { return request(`/admin/doctors/${id}`, { method: 'PUT', body: JSON.stringify(payload) }); }
function deleteDoctor(id) { return request(`/admin/doctors/${id}`, { method: 'DELETE' }); }
function getSchedules() { return request('/admin/schedules'); }
function createSchedule(payload) { return request('/admin/schedules', { method: 'POST', body: JSON.stringify(payload) }); }
function updateSchedule(id, payload) { return request(`/admin/schedules/${id}`, { method: 'PUT', body: JSON.stringify(payload) }); }
function deleteSchedule(id) { return request(`/admin/schedules/${id}`, { method: 'DELETE' }); }
function getNews() { return request('/admin/news'); }
function createNews(payload) { return request('/admin/news', { method: 'POST', body: JSON.stringify(payload) }); }
function updateNews(id, payload) { return request(`/admin/news/${id}`, { method: 'PUT', body: JSON.stringify(payload) }); }
function deleteNews(id) { return request(`/admin/news/${id}`, { method: 'DELETE' }); }

export const adminApi = {
  TOKEN_KEY,
  USER_KEY,
  login,
  me,
  getStats,
  getSettings,
  updateSettings,
  getUsers,
  createUser,
  updateUser,
  deleteUser,
  getDepartments,
  createDepartment,
  updateDepartment,
  deleteDepartment,
  getDoctors,
  createDoctor,
  updateDoctor,
  deleteDoctor,
  getSchedules,
  createSchedule,
  updateSchedule,
  deleteSchedule,
  getNews,
  createNews,
  updateNews,
  deleteNews,
  clearAuth,
  getSavedUser,
};
