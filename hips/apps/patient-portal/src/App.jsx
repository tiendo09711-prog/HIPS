import React, { useEffect, useState } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { patientApi } from "./api/patientApi.js";
import Footer from "./components/Footer.jsx";
import Header from "./components/Header.jsx";
import HipsChatWidget from "./components/HipsChatWidget.jsx";
import ScrollToTop from "./components/ScrollToTop.jsx";
import { buildPatientAuthUrl } from "./auth/navigation.js";
import { clearStoredAccessToken, consumeAccessTokenFromHash } from "./auth/tokenStorage.js";
import { translateAuthMessage } from "./auth/messages.js";
import AppointmentsPage from "./pages/AppointmentsPage.jsx";
import DashboardPage from "./pages/DashboardPage.jsx";
import LabsPage from "./pages/LabsPage.jsx";
import NotificationsPage from "./pages/NotificationsPage.jsx";
import PaymentsPage from "./pages/PaymentsPage.jsx";
import PrescriptionsPage from "./pages/PrescriptionsPage.jsx";
import ProfilePage from "./pages/ProfilePage.jsx";
import RecordsPage from "./pages/RecordsPage.jsx";
import BookingPage from "./pages/BookingPage.jsx";
import BookingCheckoutPage from "./pages/BookingCheckoutPage.jsx";
import LoginPage from "./pages/auth/LoginPage.jsx";
import RegisterPage from "./pages/auth/RegisterPage.jsx";
import ForgotPasswordPage from "./pages/auth/ForgotPasswordPage.jsx";
import { normalizeNextPath } from "./auth/nextPath.js";

function toDateText(input) {
  if (!input) return "";
  const date = new Date(input);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleString("vi-VN");
}

function normalizeProfile(item) {
  return {
    ...(item || {}),
    identityDocument: item?.identityDocument || "",
    healthInsurance: {
      insuranceObject: item?.healthInsurance?.insuranceObject || "",
      cardNumber: item?.healthInsurance?.cardNumber || "",
      initialRegistrationPlace: item?.healthInsurance?.initialRegistrationPlace || "",
      benefitLevel: item?.healthInsurance?.benefitLevel || "",
      referralPaper: item?.healthInsurance?.referralPaper || "",
    },
    emergencyContact: {
      name: item?.emergencyContact?.name || "",
      phone: item?.emergencyContact?.phone || "",
      relation: item?.emergencyContact?.relation || "",
    },
    dobInput: item?.dob ? new Date(item.dob).toISOString().slice(0, 10) : "",
  };
}

function normalizeAppointments(items) {
  return (items || []).map((item) => ({
    ...item,
    createdAtText: toDateText(item.createdAt),
    dateText: item.schedule?.date || item.scheduleId?.date || item.date || "",
    department:
      item?.department && typeof item.department === "object"
        ? item.department
        : item?.departmentId && typeof item.departmentId === "object"
          ? item.departmentId
          : null,
    staff:
      item?.staff && typeof item.staff === "object"
        ? item.staff
        : item?.staffId && typeof item.staffId === "object"
          ? item.staffId
          : null,
    schedule:
      item?.schedule && typeof item.schedule === "object"
        ? item.schedule
        : item?.scheduleId && typeof item.scheduleId === "object"
          ? item.scheduleId
          : null,
    billing: item.billing
      ? {
          ...item.billing,
          paidAtText: toDateText(item.billing.paidAt),
          createdAtText: toDateText(item.billing.createdAt),
          updatedAtText: toDateText(item.billing.updatedAt),
          lastPaymentAtText: toDateText(item.billing.lastPaymentAt),
          refundedAtText: toDateText(item.billing.refundedAt),
        }
      : null,
    visitHistory: item.visitHistory
      ? {
          ...item.visitHistory,
          medicalRecord: item.visitHistory.medicalRecord
            ? {
                ...item.visitHistory.medicalRecord,
                updatedAtText: toDateText(item.visitHistory.medicalRecord.updatedAt),
              }
            : null,
          labs: (item.visitHistory.labs || []).map((lab) => ({
            ...lab,
            orderedAtText: toDateText(lab.orderedAt),
            finalizedAtText: toDateText(lab.finalizedAt),
            verifiedAtText: toDateText(lab.verifiedAt),
            resultAtText: toDateText(lab.resultAt),
          })),
          prescriptions: (item.visitHistory.prescriptions || []).map((prescription) => ({
            ...prescription,
            createdAtText: toDateText(prescription.createdAt),
            reviewedAtText: toDateText(prescription.reviewedAt),
            dispensedAtText: toDateText(prescription.dispensedAt),
            instructionConfirmedAtText: toDateText(prescription.instructionConfirmedAt),
          })),
        }
      : null,
  }));
}

function normalizeWaitStatuses(items) {
  return (items || []).map((item) => ({
    ...item,
    createdAtText: toDateText(item.createdAt),
    dateText: item.scheduleId?.date || item.schedule?.date || item.date || "",
  }));
}

function normalizeRecords(items) {
  return (items || []).map((item) => ({ ...item, updatedAtText: toDateText(item.updatedAt) }));
}

function normalizeLab(item) {
  return {
    ...(item || {}),
    orderedAtText: toDateText(item?.orderedAt),
    finalizedAtText: toDateText(item?.finalizedAt),
    verifiedAtText: toDateText(item?.verifiedAt),
    resultAtText: toDateText(item?.resultAt),
    timeline: (item?.timeline || []).map((step) => ({
      ...step,
      atText: toDateText(step.at),
    })),
  };
}

function normalizeLabs(items) {
  return (items || []).map(normalizeLab);
}

function normalizePrescriptions(items) {
  return (items || []).map((item) => ({
    ...item,
    createdAtText: toDateText(item.createdAt),
    reviewedAtText: toDateText(item.reviewedAt),
    dispensedAtText: toDateText(item.dispensedAt),
    instructionConfirmedAtText: toDateText(item.instructionConfirmedAt),
  }));
}

function normalizePayments(items) {
  return (items || []).map((item) => ({
    ...item,
    paidAtText: toDateText(item.paidAt),
    createdAtText: toDateText(item.createdAt),
    updatedAtText: toDateText(item.updatedAt),
    lastPaymentAtText: toDateText(item.lastPaymentAt),
    refundedAtText: toDateText(item.refundedAt),
    depositDue: Number(item.depositDue || 0),
    balanceDue: Number(item.balanceDue || 0),
    amountOutstanding: Number(item.amountOutstanding || 0),
    amountPaid: Number(item.amountPaid || 0),
    amountRefunded: Number(item.amountRefunded || 0),
  }));
}

function normalizeNotifications(items) {
  return (items || []).map((item) => ({
    ...item,
    createdAtText: toDateText(item.createdAt),
    scheduledForText: toDateText(item.scheduledFor),
    deliveredAtText: toDateText(item.deliveredAt),
    readAtText: toDateText(item.readAt),
    deliveries: (item.deliveries || []).map((delivery) => ({
      ...delivery,
      deliveredAtText: toDateText(delivery.deliveredAt),
    })),
  }));
}

function normalizeTenantSettings(item) {
  return {
    ...(item || {}),
    code: String(item?.code || "").trim(),
    name: String(item?.name || "").trim() || "Bệnh viện Đa khoa PTIT",
    address: String(item?.address || "").trim(),
    phone: String(item?.phone || "").trim(),
    isActive: item?.isActive !== false,
    appointmentCancelCutoffHours: Number(item?.appointmentCancelCutoffHours ?? 24),
  };
}

function shouldSurfaceAuthError(message) {
  const normalizedMessage = String(message || "").trim().toLowerCase();
  if (!normalizedMessage) return false;

  return ![
    "missing authentication token",
    "invalid or expired token",
    "request failed",
  ].includes(normalizedMessage);
}

export default function App() {
  const [user, setUser] = useState(null);
  const [booting, setBooting] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [authError, setAuthError] = useState("");
  const [data, setData] = useState({
    tenantSettings: normalizeTenantSettings(),
    profile: null,
    appointments: [],
    records: [],
    labs: [],
    prescriptions: [],
    payments: [],
    notifications: [],
    waitStatuses: [],
  });

  useEffect(() => {
    let active = true;

    async function runBootstrap() {
      try {
        consumeAccessTokenFromHash();
        const session = await patientApi.me();
        const currentUser = session?.user;

        if (!currentUser || currentUser.role !== "PATIENT") {
          throw new Error("Tài khoản này không dùng cho cổng bệnh nhân.");
        }

        if (!active) return;
        setUser(currentUser);
        setAuthError("");
        setData((prev) => ({ ...prev, tenantSettings: normalizeTenantSettings(session?.tenant) }));
        await loadPortalData();
      } catch (err) {
        clearStoredAccessToken();
        if (active) {
          setUser(null);
          setAuthError(shouldSurfaceAuthError(err?.message) ? translateAuthMessage(err.message, err.message) : "");
        }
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
      const [profileRes, appointmentsRes, recordsRes, labsRes, prescriptionsRes, paymentsRes, notificationsRes, waitStatusRes] = await Promise.all([
        patientApi.getProfile(),
        patientApi.getAppointments(),
        patientApi.getRecords(),
        patientApi.getLabs(),
        patientApi.getPrescriptions(),
        patientApi.getPayments(),
        patientApi.getNotifications(),
        patientApi.getWaitStatus(),
      ]);

      setData((prev) => ({
        ...prev,
        profile: normalizeProfile(profileRes.item),
        appointments: normalizeAppointments(appointmentsRes.items),
        records: normalizeRecords(recordsRes.items),
        labs: normalizeLabs(labsRes.items),
        prescriptions: normalizePrescriptions(prescriptionsRes.items),
        payments: normalizePayments(paymentsRes.items),
        notifications: normalizeNotifications(notificationsRes.items),
        waitStatuses: normalizeWaitStatuses(waitStatusRes.items),
      }));
    } catch (err) {
      setError(err.message || "Không tải được dữ liệu hồ sơ bệnh nhân");
    } finally {
      setLoading(false);
    }
  }

  async function handleLogout() {
    try {
      await patientApi.logout();
    } finally {
      clearStoredAccessToken();
      window.location.href = buildPatientAuthUrl("/");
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
      identityDocument: form.identityDocument,
      healthInsurance: form.healthInsurance || {},
      emergencyContact: form.emergencyContact || {},
    };

    const result = await patientApi.updateProfile(payload);
    setData((prev) => ({ ...prev, profile: normalizeProfile(result.item) }));
  }

  async function handleCreateAppointment(payload) {
    const result = await patientApi.createAppointment(payload);
    const [appointmentsRes, paymentsRes, notificationsRes, waitStatusRes] = await Promise.all([
      patientApi.getAppointments(),
      patientApi.getPayments(),
      patientApi.getNotifications(),
      patientApi.getWaitStatus(),
    ]);
    setData((prev) => ({
      ...prev,
      appointments: normalizeAppointments(appointmentsRes.items),
      payments: normalizePayments(paymentsRes.items),
      notifications: normalizeNotifications(notificationsRes.items),
      waitStatuses: normalizeWaitStatuses(waitStatusRes.items),
    }));
    return result;
  }

  async function handleRescheduleAppointment(appointmentId, payload) {
    const result = await patientApi.rescheduleAppointment(appointmentId, payload);
    const [appointmentsRes, paymentsRes, notificationsRes, waitStatusRes] = await Promise.all([
      patientApi.getAppointments(),
      patientApi.getPayments(),
      patientApi.getNotifications(),
      patientApi.getWaitStatus(),
    ]);
    setData((prev) => ({
      ...prev,
      appointments: normalizeAppointments(appointmentsRes.items),
      payments: normalizePayments(paymentsRes.items),
      notifications: normalizeNotifications(notificationsRes.items),
      waitStatuses: normalizeWaitStatuses(waitStatusRes.items),
    }));
    return result;
  }

  async function handleMarkNotificationRead(notificationId) {
    await patientApi.markNotificationRead(notificationId);
    setData((prev) => ({
      ...prev,
      notifications: prev.notifications.map((item) =>
        item._id === notificationId
          ? {
              ...item,
              isRead: true,
              readAt: new Date().toISOString(),
              readAtText: toDateText(new Date().toISOString()),
            }
          : item
      ),
    }));
  }

  async function handleMarkAllNotificationsRead() {
    await patientApi.markAllNotificationsRead();
    const now = new Date().toISOString();
    setData((prev) => ({
      ...prev,
      notifications: prev.notifications.map((item) =>
        item.isRead
          ? item
          : {
              ...item,
              isRead: true,
              readAt: now,
              readAtText: toDateText(now),
            }
      ),
    }));
  }

  const nextPath = normalizeNextPath(`${window.location.pathname}${window.location.search}`, "/");
  const authLoginPath = `/auth/login${nextPath && nextPath !== "/" ? `?next=${encodeURIComponent(nextPath)}` : ""}`;

  if (booting) {
    return (
      <>
        <ScrollToTop />
        <div className="loading-box">Đang tải cổng bệnh nhân...</div>
      </>
    );
  }

  if (!user) {
    return (
      <div className="app-shell auth-app-shell">
        <ScrollToTop />
        <main className="container main-space auth-main-space">
          <Routes>
            <Route path="/auth/login" element={<LoginPage />} />
            <Route path="/auth/register" element={<RegisterPage />} />
            <Route path="/auth/forgot-password" element={<ForgotPasswordPage />} />
            <Route path="*" element={<Navigate to={authLoginPath} replace />} />
          </Routes>
          {authError ? <div className="auth-inline-error">{authError}</div> : null}
        </main>
      </div>
    );
  }

  const unreadNotifications = (data.notifications || []).filter((item) => !item.isRead).length;

  return (
    <>
      <ScrollToTop />
      <div className="app-shell">
        <Header
          user={user}
          profile={data.profile}
          tenant={data.tenantSettings}
          onLogout={handleLogout}
          unreadNotifications={unreadNotifications}
        />
        <main className="container main-space">
          {loading ? <div className="loading-box">Đang tải dữ liệu hồ sơ bệnh nhân...</div> : null}
          {!loading && error ? <div className="error-box">{error}</div> : null}
          {!loading && !error ? (
            <Routes>
              <Route path="/" element={<DashboardPage data={data} />} />
              <Route path="/profile" element={<ProfilePage profile={data.profile} onSave={handleSaveProfile} />} />
              <Route
                path="/notifications"
                element={
                  <NotificationsPage
                    items={data.notifications}
                    onMarkRead={handleMarkNotificationRead}
                    onMarkAllRead={handleMarkAllNotificationsRead}
                  />
                }
              />
              <Route
                path="/appointments"
                element={
                  <AppointmentsPage
                    items={data.appointments}
                    waitStatuses={data.waitStatuses}
                  />
                }
              />
              <Route
                path="/booking"
                element={<BookingPage appointments={data.appointments} mode="booking" />}
              />
              <Route
                path="/reschedule"
                element={<BookingPage appointments={data.appointments} mode="reschedule" />}
              />
              <Route
                path="/booking/checkout"
                element={
                  <BookingCheckoutPage
                    tenant={data.tenantSettings}
                    onCreateAppointment={handleCreateAppointment}
                    onRescheduleAppointment={handleRescheduleAppointment}
                  />
                }
              />
              <Route path="/records" element={<RecordsPage items={data.records} />} />
              <Route path="/labs" element={<LabsPage items={data.labs} />} />
              <Route path="/prescriptions" element={<PrescriptionsPage items={data.prescriptions} />} />
              <Route path="/payments" element={<PaymentsPage items={data.payments} />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          ) : null}
        </main>
        <Footer tenant={data.tenantSettings} />
        <HipsChatWidget />
      </div>
    </>
  );
}
