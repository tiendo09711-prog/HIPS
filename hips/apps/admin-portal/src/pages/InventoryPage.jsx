import React, { useEffect, useMemo, useRef, useState } from "react";
import Card from "../components/Card.jsx";
import PageHero from "../components/PageHero.jsx";
import Reveal from "../components/Reveal.jsx";

const PAGE_SIZE = 20;

function formatMoney(value) {
  return `${Number(value || 0).toLocaleString("vi-VN")} VND`;
}

function groupItemsByCategory(items) {
  const grouped = new Map();

  (items || []).forEach((item) => {
    const category = String(item.category || "Chưa phân loại").trim() || "Chưa phân loại";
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

export default function InventoryPage({ items }) {
  const [searchInput, setSearchInput] = useState("");
  const [query, setQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState("ALL");
  const [page, setPage] = useState(1);
  const listTopRef = useRef(null);

  const summary = useMemo(() => {
    return (items || []).reduce(
      (acc, item) => {
        acc.totalItems += 1;
        acc.totalQuantity += Number(item.quantity || 0);
        acc.totalPurchaseValue += Number(item.purchasePrice || 0) * Number(item.quantity || 0);
        acc.totalSellingValue += Number(item.sellingPrice || 0) * Number(item.quantity || 0);
        if (Number(item.quantity || 0) <= 10) {
          acc.lowStock += 1;
        }
        return acc;
      },
      {
        totalItems: 0,
        totalQuantity: 0,
        totalPurchaseValue: 0,
        totalSellingValue: 0,
        lowStock: 0,
      }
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
      if (activeCategory !== "ALL" && String(item.category || "") !== activeCategory) return false;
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
      sortInventoryItems((items || []).filter((item) => Number(item.quantity || 0) <= 10)).slice(0, 8),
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

  const pageStart = filteredItems.length ? (page - 1) * PAGE_SIZE + 1 : 0;
  const pageEnd = Math.min(page * PAGE_SIZE, filteredItems.length);

  function scrollToListTop() {
    window.setTimeout(() => {
      listTopRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 120);
  }

  function handleSearchSubmit(event) {
    event.preventDefault();
    setQuery(String(searchInput || "").trim());
  }

  function handleClearSearch() {
    setSearchInput("");
    setQuery("");
  }

  return (
    <div className="stack-lg">
      <PageHero
        title="Kho thuốc"
        description="Admin theo dõi kho thuốc toàn bệnh viện ở chế độ chỉ đọc trong một bố cục gọn và dễ quét thông tin hơn."
        stats={[
          { label: "Mặt hàng", value: summary.totalItems, note: "Số thuốc trong danh mục" },
          { label: "Tồn kho", value: summary.totalQuantity, note: "Tổng số lượng đang có" },
          { label: "Danh mục", value: categories.length, note: "Số nhóm thuốc đang có" },
          { label: "Sắp hết", value: summary.lowStock, note: "Mặt hàng ton <= 10" },
        ]}
        aside={
          <div className="inventory-hero-panel">
            <div className="inventory-hero-fields">
              <form className="inventory-toolbar-search" onSubmit={handleSearchSubmit}>
                <label>Tìm thuốc</label>
                <div className="inventory-search-bar">
                  <input
                    placeholder="Nhập mã thuốc, tên thuốc, hoạt chất..."
                    value={searchInput}
                    onChange={(e) => setSearchInput(e.target.value)}
                  />
                  <button type="submit" className="btn primary inventory-search-button">
                    Tim kiem
                  </button>
                </div>
                {query ? (
                  <div className="inventory-search-meta">
                    <span>Đang lọc theo: "{query}"</span>
                    <button type="button" className="btn" onClick={handleClearSearch}>
                      Xóa lọc
                    </button>
                  </div>
                ) : null}
              </form>

              <div className="inventory-hero-select">
                <label>Danh mục</label>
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
                <span>Đang hiển thị</span>
                <strong>{filteredItems.length} thuốc</strong>
              </div>
              <div className="inventory-inline-stat">
                <span>Danh mục lọc được</span>
                <strong>{new Set(filteredItems.map((item) => item.category).filter(Boolean)).size}</strong>
              </div>
            </div>

            {lowStockItems.length ? (
              <div className="inventory-alert-strip compact">
                <strong>Canh bao ton thap:</strong>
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

      <Reveal delay={120}>
        <Card title="Theo doi kho thuốc theo danh muc" subtitle="Mac dinh hien 20 thuốc moi trang, admin chi doc">
          <div ref={listTopRef} />

          {!items?.length ? (
            <div className="admin-empty-state">Chưa có dữ liệu kho thuốc.</div>
          ) : !groupedItems.length ? (
            <div className="admin-empty-state">Không tìm thấy thuốc phù hợp với bộ lọc hiện tại.</div>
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
                          <th>Thuốc</th>
                          <th>Gia nhap</th>
                          <th>Gia ban</th>
                          <th>Ton</th>
                          <th>Trạng thái</th>
                          <th>Cập nhật</th>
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
                                {item.isActive === false ? "Ngung kinh doanh" : Number(item.quantity || 0) <= 10 ? "Sắp hết" : "On dinh"}
                              </span>
                            </td>
                            <td>{item.updatedAtText || "-"}</td>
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
                Hiển thị {pageStart}-{pageEnd} / {filteredItems.length} thuốc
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
    </div>
  );
}



