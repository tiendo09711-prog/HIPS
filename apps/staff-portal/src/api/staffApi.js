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
  const response = await fetch(buildUrl(path, query), {
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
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

function uploadMedicalRecordAttachment(payload) {
  return request("/staff/medical-records/attachments", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

function createLab(payload) {
  return request("/staff/labs", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

function updateLab(id, payload) {
  return request(`/staff/labs/${id}`, {
    method: "PUT",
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

export const staffApi = {
  me,
  logout,
  getProfile,
  changePassword,
  getSchedules,
  getAppointments,
  getAppointmentContext,
  updateAppointmentStatus,
  upsertMedicalRecord,
  uploadMedicalRecordAttachment,
  createLab,
  updateLab,
  createPrescription,
  updatePrescription,
};
