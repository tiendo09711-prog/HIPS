import React from "react";
import { Link } from "react-router-dom";

const LINKS = [
  { to: "/records", label: "Bệnh án" },
  { to: "/labs", label: "Xét nghiệm" },
  { to: "/prescriptions", label: "Đơn thuốc" },
];

export default function AppointmentLinks({ appointmentId, currentPath = "" }) {
  if (!appointmentId) return null;

  return (
    <div className="row auto-fit compact-actions">
      {LINKS.map((item) => (
        <Link
          key={item.to}
          className={`btn${currentPath === item.to ? " primary" : ""}`}
          to={`${item.to}?appointmentId=${appointmentId}`}
        >
          {item.label}
        </Link>
      ))}
    </div>
  );
}
