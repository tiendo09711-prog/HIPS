import React, { useEffect, useState } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { staffApi } from "./api/staffApi.js";
import Header from "./components/Header.jsx";
import Footer from "./components/Footer.jsx";
import Reveal from "./components/Reveal.jsx";
import ScrollToTop from "./components/ScrollToTop.jsx";
import DashboardPage from "./pages/DashboardPage.jsx";
import ProfilePage from "./pages/ProfilePage.jsx";
import SchedulePage from "./pages/SchedulePage.jsx";
import AppointmentsPage from "./pages/AppointmentsPage.jsx";
import RecordsPage from "./pages/RecordsPage.jsx";
import LabsPage from "./pages/LabsPage.jsx";
import PrescriptionsPage from "./pages/PrescriptionsPage.jsx";
import InventoryPage from "./pages/InventoryPage.jsx";
import RevenuePage from "./pages/RevenuePage.jsx";
import PaymentsPage from "./pages/PaymentsPage.jsx";
import { redirectToInternalSso, redirectToRolePortal, PORTAL_URLS } from "./auth/navigation.js";
import {
  clearStoredAccessToken,
  consumeAccessTokenFromHash,
  getStoredAccessToken,
  storeAccessToken,
} from "./auth/tokenStorage.js";
import { getStaffCapabilities } from "./utils/staffAccess.js";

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

function normalizeLab(item) {
  const timeline = (item?.timeline || []).map((step) => ({
    ...step,
    atText: toDateText(step.at),
  }));

  return {
    ...(item || {}),
    orderedAtText: toDateText(item?.orderedAt),
    collectedAtText: toDateText(item?.collectedAt),
    processingAtText: toDateText(item?.processingAt),
    resultEnteredAtText: toDateText(item?.resultEnteredAt),
    finalizedAtText: toDateText(item?.finalizedAt),
    verifiedAtText: toDateText(item?.verifiedAt),
    resultAtText: toDateText(item?.resultAt),
    sortAtText: toDateText(item?.sortAt),
    timeline,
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
    createdAtText: toDateText(item.createdAt),
    updatedAtText: toDateText(item.updatedAt),
    lastPaymentAtText: toDateText(item.lastPaymentAt),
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
        }
      : null,
    labs: (payload.labs || []).map(normalizeLab),
    prescriptions: normalizePrescriptions(payload.prescriptions || []),
  };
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

function normalizeDrugInventory(items) {
  return (items || []).map((item) => ({
    ...item,
    createdAtText: toDateText(item.createdAt),
    updatedAtText: toDateText(item.updatedAt),
    manufactureDateText: item?.manufactureDate ? new Date(item.manufactureDate).toLocaleDateString("vi-VN") : "",
  }));
}

export default function App() {
  const [user, setUser] = useState(null);
  const [booting, setBooting] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [data, setData] = useState({
    tenantSettings: normalizeTenantSettings(),
    profile: null,
    schedules: [],
    appointments: [],
    labWorklist: [],
    prescriptionWorklist: [],
    drugInventory: [],
    paymentWorklist: [],
  });
  const [contexts, setContexts] = useState({});
  const profileCaps = getStaffCapabilities(data.profile);

  useEffect(() => {
    let active = true;

    async function runBootstrap() {
      try {
        consumeAccessTokenFromHash();
        const session = await staffApi.me();
        const currentUser = session?.user;
        const sessionAccessToken = session?.accessToken || "";

        if (!currentUser) {
          redirectToInternalSso();
          return;
        }

        if (sessionAccessToken) {
          storeAccessToken(sessionAccessToken);
        }

        if (currentUser.role !== "STAFF") {
          redirectToRolePortal(currentUser, sessionAccessToken || getStoredAccessToken());
          return;
        }

        if (!active) return;
        setUser(currentUser);
        setData((prev) => ({ ...prev, tenantSettings: normalizeTenantSettings(session?.tenant) }));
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
      const profileRes = await staffApi.getProfile();
      const profile = normalizeProfile(profileRes.item);
      const caps = getStaffCapabilities(profile);

      const shouldLoadDrugInventory = caps.canManageDrugInventory || caps.canAccessPrescriptions;

      const [schedulesRes, appointmentsRes, labWorklistRes, prescriptionWorklistRes, drugInventoryRes, paymentWorklistRes] =
        await Promise.all([
          caps.canViewAssignedAppointments ? staffApi.getSchedules() : Promise.resolve({ items: [] }),
          caps.canViewAssignedAppointments ? staffApi.getAppointments() : Promise.resolve({ items: [] }),
          caps.canManageLabs ? staffApi.getLabWorklist() : Promise.resolve({ items: [] }),
          caps.canAccessPrescriptions ? staffApi.getPrescriptionWorklist() : Promise.resolve({ items: [] }),
          shouldLoadDrugInventory ? staffApi.getDrugInventory() : Promise.resolve({ items: [] }),
          caps.canManagePayments ? staffApi.getPaymentWorklist() : Promise.resolve({ items: [] }),
        ]);

      setData((prev) => ({
        ...prev,
        profile,
        schedules: normalizeSchedules(schedulesRes.items),
        appointments: normalizeAppointments(appointmentsRes.items),
        labWorklist: normalizeLabs(labWorklistRes.items),
        prescriptionWorklist: normalizePrescriptions(prescriptionWorklistRes.items),
        drugInventory: normalizeDrugInventory(drugInventoryRes.items),
        paymentWorklist: normalizePayments(paymentWorklistRes.items),
      }));
    } catch (err) {
      setError(err.message || "Không tải được dữ liệu làm việc");
    } finally {
      setLoading(false);
    }
  }

  async function handleLogout() {
    try {
      await staffApi.logout();
    } finally {
      clearStoredAccessToken();
      window.location.href = `${PORTAL_URLS.SSO}/login?loggedOut=1`;
    }
  }

  async function ensureContext(appointmentId, force = false) {
    if (!appointmentId) return null;
    if (!profileCaps.canViewAssignedAppointments) return null;
    if (!force && contexts[appointmentId]) return contexts[appointmentId];
    const result = await staffApi.getAppointmentContext(appointmentId);
    const normalized = normalizeContext(result);
    setContexts((prev) => ({ ...prev, [appointmentId]: normalized }));
    return normalized;
  }

  async function refreshLabWorklist() {
    const res = await staffApi.getLabWorklist();
    setData((prev) => ({ ...prev, labWorklist: normalizeLabs(res.items) }));
  }

  async function refreshPrescriptionWorklist() {
    const res = await staffApi.getPrescriptionWorklist();
    setData((prev) => ({ ...prev, prescriptionWorklist: normalizePrescriptions(res.items) }));
  }

  async function refreshDrugInventory() {
    const res = await staffApi.getDrugInventory();
    setData((prev) => ({ ...prev, drugInventory: normalizeDrugInventory(res.items) }));
  }

  async function refreshPaymentWorklist() {
    const res = await staffApi.getPaymentWorklist();
    setData((prev) => ({ ...prev, paymentWorklist: normalizePayments(res.items) }));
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

  async function handleLabAction(action, payload) {
    let result;

    if (action === "order") result = await staffApi.createLabOrder(payload);
    if (action === "collect") result = await staffApi.collectLab(payload.id, payload);
    if (action === "start-processing") result = await staffApi.startLabProcessing(payload.id, payload);
    if (action === "enter-results") result = await staffApi.saveLabResults(payload.id, payload);
    if (action === "finalize") result = await staffApi.finalizeLab(payload.id, payload);
    if (action === "verify") result = await staffApi.verifyLab(payload.id, payload);
    if (action === "cancel") result = await staffApi.cancelLab(payload.id, payload);

    if (!result) {
      throw new Error("Unsupported lab action");
    }

    if (payload.appointmentId) {
      await ensureContext(payload.appointmentId, true);
    }
    await refreshLabWorklist().catch(() => null);
    return normalizeLab(result.item);
  }

  async function handleSavePrescription(payload) {
    if (payload.id) {
      await staffApi.updatePrescription(payload.id, payload);
    } else {
      await staffApi.createPrescription(payload);
    }

    if (payload.appointmentId) {
      await ensureContext(payload.appointmentId, true);
    }
    await refreshPrescriptionWorklist().catch(() => null);
  }

  async function handleApprovePrescription(payload) {
    await staffApi.approvePrescription(payload.id, {
      reviewNote: payload.reviewNote || "",
      counselingNote: payload.counselingNote || "",
    });

    await refreshPrescriptionWorklist().catch(() => null);
  }

  async function handleSendPrescriptionToPharmacy(payload) {
    await staffApi.sendPrescriptionToPharmacy(payload.id);
    if (payload.appointmentId) {
      await ensureContext(payload.appointmentId, true);
    }
    await refreshPrescriptionWorklist().catch(() => null);
  }

  async function handleCancelPrescription(payload) {
    await staffApi.cancelPrescription(payload.id);
    if (payload.appointmentId) {
      await ensureContext(payload.appointmentId, true);
    }
    await refreshPrescriptionWorklist().catch(() => null);
  }

  async function handleDispensePrescription(payload) {
    await staffApi.dispensePrescription(payload.id, {
      medications: payload.medications || [],
      instructionNote: payload.instructionNote || "",
      instructionConfirmed: payload.instructionConfirmed,
      counselingNote: payload.counselingNote || "",
    });

    await Promise.all([
      refreshPrescriptionWorklist().catch(() => null),
      refreshDrugInventory().catch(() => null),
    ]);
  }

  async function handleMarkPrescriptionNotPurchased(payload) {
    await staffApi.markPrescriptionNotPurchased(payload.id, { reason: payload.reason || "" });
    await refreshPrescriptionWorklist().catch(() => null);
  }

  async function handleVoidPrescription(payload) {
    await staffApi.voidPrescription(payload.id, { reason: payload.reason || "" });
    await refreshPrescriptionWorklist().catch(() => null);
  }

  async function handleCreateDrugInventory(payload) {
    await staffApi.createDrugInventoryItem(payload);
    await refreshDrugInventory();
  }

  async function handleUpdateDrugInventory(id, payload) {
    await staffApi.updateDrugInventoryItem(id, payload);
    await refreshDrugInventory();
  }

  async function handleDeleteDrugInventory(id) {
    await staffApi.deleteDrugInventoryItem(id);
    await refreshDrugInventory();
  }

  async function handleLoadPharmacyRevenue(filters = {}) {
    const result = await staffApi.getPharmacyRevenue(filters);
    return result.item;
  }

  async function handleCollectPayment(payload) {
    const result = await staffApi.collectPayment(payload.id, payload);
    await refreshPaymentWorklist();
    return result.item;
  }

  async function handleChangePassword(payload) {
    return staffApi.changePassword(payload);
  }

  if (booting) {
    return (
      <div className="center-shell app-shell">
        <Reveal className="card card-loading-state">
          <div className="loading-box">Đang kiểm tra phiên đăng nhập...</div>
        </Reveal>
      </div>
    );
  }

  if (!user) return null;

  return (
    <div className="app-shell">
      <ScrollToTop />
      <Header user={user} profile={data.profile} tenant={data.tenantSettings} onLogout={handleLogout} />
      <main className="app-main container staff-main">
        {loading ? (
          <Reveal className="page-feedback-shell">
            <div className="loading-box">Đang tải dữ liệu vận hành...</div>
          </Reveal>
        ) : null}
        {!loading && error ? (
          <Reveal className="page-feedback-shell">
            <div className="error-box">{error}</div>
          </Reveal>
        ) : null}
        {!loading && !error ? (
          <Routes>
            <Route path="/" element={<DashboardPage data={data} />} />
            <Route
              path="/profile"
              element={<ProfilePage profile={data.profile} onChangePassword={handleChangePassword} />}
            />
            <Route path="/schedules" element={<SchedulePage items={data.schedules} appointments={data.appointments} />} />
            <Route
              path="/appointments"
              element={
                <AppointmentsPage
                  items={data.appointments}
                  profile={data.profile}
                  contexts={contexts}
                  onOpenContext={ensureContext}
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
                  worklist={data.labWorklist}
                  profile={data.profile}
                  onOpenContext={ensureContext}
                  onAction={handleLabAction}
                />
              }
            />
            <Route
              path="/prescriptions"
              element={
                <PrescriptionsPage
                  appointments={data.appointments}
                  contexts={contexts}
                  worklist={data.prescriptionWorklist}
                  inventoryItems={data.drugInventory}
                  profile={data.profile}
                  onOpenContext={ensureContext}
                  onSave={handleSavePrescription}
                  onSendToPharmacy={handleSendPrescriptionToPharmacy}
                  onCancelPrescription={handleCancelPrescription}
                  onApprove={handleApprovePrescription}
                  onDispense={handleDispensePrescription}
                  onMarkNotPurchased={handleMarkPrescriptionNotPurchased}
                  onVoidPrescription={handleVoidPrescription}
                />
              }
            />
            <Route
              path="/inventory"
              element={
                <InventoryPage
                  items={data.drugInventory}
                  profile={data.profile}
                  onCreate={handleCreateDrugInventory}
                  onUpdate={handleUpdateDrugInventory}
                  onDelete={handleDeleteDrugInventory}
                />
              }
            />
            <Route
              path="/revenue"
              element={<RevenuePage profile={data.profile} onLoad={handleLoadPharmacyRevenue} />}
            />
            <Route
              path="/payments"
              element={
                <PaymentsPage
                  items={data.paymentWorklist}
                  profile={data.profile}
                  onCollect={handleCollectPayment}
                />
              }
            />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        ) : null}
      </main>
      <Footer profile={data.profile} tenant={data.tenantSettings} />
    </div>
  );
}
