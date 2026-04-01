import React, { useEffect, useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";

const HOTLINE_NUMBER = import.meta.env.VITE_HOTLINE || "0971.129.58";
const HOSPITAL_NAME = import.meta.env.VITE_HOSPITAL_NAME || "HIPS Hospital";
const HOSPITAL_SUBTITLE = import.meta.env.VITE_HOSPITAL_SUBTITLE || "Benh vien so vi suc khoe cong dong";
const HOSPITAL_MOTTO = import.meta.env.VITE_HOSPITAL_MOTTO || "Vi suc khoe nhan dan";

const navItems = [
  { to: "/", label: "Trang chu" },
  { to: "/about", label: "Gioi thieu" },
  { to: "/departments", label: "Tra cuu khoa nganh" },
  { to: "/doctors", label: "Doi ngu bac si" },
  { to: "/appointment", label: "Dat lich kham" },
  { to: "/news", label: "Tin tuc" },
  { to: "/schedule", label: "Tra cuu lich kham" },
];

function SearchIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="public-search-icon">
      <path
        d="M10.5 4a6.5 6.5 0 1 1 0 13 6.5 6.5 0 0 1 0-13Zm0 2a4.5 4.5 0 1 0 0 9 4.5 4.5 0 0 0 0-9Zm8.91 12.5-3.04-3.04 1.41-1.41 3.04 3.04-1.41 1.41Z"
        fill="currentColor"
      />
    </svg>
  );
}

function BrandMark() {
  return (
    <div className="brand-mark" aria-hidden="true">
      <span className="brand-mark-ring" />
      <span className="brand-mark-cross" />
      <span className="brand-mark-dot" />
    </div>
  );
}

export default function Header() {
  const navigate = useNavigate();
  const location = useLocation();
  const [keyword, setKeyword] = useState("");

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    setKeyword(params.get("q") || "");
  }, [location.search]);

  function handleSearchSubmit(event) {
    event.preventDefault();
    const normalizedKeyword = keyword.trim();

    if (!normalizedKeyword) {
      navigate("/news");
      return;
    }

    navigate(`/news?q=${encodeURIComponent(normalizedKeyword)}`);
  }

  return (
    <header className="public-header">
      <div className="public-topbar">
        <div className="container public-topbar-inner">
          <div className="public-topbar-text"><h2>Nhom 02 - HIPS</h2></div>

          <div className="public-topbar-actions">
            <a className="public-pill-btn" href={`tel:${String(HOTLINE_NUMBER).replace(/[^\d+]/g, "")}`}>
              Goi tong dai {HOTLINE_NUMBER}
            </a>
            <Link className="public-pill-btn public-pill-btn-solid" to="/appointment">
              Dat lich kham
            </Link>
          </div>
        </div>
      </div>

      <div className="public-brandbar">
        <div className="container public-brandbar-inner">
          <Link className="public-brand" to="/">
            <BrandMark />
            <div>
              <div className="public-brand-name">{HOSPITAL_NAME}</div>
              <div className="public-brand-subtitle">{HOSPITAL_SUBTITLE}</div>
            </div>
          </Link>

          <div className="public-motto">{HOSPITAL_MOTTO}</div>

          <form className="public-search" onSubmit={handleSearchSubmit}>
            <input
              value={keyword}
              onChange={(event) => setKeyword(event.target.value)}
              placeholder="Tu khoa tim kiem ban tin..."
              aria-label="Tim kiem ban tin"
            />
            <button type="submit" aria-label="Tim kiem ban tin">
              <SearchIcon />
            </button>
          </form>
        </div>
      </div>

      <div className="public-nav-shell">
        <nav className="container public-nav">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) => `public-nav-link${isActive ? " active" : ""}`}
            >
              {item.label}
            </NavLink>
          ))}
          <NavLink
            to="/register"
            className={({ isActive }) => `public-nav-link${isActive ? " active" : ""}`}
          >
            Dang ky
          </NavLink>
          <NavLink
            to="/login"
            className={({ isActive }) => `public-nav-link public-nav-link-accent${isActive ? " active" : ""}`}
          >
            Dang nhap
          </NavLink>
        </nav>
      </div>
    </header>
  );
}
