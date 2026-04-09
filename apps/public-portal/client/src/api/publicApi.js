const API_BASE_URL = import.meta.env.VITE_API_BASE || "http://localhost:4000/api";
const TENANT_ID = import.meta.env.VITE_TENANT_ID || "";

async function request(path, options = {}) {
    const url = new URL(`${API_BASE_URL}${path}`);

    if (TENANT_ID && !url.searchParams.get("tenantId")) {
        url.searchParams.set("tenantId", TENANT_ID);
    }

    const response = await fetch(url.toString(), {
        headers: {
            "Content-Type": "application/json",
        },
        ...options,
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
        throw new Error(data.message || "Request failed");
    }

    return data;
}

export function getNews(params = {}) {
    const searchParams = new URLSearchParams();

    Object.entries(params).forEach(([key, value]) => {
        if (value !== undefined && value !== null && value !== "") {
            searchParams.set(key, value);
        }
    });

    const queryString = searchParams.toString();
    return request(`/public/news${queryString ? `?${queryString}` : ""}`);
}

export function getTenantSettings() {
    return request("/public/settings");
}

export function getNewsBySlug(slug) {
    return request(`/public/news/${slug}`);
}

export function getDepartments() {
    return request("/public/departments");
}

export function getDepartmentById(id) {
    return request(`/public/departments/${id}`);
}

export function getDoctors(params = {}) {
    const searchParams = new URLSearchParams();

    Object.entries(params).forEach(([key, value]) => {
        if (value !== undefined && value !== null && value !== "") {
            searchParams.set(key, value);
        }
    });

    const queryString = searchParams.toString();
    return request(`/public/doctors${queryString ? `?${queryString}` : ""}`);
}

export function getDoctorById(id) {
    return request(`/public/doctors/${id}`);
}

export function getSchedules(params = {}) {
    const searchParams = new URLSearchParams();

    Object.entries(params).forEach(([key, value]) => {
        if (value !== undefined && value !== null && value !== "") {
            searchParams.set(key, value);
        }
    });

    const queryString = searchParams.toString();
    return request(`/public/schedules${queryString ? `?${queryString}` : ""}`);
}

export function createAppointment(payload) {
    return request("/public/appointments", {
        method: "POST",
        body: JSON.stringify(payload),
    });
}

export function getAppointmentByCode(bookingCode) {
    return request(`/public/appointments/${bookingCode}`);
}

export const publicApi = {
    getTenantSettings,
    listNews: getNews,
    getNewsBySlug,
    listDepartments: getDepartments,
    getDepartment: getDepartmentById,
    listDoctors: getDoctors,
    getDoctor: getDoctorById,
    listSchedules: getSchedules,
    createAppointment,
    getAppointmentByCode,
};
