import React, { useMemo, useState } from "react";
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
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [formOpen, setFormOpen] = useState(false);

  const publishedCount = useMemo(() => items.filter((item) => item.status === "PUBLISHED").length, [items]);

  async function handleSubmit(e) {
    e.preventDefault();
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
        description="Đưa phần biên tập bài viết sang cùng thẩm mỹ với staff portal, đồng thời thu gọn danh sách bài viết để dễ duyệt và mở chi tiết khi cần."
        actions={[
          <button key="new" className="btn primary" type="button" onClick={() => setFormOpen((prev) => !prev)}>
            {formOpen ? "Thu gọn biểu mẫu" : "Tạo bài viết"}
          </button>,
        ]}
        stats={[
          { label: "Tổng bài viết", value: items.length },
          { label: "Đã publish", value: publishedCount },
          { label: "Nháp", value: items.length - publishedCount },
          { label: "Có ảnh bìa", value: items.filter((item) => item.coverImageUrl).length },
        ]}
        aside={
          <div className="admin-aside-list">
            <div className="admin-aside-item">
              <div className="admin-aside-label">Slug</div>
              <div className="admin-aside-value">Có thể để trống để hệ thống tự tạo</div>
            </div>
            <div className="admin-aside-item">
              <div className="admin-aside-label">Tags</div>
              <div className="admin-aside-value">Nhập dạng danh sách cách nhau bởi dấu phẩy</div>
            </div>
          </div>
        }
      />

      <Reveal delay={80}>
        <Card title="Biểu mẫu bài viết">
          <details className="admin-collapsible" open={formOpen} onToggle={(e) => setFormOpen(e.currentTarget.open)}>
            <summary className="admin-collapsible-summary">
              <div className="admin-collapsible-main">
                <div className="admin-collapsible-eyebrow">Composer</div>
                <div className="admin-collapsible-title">
                  {editingId ? "Đang chỉnh sửa bài viết" : "Tạo bài viết mới"}
                </div>
              </div>
              <div className="admin-collapsible-side">
                <span className="admin-summary-tag">{form.status}</span>
              </div>
            </summary>

            <div className="admin-collapsible-content">
              <form className="form" onSubmit={handleSubmit}>
                <div className="grid two-grid">
                  <div>
                    <label>Tiêu đề</label>
                    <input value={form.title} onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))} />
                  </div>
                  <div>
                    <label>Slug</label>
                    <input
                      value={form.slug}
                      onChange={(e) => setForm((p) => ({ ...p, slug: e.target.value }))}
                      placeholder="bo-trong-de-tu-dong-tao"
                    />
                  </div>
                  <div>
                    <label>Tags</label>
                    <input
                      value={form.tagsText}
                      onChange={(e) => setForm((p) => ({ ...p, tagsText: e.target.value }))}
                      placeholder="tin tức, thông báo"
                    />
                  </div>
                  <div>
                    <label>Ảnh bìa URL</label>
                    <input value={form.coverImageUrl} onChange={(e) => setForm((p) => ({ ...p, coverImageUrl: e.target.value }))} />
                  </div>
                  <div>
                    <label>Trạng thái</label>
                    <select value={form.status} onChange={(e) => setForm((p) => ({ ...p, status: e.target.value }))}>
                      <option value="DRAFT">DRAFT</option>
                      <option value="PUBLISHED">PUBLISHED</option>
                    </select>
                  </div>
                  <div>
                    <label>Ngày publish</label>
                    <input type="date" value={form.publishedAtInput} onChange={(e) => setForm((p) => ({ ...p, publishedAtInput: e.target.value }))} />
                  </div>
                </div>

                <div>
                  <label>Nội dung HTML</label>
                  <textarea rows="8" value={form.contentHtml} onChange={(e) => setForm((p) => ({ ...p, contentHtml: e.target.value }))} />
                </div>

                {message ? <div className="success-box">{message}</div> : null}
                {error ? <div className="error-box">{error}</div> : null}

                <div className="section-actions">
                  <button className="btn primary">{editingId ? "Cập nhật" : "Tạo mới"}</button>
                  {(editingId || formOpen) ? (
                    <button type="button" className="btn" onClick={resetComposer}>
                      Hủy
                    </button>
                  ) : null}
                </div>
              </form>
            </div>
          </details>
        </Card>
      </Reveal>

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
                      <div className="admin-collapsible-eyebrow">Article</div>
                      <div className="admin-collapsible-title">{item.title || "-"}</div>
                      <div className="admin-collapsible-meta">
                        <span>{item.slug || "Chưa có slug"}</span>
                        <span>{item.tagsText || "Chưa có tag"}</span>
                        <span>{item.publishedAtInput || "Chưa lên lịch"}</span>
                      </div>
                    </div>
                    <div className="admin-collapsible-side">
                      <StatusBadge value={item.status} />
                    </div>
                  </summary>

                  <div className="admin-collapsible-content">
                    <div className="admin-detail-grid">
                      <div className="admin-detail-block">
                        <div className="admin-detail-label">Slug</div>
                        <div className="admin-detail-value">{item.slug || "-"}</div>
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
