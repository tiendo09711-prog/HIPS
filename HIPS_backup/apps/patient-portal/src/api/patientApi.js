import { getStoredAccessToken } from "../auth/tokenStorage.js";

const API_BASE_URL = import.meta.env.VITE_API_BASE || "http://localhost:4000/api";
const TENANT_ID = import.meta.env.VITE_TENANT_ID || "";

function buildUrl(path, params = {}) {
  const url = new URL(`${API_BASE_URL}${path}`);
  if (TENANT_ID && !url.searchParams.get("tenantId")) {
    url.searchParams.set("tenantId", TENANT_ID);
  }
  Object.entries(params).forEach(([key, value]) => {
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
      "x-auth-scope": "patient",
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      ...(options.headers || {}),
    },
    ...options,
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.message || "Request failed");
  return data;
}

function me() {
  return request("/auth/me");
}

function logout() {
  return request("/auth/logout", { method: "POST" });
}

function getTenantSettings() {
  return request("/public/settings");
}

function getProfile() {
  return request("/patient/profile");
}

function updateProfile(payload) {
  return request("/patient/profile", {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}

function getAppointments() {
  return request("/patient/appointments");
}

function createAppointment(payload) {
  return request("/patient/appointments", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

function rescheduleAppointment(appointmentId, payload) {
  return request(`/patient/appointments/${appointmentId}/reschedule`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

function cancelAppointment(appointmentId) {
  return request(`/patient/appointments/${appointmentId}/cancel`, {
    method: "PATCH",
  });
}

function getWaitStatus() {
  return request("/patient/wait-status");
}

function getSchedules(query = {}) {
  return request("/public/schedules", {}, query);
}

function getDepartments(query = {}) {
  return request("/public/departments", {}, query);
}

function getDoctors(query = {}) {
  return request("/public/doctors", {}, query);
}

function getRecords() {
  return request("/patient/records");
}

function getLabs() {
  return request("/patient/labs");
}

function getPrescriptions() {
  return request("/patient/prescriptions");
}

function getPayments() {
  return request("/patient/payments");
}

function payPayment(paymentId) {
  return request(`/patient/payments/${paymentId}/pay`, {
    method: "POST",
  });
}

function getNotifications() {
  return request("/patient/notifications");
}

function markNotificationRead(notificationId) {
  return request(`/patient/notifications/${notificationId}/read`, {
    method: "PATCH",
  });
}

function markAllNotificationsRead() {
  return request("/patient/notifications/read-all", {
    method: "PATCH",
  });
}

export const patientApi = {
  me,
  logout,
  getTenantSettings,
  getProfile,
  updateProfile,
  getAppointments,
  createAppointment,
  rescheduleAppointment,
  cancelAppointment,
  getWaitStatus,
  getSchedules,
  getDepartments,
  getDoctors,
  getRecords,
  getLabs,
  getPrescriptions,
  getPayments,
  payPayment,
  getNotifications,
  markNotificationRead,
  markAllNotificationsRead,
};
