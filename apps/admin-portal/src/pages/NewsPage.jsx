import React, { useMemo, useRef, useState } from "react";
import Card from "../components/Card.jsx";
import PageHero from "../components/PageHero.jsx";
import Reveal from "../components/Reveal.jsx";
import StatusBadge from "../components/StatusBadge.jsx";

const emptyForm = {
  title: "",
  slug: "",
  contentHtml: "",
  tagsText: "",
  coverImageUrl: "",
  status: "DRAFT",
  publishedAtInput: "",
};

export default function NewsPage({ items, onCreate, onUpdate, onDelete }) {
  const composerRef = useRef(null);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [formOpen, setFormOpen] = useState(false);

  const publishedCount = useMemo(() => items.filter((item) => item.status === "PUBLISHED").length, [items]);
  const draftCount = useMemo(() => items.filter((item) => item.status !== "PUBLISHED").length, [items]);
  const withCoverCount = useMemo(() => items.filter((item) => item.coverImageUrl).length, [items]);

  async function handleSubmit(event) {
    event.preventDefault();
    setMessage("");
    setError("");

    try {
      if (editingId) {
        await onUpdate(editingId, form);
        setMessage("Cập nhật bài viết thành công.");
      } else {
        await onCreate(form);
        setMessage("Tạo bài viết thành công.");
      }

      setEditingId("");
      setForm(emptyForm);
      setFormOpen(false);
    } catch (err) {
      setError(err.message || "Lưu bài viết thất bại");
    }
  }

  function openCreateForm() {
    setEditingId("");
    setForm(emptyForm);
    setMessage("");
    setError("");
    setFormOpen(true);
    requestAnimationFrame(() => {
      composerRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  }

  function startEdit(item) {
    setEditingId(item._id);
    setForm({
      title: item.title || "",
      slug: item.slug || "",
      contentHtml: item.contentHtml || "",
      tagsText: item.tagsText || "",
      coverImageUrl: item.coverImageUrl || "",
      status: item.status || "DRAFT",
      publishedAtInput: item.publishedAtInput || "",
    });
    setMessage("");
    setError("");
    setFormOpen(true);
    requestAnimationFrame(() => {
      composerRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  }

  function resetComposer() {
    setEditingId("");
    setForm(emptyForm);
    setFormOpen(false);
  }

  async function handleDelete(id) {
    if (!window.confirm("Xóa bài viết này?")) return;
    setMessage("");
    setError("");

    try {
      await onDelete(id);
      setMessage("Đã xóa bài viết.");
      if (editingId === id) resetComposer();
    } catch (err) {
      setError(err.message || "Xóa thất bại");
    }
  }

  return (
    <div className="stack-lg">
      <PageHero
        kicker="Content Management"
        title="Quản lý nội dung CMS"
        compact
        className="news-hero"
        actions={[
          <button key="new" className="btn primary" type="button" onClick={() => (formOpen ? resetComposer() : openCreateForm())}>
            {formOpen ? "Thu gọn biểu mẫu" : "Tạo bài viết"}
          </button>,
        ]}
        stats={[
          { label: "Tổng bài viết", value: items.length },
          { label: "Đã publish", value: publishedCount },
          { label: "Nháp", value: draftCount },
          { label: "Có ảnh bìa", value: withCoverCount },
        ]}
        asidePanel={false}
        aside={
          <div className="staff-hero-stat staff-hero-stat-featured">
            <div className="staff-hero-stat-label">Đã publish</div>
            <div className="staff-hero-stat-value">{publishedCount}</div>
            <div className="staff-hero-stat-note">
              {formOpen
                ? `${editingId ? "Đang chỉnh sửa bài viết" : "Biểu mẫu đang mở"} • ${form.status}`
                : `${draftCount} bài đang ở trạng thái nháp`}
            </div>
          </div>
        }
      />

      {formOpen ? (
        <Reveal delay={80}>
          <div ref={composerRef}>
            <Card
              title="Biểu mẫu bài viết"
              subtitle={editingId ? "Đang chỉnh sửa bài viết" : undefined}
              actions={<span className="admin-summary-tag">{form.status}</span>}
            >
              <form className="form" onSubmit={handleSubmit}>
                <div className="grid two-grid">
                  <div>
                    <label>Tiêu đề</label>
                    <input value={form.title} onChange={(event) => setForm((prev) => ({ ...prev, title: event.target.value }))} />
                  </div>
                  <div>
                    <label>Slug</label>
                    <input
                      value={form.slug}
                      onChange={(event) => setForm((prev) => ({ ...prev, slug: event.target.value }))}
                      placeholder="Slug bài viết"
                    />
                  </div>
                  <div>
                    <label>Tags</label>
                    <input
                      value={form.tagsText}
                      onChange={(event) => setForm((prev) => ({ ...prev, tagsText: event.target.value }))}
                      placeholder="Tin tức, thông báo"
                    />
                  </div>
                  <div>
                    <label>Ảnh bìa URL</label>
                    <input
                      value={form.coverImageUrl}
                      onChange={(event) => setForm((prev) => ({ ...prev, coverImageUrl: event.target.value }))}
                    />
                  </div>
                  <div>
                    <label>Trạng thái</label>
                    <select value={form.status} onChange={(event) => setForm((prev) => ({ ...prev, status: event.target.value }))}>
                      <option value="DRAFT">DRAFT</option>
                      <option value="PUBLISHED">PUBLISHED</option>
                    </select>
                  </div>
                  <div>
                    <label>Ngày publish</label>
                    <input
                      type="date"
                      value={form.publishedAtInput}
                      onChange={(event) => setForm((prev) => ({ ...prev, publishedAtInput: event.target.value }))}
                    />
                  </div>
                </div>

                <div>
                  <label>Nội dung HTML</label>
                  <textarea
                    rows="8"
                    value={form.contentHtml}
                    onChange={(event) => setForm((prev) => ({ ...prev, contentHtml: event.target.value }))}
                  />
                </div>

                

                {message ? <div className="success-box">{message}</div> : null}
                {error ? <div className="error-box">{error}</div> : null}

                <div className="section-actions">
                  <button className="btn primary" type="submit">
                    {editingId ? "Cập nhật" : "Tạo mới"}
                  </button>
                  {editingId || formOpen ? (
                    <button type="button" className="btn" onClick={resetComposer}>
                      Hủy
                    </button>
                  ) : null}
                </div>
              </form>
            </Card>
          </div>
        </Reveal>
      ) : null}

      <Reveal delay={140}>
        <Card title="Danh sách bài viết">
          {message ? <div className="success-box">{message}</div> : null}
          {error ? <div className="error-box">{error}</div> : null}
          {!items.length ? (
            <div className="admin-empty-state">Chưa có bài viết nào.</div>
          ) : (
            <div>
              {items.map((item) => (
                <details className="admin-collapsible" key={item._id}>
                  <summary className="admin-collapsible-summary">
                    <div className="admin-collapsible-main">
                      <div className="admin-collapsible-eyebrow">{item.slug || "Article"}</div>
                      <div className="admin-collapsible-title">{item.title || "-"}</div>
                      <div className="admin-collapsible-meta">
                        <span>{item.tagsText || "Chưa có tag"}</span>
                        <span>{item.publishedAtInput || "Chưa lên lịch"}</span>
                        <span>{item.coverImageUrl ? "Có ảnh bìa" : "Chưa có ảnh bìa"}</span>
                      </div>
                    </div>
                    <div className="admin-collapsible-side">
                      <StatusBadge value={item.status} />
                    </div>
                  </summary>

                  <div className="admin-collapsible-content">
                    <div className="admin-detail-grid">
                      <div className="admin-detail-block">
                        <div className="admin-detail-label">Tiêu đề</div>
                        <div className="admin-detail-value">{item.title || "-"}</div>
                      </div>
                      <div className="admin-detail-block">
                        <div className="admin-detail-label">Slug</div>
                        <div className="admin-detail-value">{item.slug || "-"}</div>
                      </div>
                      <div className="admin-detail-block">
                        <div className="admin-detail-label">Trạng thái</div>
                        <div className="admin-detail-value">
                          <StatusBadge value={item.status} />
                        </div>
                      </div>
                      <div className="admin-detail-block">
                        <div className="admin-detail-label">Ngày publish</div>
                        <div className="admin-detail-value">{item.publishedAtInput || "-"}</div>
                      </div>
                      <div className="admin-detail-block">
                        <div className="admin-detail-label">Tags</div>
                        <div className="admin-detail-value">{item.tagsText || "-"}</div>
                      </div>
                      <div className="admin-detail-block">
                        <div className="admin-detail-label">Ảnh bìa</div>
                        <div className="admin-detail-value">{item.coverImageUrl || "-"}</div>
                      </div>
                    </div>

                    <div className="admin-rich-text">
                      <strong>Nội dung HTML</strong>
                      <pre className="pre-box top-gap">{item.contentHtml || "-"}</pre>
                    </div>

                    <div className="section-actions">
                      <button className="btn" type="button" onClick={() => startEdit(item)}>
                        Sửa
                      </button>
                      <button className="btn" type="button" onClick={() => handleDelete(item._id)}>
                        Xóa
                      </button>
                    </div>
                  </div>
                </details>
              ))}
            </div>
          )}
        </Card>
      </Reveal>
    </div>
  );
}
