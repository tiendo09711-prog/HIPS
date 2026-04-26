import React, { useEffect, useState } from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import { publicApi } from "./api/publicApi.js";
import Header from "./components/Header.jsx";
import Footer from "./components/Footer.jsx";
import HipsChatWidget from "./components/HipsChatWidget.jsx";
import HotlineWidget from "./components/HotlineWidget.jsx";

import Home from "./pages/Home.jsx";
import About from "./pages/About.jsx";
import NewsList from "./pages/news/NewsList.jsx";
import NewsDetail from "./pages/news/NewsDetail.jsx";
import DepartmentList from "./pages/departments/DepartmentList.jsx";
import DepartmentDetail from "./pages/departments/DepartmentDetail.jsx";
import DoctorList from "./pages/doctors/DoctorList.jsx";
import DoctorDetail from "./pages/doctors/DoctorDetail.jsx";
import ScheduleLookup from "./pages/schedule/ScheduleLookup.jsx";
import AppointmentSuccess from "./pages/appointment/AppointmentSuccess.jsx";
import Results from "./pages/Results.jsx";
import NotFound from "./pages/NotFound.jsx";
import PatientPortalRedirect from "./pages/PatientPortalRedirect.jsx";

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
  const [tenant, setTenant] = useState(() => normalizeTenantSettings());

  useEffect(() => {
    let active = true;

    (async () => {
      try {
        const result = await publicApi.getTenantSettings();
        if (!active) return;
        setTenant(normalizeTenantSettings(result.item));
      } catch {
        if (!active) return;
        setTenant(normalizeTenantSettings());
      }
    })();

    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="app-shell">
      <Header tenant={tenant} />

      <main className="app-main container">
        <Routes>
          <Route path="/" element={<Home tenant={tenant} />} />
          <Route path="/about" element={<About tenant={tenant} />} />
          <Route path="/login" element={<PatientPortalRedirect targetPath="/" />} />
          <Route path="/register" element={<PatientPortalRedirect targetPath="/" />} />
          <Route path="/forgot-password" element={<PatientPortalRedirect targetPath="/" />} />

          <Route path="/news" element={<NewsList />} />
          <Route path="/news/:slug" element={<NewsDetail />} />
          <Route path="/departments" element={<DepartmentList />} />
          <Route path="/departments/:id" element={<DepartmentDetail />} />
          <Route path="/doctors" element={<DoctorList />} />
          <Route path="/doctors/:id" element={<DoctorDetail />} />
          <Route path="/schedule" element={<ScheduleLookup />} />
          <Route path="/appointment" element={<PatientPortalRedirect />} />
          <Route path="/appointment/success/:bookingCode" element={<AppointmentSuccess />} />
          <Route path="/results" element={<Results />} />
          <Route path="/404" element={<NotFound />} />
          <Route path="*" element={<Navigate to="/404" replace />} />
        </Routes>
      </main>

      <Footer tenant={tenant} />
      <HotlineWidget tenant={tenant} />
      <HipsChatWidget />
    </div>
  );
}
