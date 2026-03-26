import React, { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import Pagination from "../../components/Pagination.jsx";
import { publicApi } from "../../api/publicApi.js";

function formatDate(value) {
  if (!value) return "";
  return new Date(value).toLocaleDateString("vi-VN");
}

function getCardMediaStyle(item, index) {
  if (item?.coverImageUrl) {
    return {
      backgroundImage: `linear-gradient(180deg, rgba(3, 17, 41, 0.04), rgba(3, 17, 41, 0.74)), url(${item.coverImageUrl})`,
    };
  }

  const gradients = [
    "linear-gradient(135deg, #0e8f55 0%, #9fe7c3 100%)",
    "linear-gradient(135deg, #f3f1db 0%, #ffffff 100%)",
    "linear-gradient(135deg, #dceeff 0%, #fef1ca 100%)",
  ];

  return { backgroundImage: gradients[index % gradients.length] };
}

export default function NewsList() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [keyword, setKeyword] = useState(searchParams.get("q") || "");
  const [data, setData] = useState({
    items: [],
    page: 1,
    totalPages: 1,
    total: 0,
  });
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");

  async function load(params) {
    setLoading(true);
    setErr("");

    try {
      const response = await publicApi.listNews({
        page: Number(params.get("page") || 1),
        limit: 9,
        q: params.get("q") || "",
      });

      setData({
        items: response.items || [],
        page: response.pagination?.page || 1,
        totalPages: response.pagination?.totalPages || 1,
        total: response.pagination?.totalItems || 0,
      });
    } catch (error) {
      setErr(error.message || "Không thể tải danh sách bản tin");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    setKeyword(searchParams.get("q") || "");
    load(searchParams);
  }, [searchParams]);

  function handleSubmit(event) {
    event.preventDefault();
    const next = new URLSearchParams(searchParams);
    const normalizedKeyword = keyword.trim();

    if (normalizedKeyword) next.set("q", normalizedKeyword);
    else next.delete("q");

    next.delete("page");
    setSearchParams(next);
  }

  function handlePage(page) {
    const next = new URLSearchParams(searchParams);
    next.set("page", String(page));
    setSearchParams(next);
  }

  const currentKeyword = searchParams.get("q") || "";

  return (
    <div className="news-page">
      <section className="news-page-hero">
        <div>
          <div className="section-kicker">Tin tức & sự kiện</div>
          <h1 className="section-heading">Thông tin mới nhất từ bệnh viện</h1>
          <p className="section-description">
            Tìm kiếm theo tiêu đề, nội dung hoặc thẻ bản tin để xem nhanh các thông báo và bài viết mới.
          </p>
        </div>

        <form className="news-page-search" onSubmit={handleSubmit}>
          <input
            value={keyword}
            onChange={(event) => setKeyword(event.target.value)}
            placeholder="Tìm kiếm bản tin..."
            aria-label="Tìm kiếm bản tin"
          />
          <button type="submit" className="btn primary">
            Tìm kiếm
          </button>
        </form>
      </section>

      <div className="news-page-summary">
        <div className="news-summary-card">
          <div className="news-summary-label">Kết quả</div>
          <div className="news-summary-value">{data.total}</div>
          <div className="news-summary-text">
            {currentKeyword ? `Đang lọc theo từ khóa "${currentKeyword}"` : "Tất cả bản tin đã phát hành"}
          </div>
        </div>
      </div>

      {err ? <div className="home-error-banner">{err}</div> : null}

      {loading ? (
        <div className="news-empty-state">Đang tải bản tin, vui lòng chờ...</div>
      ) : data.items.length ? (
        <>
          <div className="news-page-grid">
            {data.items.map((item, index) => (
              <Link key={item._id} className="news-page-card" to={`/news/${item.slug}`}>
                <div className="news-page-card-media" style={getCardMediaStyle(item, index)}>
                  <div className="news-feature-tag">{item.tags?.[0] || "Bản tin"}</div>
                </div>
                <div className="news-page-card-body">
                  <div className="news-page-card-title">{item.title}</div>
                  <div className="news-page-card-date">{formatDate(item.publishedAt)}</div>
                  <div className="news-page-card-link">Xem chi tiết</div>
                </div>
              </Link>
            ))}
          </div>

          <Pagination page={data.page} totalPages={data.totalPages} onPage={handlePage} />
        </>
      ) : (
        <div className="news-empty-state">
          Không tìm thấy bản tin phù hợp. Hãy thử với từ khóa ngắn hơn hoặc bỏ bộ lọc hiện tại.
        </div>
      )}
    </div>
  );
}
