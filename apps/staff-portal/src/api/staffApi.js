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

function getTenantSettings() {
  return request("/public/settings");
}

function getProfile() {
  return request("/staff/profile");
}

function changePassword(payload) {
  return request("/staff/change-password", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

function getSchedules() {
  return request("/staff/schedules");
}

function getAppointments() {
  return request("/staff/appointments");
}

function getLabWorklist() {
  return request("/staff/labs/worklist");
}

function getPrescriptionWorklist() {
  return request("/staff/prescriptions/worklist");
}

function getPaymentWorklist() {
  return request("/staff/payments/worklist");
}

function getAppointmentContext(appointmentId) {
  return request(`/staff/appointments/${appointmentId}/context`);
}

function updateAppointmentStatus(id, status) {
  return request(`/staff/appointments/${id}/status`, {
    method: "PATCH",
    body: JSON.stringify({ status }),
  });
}

function upsertMedicalRecord(payload) {
  return request("/staff/medical-records/upsert", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

function createLabOrder(payload) {
  return request("/staff/labs/orders", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

function collectLab(id, payload = {}) {
  return request(`/staff/labs/${id}/collect`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

function startLabProcessing(id, payload = {}) {
  return request(`/staff/labs/${id}/start-processing`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

function saveLabResults(id, payload) {
  return request(`/staff/labs/${id}/results`, {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}

function finalizeLab(id, payload = {}) {
  return request(`/staff/labs/${id}/finalize`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

function verifyLab(id, payload = {}) {
  return request(`/staff/labs/${id}/verify`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

function cancelLab(id, payload = {}) {
  return request(`/staff/labs/${id}/cancel`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

function createPrescription(payload) {
  return request("/staff/prescriptions", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

function updatePrescription(id, payload) {
  return request(`/staff/prescriptions/${id}`, {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}

function sendPrescriptionToPharmacy(id) {
  return request(`/staff/prescriptions/${id}/send-to-pharmacy`, {
    method: "POST",
  });
}

function cancelPrescription(id) {
  return request(`/staff/prescriptions/${id}/cancel`, {
    method: "POST",
  });
}

function approvePrescription(id, payload = {}) {
  return request(`/staff/prescriptions/${id}/approve`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

function dispensePrescription(id, payload = {}) {
  return request(`/staff/prescriptions/${id}/dispense`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

function markPrescriptionNotPurchased(id, payload = {}) {
  return request(`/staff/prescriptions/${id}/not-purchased`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

function voidPrescription(id, payload = {}) {
  return request(`/staff/prescriptions/${id}/void`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

function getDrugInventory(query = {}) {
  return request("/staff/drug-inventory", {}, query);
}

function createDrugInventoryItem(payload) {
  return request("/staff/drug-inventory", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

function updateDrugInventoryItem(id, payload) {
  return request(`/staff/drug-inventory/${id}`, {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}

function deleteDrugInventoryItem(id) {
  return request(`/staff/drug-inventory/${id}`, {
    method: "DELETE",
  });
}

function getPharmacyRevenue(query = {}) {
  return request("/staff/pharmacy-revenue", {}, query);
}

function collectPayment(id, payload = {}) {
  return request(`/staff/payments/${id}/collect`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export const staffApi = {
  me,
  logout,
  getTenantSettings,
  getProfile,
  changePassword,
  getSchedules,
  getAppointments,
  getLabWorklist,
  getPrescriptionWorklist,
  getPaymentWorklist,
  getAppointmentContext,
  updateAppointmentStatus,
  upsertMedicalRecord,
  createLabOrder,
  collectLab,
  startLabProcessing,
  saveLabResults,
  finalizeLab,
  verifyLab,
  cancelLab,
  createPrescription,
  updatePrescription,
  sendPrescriptionToPharmacy,
  cancelPrescription,
  approvePrescription,
  dispensePrescription,
  markPrescriptionNotPurchased,
  voidPrescription,
  getDrugInventory,
  createDrugInventoryItem,
  updateDrugInventoryItem,
  deleteDrugInventoryItem,
  getPharmacyRevenue,
  collectPayment,
};
