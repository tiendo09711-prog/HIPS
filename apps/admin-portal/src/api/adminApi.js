import { getStoredAccessToken } from "../auth/tokenStorage.js";

const API_BASE_URL = import.meta.env.VITE_API_BASE || "http://localhost:4000/api";

function buildUrl(path, query = {}) {
  const url = new URL(`${API_BASE_URL}${path}`);
  Object.entries(query).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "") {
      url.searchParams.set(key, value);
    }
  });
  return url.toString();
}

async function request(path, options = {}, query = {}) {
  const accessToken = getStoredAccessToken();
  const response = await fetch(buildUrl(path, query), {
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      "x-auth-scope": "internal",
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      ...(options.headers || {}),
    },
    ...options,
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.message || "Request failed");
  }

  return data;
}

function me() {
  return request("/auth/me");
}

function logout() {
  return request("/auth/logout", {
    method: "POST",
  });
}

function getStats() {
  return request("/admin/stats");
}

function getAuditLogs(query = {}) {
  return request("/admin/audit-logs", {}, query);
}

function getPatientAuditView(query = {}) {
  return request("/admin/audit/patients", {}, query);
}

function getStaffAuditView(query = {}) {
  return request("/admin/audit/staff", {}, query);
}

function getSettings() {
  return request("/admin/settings");
}

function getDrugInventory(query = {}) {
  return request("/admin/drug-inventory", {}, query);
}

function getPharmacyRevenue(query = {}) {
  return request("/admin/pharmacy-revenue", {}, query);
}

function updateSettings(payload) {
  return request("/admin/settings", {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}

function getUsers() {
  return request("/admin/users");
}

function getUserDetail(id) {
  return request(`/admin/users/${id}`);
}

function createUser(payload) {
  return request("/admin/users", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

function updateUser(id, payload) {
  return request(`/admin/users/${id}`, {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}

function deleteUser(id, payload = {}) {
  return request(`/admin/users/${id}`, {
    method: "DELETE",
    body: JSON.stringify(payload),
  });
}

function getDepartments() {
  return request("/admin/departments");
}

function createDepartment(payload) {
  return request("/admin/departments", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

function updateDepartment(id, payload) {
  return request(`/admin/departments/${id}`, {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}

function deleteDepartment(id) {
  return request(`/admin/departments/${id}`, {
    method: "DELETE",
  });
}

function getDoctors(query = {}) {
  return request("/admin/doctors", {}, query);
}

function createDoctor(payload) {
  return request("/admin/doctors", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

function updateDoctor(id, payload) {
  return request(`/admin/doctors/${id}`, {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}

function deleteDoctor(id, payload = {}) {
  return request(`/admin/doctors/${id}`, {
    method: "DELETE",
    body: JSON.stringify(payload),
  });
}

function getSchedules() {
  return request("/admin/schedules");
}

function createSchedule(payload) {
  return request("/admin/schedules", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

function updateSchedule(id, payload) {
  return request(`/admin/schedules/${id}`, {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}

function deleteSchedule(id) {
  return request(`/admin/schedules/${id}`, {
    method: "DELETE",
  });
}

function getNews() {
  return request("/admin/news");
}

function createNews(payload) {
  return request("/admin/news", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

function updateNews(id, payload) {
  return request(`/admin/news/${id}`, {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}

function deleteNews(id) {
  return request(`/admin/news/${id}`, {
    method: "DELETE",
  });
}

export const adminApi = {
  me,
  logout,
  getStats,
  getAuditLogs,
  getPatientAuditView,
  getStaffAuditView,
  getSettings,
  getDrugInventory,
  getPharmacyRevenue,
  updateSettings,
  getUsers,
  getUserDetail,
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
};
