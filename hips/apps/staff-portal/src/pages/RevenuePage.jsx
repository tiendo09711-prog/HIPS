import React, { useEffect, useMemo, useState } from "react";
import Card from "../components/Card.jsx";
import PageHero from "../components/PageHero.jsx";
import Reveal from "../components/Reveal.jsx";
import { getStaffCapabilities } from "../utils/staffAccess.js";

const RANGE_OPTIONS = [
  { value: 1, label: "1 ngày" },
  { value: 7, label: "7 ngày" },
  { value: 30, label: "1 thang" },
  { value: 90, label: "3 thang" },
  { value: 180, label: "6 thang" },
  { value: 365, label: "1 nam" },
  { value: 1825, label: "5 nam" },
];

const TOP_OPTIONS = [5, 10, 20, 50];

function formatMoney(value) {
  return `${Number(value || 0).toLocaleString("vi-VN")} VND`;
}

function formatCategoryList(items = []) {
  if (!items.length) return "Tat ca";
  if (items.length === 1) return items[0];
  return `${items[0]} +${items.length - 1}`;
}

function normalizeStatusLabel(value) {
  const raw = String(value || "").trim().toUpperCase();
  if (raw === "DISPENSED") return "Da cap phat";
  if (raw === "PARTIALLY_DISPENSED") return "Cap phat mot phan";
  return value || "-";
}

function TrendChart({ items = [] }) {
  const [activeIndex, setActiveIndex] = useState(items.length ? items.length - 1 : -1);
  const maxValue = useMemo(() => {
    const value = Math.max(
      1,
      ...items.flatMap((item) => [Number(item.currentSalesValue || 0), Number(item.previousSalesValue || 0)])
    );
    return value;
  }, [items]);

  useEffect(() => {
    setActiveIndex(items.length ? items.length - 1 : -1);
  }, [items]);

  const activeItem = activeIndex >= 0 ? items[activeIndex] : null;
  const ticks = [1, 0.75, 0.5, 0.25].map((ratio) => ({
    ratio,
    value: maxValue * ratio,
  }));

  return (
    <div className="revenue-chart-shell">
      <div className="revenue-chart-legend">
        <span className="revenue-chart-legend-item">
          <i className="revenue-dot previous" />
          Ky truoc
        </span>
        <span className="revenue-chart-legend-item">
          <i className="revenue-dot current" />
          Ky nay
        </span>
      </div>

      <div className="revenue-chart-stage">
        <div className="revenue-chart-y-axis">
          {ticks.map((tick) => (
            <span key={tick.ratio}>{formatMoney(tick.value)}</span>
          ))}
          <span>0</span>
        </div>

        <div className="revenue-chart-plot">
          {ticks.map((tick) => (
            <div key={tick.ratio} className="revenue-chart-grid-line" style={{ bottom: `${tick.ratio * 100}%` }} />
          ))}

          <div className="revenue-chart-columns">
            {items.map((item, index) => (
              <button
                type="button"
                key={item.key || index}
                className={`revenue-chart-column${activeIndex === index ? " active" : ""}`}
                onMouseEnter={() => setActiveIndex(index)}
                onFocus={() => setActiveIndex(index)}
              >
                <div className="revenue-chart-bars">
                  <span
                    className="revenue-chart-bar previous"
                    style={{ height: `${(Number(item.previousSalesValue || 0) / maxValue) * 100}%` }}
                  />
                  <span
                    className="revenue-chart-bar current"
                    style={{ height: `${(Number(item.currentSalesValue || 0) / maxValue) * 100}%` }}
                  />
                </div>
                <span className="revenue-chart-label">{item.label}</span>
              </button>
            ))}
          </div>

          {activeItem ? (
            <div
              className="revenue-chart-tooltip"
              style={{ left: `${((activeIndex + 0.5) / Math.max(items.length, 1)) * 100}%` }}
            >
              <strong>{activeItem.label}</strong>
              <div>{activeItem.previousPeriodLabel}</div>
              <div>Ky truoc: {formatMoney(activeItem.previousSalesValue)}</div>
              <div>{activeItem.currentPeriodLabel}</div>
              <div>Ky nay: {formatMoney(activeItem.currentSalesValue)}</div>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}

export default function RevenuePage({ profile, onLoad }) {
  const caps = getStaffCapabilities(profile);
  const [filters, setFilters] = useState({
    category: "",
    overviewRangeDays: 30,
    ordersRangeDays: 7,
    topRangeDays: 7,
    topLimit: 10,
    ordersPage: 1,
  });
  const [payload, setPayload] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    async function runLoad() {
      setLoading(true);
      setError("");
      try {
        const result = await onLoad(filters);
        if (!active) return;
        setPayload(result);
      } catch (err) {
        if (!active) return;
        setError(err.message || "Không tải được doanh thu nhà thuốc");
      } finally {
        if (active) setLoading(false);
      }
    }

    runLoad();
    return () => {
      active = false;
    };
  }, [filters, onLoad]);

  if (!caps.canManageDrugInventory) {
    return (
      <Card title="Doanh thu nhà thuốc">
        <div className="error-box">Tài khoản hiện tại không có quyền xem doanh thu nhà thuốc.</div>
      </Card>
    );
  }

  const data = payload || {
    filters: { categoryOptions: [] },
    overview: {},
    trend: { items: [] },
    orders: { items: [], pagination: { page: 1, totalPages: 1, totalItems: 0 } },
    topProducts: { items: [] },
    stock: {},
  };

  return (
    <div className="stack-lg">
      <PageHero
        title="Doanh thu nhà thuốc"
        description="Tách riêng khỏi module kho thuốc để theo dõi doanh số, đơn bán gần đây, sản phẩm bán chạy và tồn kho hiện tại."
        stats={[
          { label: "Tổng giá bán", value: formatMoney(data.overview.totalSalesValue), note: "Doanh số bán thuốc", featured: true },
          { label: "San pham", value: data.overview.soldProductKinds || 0, note: `${data.overview.soldUnits || 0} don vi da ban` },
          { label: "Đơn bán", value: data.overview.orderCount || 0, note: "Bệnh nhân đã mua thuốc" },
        ]}
        aside={
          <div className="revenue-filter-panel">
            <div className="revenue-filter-grid">
              <div>
                <label>Danh mục</label>
                <select
                  value={filters.category}
                  onChange={(e) => setFilters((prev) => ({ ...prev, category: e.target.value, ordersPage: 1 }))}
                >
                  <option value="">Tat ca danh muc</option>
                  {(data.filters?.categoryOptions || []).map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label>Số ngày bán thuốc</label>
                <select
                  value={filters.overviewRangeDays}
                  onChange={(e) =>
                    setFilters((prev) => ({ ...prev, overviewRangeDays: Number(e.target.value) || 30 }))
                  }
                >
                  {RANGE_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="revenue-filter-summary">
              <div className="revenue-inline-stat">
                <span>Danh mục đang xem</span>
                <strong>{data.overview.categoryLabel || "Tat ca danh muc"}</strong>
              </div>
              <div className="revenue-inline-stat">
                <span>So luong san pham</span>
                <strong>
                  {(data.overview.soldProductKinds || 0) + " loai / " + (data.overview.soldUnits || 0) + " don vi"}
                </strong>
              </div>
            </div>
          </div>
        }
      />

      {loading ? <div className="loading-box">Đang tải doanh thu nhà thuốc...</div> : null}
      {!loading && error ? <div className="error-box">{error}</div> : null}

      {!loading && !error ? (
        <>
          <Reveal delay={80}>
            <Card
              title="Doanh thu theo thoi gian"
              actions={
                <select
                  value={filters.overviewRangeDays}
                  onChange={(e) =>
                    setFilters((prev) => ({ ...prev, overviewRangeDays: Number(e.target.value) || 30 }))
                  }
                >
                  {RANGE_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              }
            >
              <TrendChart items={data.trend?.items || []} />
            </Card>
          </Reveal>

          <Reveal delay={120}>
            <Card
              title="Đơn hàng bán được"
              subtitle="Hiện 10 đơn gần nhất mà bệnh nhân đã mua thuốc"
              actions={
                <select
                  value={filters.ordersRangeDays}
                  onChange={(e) =>
                    setFilters((prev) => ({
                      ...prev,
                      ordersRangeDays: Number(e.target.value) || 7,
                      ordersPage: 1,
                    }))
                  }
                >
                  {RANGE_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              }
            >
              {!data.orders?.items?.length ? (
                <div className="staff-empty-state">Chưa có đơn hàng bán thuốc trong khoảng thời gian này.</div>
              ) : (
                <div className="table-wrap">
                  <table className="table">
                    <thead>
                      <tr>
                        <th>Ma don</th>
                        <th>Bệnh nhân</th>
                        <th>Thoi diem mua</th>
                        <th>Danh mục</th>
                        <th>SL ban</th>
                        <th>Gia nhap</th>
                        <th>Gia ban</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.orders.items.map((item) => (
                        <tr key={item.id}>
                          <td>
                            <strong>{item.orderCode}</strong>
                            <div className="muted">{normalizeStatusLabel(item.status)}</div>
                          </td>
                          <td>
                            <strong>{item.patientName}</strong>
                            <div className="muted">{item.patientCode || "-"}</div>
                          </td>
                          <td>{item.orderDateText || "-"}</td>
                          <td>{formatCategoryList(item.categories)}</td>
                          <td>{item.soldUnits || 0}</td>
                          <td>{formatMoney(item.totalPurchaseValue)}</td>
                          <td>{formatMoney(item.totalSalesValue)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              <div className="inventory-pagination">
                <div className="muted">
                  Tổng {data.orders?.pagination?.totalItems || 0} đơn đã mua thuốc
                </div>
                <div className="section-actions">
                  <button
                    type="button"
                    className="btn"
                    disabled={(data.orders?.pagination?.page || 1) <= 1}
                    onClick={() =>
                      setFilters((prev) => ({
                        ...prev,
                        ordersPage: Math.max(1, (data.orders?.pagination?.page || 1) - 1),
                      }))
                    }
                  >
                    Trang truoc
                  </button>
                  <span className="inventory-page-indicator">
                    Trang {data.orders?.pagination?.page || 1}/{data.orders?.pagination?.totalPages || 1}
                  </span>
                  <button
                    type="button"
                    className="btn"
                    disabled={(data.orders?.pagination?.page || 1) >= (data.orders?.pagination?.totalPages || 1)}
                    onClick={() =>
                      setFilters((prev) => ({
                        ...prev,
                        ordersPage: Math.min(
                          data.orders?.pagination?.totalPages || 1,
                          (data.orders?.pagination?.page || 1) + 1
                        ),
                      }))
                    }
                  >
                    Trang sau
                  </button>
                </div>
              </div>
            </Card>
          </Reveal>

          <Reveal delay={160}>
            <Card
              title="San pham ban chay"
              actions={
                <div className="section-actions">
                  <select
                    value={filters.topRangeDays}
                    onChange={(e) =>
                      setFilters((prev) => ({ ...prev, topRangeDays: Number(e.target.value) || 7 }))
                    }
                  >
                    {RANGE_OPTIONS.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                  <select
                    value={filters.topLimit}
                    onChange={(e) => setFilters((prev) => ({ ...prev, topLimit: Number(e.target.value) || 10 }))}
                  >
                    {TOP_OPTIONS.map((option) => (
                      <option key={option} value={option}>
                        Top {option}
                      </option>
                    ))}
                  </select>
                </div>
              }
            >
              {!data.topProducts?.items?.length ? (
                <div className="staff-empty-state">Chưa có sản phẩm bán chạy trong khoảng thời gian này.</div>
              ) : (
                <div className="table-wrap">
                  <table className="table">
                    <thead>
                      <tr>
                        <th>#</th>
                        <th>San pham</th>
                        <th>Danh mục</th>
                        <th>SL ban</th>
                        <th>Ton hien tai</th>
                        <th>Doanh thu</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.topProducts.items.map((item) => (
                        <tr key={`${item.drugCode || item.drugName}-${item.rank}`}>
                          <td>{item.rank}</td>
                          <td>
                            <strong>{item.drugName}</strong>
                            <div className="muted">{item.drugCode || "-"}</div>
                          </td>
                          <td>{item.category || "-"}</td>
                          <td>{item.soldUnits || 0}</td>
                          <td>{item.remainingStock || 0}</td>
                          <td>{formatMoney(item.salesValue)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Card>
          </Reveal>

          <Reveal delay={200}>
            <Card title="Tồn kho">
              <div className="revenue-stock-grid">
                <div className="revenue-stock-card">
                  <span>Sản phẩm đang quản lý</span>
                  <strong>{data.stock?.filteredProductKinds || 0}</strong>
                  <small>{data.stock?.activeProductKinds || 0} sản phẩm đang hoạt động</small>
                </div>
                <div className="revenue-stock-card">
                  <span>So luong ton</span>
                  <strong>{Number(data.stock?.filteredUnitsInStock || 0).toLocaleString("vi-VN")}</strong>
                  <small>{data.stock?.totalUnitsInStock || 0} don vi trong toan kho</small>
                </div>
                <div className="revenue-stock-card">
                  <span>Sắp hết</span>
                  <strong>{data.stock?.lowStockCount || 0}</strong>
                  <small>{"Mặt hàng ton <= 10"}</small>
                </div>
              </div>
            </Card>
          </Reveal>
        </>
      ) : null}
    </div>
  );
}


