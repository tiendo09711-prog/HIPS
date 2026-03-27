import React, { useEffect, useMemo, useState } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { staffApi } from "./api/staffApi.js";
import Header from "./components/Header.jsx";
import Footer from "./components/Footer.jsx";
import DashboardPage from "./pages/DashboardPage.jsx";
import ProfilePage from "./pages/ProfilePage.jsx";
import SchedulePage from "./pages/SchedulePage.jsx";
import AppointmentsPage from "./pages/AppointmentsPage.jsx";
import RecordsPage from "./pages/RecordsPage.jsx";
import LabsPage from "./pages/LabsPage.jsx";
import PrescriptionsPage from "./pages/PrescriptionsPage.jsx";
import { redirectToPublicLogin, redirectToRolePortal } from "./auth/navigation.js";

function toDateText(input) {
  if (!input) return "";
  const date = new Date(input);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleString("vi-VN");
}

function normalizeProfile(item) {
  return {
    ...(item || {}),
    dobText: item?.dob ? new Date(item.dob).toLocaleDateString("vi-VN") : "-",
  };
}

function normalizeSchedules(items) {
  return (items || []).map((item) => ({
    ...item,
    slotsSummary: (item.slots || [])
      .map((slot) => `${slot.startTime}-${slot.endTime} (${slot.bookedCount || 0}/${slot.capacity || 0})`)
      .join(", "),
  }));
}

function normalizeAppointments(items) {
  return (items || []).map((item) => ({
    ...item,
    createdAtText: toDateText(item.createdAt),
    dateText: item.schedule?.date || item.scheduleId?.date || item.date || "-",
    patientName: item.patient?.fullName || item.patientId?.fullName || "-",
  }));
}

function normalizeContext(payload) {
  if (!payload) return null;
  return {
    ...payload,
    medicalRecord: payload.medicalRecord
      ? {
          ...payload.medicalRecord,
          updatedAtText: toDateText(payload.medicalRecord.updatedAt),
          dobInput: payload.medicalRecord.dob
            ? new Date(payload.medicalRecord.dob).toISOString().slice(0, 10)
            : "",
        }
      : null,
    labs: (payload.labs || []).map((item) => ({
      ...item,
      resultAtText: toDateText(item.resultAt),
    })),
    prescriptions: (payload.prescriptions || []).map((item) => ({
      ...item,
      createdAtText: toDateText(item.createdAt),
    })),
  };
}

export default function App() {
  const [user, setUser] = useState(null);
  const [booting, setBooting] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [data, setData] = useState({ profile: null, schedules: [], appointments: [] });
  const [contexts, setContexts] = useState({});

  useEffect(() => {
    bootstrap();
  }, []);

  async function bootstrap() {
    try {
      const session = await staffApi.me();
      const currentUser = session?.user;

      if (!currentUser) {
        redirectToPublicLogin();
        return;
      }

      if (currentUser.role !== "STAFF") {
        redirectToRolePortal(currentUser);
        return;
      }

      setUser(currentUser);
      await loadPortalData();
    } catch {
      redirectToPublicLogin();
    } finally {
      setBooting(false);
    }
  }

  async function loadPortalData() {
    setLoading(true);
    setError("");
    try {
      const [profileRes, schedulesRes, appointmentsRes] = await Promise.all([
        staffApi.getProfile(),
        staffApi.getSchedules(),
        staffApi.getAppointments(),
      ]);

      setData({
        profile: normalizeProfile(profileRes.item),
        schedules: normalizeSchedules(schedulesRes.items),
        appointments: normalizeAppointments(appointmentsRes.items),
      });
    } catch (err) {
      setError(err.message || "Không tải được dữ liệu staff portal");
    } finally {
      setLoading(false);
    }
  }

  async function handleLogout() {
    try {
      await staffApi.logout();
    } finally {
      window.location.href = "http://localhost:5173";
    }
  }

  async function ensureContext(appointmentId, force = false) {
    if (!appointmentId) return null;
    if (!force && contexts[appointmentId]) return contexts[appointmentId];
    const result = await staffApi.getAppointmentContext(appointmentId);
    const normalized = normalizeContext(result);
    setContexts((prev) => ({ ...prev, [appointmentId]: normalized }));
    return normalized;
  }

  async function handleUpdateAppointmentStatus(id, status) {
    await staffApi.updateAppointmentStatus(id, status);
    await loadPortalData();
    await ensureContext(id, true).catch(() => null);
  }

  async function handleSaveMedicalRecord(payload) {
    await staffApi.upsertMedicalRecord(payload);
    await ensureContext(payload.appointmentId, true);
  }

  async function handleSaveLab(payload) {
    if (payload.id) {
      await staffApi.updateLab(payload.id, payload);
    } else {
      await staffApi.createLab(payload);
    }
    await ensureContext(payload.appointmentId, true);
  }

  async function handleSavePrescription(payload) {
    if (payload.id) {
      await staffApi.updatePrescription(payload.id, payload);
    } else {
      await staffApi.createPrescription(payload);
    }
    await ensureContext(payload.appointmentId, true);
  }

  async function handleChangePassword(payload) {
    return staffApi.changePassword(payload);
  }

  const shell = useMemo(() => {
    if (!user) return null;
    return (
      <div className="app-shell">
        <Header user={user} profile={data.profile} onLogout={handleLogout} />
        <main className="container main-space">
          {loading ? <div className="loading-box">Đang tải dữ liệu staff portal...</div> : null}
          {!loading && error ? <div className="error-box">{error}</div> : null}
          {!loading && !error ? (
            <Routes>
              <Route path="/" element={<DashboardPage data={data} />} />
              <Route
                path="/profile"
                element={<ProfilePage profile={data.profile} onChangePassword={handleChangePassword} />}
              />
              <Route path="/schedules" element={<SchedulePage items={data.schedules} />} />
              <Route
                path="/appointments"
                element={
                  <AppointmentsPage
                    items={data.appointments}
                    profile={data.profile}
                    onUpdateStatus={handleUpdateAppointmentStatus}
                  />
                }
              />
              <Route
                path="/records"
                element={
                  <RecordsPage
                    appointments={data.appointments}
                    contexts={contexts}
                    profile={data.profile}
                    onOpenContext={ensureContext}
                    onSave={handleSaveMedicalRecord}
                  />
                }
              />
              <Route
                path="/labs"
                element={
                  <LabsPage
                    appointments={data.appointments}
                    contexts={contexts}
                    profile={data.profile}
                    onOpenContext={ensureContext}
                    onSave={handleSaveLab}
                  />
                }
              />
              <Route
                path="/prescriptions"
                element={
                  <PrescriptionsPage
                    appointments={data.appointments}
                    contexts={contexts}
                    profile={data.profile}
                    onOpenContext={ensureContext}
                    onSave={handleSavePrescription}
                  />
                }
              />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          ) : null}
        </main>
        <Footer />
      </div>
    );
  }, [user, loading, error, data, contexts]);

  if (booting) return <div className="loading-box">Đang kiểm tra phiên đăng nhập SSO...</div>;
  return shell;
}
