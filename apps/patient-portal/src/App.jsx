import React, { useCallback, useEffect, useState } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { patientApi } from "./api/patientApi.js";
import Footer from "./components/Footer.jsx";
import Header from "./components/Header.jsx";
import ScrollToTop from "./components/ScrollToTop.jsx";
import { redirectToPublicLogin, redirectToRolePortal } from "./auth/navigation.js";
import AppointmentsPage from "./pages/AppointmentsPage.jsx";
import BookingCheckoutPage from "./pages/BookingCheckoutPage.jsx";
import BookingPage from "./pages/BookingPage.jsx";
import DashboardPage from "./pages/DashboardPage.jsx";
import LabsPage from "./pages/LabsPage.jsx";
import PaymentsPage from "./pages/PaymentsPage.jsx";
import PrescriptionsPage from "./pages/PrescriptionsPage.jsx";
import ProfilePage from "./pages/ProfilePage.jsx";
import RecordsPage from "./pages/RecordsPage.jsx";

function toDateText(input) {
  if (!input) return "";
  const date = new Date(input);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleString("vi-VN");
}

function parseDateOnly(input) {
  if (!input) return null;
  const [year, month, day] = String(input).split("-").map(Number);
  if (!year || !month || !day) return null;
  return new Date(year, month - 1, day);
}

function normalizeProfile(item) {
  return {
    ...(item || {}),
    dobInput: item?.dob ? new Date(item.dob).toISOString().slice(0, 10) : "",
  };
}

function normalizeAppointments(items) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  return (items || []).map((item) => {
    const dateRaw = item.schedule?.date || item.date || "";
    const dateObj = parseDateOnly(dateRaw);
    const normalizedStatus = String(item.status || "").toUpperCase();
    const timelineGroup =
      ["DONE", "CHECKED_IN", "CANCELLED", "NO_SHOW"].includes(normalizedStatus) || (dateObj && dateObj < today)
        ? "completed"
        : "upcoming";

    return {
      ...item,
      createdAtText: toDateText(item.createdAt),
      dateRaw,
      dateText: dateObj ? dateObj.toLocaleDateString("vi-VN") : dateRaw,
      timelineGroup,
    };
  });
}

function normalizeRecords(items) {
  return (items || []).map((item) => ({ ...item, updatedAtText: toDateText(item.updatedAt) }));
}

function normalizeLabs(items) {
  return (items || []).map((item) => ({ ...item, resultAtText: toDateText(item.resultAt) }));
}

function normalizePrescriptions(items) {
  return (items || []).map((item) => ({ ...item, createdAtText: toDateText(item.createdAt) }));
}

function normalizePayments(items) {
  return (items || []).map((item) => ({
    ...item,
    paidAtText: toDateText(item.paidAt),
    createdAtText: toDateText(item.createdAt),
  }));
}

export default function App() {
  const [user, setUser] = useState(null);
  const [booting, setBooting] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [data, setData] = useState({
    profile: null,
    appointments: [],
    appointmentPolicy: null,
    records: [],
    labs: [],
    prescriptions: [],
    payments: [],
  });

  const loadPortalData = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const [profileRes, appointmentsRes, recordsRes, labsRes, prescriptionsRes, paymentsRes] = await Promise.all([
        patientApi.getProfile(),
        patientApi.getAppointments(),
        patientApi.getRecords(),
        patientApi.getLabs(),
        patientApi.getPrescriptions(),
        patientApi.getPayments(),
      ]);

      setData({
        profile: normalizeProfile(profileRes.item),
        appointments: normalizeAppointments(appointmentsRes.items),
        appointmentPolicy: appointmentsRes.policy || null,
        records: normalizeRecords(recordsRes.items),
        labs: normalizeLabs(labsRes.items),
        prescriptions: normalizePrescriptions(prescriptionsRes.items),
        payments: normalizePayments(paymentsRes.items),
      });
    } catch (err) {
      setError(err.message || "Khong tai duoc du lieu patient portal");
    } finally {
      setLoading(false);
    }
  }, []);

  const bootstrap = useCallback(async () => {
    try {
      const session = await patientApi.me();
      const currentUser = session?.user;

      if (!currentUser) {
        redirectToPublicLogin();
        return;
      }

      if (currentUser.role !== "PATIENT") {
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
  }, [loadPortalData]);

  useEffect(() => {
    void (async () => {
      await bootstrap();
    })();
  }, [bootstrap]);

  async function handleLogout() {
    try {
      await patientApi.logout();
    } finally {
      window.location.href = "http://localhost:5173";
    }
  }

  async function handleSaveProfile(form) {
    const payload = {
      fullName: form.fullName,
      gender: form.gender,
      dob: form.dobInput || null,
      phone: form.phone,
      email: form.email,
      address: form.address,
      identityNo: form.identityNo,
      emergencyContact: form.emergencyContact || {},
    };

    const result = await patientApi.updateProfile(payload);
    setData((prev) => ({ ...prev, profile: normalizeProfile(result.item) }));
    setUser((prev) =>
      prev
        ? {
            ...prev,
            username: String(payload.phone || prev.username).replace(/\D/g, "") || prev.username,
          }
        : prev
    );
  }

  async function handlePay(paymentId) {
    await patientApi.payPayment(paymentId);
    const paymentsRes = await patientApi.getPayments();
    setData((prev) => ({ ...prev, payments: normalizePayments(paymentsRes.items) }));
  }

  async function handleCreateAppointment(payload) {
    const result = await patientApi.createAppointment(payload);
    await loadPortalData();
    return result;
  }

  async function handleCancelAppointment(appointmentId, payload = {}) {
    const result = await patientApi.cancelAppointment(appointmentId, payload);
    await loadPortalData();
    return result;
  }

  async function handleRescheduleAppointment(appointmentId, payload) {
    const result = await patientApi.rescheduleAppointment(appointmentId, payload);
    await loadPortalData();
    return result;
  }

  async function handleConfirmNoShow(appointmentId) {
    const result = await patientApi.confirmAppointmentNoShow(appointmentId);
    await loadPortalData();
    return result;
  }

  if (booting) {
    return (
      <>
        <ScrollToTop />
        <div className="loading-box">Dang kiem tra phien dang nhap SSO...</div>
      </>
    );
  }

  return (
    <>
      <ScrollToTop />
      {user ? (
        <div className="app-shell">
          <Header user={user} displayName={data.profile?.fullName} onLogout={handleLogout} />
          <main className="container main-space">
            {loading ? <div className="loading-box">Dang tai du lieu patient portal...</div> : null}
            {!loading && error ? <div className="error-box">{error}</div> : null}
            {!loading && !error ? (
              <Routes>
                <Route path="/" element={<DashboardPage data={data} />} />
                <Route path="/booking" element={<BookingPage />} />
                <Route
                  path="/booking/checkout"
                  element={
                    <BookingCheckoutPage
                      onCreateAppointment={handleCreateAppointment}
                      onRescheduleAppointment={handleRescheduleAppointment}
                    />
                  }
                />
                <Route path="/profile" element={<ProfilePage profile={data.profile} onSave={handleSaveProfile} />} />
                <Route
                  path="/appointments"
                  element={
                    <AppointmentsPage
                      items={data.appointments}
                      policy={data.appointmentPolicy}
                      onCancelAppointment={handleCancelAppointment}
                      onConfirmNoShow={handleConfirmNoShow}
                    />
                  }
                />
                <Route path="/records" element={<RecordsPage items={data.records} />} />
                <Route path="/labs" element={<LabsPage items={data.labs} />} />
                <Route path="/prescriptions" element={<PrescriptionsPage items={data.prescriptions} />} />
                <Route path="/payments" element={<PaymentsPage items={data.payments} onPay={handlePay} />} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            ) : null}
          </main>
          <Footer />
        </div>
      ) : null}
    </>
  );
}
