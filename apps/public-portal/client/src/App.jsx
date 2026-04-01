import React from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import Header from "./components/Header.jsx";
import Footer from "./components/Footer.jsx";
import HotlineWidget from "./components/HotlineWidget.jsx";

import Home from "./pages/Home.jsx";
import About from "./pages/About.jsx";
import Login from "./pages/Login.jsx";
import Register from "./pages/Register.jsx";
import NewsList from "./pages/news/NewsList.jsx";
import NewsDetail from "./pages/news/NewsDetail.jsx";
import DepartmentList from "./pages/departments/DepartmentList.jsx";
import DepartmentDetail from "./pages/departments/DepartmentDetail.jsx";
import DoctorList from "./pages/doctors/DoctorList.jsx";
import DoctorDetail from "./pages/doctors/DoctorDetail.jsx";
import ScheduleLookup from "./pages/schedule/ScheduleLookup.jsx";
import AppointmentForm from "./pages/appointment/AppointmentForm.jsx";
import AppointmentSuccess from "./pages/appointment/AppointmentSuccess.jsx";
import Results from "./pages/Results.jsx";
import NotFound from "./pages/NotFound.jsx";

export default function App() {
  return (
    <div className="app-shell">
      <Header />

      <main className="app-main container">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/about" element={<About />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />

          <Route path="/news" element={<NewsList />} />
          <Route path="/news/:slug" element={<NewsDetail />} />
          <Route path="/departments" element={<DepartmentList />} />
          <Route path="/departments/:id" element={<DepartmentDetail />} />
          <Route path="/doctors" element={<DoctorList />} />
          <Route path="/doctors/:id" element={<DoctorDetail />} />
          <Route path="/schedule" element={<ScheduleLookup />} />
          <Route path="/appointment" element={<AppointmentForm />} />
          <Route path="/appointment/success/:bookingCode" element={<AppointmentSuccess />} />
          <Route path="/results" element={<Results />} />
          <Route path="/404" element={<NotFound />} />
          <Route path="*" element={<Navigate to="/404" replace />} />
        </Routes>
      </main>

      <Footer />
      <HotlineWidget />
    </div>
  );
}
