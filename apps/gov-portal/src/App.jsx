import React, { useEffect, useMemo, useState } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { govApi } from "./api/govApi.js";
import Header from "./components/Header.jsx";
import Footer from "./components/Footer.jsx";
import DashboardPage from "./pages/DashboardPage.jsx";
import ReportsPage from "./pages/ReportsPage.jsx";
import EpidemicPage from "./pages/EpidemicPage.jsx";
import ExportsPage from "./pages/ExportsPage.jsx";
import AuditPage from "./pages/AuditPage.jsx";
import { redirectToPublicLogin, redirectToRolePortal } from "./auth/navigation.js";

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
    generatedAtText: toDateText(item?.generatedAt),
    periodText: item?.period
      ? `${toDateOnly(item.period.from)} → ${toDateOnly(item.period.to)}`
      : "-",
  };
}

function normalizeSignal(item) {
  return {
    ...(item || {}),
    dateText: toDateOnly(item?.date),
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
    createdAtText: toDateText(item?.createdAt),
  };
}

export default function App() {
  const [user, setUser] = useState(null);
  const [booting, setBooting] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [data, setData] = useState({
    dashboard: null,
    reports: [],
    reportSummary: null,
    epidemicSignals: [],
    epidemicSummary: null,
    exportSummary: null,
    audit: { auditLogs: [], syncLogs: [] },
  });

  useEffect(() => {
    bootstrap();
  }, []);

  async function bootstrap() {
    try {
      const session = await govApi.me();
      const currentUser = session?.user;

      if (!currentUser) {
        redirectToPublicLogin();
        return;
      }

      if (currentUser.role !== "GOV") {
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
      const [dashboardRes, reportsRes, epidemicRes, exportRes, auditRes] = await Promise.all([
        govApi.getDashboard(),
        govApi.getReports(),
        govApi.getEpidemicSignals(),
        govApi.getExportSummary(),
        govApi.getAuditLogs({ limit: 20 }),
      ]);

      setData({
        dashboard: {
          ...(dashboardRes.item || {}),
          latestReports: (dashboardRes.item?.latestReports || []).map(normalizeReport),
          latestSignals: (dashboardRes.item?.latestSignals || []).map(normalizeSignal),
          latestSyncLogs: (dashboardRes.item?.latestSyncLogs || []).map(normalizeSync),
        },
        reports: (reportsRes.items || []).map(normalizeReport),
        reportSummary: reportsRes.summary || {},
        epidemicSignals: (epidemicRes.items || []).map(normalizeSignal),
        epidemicSummary: epidemicRes.summary || {},
        exportSummary: exportRes.item || { exports: [], totals: {}, externalMappings: [] },
        audit: {
          auditLogs: (auditRes.item?.auditLogs || []).map(normalizeAudit),
          syncLogs: (auditRes.item?.syncLogs || []).map(normalizeSync),
        },
      });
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
      window.location.href = "http://localhost:5173";
    }
  }

  async function handleFilterReports(filters) {
    const res = await govApi.getReports(filters);
    setData((prev) => ({
      ...prev,
      reports: (res.items || []).map(normalizeReport),
      reportSummary: res.summary || {},
    }));
  }

  async function handleFilterEpidemic(filters) {
    const res = await govApi.getEpidemicSignals(filters);
    setData((prev) => ({
      ...prev,
      epidemicSignals: (res.items || []).map(normalizeSignal),
      epidemicSummary: res.summary || {},
    }));
  }

  const shell = useMemo(() => {
    if (!user) return null;
    return (
      <div className="app-shell">
        <Header user={user} onLogout={handleLogout} />
        <main className="container main-space">
          {loading ? <div className="loading-box">Đang tải dữ liệu gov portal...</div> : null}
          {!loading && error ? <div className="error-box">{error}</div> : null}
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
              <Route path="/exports" element={<ExportsPage data={data.exportSummary} />} />
              <Route path="/audit" element={<AuditPage data={data.audit} />} />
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