import React, { useEffect, useState } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { govApi } from "./api/govApi.js";
import Header from "./components/Header.jsx";
import Footer from "./components/Footer.jsx";
import Reveal from "./components/Reveal.jsx";
import DashboardPage from "./pages/DashboardPage.jsx";
import ReportsPage from "./pages/ReportsPage.jsx";
import EpidemicPage from "./pages/EpidemicPage.jsx";
import ExportsPage from "./pages/ExportsPage.jsx";
import AuditPage from "./pages/AuditPage.jsx";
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

function toDateOnly(input) {
  if (!input) return "";
  const date = new Date(input);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("vi-VN");
}

function normalizeReport(item) {
  return {
    ...(item || {}),
    status: String(item?.status || "FINAL").trim().toUpperCase() || "FINAL",
    generatedAtText: toDateText(item?.generatedAt),
    periodText: item?.period ? `${toDateOnly(item.period.from)} -> ${toDateOnly(item.period.to)}` : "-",
  };
}

function normalizeSignal(item) {
  return {
    ...(item || {}),
    dateText: toDateOnly(item?.date),
    alertLevel: String(item?.alertLevel || "").trim().toUpperCase(),
  };
}

function normalizeAudit(item) {
  return {
    ...(item || {}),
    createdAtText: toDateText(item?.createdAt),
  };
}

function normalizeSync(item) {
  return {
    ...(item || {}),
    dataset: String(item?.dataset || "").trim().toLowerCase(),
    status: String(item?.status || "").trim().toUpperCase(),
    direction: String(item?.direction || "").trim().toUpperCase(),
    createdAtText: toDateText(item?.createdAt),
    startedAtText: toDateText(item?.startedAt),
    finishedAtText: toDateText(item?.finishedAt),
  };
}

function normalizeExportItem(item) {
  return {
    ...(item || {}),
    status: String(item?.status || "READY").trim().toUpperCase() || "READY",
    lastSentAtText: toDateText(item?.lastSentAt),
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

export default function App() {
  const [user, setUser] = useState(null);
  const [booting, setBooting] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [data, setData] = useState({
    tenantSettings: normalizeTenantSettings(),
    dashboard: null,
    reports: [],
    reportSummary: null,
    epidemicSignals: [],
    epidemicSummary: null,
    exportSummary: null,
    audit: { auditLogs: [], syncLogs: [], syncSummary: null },
  });

  useEffect(() => {
    let active = true;

    async function runBootstrap() {
      try {
        consumeAccessTokenFromHash();
        const session = await govApi.me();
        const currentUser = session?.user;
        const sessionAccessToken = session?.accessToken || "";

        if (!currentUser) {
          redirectToInternalSso();
          return;
        }

        if (sessionAccessToken) {
          storeAccessToken(sessionAccessToken);
        }

        if (currentUser.role !== "GOV") {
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

  async function refreshDashboard() {
    const dashboardRes = await govApi.getDashboard();
    setData((prev) => ({
      ...prev,
      dashboard: {
        ...(dashboardRes.item || {}),
        latestReports: (dashboardRes.item?.latestReports || []).map(normalizeReport),
        latestSignals: (dashboardRes.item?.latestSignals || []).map(normalizeSignal),
        latestSyncLogs: (dashboardRes.item?.latestSyncLogs || []).map(normalizeSync),
      },
    }));
  }

  async function refreshReports(filters = {}) {
    const reportsRes = await govApi.getReports(filters);
    setData((prev) => ({
      ...prev,
      reports: (reportsRes.items || []).map(normalizeReport),
      reportSummary: reportsRes.summary || {},
    }));
  }

  async function refreshEpidemic(filters = {}) {
    const epidemicRes = await govApi.getEpidemicSignals(filters);
    setData((prev) => ({
      ...prev,
      epidemicSignals: (epidemicRes.items || []).map(normalizeSignal),
      epidemicSummary: epidemicRes.summary || {},
    }));
  }

  async function refreshExportSummary() {
    const exportRes = await govApi.getExportSummary();
    setData((prev) => ({
      ...prev,
      exportSummary: {
        ...(exportRes.item || { totals: {}, exports: [], externalMappings: [] }),
        exports: (exportRes.item?.exports || []).map(normalizeExportItem),
      },
    }));
  }

  async function refreshAudit(filters = { limit: 20 }) {
    const auditRes = await govApi.getAuditLogs(filters);
    setData((prev) => ({
      ...prev,
      audit: {
        auditLogs: (auditRes.item?.auditLogs || []).map(normalizeAudit),
        syncLogs: (auditRes.item?.syncLogs || []).map(normalizeSync),
        syncSummary: auditRes.item?.syncSummary || null,
      },
    }));
  }

  async function loadPortalData() {
    setLoading(true);
    setError("");
    try {
      await Promise.all([
        refreshDashboard(),
        refreshReports(),
        refreshEpidemic(),
        refreshExportSummary(),
        refreshAudit({ limit: 20 }),
      ]);
    } catch (err) {
      setError(err.message || "Không tải được dữ liệu gov portal");
    } finally {
      setLoading(false);
    }
  }

  async function handleLogout() {
    try {
      await govApi.logout();
    } finally {
      clearStoredAccessToken();
      window.location.href = `${PORTAL_URLS.SSO}/login?loggedOut=1`;
    }
  }

  async function handleFilterReports(filters) {
    await refreshReports(filters);
  }

  async function handleGenerateReport(form, filters = {}) {
    const result = await govApi.generateReport(form);
    await Promise.all([refreshReports(filters), refreshDashboard()]);
    return result.item;
  }

  async function handleFilterEpidemic(filters) {
    await refreshEpidemic(filters);
  }

  async function handleSendExport(dataset) {
    const result = await govApi.sendExportDataset(dataset);
    await Promise.all([refreshExportSummary(), refreshAudit({ limit: 20 }), refreshDashboard()]);
    return result.item;
  }

  async function handleFilterAudit(filters) {
    await refreshAudit(filters);
  }

  async function handleRetrySync(id, filters = { limit: 20 }) {
    const result = await govApi.retrySyncLog(id);
    await Promise.all([refreshAudit(filters), refreshExportSummary(), refreshDashboard()]);
    return result.item;
  }

  if (booting) {
    return (
      <div className="center-shell app-shell">
        <Reveal className="card card-loading-state">
          <div className="loading-box">Loading GOV...</div>
        </Reveal>
      </div>
    );
  }

  if (!user) return null;

  return (
    <div className="app-shell">
      <Header user={user} tenant={data.tenantSettings} onLogout={handleLogout} />
      <main className="app-main container admin-main">
        {loading ? (
          <Reveal className="page-feedback-shell">
            <div className="loading-box">Đang tải dữ liệu gov portal...</div>
          </Reveal>
        ) : null}

        {!loading && error ? (
          <Reveal className="page-feedback-shell">
            <div className="error-box">{error}</div>
          </Reveal>
        ) : null}

        {!loading && !error ? (
          <Routes>
            <Route path="/" element={<DashboardPage data={data.dashboard} />} />
            <Route
              path="/reports"
              element={
                <ReportsPage
                  items={data.reports}
                  summary={data.reportSummary}
                  onFilter={handleFilterReports}
                  onGenerate={handleGenerateReport}
                />
              }
            />
            <Route
              path="/epidemic"
              element={
                <EpidemicPage
                  items={data.epidemicSignals}
                  summary={data.epidemicSummary}
                  onFilter={handleFilterEpidemic}
                />
              }
            />
            <Route path="/exports" element={<ExportsPage data={data.exportSummary} onSend={handleSendExport} />} />
            <Route
              path="/audit"
              element={<AuditPage data={data.audit} onFilterSync={handleFilterAudit} onRetrySync={handleRetrySync} />}
            />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        ) : null}
      </main>
      <Footer tenant={data.tenantSettings} />
    </div>
  );
}
