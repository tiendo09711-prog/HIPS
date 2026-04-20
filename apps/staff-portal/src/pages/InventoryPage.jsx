import React, { useEffect, useMemo, useRef, useState } from "react";
import Card from "../components/Card.jsx";
import PageHero from "../components/PageHero.jsx";
import Reveal from "../components/Reveal.jsx";
import { getStaffCapabilities } from "../utils/staffAccess.js";

const PAGE_SIZE = 20;

function createEmptyForm() {
  return {
    drugCode: "",
    drugName: "",
    category: "",
    ingredient: "",
    manufacturer: "",
    origin: "",
    purchasePrice: "",
    sellingPrice: "",
    quantity: "",
    usageInstructions: "",
    manufactureDate: "",
    isActive: true,
  };
}

function formatMoney(value) {
  return `${Number(value || 0).toLocaleString("vi-VN")} VND`;
}

function groupItemsByCategory(items) {
  const grouped = new Map();

  (items || []).forEach((item) => {
    const category = String(item.category || "Chua phan loai").trim() || "Chua phan loai";
    if (!grouped.has(category)) {
      grouped.set(category, []);
    }
    grouped.get(category).push(item);
  });

  return Array.from(grouped.entries());
}

function sortInventoryItems(items = []) {
  return [...items].sort((left, right) => {
    const rightTime = new Date(right.updatedAt || right.createdAt || 0).getTime();
    const leftTime = new Date(left.updatedAt || left.createdAt || 0).getTime();

    if (rightTime !== leftTime) return rightTime - leftTime;

    return String(left.drugName || left.drugCode || "").localeCompare(
      String(right.drugName || right.drugCode || ""),
      "vi"
    );
  });
}

export default function InventoryPage({ items, profile, onCreate, onUpdate, onDelete }) {
  const caps = getStaffCapabilities(profile);
  const [editingId, setEditingId] = useState("");
  const [form, setForm] = useState(createEmptyForm());
  const [searchInput, setSearchInput] = useState("");
  const [query, setQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState("ALL");
  const [page, setPage] = useState(1);
  const [isComposerOpen, setIsComposerOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const listTopRef = useRef(null);
  const composerRef = useRef(null);

  const summary = useMemo(() => {
    return (items || []).reduce(
      (acc, item) => {
        acc.totalItems += 1;
        acc.totalQuantity += Number(item.quantity || 0);
        acc.totalPurchaseValue += Number(item.purchasePrice || 0) * Number(item.quantity || 0);
        acc.totalSellingValue += Number(item.sellingPrice || 0) * Number(item.quantity || 0);
        if (Number(item.quantity || 0) <= 10) acc.lowStock += 1;
        return acc;
      },
      { totalItems: 0, totalQuantity: 0, totalPurchaseValue: 0, totalSellingValue: 0, lowStock: 0 }
    );
  }, [items]);

  const categories = useMemo(() => {
    return Array.from(new Set((items || []).map((item) => String(item.category || "").trim()).filter(Boolean))).sort(
      (left, right) => left.localeCompare(right, "vi")
    );
  }, [items]);

  const filteredItems = useMemo(() => {
    const normalizedQuery = String(query || "").trim().toLowerCase();

    return sortInventoryItems(items || []).filter((item) => {
      if (activeCategory !== "ALL" && String(item.category || "").trim() !== activeCategory) return false;
      if (!normalizedQuery) return true;

      const haystack = [
        item.drugCode,
        item.drugName,
        item.category,
        item.ingredient,
        item.manufacturer,
        item.origin,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      return haystack.includes(normalizedQuery);
    });
  }, [activeCategory, items, query]);

  const totalPages = Math.max(1, Math.ceil(filteredItems.length / PAGE_SIZE));
  const paginatedItems = useMemo(() => {
    const startIndex = (page - 1) * PAGE_SIZE;
    return filteredItems.slice(startIndex, startIndex + PAGE_SIZE);
  }, [filteredItems, page]);
  const groupedItems = useMemo(() => groupItemsByCategory(paginatedItems), [paginatedItems]);
  const lowStockItems = useMemo(
    () =>
      sortInventoryItems((items || []).filter((item) => Number(item.quantity || 0) <= 10)).slice(0, 6),
    [items]
  );

  useEffect(() => {
    setPage(1);
  }, [activeCategory, query]);

  useEffect(() => {
    if (page > totalPages) {
      setPage(totalPages);
    }
  }, [page, totalPages]);

  if (!caps.canManageDrugInventory) {
    return (
      <Card title="Kho thuoc">
        <div className="error-box">Tai khoan hien tai khong co quyen quan ly kho thuoc.</div>
      </Card>
    );
  }

  function scrollToListTop() {
    window.setTimeout(() => {
      listTopRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 120);
  }

  function scrollToComposer() {
    window.setTimeout(() => {
      composerRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 120);
  }

  function startEdit(item) {
    setEditingId(item._id);
    setIsComposerOpen(true);
    setForm({
      drugCode: item.drugCode || "",
      drugName: item.drugName || "",
      category: item.category || "",
      ingredient: item.ingredient || "",
      manufacturer: item.manufacturer || "",
      origin: item.origin || "",
      purchasePrice: item.purchasePrice ?? "",
      sellingPrice: item.sellingPrice ?? "",
      quantity: item.quantity ?? "",
      usageInstructions: item.usageInstructions || "",
      manufactureDate: item.manufactureDate ? new Date(item.manufactureDate).toISOString().slice(0, 10) : "",
      isActive: item.isActive !== false,
    });
    setMessage("");
    setError("");
    scrollToComposer();
  }

  function resetForm() {
    setEditingId("");
    setForm(createEmptyForm());
  }

  function openComposer() {
    resetForm();
    setIsComposerOpen(true);
    setMessage("");
    setError("");
    scrollToComposer();
  }

  function closeComposer() {
    setIsComposerOpen(false);
    resetForm();
  }

  function handleSearchSubmit(event) {
    event.preventDefault();
    setQuery(String(searchInput || "").trim());
  }

  function handleClearSearch() {
    setSearchInput("");
    setQuery("");
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setSaving(true);
    setMessage("");
    setError("");

    const payload = {
      ...form,
      purchasePrice: Number(form.purchasePrice || 0),
      sellingPrice: Number(form.sellingPrice || 0),
      quantity: Number(form.quantity || 0),
      manufactureDate: form.manufactureDate || null,
    };

    try {
      if (editingId) {
        await onUpdate(editingId, payload);
        setMessage("Da cap nhat mat hang trong kho.");
        scrollToListTop();
      } else {
        await onCreate(payload);
        setActiveCategory("ALL");
        setPage(1);
        setIsComposerOpen(false);
        setMessage("Da them thuoc moi vao kho.");
        scrollToListTop();
      }
      resetForm();
    } catch (err) {
      setError(err.message || "Khong luu duoc kho thuoc");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id) {
    setMessage("");
    setError("");
    try {
      await onDelete(id);
      if (editingId === id) {
        closeComposer();
      }
      setMessage("Da xoa thuoc khoi danh muc hoat dong.");
    } catch (err) {
      setError(err.message || "Khong xoa duoc thuoc");
    }
  }

  const pageStart = filteredItems.length ? (page - 1) * PAGE_SIZE + 1 : 0;
  const pageEnd = Math.min(page * PAGE_SIZE, filteredItems.length);

  return (
    <div className="stack-lg">
      <PageHero
        title="Kho thuoc"
        description="Duoc sy quan ly gia, ton kho va danh muc thuoc theo tung nhom trong mot workspace gon hon."
        stats={[
          { label: "Mat hang", value: summary.totalItems, note: "Tong so thuoc dang quan ly" },
          { label: "Ton kho", value: summary.totalQuantity, note: "Tong so luong con lai" },
          { label: "Danh muc", value: categories.length, note: "So nhom thuoc dang co" },
          { label: "Sap het", value: summary.lowStock, note: "So thuoc ton <= 10" },
        ]}
        aside={
          <div className="inventory-hero-panel">
            <div className="inventory-hero-fields">
              <form className="inventory-toolbar-search" onSubmit={handleSearchSubmit}>
                <label>Tim thuoc</label>
                <div className="inventory-search-bar">
                  <input
                    placeholder="Nhap ma thuoc, ten thuoc, hoat chat..."
                    value={searchInput}
                    onChange={(e) => setSearchInput(e.target.value)}
                  />
                  <button type="submit" className="btn primary inventory-search-button">
                    Tim kiem
                  </button>
                </div>
                {query ? (
                  <div className="inventory-search-meta">
                    <span>Dang loc theo: "{query}"</span>
                    <button type="button" className="btn" onClick={handleClearSearch}>
                      Xoa loc
                    </button>
                  </div>
                ) : null}
              </form>

              <div className="inventory-hero-select">
                <label>Danh muc</label>
                <select value={activeCategory} onChange={(e) => setActiveCategory(e.target.value)}>
                  <option value="ALL">Tat ca danh muc</option>
                  {categories.map((category) => (
                    <option key={category} value={category}>
                      {category}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="inventory-toolbar-summary">
              <div className="inventory-inline-stat">
                <span>Dang hien thi</span>
                <strong>{filteredItems.length} thuoc</strong>
              </div>
              <div className="inventory-inline-stat">
                <span>Danh muc loc duoc</span>
                <strong>{new Set(filteredItems.map((item) => item.category).filter(Boolean)).size}</strong>
              </div>
            </div>

            {lowStockItems.length ? (
              <div className="inventory-alert-strip compact">
                <strong>Sap het:</strong>
                {lowStockItems.slice(0, 3).map((item) => (
                  <span key={item._id}>
                    {item.drugName || item.drugCode} ({item.quantity ?? 0})
                  </span>
                ))}
              </div>
            ) : null}
          </div>
        }
      />

      {message ? <div className="success-box">{message}</div> : null}
      {error ? <div className="error-box">{error}</div> : null}

      <Reveal delay={120}>
        <Card
          className="inventory-list-card"
          title="Bang thuoc theo danh muc"
          subtitle="Mac dinh hien 20 thuoc moi trang, duoc nhom theo danh muc de de theo doi"
          actions={
            <button type="button" className="btn primary" onClick={openComposer}>
              Them thuoc moi
            </button>
          }
        >
          <div ref={listTopRef} />

          {!items?.length ? (
            <div className="staff-empty-state">Chua co thuoc trong kho.</div>
          ) : !groupedItems.length ? (
            <div className="staff-empty-state">Khong tim thay thuoc phu hop voi bo loc hien tai.</div>
          ) : (
            <div className="inventory-group-stack">
              {groupedItems.map(([category, categoryItems]) => (
                <section className="inventory-group-card" key={category}>
                  <div className="inventory-group-head">
                    <div>
                      <h4>{category}</h4>
                      <p>{categoryItems.length} mat hang trong trang nay</p>
                    </div>
                    <div className="inventory-group-metrics">
                      <span>{categoryItems.reduce((sum, item) => sum + Number(item.quantity || 0), 0)} don vi</span>
                      <span>
                        {formatMoney(
                          categoryItems.reduce(
                            (sum, item) => sum + Number(item.sellingPrice || 0) * Number(item.quantity || 0),
                            0
                          )
                        )}
                      </span>
                    </div>
                  </div>

                  <div className="table-wrap">
                    <table className="table">
                      <thead>
                        <tr>
                          <th>Thuoc</th>
                          <th>Gia nhap</th>
                          <th>Gia ban</th>
                          <th>Ton</th>
                          <th>Trang thai</th>
                          <th>Cap nhat</th>
                          <th></th>
                        </tr>
                      </thead>
                      <tbody>
                        {categoryItems.map((item) => (
                          <tr key={item._id}>
                            <td>
                              <strong>{item.drugName || "-"}</strong>
                              <div className="muted">
                                {(item.drugCode || "-") + " | " + (item.ingredient || item.manufacturer || "-")}
                              </div>
                            </td>
                            <td>{formatMoney(item.purchasePrice)}</td>
                            <td>{formatMoney(item.sellingPrice)}</td>
                            <td>{item.quantity ?? 0}</td>
                            <td>
                              <span
                                className={`inventory-status-pill${
                                  Number(item.quantity || 0) <= 10 ? " low" : item.isActive === false ? " inactive" : ""
                                }`}
                              >
                                {item.isActive === false ? "Ngung kinh doanh" : Number(item.quantity || 0) <= 10 ? "Sap het" : "On dinh"}
                              </span>
                            </td>
                            <td>{item.updatedAtText || "-"}</td>
                            <td>
                              <div className="section-actions">
                                <button type="button" className="btn" onClick={() => startEdit(item)}>
                                  Sua
                                </button>
                                <button type="button" className="btn" onClick={() => handleDelete(item._id)}>
                                  Xoa
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              ))}
            </div>
          )}

          {filteredItems.length ? (
            <div className="inventory-pagination">
              <div className="muted">
                Hien thi {pageStart}-{pageEnd} / {filteredItems.length} thuoc
              </div>
              <div className="section-actions">
                <button
                  type="button"
                  className="btn"
                  disabled={page <= 1}
                  onClick={() => {
                    setPage((prev) => Math.max(1, prev - 1));
                    scrollToListTop();
                  }}
                >
                  Trang truoc
                </button>
                <span className="inventory-page-indicator">
                  Trang {page}/{totalPages}
                </span>
                <button
                  type="button"
                  className="btn"
                  disabled={page >= totalPages}
                  onClick={() => {
                    setPage((prev) => Math.min(totalPages, prev + 1));
                    scrollToListTop();
                  }}
                >
                  Trang sau
                </button>
              </div>
            </div>
          ) : null}
        </Card>
      </Reveal>

      {isComposerOpen ? (
        <Reveal delay={160}>
          <Card
            title={editingId ? "Cap nhat mat hang" : "Them thuoc moi"}
            subtitle="Khung thao tac se mo khi can tao moi hoac sua mat hang"
            actions={
              <button type="button" className="btn" onClick={closeComposer}>
                Dong khung
              </button>
            }
          >
            <div ref={composerRef} />

            <form className="form" onSubmit={handleSubmit}>
              <div className="grid two-grid">
                <div>
                  <label>Ma thuoc</label>
                  <input value={form.drugCode} onChange={(e) => setForm((prev) => ({ ...prev, drugCode: e.target.value }))} />
                </div>
                <div>
                  <label>Ten thuoc</label>
                  <input value={form.drugName} onChange={(e) => setForm((prev) => ({ ...prev, drugName: e.target.value }))} />
                </div>
                <div>
                  <label>Nhom thuoc</label>
                  <input
                    list="inventory-category-options"
                    value={form.category}
                    onChange={(e) => setForm((prev) => ({ ...prev, category: e.target.value }))}
                  />
                  <datalist id="inventory-category-options">
                    {categories.map((category) => (
                      <option key={category} value={category} />
                    ))}
                  </datalist>
                </div>
                <div>
                  <label>Hoat chat</label>
                  <input value={form.ingredient} onChange={(e) => setForm((prev) => ({ ...prev, ingredient: e.target.value }))} />
                </div>
                <div>
                  <label>Hang san xuat</label>
                  <input
                    value={form.manufacturer}
                    onChange={(e) => setForm((prev) => ({ ...prev, manufacturer: e.target.value }))}
                  />
                </div>
                <div>
                  <label>Xuat xu</label>
                  <input value={form.origin} onChange={(e) => setForm((prev) => ({ ...prev, origin: e.target.value }))} />
                </div>
                <div>
                  <label>Gia nhap</label>
                  <input
                    type="number"
                    min="0"
                    value={form.purchasePrice}
                    onChange={(e) => setForm((prev) => ({ ...prev, purchasePrice: e.target.value }))}
                  />
                </div>
                <div>
                  <label>Gia ban</label>
                  <input
                    type="number"
                    min="0"
                    value={form.sellingPrice}
                    onChange={(e) => setForm((prev) => ({ ...prev, sellingPrice: e.target.value }))}
                  />
                </div>
                <div>
                  <label>So luong</label>
                  <input
                    type="number"
                    min="0"
                    value={form.quantity}
                    onChange={(e) => setForm((prev) => ({ ...prev, quantity: e.target.value }))}
                  />
                </div>
                <div>
                  <label>Ngay san xuat</label>
                  <input
                    type="date"
                    value={form.manufactureDate}
                    onChange={(e) => setForm((prev) => ({ ...prev, manufactureDate: e.target.value }))}
                  />
                </div>
              </div>

              <div>
                <label>Huong dan su dung</label>
                <textarea
                  rows="3"
                  value={form.usageInstructions}
                  onChange={(e) => setForm((prev) => ({ ...prev, usageInstructions: e.target.value }))}
                />
              </div>

              <label className="staff-inline-check">
                <input
                  type="checkbox"
                  checked={form.isActive}
                  onChange={(e) => setForm((prev) => ({ ...prev, isActive: e.target.checked }))}
                />
                Dang hoat dong
              </label>

              <div className="section-actions">
                <button className="btn primary" disabled={saving}>
                  {saving ? "Dang luu..." : editingId ? "Cap nhat thuoc" : "Them thuoc"}
                </button>
                <button type="button" className="btn" onClick={closeComposer}>
                  {editingId ? "Dung sua" : "Huy tao moi"}
                </button>
              </div>
            </form>
          </Card>
        </Reveal>
      ) : null}
    </div>
  );
}
