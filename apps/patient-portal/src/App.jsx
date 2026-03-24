import React, { useEffect, useMemo, useState } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { patientApi } from "./api/patientApi.js";
import Header from "./components/Header.jsx";
import Footer from "./components/Footer.jsx";
import DashboardPage from "./pages/DashboardPage.jsx";
import ProfilePage from "./pages/ProfilePage.jsx";
import AppointmentsPage from "./pages/AppointmentsPage.jsx";
import RecordsPage from "./pages/RecordsPage.jsx";
import LabsPage from "./pages/LabsPage.jsx";
import PrescriptionsPage from "./pages/PrescriptionsPage.jsx";
import PaymentsPage from "./pages/PaymentsPage.jsx";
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
    dobInput: item?.dob ? new Date(item.dob).toISOString().slice(0, 10) : "",
  };
}

function normalizeAppointments(items) {
  return (items || []).map((item) => ({
    ...item,
    createdAtText: toDateText(item.createdAt),
    dateText: item.schedule?.date || item.date || "",
  }));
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
    records: [],
    labs: [],
    prescriptions: [],
    payments: [],
  });

  useEffect(() => {
    bootstrap();
  }, []);

  async function bootstrap() {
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
  }

  async function loadPortalData() {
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
        records: normalizeRecords(recordsRes.items),
        labs: normalizeLabs(labsRes.items),
        prescriptions: normalizePrescriptions(prescriptionsRes.items),
        payments: normalizePayments(paymentsRes.items),
      });
    } catch (err) {
      setError(err.message || "Không tải được dữ liệu patient portal");
    } finally {
      setLoading(false);
    }
  }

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
  }

  async function handlePay(paymentId) {
    await patientApi.payPayment(paymentId);
    const paymentsRes = await patientApi.getPayments();
    setData((prev) => ({ ...prev, payments: normalizePayments(paymentsRes.items) }));
  }

  const shell = useMemo(() => {
    if (!user) return null;

    return (
      <div className="app-shell">
        <Header user={user} onLogout={handleLogout} />
        <main className="container main-space">
          {loading ? <div className="loading-box">Đang tải dữ liệu patient portal...</div> : null}
          {!loading && error ? <div className="error-box">{error}</div> : null}
          {!loading && !error ? (
            <Routes>
              <Route path="/" element={<DashboardPage data={data} />} />
              <Route path="/profile" element={<ProfilePage profile={data.profile} onSave={handleSaveProfile} />} />
              <Route path="/appointments" element={<AppointmentsPage items={data.appointments} />} />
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
    );
  }, [user, loading, error, data]);

  if (booting) return <div className="loading-box">Đang kiểm tra phiên đăng nhập SSO...</div>;
  return shell;
}