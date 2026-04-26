import React, { useEffect, useState } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { adminApi } from "./api/adminApi.js";
import Header from "./components/Header.jsx";
import Footer from "./components/Footer.jsx";
import Reveal from "./components/Reveal.jsx";
import DashboardPage from "./pages/DashboardPage.jsx";
import DepartmentsPage from "./pages/DepartmentsPage.jsx";
import ScheduleChartPage from "./pages/ScheduleChartPage.jsx";
import SchedulesPage from "./pages/SchedulesPage.jsx";
import NewsPage from "./pages/NewsPage.jsx";
import SettingsPage from "./pages/SettingsPage.jsx";
import AuditPage from "./pages/AuditPage.jsx";
import InventoryPage from "./pages/InventoryPage.jsx";
import RevenuePage from "./pages/RevenuePage.jsx";
import AccountsLayout from "./pages/accounts/AccountsLayout.jsx";
import PatientAccountsPage from "./pages/accounts/PatientAccountsPage.jsx";
import StaffAccountsPage from "./pages/accounts/StaffAccountsPage.jsx";
import GovAccountsPage from "./pages/accounts/GovAccountsPage.jsx";
import { redirectToInternalSso, redirectToRolePortal, PORTAL_URLS } from "./auth/navigation.js";
import {
  clearStoredAccessToken,
  consumeAccessTokenFromHash,
  getStoredAccessToken,
  storeAccessToken,
} from "./auth/tokenStorage.js";

function toDateText(input) {
  if (!input) return "";
  const date = new Date(input);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleString("vi-VN");
}

function normalizeDoctor(item) {
  return {
    ...(item || {}),
    dobInput: item?.dob ? new Date(item.dob).toISOString().slice(0, 10) : "",
    specialtiesText: Array.isArray(item?.specialties) ? item.specialties.join(", ") : "",
  };
}

function normalizeNews(item) {
  return {
    ...(item || {}),
    tagsText: Array.isArray(item?.tags) ? item.tags.join(", ") : "",
    publishedAtInput: item?.publishedAt ? new Date(item.publishedAt).toISOString().slice(0, 10) : "",
  };
}

function normalizeSchedule(item) {
  const runtimeStatus = String(item?.runtimeStatus || item?.status || "").trim().toUpperCase() || "OPEN";
  const baseStatus = String(item?.baseStatus || item?.status || "").trim().toUpperCase() || "OPEN";

  return {
    ...(item || {}),
    baseStatus,
    status: runtimeStatus,
    runtimeStatus,
    appointments: Array.isArray(item?.appointments)
      ? item.appointments.map((appointment) => ({
          ...appointment,
          patientName: appointment?.patientId?.fullName || "",
          patientPhone: appointment?.patientId?.phone || "",
          patientCode: appointment?.patientId?.patientCode || "",
        }))
      : [],
    dateInput: item?.date ? String(item.date).slice(0, 10) : "",
    slotsText: Array.isArray(item?.slots)
      ? item.slots
          .map(
            (slot) =>
              `${slot.startTime || ""}-${slot.endTime || ""}|${slot.capacity || 0}|${slot.bookedCount || 0}`
          )
          .join("\n")
      : "",
  };
}

function normalizeDrugInventory(item) {
  return {
    ...(item || {}),
    createdAtText: toDateText(item?.createdAt),
    updatedAtText: toDateText(item?.updatedAt),
    manufactureDateText: item?.manufactureDate ? new Date(item.manufactureDate).toLocaleDateString("vi-VN") : "",
  };
}

export default function App() {
  const [user, setUser] = useState(null);
  const [booting, setBooting] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [data, setData] = useState({
    stats: null,
    settings: null,
    users: [],
    departments: [],
    doctors: [],
    inventory: [],
    schedules: [],
    news: [],
    audit: [],
  });

  useEffect(() => {
    let active = true;

    async function runBootstrap() {
      try {
        consumeAccessTokenFromHash();
        const session = await adminApi.me();
        const currentUser = session?.user;
        const sessionAccessToken = session?.accessToken || "";

        if (!currentUser) {
          redirectToInternalSso();
          return;
        }

        if (sessionAccessToken) {
          storeAccessToken(sessionAccessToken);
        }

        if (currentUser.role !== "ADMIN") {
          redirectToRolePortal(currentUser, sessionAccessToken || getStoredAccessToken());
          return;
        }

        if (!active) return;
        setUser(currentUser);
        await loadPortalData();
      } catch {
        clearStoredAccessToken();
        redirectToInternalSso();
      } finally {
        if (active) setBooting(false);
      }
    }

    runBootstrap();
    return () => {
      active = false;
    };
  }, []);

  async function loadPortalData() {
    setLoading(true);
    setError("");
    try {
      const [statsRes, settingsRes, usersRes, departmentsRes, doctorsRes, inventoryRes, schedulesRes, newsRes, auditRes] =
        await Promise.all([
          adminApi.getStats(),
          adminApi.getSettings(),
          adminApi.getUsers(),
          adminApi.getDepartments(),
          adminApi.getDoctors({ staffTypes: "DOCTOR,NURSE,CASHIER,PHARMACIST" }),
          adminApi.getDrugInventory(),
          adminApi.getSchedules(),
          adminApi.getNews(),
          adminApi.getAuditLogs({ limit: 50 }),
        ]);

      setData({
        stats: statsRes.item,
        settings: settingsRes.item,
        users: (usersRes.items || []).map((item) => ({
          ...item,
          createdAtText: toDateText(item.createdAt),
          lastLoginAtText: toDateText(item.lastLoginAt),
        })),
        departments: departmentsRes.items || [],
        doctors: (doctorsRes.items || []).map(normalizeDoctor),
        inventory: (inventoryRes.items || []).map(normalizeDrugInventory),
        schedules: (schedulesRes.items || []).map(normalizeSchedule),
        news: (newsRes.items || []).map(normalizeNews),
        audit: auditRes.items || [],
      });
    } catch (err) {
      setError(err.message || "Không tải được dữ liệu admin portal");
    } finally {
      setLoading(false);
    }
  }

  async function handleLogout() {
    try {
      await adminApi.logout();
    } finally {
      clearStoredAccessToken();
      window.location.href = `${PORTAL_URLS.SSO}/login?loggedOut=1`;
    }
  }

  async function refreshSection(section) {
    if (section === "users") {
      const res = await adminApi.getUsers();
      setData((prev) => ({
        ...prev,
        users: (res.items || []).map((item) => ({
          ...item,
          createdAtText: toDateText(item.createdAt),
          lastLoginAtText: toDateText(item.lastLoginAt),
        })),
      }));
      return;
    }

    if (section === "departments") {
      const res = await adminApi.getDepartments();
      setData((prev) => ({ ...prev, departments: res.items || [] }));
      return;
    }

    if (section === "doctors") {
      const res = await adminApi.getDoctors({ staffTypes: "DOCTOR,NURSE,CASHIER,PHARMACIST" });
      setData((prev) => ({ ...prev, doctors: (res.items || []).map(normalizeDoctor) }));
      return;
    }

    if (section === "schedules") {
      const res = await adminApi.getSchedules();
      setData((prev) => ({ ...prev, schedules: (res.items || []).map(normalizeSchedule) }));
      return;
    }

    if (section === "inventory") {
      const res = await adminApi.getDrugInventory();
      setData((prev) => ({ ...prev, inventory: (res.items || []).map(normalizeDrugInventory) }));
      return;
    }

    if (section === "news") {
      const res = await adminApi.getNews();
      setData((prev) => ({ ...prev, news: (res.items || []).map(normalizeNews) }));
      return;
    }

    if (section === "settings") {
      const res = await adminApi.getSettings();
      setData((prev) => ({ ...prev, settings: res.item }));
      return;
    }

    if (section === "stats") {
      const res = await adminApi.getStats();
      setData((prev) => ({ ...prev, stats: res.item }));
      return;
    }

    if (section === "audit") {
      const res = await adminApi.getAuditLogs({ limit: 50 });
      setData((prev) => ({ ...prev, audit: res.items || [] }));
    }
  }

  async function handleCreateUser(form) {
    await adminApi.createUser(form);
    await Promise.all([refreshSection("users"), refreshSection("stats")]);
  }

  async function handleUpdateUser(id, form) {
    await adminApi.updateUser(id, form);
    await Promise.all([refreshSection("users"), refreshSection("stats")]);
  }

  async function handleDeleteUser(id, adminPassword) {
    await adminApi.deleteUser(id, { adminPassword });
    await Promise.all([refreshSection("users"), refreshSection("stats")]);
  }

  async function handleCreateDepartment(form) {
    await adminApi.createDepartment(form);
    await Promise.all([refreshSection("departments"), refreshSection("stats")]);
  }

  async function handleUpdateDepartment(id, form) {
    await adminApi.updateDepartment(id, form);
    await Promise.all([refreshSection("departments"), refreshSection("stats")]);
  }

  async function handleDeleteDepartment(id) {
    await adminApi.deleteDepartment(id);
    await Promise.all([refreshSection("departments"), refreshSection("stats")]);
  }

  async function handleCreateDoctor(form) {
    const payload = {
      ...form,
      specialties: String(form.specialtiesText || "")
        .split(",")
        .map((v) => v.trim())
        .filter(Boolean),
      dob: form.dobInput || null,
    };
    delete payload.specialtiesText;
    delete payload.dobInput;

    const result = await adminApi.createDoctor(payload);
    await Promise.all([refreshSection("doctors"), refreshSection("stats")]);
    return result;
  }

  async function handleUpdateDoctor(id, form) {
    const payload = {
      ...form,
      specialties: String(form.specialtiesText || "")
        .split(",")
        .map((v) => v.trim())
        .filter(Boolean),
      dob: form.dobInput || null,
    };
    delete payload.specialtiesText;
    delete payload.dobInput;

    const result = await adminApi.updateDoctor(id, payload);
    await Promise.all([refreshSection("doctors"), refreshSection("stats")]);
    return result;
  }

  async function handleDeleteDoctor(id, adminPassword) {
    await adminApi.deleteDoctor(id, { adminPassword });
    await Promise.all([refreshSection("doctors"), refreshSection("stats")]);
  }

  async function handleCreateSchedule(form) {
    const payload = {
      ...form,
      date: form.dateInput,
      slots: String(form.slotsText || "")
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => {
          const [timePart, capacity = "0", bookedCount = "0"] = line.split("|");
          const [startTime = "", endTime = ""] = String(timePart || "").split("-");
          return {
            startTime: startTime.trim(),
            endTime: endTime.trim(),
            capacity: Number(capacity || 0),
            bookedCount: Number(bookedCount || 0),
          };
        }),
    };

    delete payload.dateInput;
    delete payload.slotsText;

    await adminApi.createSchedule(payload);
    await Promise.all([refreshSection("schedules"), refreshSection("stats")]);
  }

  async function handleUpdateSchedule(id, form) {
    const payload = {
      ...form,
      date: form.dateInput,
      slots: String(form.slotsText || "")
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => {
          const [timePart, capacity = "0", bookedCount = "0"] = line.split("|");
          const [startTime = "", endTime = ""] = String(timePart || "").split("-");
          return {
            startTime: startTime.trim(),
            endTime: endTime.trim(),
            capacity: Number(capacity || 0),
            bookedCount: Number(bookedCount || 0),
          };
        }),
    };

    delete payload.dateInput;
    delete payload.slotsText;

    await adminApi.updateSchedule(id, payload);
    await Promise.all([refreshSection("schedules"), refreshSection("stats")]);
  }

  async function handleDeleteSchedule(id) {
    await adminApi.deleteSchedule(id);
    await Promise.all([refreshSection("schedules"), refreshSection("stats")]);
  }

  async function handleCreateNews(form) {
    const payload = {
      ...form,
      tags: String(form.tagsText || "")
        .split(",")
        .map((v) => v.trim())
        .filter(Boolean),
      publishedAt: form.publishedAtInput || null,
    };
    delete payload.tagsText;
    delete payload.publishedAtInput;

    await adminApi.createNews(payload);
    await Promise.all([refreshSection("news"), refreshSection("stats")]);
  }

  async function handleUpdateNews(id, form) {
    const payload = {
      ...form,
      tags: String(form.tagsText || "")
        .split(",")
        .map((v) => v.trim())
        .filter(Boolean),
      publishedAt: form.publishedAtInput || null,
    };
    delete payload.tagsText;
    delete payload.publishedAtInput;

    await adminApi.updateNews(id, payload);
    await Promise.all([refreshSection("news"), refreshSection("stats")]);
  }

  async function handleDeleteNews(id) {
    await adminApi.deleteNews(id);
    await Promise.all([refreshSection("news"), refreshSection("stats")]);
  }

  async function handleSaveSettings(form) {
    await adminApi.updateSettings(form);
    await refreshSection("settings");
  }

  async function handleLoadPharmacyRevenue(filters = {}) {
    const result = await adminApi.getPharmacyRevenue(filters);
    return result.item;
  }

  if (booting) {
    return (
      <div className="center-shell app-shell">
        <Reveal className="card card-loading-state">
          <div className="loading-box">Loading Admin...</div>
        </Reveal>
      </div>
    );
  }

  if (!user) return null;

  return (
    <div className="app-shell">
      <Header user={user} onLogout={handleLogout} />
      <main className="app-main container admin-main">
        {loading ? (
          <Reveal className="page-feedback-shell">
            <div className="loading-box">Đang tải dữ liệu admin portal...</div>
          </Reveal>
        ) : null}

        {!loading && error ? (
          <Reveal className="page-feedback-shell">
            <div className="error-box">{error}</div>
          </Reveal>
        ) : null}

        {!loading && !error ? (
          <Routes>
            <Route path="/" element={<DashboardPage stats={data.stats} settings={data.settings} />} />
            <Route
              path="/accounts"
              element={
                <AccountsLayout />
              }
            >
              <Route index element={<Navigate to="patients" replace />} />
              <Route
                path="patients"
                element={
                  <PatientAccountsPage
                    items={data.users.filter((item) => item.role === "PATIENT")}
                    onUpdate={handleUpdateUser}
                    onDelete={handleDeleteUser}
                  />
                }
              />
              <Route
                path="staff"
                element={
                  <StaffAccountsPage
                    items={data.doctors}
                    departments={data.departments}
                    onCreate={handleCreateDoctor}
                    onUpdate={handleUpdateDoctor}
                    onDelete={handleDeleteDoctor}
                  />
                }
              />
              <Route
                path="gov"
                element={
                  <GovAccountsPage
                    items={data.users.filter((item) => item.role === "GOV")}
                    onCreate={handleCreateUser}
                    onUpdate={handleUpdateUser}
                    onDelete={handleDeleteUser}
                  />
                }
              />
            </Route>
            <Route path="/users" element={<Navigate to="/accounts/patients" replace />} />
            <Route path="/doctors" element={<Navigate to="/accounts/staff" replace />} />
            <Route
              path="/departments"
              element={
                <DepartmentsPage
                  items={data.departments}
                  stats={data.stats}
                  onCreate={handleCreateDepartment}
                  onUpdate={handleUpdateDepartment}
                  onDelete={handleDeleteDepartment}
                />
              }
            />
            <Route
              path="/schedules/chart"
              element={
                <ScheduleChartPage
                  items={data.schedules}
                  doctors={data.doctors.filter((item) => item.staffType === "DOCTOR")}
                  departments={data.departments}
                />
              }
            />
            <Route
              path="/schedules"
              element={
                <SchedulesPage
                  items={data.schedules}
                  doctors={data.doctors.filter((item) => item.staffType === "DOCTOR")}
                  departments={data.departments}
                  stats={data.stats}
                  onCreate={handleCreateSchedule}
                  onUpdate={handleUpdateSchedule}
                  onDelete={handleDeleteSchedule}
                />
              }
            />
            <Route
              path="/inventory"
              element={<InventoryPage items={data.inventory} />}
            />
            <Route
              path="/revenue"
              element={<RevenuePage onLoad={handleLoadPharmacyRevenue} />}
            />
            <Route
              path="/news"
              element={
                <NewsPage
                  items={data.news}
                  stats={data.stats}
                  onCreate={handleCreateNews}
                  onUpdate={handleUpdateNews}
                  onDelete={handleDeleteNews}
                />
              }
            />
            <Route path="/audit" element={<AuditPage items={data.audit} />} />
            <Route
              path="/settings"
              element={<SettingsPage settings={data.settings} stats={data.stats} onSave={handleSaveSettings} />}
            />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        ) : null}
      </main>
      <Footer />
    </div>
  );
}
