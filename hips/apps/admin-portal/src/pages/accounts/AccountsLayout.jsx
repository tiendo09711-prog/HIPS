import React from "react";
import { NavLink, Outlet } from "react-router-dom";

const ACCOUNT_ROUTES = [
  { to: "/accounts/patients", label: "Bệnh nhân" },
  { to: "/accounts/staff", label: "Nhân sự" },
  { to: "/accounts/gov", label: "GOV" },
];

export default function AccountsLayout() {
  return (
    <div className="stack-lg">
      <div className="account-section-nav" role="tablist" aria-label="Điều hướng nhóm tài khoản">
        {ACCOUNT_ROUTES.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            className={({ isActive }) => `account-section-link${isActive ? " active" : ""}`}
          >
            {item.label}
          </NavLink>
        ))}
      </div>

      <Outlet />
    </div>
  );
}
