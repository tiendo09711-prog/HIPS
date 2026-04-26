import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import Reveal from "../components/Reveal.jsx";
import { publicApi } from "../api/publicApi.js";
import { buildPatientLoginUrl } from "../auth/navigation.js";

function PhoneIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="feature-icon">
      <path
        d="M6.6 10.8a15.2 15.2 0 0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1-.24c1.08.36 2.25.56 3.46.56a1 1 0 0 1 1 1V20a1 1 0 0 1-1 1C10.54 21 3 13.46 3 4a1 1 0 0 1 1-1h3.48a1 1 0 0 1 1 1c0 1.21.2 2.38.56 3.46a1 1 0 0 1-.24 1l-2.2 2.34Z"
        fill="currentColor"
      />
    </svg>
  );
}

function CalendarIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="feature-icon">
      <path
        d="M7 2h2v2h6V2h2v2h2a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2V2Zm12 8H5v8h14v-8ZM5 8h14V6H5v2Z"
        fill="currentColor"
      />
    </svg>
  );
}

function UserHeartIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="feature-icon">
      <path
        d="M12 12a4 4 0 1 0-4-4 4 4 0 0 0 4 4Zm0 2c-3.87 0-7 2.02-7 4.5V21h10.44a5.4 5.4 0 0 1-.44-2.14 5.84 5.84 0 0 1 .09-1.02C14 16.39 13.1 14 12 14Zm7.25.25-1.25 1.3-1.25-1.3A2.57 2.57 0 0 0 15 18a2.98 2.98 0 0 0 .85 2.05l2.15 2.2 2.15-2.2A2.98 2.98 0 0 0 21 18a2.57 2.57 0 0 0-1.75-3.75Z"
        fill="currentColor"
      />
    </svg>
  );
}

function LabIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="feature-icon">
      <path
        d="M9 2h6v2l-1 1v4.59l4.95 7.71A3 3 0 0 1 16.42 22H7.58a3 3 0 0 1-2.53-4.7L10 9.59V5L9 4V2Zm2.8 8.24-5.06 7.88a1 1 0 0 0 .84 1.55h8.84a1 1 0 0 0 .84-1.55l-5.06-7.88-.2-.31-.2.31ZM9.5 15h5l1.29 2H8.21l1.29-2Z"
        fill="currentColor"
      />
    </svg>
  );
}

function ArrowIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="section-arrow">
      <path d="M5 11h10.17l-3.58-3.59L13 6l6 6-6 6-1.41-1.41L15.17 13H5v-2Z" fill="currentColor" />
    </svg>
  );
}

function formatDate(value) {
  if (!value) return "";
  return new Date(value).toLocaleDateString("vi-VN");
}

function buildNewsCardStyle(item, index) {
  if (item?.coverImageUrl) {
    return {
      backgroundImage: `linear-gradient(180deg, rgba(3, 17, 41, 0.05), rgba(3, 17, 41, 0.82)), url(${item.coverImageUrl})`,
    };
  }

  const gradients = [
    "linear-gradient(135deg, #0e8f55 0%, #9fe7c3 100%)",
    "linear-gradient(135deg, #f5f1d7 0%, #ffffff 100%)",
    "linear-gradient(135deg, #dff2ff 0%, #fef3cf 100%)",
  ];

  return { backgroundImage: gradients[index % gradients.length] };
}

export default function Home({ tenant }) {
  const [news, setNews] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [err, setErr] = useState("");
  const [activeTag, setActiveTag] = useState("all");
  const hospitalName = tenant?.name || "Bệnh viện Đa khoa PTIT";
  const hotlineNumber = tenant?.phone || import.meta.env.VITE_HOTLINE || "1900 1234";

  useEffect(() => {
    (async () => {
      try {
        const [newsResponse, departmentResponse] = await Promise.all([
          publicApi.listNews({ page: 1, limit: 9 }),
          publicApi.listDepartments(),
        ]);

        setNews(newsResponse.items || []);
        setDepartments(departmentResponse.items || departmentResponse || []);
        setErr("");
      } catch (error) {
        setErr(error.message || "Không thể tải dữ liệu trang chủ");
      }
    })();
  }, []);

  const heroPost = news[0];

  const newsTags = useMemo(() => {
    const tagMap = new Map();
    news.forEach((item) => {
      (item.tags || []).forEach((tag) => {
        if (!tagMap.has(tag)) tagMap.set(tag, 0);
        tagMap.set(tag, tagMap.get(tag) + 1);
      });
    });

    return Array.from(tagMap.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4)
      .map(([tag]) => tag);
  }, [news]);

  useEffect(() => {
    if (activeTag !== "all" && !newsTags.includes(activeTag)) {
      setActiveTag("all");
    }
  }, [activeTag, newsTags]);

  const filteredNews = useMemo(() => {
    if (activeTag === "all") return news;
    return news.filter((item) => item.tags?.includes(activeTag));
  }, [activeTag, news]);

  const displayedNews = filteredNews.slice(0, 3);
  const heroStats = [
    { label: "Chuyên khoa", value: `${departments.length || 0}+`, note: "Danh mục đang mở rộng liên tục" },
    { label: "Bản tin", value: `${news.length || 0}+`, note: "Cập nhật sức khỏe và thông báo mới" },
    { label: "Hỗ trợ", value: "24/7", note: "Tổng đài sẵn sàng tiếp nhận" },
  ];

  const quickLinks = [
    {
      title: "Gọi tổng đài",
      description: "Đặt lịch khám nhanh qua tổng đài hỗ trợ người bệnh",
      to: `tel:${String(hotlineNumber).replace(/[^\d+]/g, "")}`,
      icon: <PhoneIcon />,
      external: true,
    },
    {
      title: "Đặt lịch khám",
      description: "Đi qua màn hình đăng nhập bệnh nhân để tra cứu slot và đặt lịch riêng tư",
      to: buildPatientLoginUrl("/booking"),
      icon: <CalendarIcon />,
    },
    {
      title: "Theo dõi tin tức",
      description: "Theo dõi thông báo chuyên môn và bản tin sức khỏe mới nhất",
      to: "/news",
      icon: <UserHeartIcon />,
    },
    {
      title: "Kết quả xét nghiệm",
      description: "Tra cứu nhanh kết quả và lịch sử đặt khám đã đồng bộ",
      to: "/results",
      icon: <LabIcon />,
    },
  ];

  return (
    <div className="home-page">
      <section className="home-hero page-bleed">
        <div className="home-hero-backdrop">
          <div className="home-hero-orb home-hero-orb-one" aria-hidden="true" />
          <div className="home-hero-orb home-hero-orb-two" aria-hidden="true" />
          <div className="container home-hero-inner">
            <Reveal className="home-hero-copy" delay={40}>
              <div className="section-kicker light">Cổng thông tin bệnh viện</div>
              <h1 className="home-hero-title">
                Trí đức, chuyên tâm, chăm sóc sức khỏe toàn diện cho mọi gia đình.
              </h1>
              <p className="home-hero-description">
                Kết nối nhanh với bệnh viện, theo dõi bản tin y khoa, tìm chuyên khoa phù hợp và đi vào
                luồng đăng nhập bệnh nhân riêng khi cần đặt lịch khám trực tuyến.
              </p>

              <div className="home-hero-actions">
                <Link className="btn home-cta-primary" to={buildPatientLoginUrl("/booking")}>
                  Đặt lịch khám
                </Link>
                <Link className="btn home-cta-secondary" to="/news">
                  Xem bản tin mới
                </Link>
              </div>

              <div className="home-hero-stats">
                {heroStats.map((item) => (
                  <div className="home-hero-stat" key={item.label}>
                    <div className="home-hero-stat-label">{item.label}</div>
                    <div className="home-hero-stat-value">{item.value}</div>
                    <div className="home-hero-stat-note">{item.note}</div>
                  </div>
                ))}
              </div>
            </Reveal>

            <Reveal className="home-hero-panel" delay={120}>
              <div className="hero-panel-badge">THÔNG BÁO</div>
              <div className="hero-panel-card">
                <div className="hero-panel-title">
                  {heroPost?.title || "Bệnh viện đang mở rộng khung giờ hỗ trợ người bệnh trong tuần này."}
                </div>
                <div className="hero-panel-meta">
                  {heroPost?.publishedAt ? `Cập nhật ${formatDate(heroPost.publishedAt)}` : "Kênh hỗ trợ trực tuyến luôn sẵn sàng"}
                </div>
                <div className="hero-panel-actions">
                  <Link className="btn home-panel-link" to={heroPost ? `/news/${heroPost.slug}` : "/news"}>
                    Xem chi tiết
                  </Link>
                </div>
              </div>
            </Reveal>
          </div>
        </div>
      </section>

      <Reveal as="section" className="home-quick-links page-bleed" delay={80}>
        <div className="container">
          <div className="quick-links-shell">
            {quickLinks.map((item) =>
              item.external ? (
                <a key={item.title} className="quick-link-card" href={item.to}>
                  <div className="quick-link-icon">{item.icon}</div>
                  <div>
                    <div className="quick-link-title">{item.title}</div>
                    <div className="quick-link-description">{item.description}</div>
                  </div>
                </a>
              ) : (
                <Link key={item.title} className="quick-link-card" to={item.to}>
                  <div className="quick-link-icon">{item.icon}</div>
                  <div>
                    <div className="quick-link-title">{item.title}</div>
                    <div className="quick-link-description">{item.description}</div>
                  </div>
                </Link>
              )
            )}
          </div>
        </div>
      </Reveal>

      {err ? <div className="home-error-banner">{err}</div> : null}

      <Reveal as="section" className="home-intro" delay={120}>
        <div>
          <div className="section-kicker">Giới thiệu</div>
          <h2 className="section-heading">
            Trí - Đức - Chuyên tâm
            <br />
            Vươn tầm <span>thế giới</span>
          </h2>
        </div>

        <div className="home-intro-content">
          <p>
            Cổng thông tin {hospitalName} được thiết kế để người bệnh tiếp cận thông tin nhanh, theo dõi các bản tin
            mới nhất và kết nối với bệnh viện theo cách dễ hiểu, trực quan và thân thiện.
          </p>
          <p>
            Từ tin tức, chuyên khoa, bác sĩ cho tới lịch khám, mọi luồng chính đều được đặt ở vị trí dễ
            thấy để giảm thời gian thao tác và tăng độ tin cậy cho trải nghiệm số của bệnh viện.
          </p>
          <Link className="intro-link" to="/about">
            Xem thêm <ArrowIcon />
          </Link>
        </div>
      </Reveal>

      <Reveal as="section" className="home-departments" delay={160}>
        <div className="home-section-header">
          <div>
            <div className="section-kicker">Đơn vị</div>
            <h2 className="section-heading">Chuyên khoa</h2>
            <p className="section-description">Chăm sóc sức khỏe toàn diện cho người bệnh và gia đình bạn.</p>
          </div>
          <Link className="section-outline-link" to="/departments">
            Xem tất cả
          </Link>
        </div>

        <div className="department-showcase">
          <div className="department-list">
            {departments.slice(0, 5).map((department) => (
              <Link key={department._id} className="department-row" to={`/departments/${department._id}`}>
                <div>
                  <div className="department-row-title">{department.name}</div>
                  <div className="department-row-subtitle">
                    {department.location || "Đang cập nhật thông tin khoa phòng"}
                  </div>
                </div>
                <ArrowIcon />
              </Link>
            ))}
          </div>

          <div className="department-visual">
            <div className="department-visual-main">
              <div className="department-chip">Dịch vụ nổi bật</div>
              <div className="department-visual-title">Hệ thống chuyên khoa đồng hành cùng hành trình chăm sóc sức khỏe.</div>
            </div>
            <div className="department-mini-card department-mini-card-top">
              <div className="department-mini-number">{departments.length || 0}+</div>
              <div className="department-mini-label">Khoa và trung tâm đang hoạt động</div>
            </div>
            <div className="department-mini-card department-mini-card-bottom">
              <div className="department-mini-number">{news.length || 0}+</div>
              <div className="department-mini-label">Bản tin và thông báo mới nhất</div>
            </div>
          </div>
        </div>
      </Reveal>

      <Reveal as="section" className="home-news" delay={200}>
        <div className="home-section-header home-section-header-news">
          <div>
            <div className="section-kicker">Tin tức và sự kiện</div>
            <h2 className="section-heading">Tin tức</h2>
          </div>

          <div className="news-tabs">
            <button
              type="button"
              className={`news-tab${activeTag === "all" ? " active" : ""}`}
              onClick={() => setActiveTag("all")}
            >
              Tin tức mới nhất
            </button>
            {newsTags.map((tag) => (
              <button
                key={tag}
                type="button"
                className={`news-tab${activeTag === tag ? " active" : ""}`}
                onClick={() => setActiveTag(tag)}
              >
                {tag}
              </button>
            ))}
          </div>
        </div>

        <div className="news-feature-grid">
          {displayedNews.map((item, index) => (
            <Link key={item._id} className={`news-feature-card news-card-${index + 1}`} to={`/news/${item.slug}`}>
              <div className="news-feature-media" style={buildNewsCardStyle(item, index)}>
                <div className="news-feature-overlay" />
                <div className="news-feature-tag">{item.tags?.[0] || "Bản tin"}</div>
              </div>
              <div className="news-feature-body">
                <div className="news-feature-title">{item.title}</div>
                <div className="news-feature-date">{formatDate(item.publishedAt)}</div>
              </div>
            </Link>
          ))}
        </div>
      </Reveal>
    </div>
  );
}
