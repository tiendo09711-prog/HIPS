import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Card from "../../components/Card.jsx";
import Pagination from "../../components/Pagination.jsx";
import { publicApi } from "../../api/publicApi.js";

export default function NewsList() {
  const [data, setData] = useState({
    items: [],
    page: 1,
    totalPages: 1,
    total: 0,
  });
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");

  const load = async (page) => {
    setLoading(true);
    setErr("");

    try {
      const res = await publicApi.listNews({ page, limit: 9 });

      setData({
        items: res.items || [],
        page: res.pagination?.page || 1,
        totalPages: res.pagination?.totalPages || 1,
        total: res.pagination?.totalItems || 0,
      });
    } catch (e) {
      setErr(e.message || "Lỗi tải tin");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load(1);
  }, []);

  return (
    <div style={{ display: "grid", gap: 12 }}>
      <Card title="Tin tức – Thông báo" subtitle={`Tổng: ${data.total || 0}`}>
        <div className="muted">Chỉ hiển thị bài đã PUBLISHED</div>
      </Card>

      {err ? (
        <Card title="Lỗi">
          <div style={{ color: "#b00" }}>{err}</div>
        </Card>
      ) : null}

      {loading ? (
        <Card title="Đang tải...">
          <div className="muted">Vui lòng đợi</div>
        </Card>
      ) : (
        <>
          <div className="grid">
            {data.items.map((p) => (
              <Card
                key={p._id}
                title={p.title}
                subtitle={p.publishedAt ? new Date(p.publishedAt).toLocaleString() : ""}
                actions={[
                  <Link key="d" className="btn" to={`/news/${p.slug}`}>
                    Xem chi tiết
                  </Link>,
                ]}
              >
                <div className="muted" style={{ fontSize: 13 }}>
                  {p.tags?.length ? `Tags: ${p.tags.join(", ")}` : "—"}
                </div>
              </Card>
            ))}
          </div>

          <Pagination
            page={data.page || 1}
            totalPages={data.totalPages || 1}
            onPage={(p) => load(p)}
          />
        </>
      )}
    </div>
  );
}