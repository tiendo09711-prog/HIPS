import React, { useEffect, useMemo, useState } from "react";
import { adminApi } from "../api/adminApi.js";
import Card from "../components/Card.jsx";
import PageHero from "../components/PageHero.jsx";
import Reveal from "../components/Reveal.jsx";
import StatusBadge from "../components/StatusBadge.jsx";

const TAB_OPTIONS = [
  { value: "overview", label: "Tổng quan" },
  { value: "patients", label: "Bệnh nhân" },
  { value: "staff", label: "Nhân sự" },
];

function formatValue(value) {
  if (value === null || value === undefined || value === "") return "-";
  if (Array.isArray(value)) return value.length ? value.join(", ") : "-";
  if (typeof value === "object") return JSON.stringify(value, null, 2);
  return String(value);
}

function formatDateText(value) {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";
  return date.toLocaleString("vi-VN");
}

function formatMoney(value) {
  return `${Number(value || 0).toLocaleString("vi-VN")} đ`;
}

function SummaryGrid({ items = [] }) {
  return (
    <div className="admin-detail-grid">
      {items.map((item) => (
        <div className="admin-detail-block" key={item.label}>
          <div className="admin-detail-label">{item.label}</div>
          <div className="admin-detail-value">{item.value}</div>
        </div>
      ))}
    </div>
  );
}

function PendingList({ items = [], emptyMessage }) {
  if (!items.length) {
    return <div className="admin-empty-state">{emptyMessage}</div>;
  }

  return (
    <div className="admin-slim-list">
      {items.map((item) => (
        <div className="admin-slim-item" key={item.key}>
          <div className="admin-slim-copy">
            <div className="admin-slim-title">{item.title || "-"}</div>
            <div className="admin-slim-note">{item.note || "-"}</div>
          </div>
          <StatusBadge value={item.status} />
        </div>
      ))}
    </div>
  );
}

function TimelineList({ items = [], emptyMessage }) {
  if (!items.length) {
    return <div className="admin-empty-state">{emptyMessage}</div>;
  }

  return (
    <div>
      {items.map((item) => (
        <details className="admin-collapsible" key={item.key}>
          <summary className="admin-collapsible-summary">
            <div className="admin-collapsible-main">
              <div className="admin-collapsible-eyebrow">{item.category || "ITEM"}</div>
              <div className="admin-collapsible-title">{item.title || "-"}</div>
              <div className="admin-collapsible-meta">
                <span>{formatDateText(item.at)}</span>
                {(item.meta || []).map((meta, index) => (
                  <span key={`${item.key}-meta-${index}`}>{meta}</span>
                ))}
              </div>
            </div>
            <div className="admin-collapsible-side">
              {item.status ? <StatusBadge value={item.status} /> : null}
            </div>
          </summary>

          <div className="admin-collapsible-content">
            {item.details?.length ? (
              <div className="admin-detail-grid">
                {item.details.map((detail) => (
                  <div className="admin-detail-block" key={`${item.key}-${detail.label}`}>
                    <div className="admin-detail-label">{detail.label}</div>
                    <div className="admin-detail-value">{formatValue(detail.value)}</div>
                  </div>
                ))}
              </div>
            ) : null}

            {item.note ? (
              <div className="admin-rich-text">
                <strong>Ghi chú</strong>
                <div className="top-gap">{item.note}</div>
              </div>
            ) : null}
          </div>
        </details>
      ))}
    </div>
  );
}

export default function AuditPage({ items }) {
  const [activeTab, setActiveTab] = useState("overview");

  const [patientView, setPatientView] = useState({
    patients: [],
    selectedPatientId: "",
    selectedPatient: null,
    summary: null,
    pendingItems: [],
    timeline: [],
  });
  const [patientSelectedId, setPatientSelectedId] = useState("");
  const [patientLoading, setPatientLoading] = useState(false);
  const [patientError, setPatientError] = useState("");

  const [staffView, setStaffView] = useState({
    staffTypes: [],
    staff: [],
    selectedStaffType: "",
    selectedStaffId: "",
    selectedStaff: null,
    summary: null,
    pendingItems: [],
    timeline: [],
    notes: [],
  });
  const [staffSelectedType, setStaffSelectedType] = useState("");
  const [staffSelectedId, setStaffSelectedId] = useState("");
  const [staffLoading, setStaffLoading] = useState(false);
  const [staffError, setStaffError] = useState("");

  useEffect(() => {
    let active = true;
    if (activeTab !== "patients") return undefined;

    async function loadPatientView() {
      setPatientLoading(true);
      setPatientError("");
      try {
        const res = await adminApi.getPatientAuditView(patientSelectedId ? { patientId: patientSelectedId } : {});
        if (!active) return;
        const next = res.item || {};
        setPatientView(next);
        if (next.selectedPatientId && next.selectedPatientId !== patientSelectedId) {
          setPatientSelectedId(next.selectedPatientId);
        }
      } catch (err) {
        if (active) {
          setPatientError(err.message || "Không tải được nhật ký bệnh nhân.");
        }
      } finally {
        if (active) setPatientLoading(false);
      }
    }

    loadPatientView();
    return () => {
      active = false;
    };
  }, [activeTab, patientSelectedId]);

  useEffect(() => {
    let active = true;
    if (activeTab !== "staff") return undefined;

    async function loadStaffView() {
      setStaffLoading(true);
      setStaffError("");
      try {
        const query = {};
        if (staffSelectedType) query.staffType = staffSelectedType;
        if (staffSelectedId) query.staffId = staffSelectedId;
        const res = await adminApi.getStaffAuditView(query);
        if (!active) return;
        const next = res.item || {};
        setStaffView(next);
        if (next.selectedStaffType && next.selectedStaffType !== staffSelectedType) {
          setStaffSelectedType(next.selectedStaffType);
        }
        if (next.selectedStaffId && next.selectedStaffId !== staffSelectedId) {
          setStaffSelectedId(next.selectedStaffId);
        }
      } catch (err) {
        if (active) {
          setStaffError(err.message || "Không tải được nhật ký nhân sự.");
        }
      } finally {
        if (active) setStaffLoading(false);
      }
    }

    loadStaffView();
    return () => {
      active = false;
    };
  }, [activeTab, staffSelectedType, staffSelectedId]);

  const overviewStats = useMemo(() => {
    const latestItem = items?.[0];
    return {
      latestItem,
      entityCount: new Set((items || []).map((item) => item.entity).filter(Boolean)).size,
      changedFieldsCount: (items || []).filter((item) => item.changedFields?.length).length,
    };
  }, [items]);

  const heroState = useMemo(() => {
    if (activeTab === "patients") {
      const selectedPatient = patientView.selectedPatient;
      return {
        title: "Audit bệnh nhân",
        description: "Theo dõi lịch sử khám, thanh toán, xét nghiệm, đơn thuốc và các việc còn mở của từng bệnh nhân.",
        stats: [
          { label: "Lịch hẹn", value: patientView.summary?.appointments || 0 },
          { label: "Thanh toán", value: patientView.summary?.payments || 0 },
          { label: "Ca khám", value: patientView.summary?.encounters || 0 },
          { label: "Còn mở", value: patientView.pendingItems?.length || 0 },
        ],
        aside: (
          <div className="staff-hero-stat staff-hero-stat-featured">
            <div className="staff-hero-stat-label">Bệnh nhân đang xem</div>
            <div className="staff-hero-stat-value">{selectedPatient?.patientCode || "-"}</div>
            <div className="staff-hero-stat-note">
              {selectedPatient ? `${selectedPatient.fullName || "-"} • ${selectedPatient.phone || "-"}` : "Chọn bệnh nhân để xem timeline"}
            </div>
          </div>
        ),
      };
    }

    if (activeTab === "staff") {
      const selectedStaff = staffView.selectedStaff;
      return {
        title: "Audit nhân sự",
        description: "Xem lịch làm việc, các việc đã xử lý và đầu việc còn mở theo từng staff type và từng nhân sự.",
        stats: [
          { label: "Lịch làm việc", value: staffView.summary?.schedules || 0 },
          { label: "Lịch hẹn", value: staffView.summary?.appointments || 0 },
          { label: "Hoạt động", value: staffView.timeline?.length || 0 },
          { label: "Cần xử lý", value: staffView.pendingItems?.length || 0 },
        ],
        aside: (
          <div className="staff-hero-stat staff-hero-stat-featured">
            <div className="staff-hero-stat-label">Nhân sự đang xem</div>
            <div className="staff-hero-stat-value">{selectedStaff?.staffCode || "-"}</div>
            <div className="staff-hero-stat-note">
              {selectedStaff
                ? `${selectedStaff.fullName || "-"} • ${selectedStaff.capabilities?.label || selectedStaff.staffType || "-"}`
                : "Chọn nhân sự để xem timeline"}
            </div>
          </div>
        ),
      };
    }

    return {
      title: "Audit log",
      description: "Theo dõi thay đổi nghiệp vụ trong cùng nhịp giao diện với khu vực tài khoản nhân sự, và mở rộng thêm hai trang con cho bệnh nhân và nhân sự.",
      stats: [
        { label: "Tổng log", value: items?.length || 0 },
        { label: "Thực thể", value: overviewStats.entityCount },
        { label: "Có thay đổi trường", value: overviewStats.changedFieldsCount },
        { label: "Bản ghi mới nhất", value: overviewStats.latestItem ? "1" : "0" },
      ],
      aside: (
        <div className="staff-hero-stat staff-hero-stat-featured">
          <div className="staff-hero-stat-label">Action mới nhất</div>
          <div className="staff-hero-stat-value">{overviewStats.latestItem?.action || "-"}</div>
          <div className="staff-hero-stat-note">
            {overviewStats.latestItem
              ? `${overviewStats.latestItem.actor?.fullName || overviewStats.latestItem.actor?.username || "-"} • ${formatDateText(
                  overviewStats.latestItem.createdAt
                )}`
              : "Chưa có bản ghi audit"}
          </div>
        </div>
      ),
    };
  }, [activeTab, items, overviewStats, patientView, staffView]);

  return (
    <div className="stack-lg">
      <PageHero
        kicker="Observability"
        title={heroState.title}
        description={heroState.description}
        compact
        className="audit-hero"
        actions={[
          <div key="tabs" className="account-section-nav">
            {TAB_OPTIONS.map((item) => (
              <button
                key={item.value}
                type="button"
                className={`account-section-link${activeTab === item.value ? " active" : ""}`}
                onClick={() => setActiveTab(item.value)}
              >
                {item.label}
              </button>
            ))}
          </div>,
        ]}
        stats={heroState.stats}
        asidePanel={false}
        aside={heroState.aside}
      />

      {activeTab === "overview" ? (
        <Reveal delay={80}>
          <Card
            title="Nhật ký thay đổi"
            subtitle="Mỗi dòng là một mục rút gọn, bấm để xem summary và trường thay đổi"
            actions={<span className="admin-summary-tag">{items?.length || 0} log</span>}
          >
            <TimelineList
              items={(items || []).map((item) => ({
                key: item._id,
                category: item.entity || "ENTITY",
                title: item.action || "-",
                status: "",
                at: item.createdAt,
                meta: [
                  item.actor?.fullName || item.actor?.username || "-",
                  item.changedFields?.length ? `${item.changedFields.length} trường thay đổi` : "Không có changed fields",
                ],
                details: [
                  { label: "Entity", value: item.entity || "-" },
                  { label: "Action", value: item.action || "-" },
                  { label: "Actor", value: item.actor?.fullName || item.actor?.username || "-" },
                  { label: "Thời gian", value: formatDateText(item.createdAt) },
                  { label: "Changed fields", value: formatValue(item.changedFields) },
                ],
                note: item.summary || "",
              }))}
              emptyMessage="Chưa có audit log."
            />
          </Card>
        </Reveal>
      ) : null}

      {activeTab === "patients" ? (
        <>
          <Reveal delay={80}>
            <Card title="Bộ lọc bệnh nhân" actions={<span className="admin-summary-tag">{patientView.selectedPatient?.patientCode || "Chưa chọn"}</span>}>
              <div className="grid two-grid">
                <label className="account-inline-field">
                  <span>Chọn bệnh nhân</span>
                  <select value={patientSelectedId} onChange={(event) => setPatientSelectedId(event.target.value)}>
                    {(patientView.patients || []).map((item) => (
                      <option key={item._id} value={item._id}>
                        {item.patientCode ? `${item.patientCode} - ${item.fullName}` : item.fullName}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              {patientLoading ? <div className="loading-box top-gap">Đang tải nhật ký bệnh nhân...</div> : null}
              {patientError ? <div className="error-box top-gap">{patientError}</div> : null}
            </Card>
          </Reveal>

          {patientView.selectedPatient ? (
            <Reveal delay={110}>
              <Card
                title={patientView.selectedPatient.fullName || "Bệnh nhân"}
                subtitle={`Mã bệnh nhân ${patientView.selectedPatient.patientCode || "-"} • ${patientView.selectedPatient.phone || "-"}`}
                actions={<span className="admin-summary-tag">{formatMoney(patientView.summary?.outstandingAmount || 0)} còn mở</span>}
              >
                <SummaryGrid
                  items={[
                    { label: "Giới tính", value: patientView.selectedPatient.gender || "-" },
                    { label: "Ngày sinh", value: patientView.selectedPatient.dobInput || "-" },
                    { label: "Email", value: patientView.selectedPatient.email || "-" },
                    { label: "Lịch hẹn", value: patientView.summary?.appointments || 0 },
                    { label: "Hồ sơ khám", value: patientView.summary?.records || 0 },
                    { label: "Audit log", value: patientView.summary?.auditLogs || 0 },
                  ]}
                />
              </Card>
            </Reveal>
          ) : null}

          <Reveal delay={140}>
            <Card title="Việc cần xử lý tiếp">
              <PendingList items={patientView.pendingItems || []} emptyMessage="Bệnh nhân này hiện không còn đầu việc mở." />
            </Card>
          </Reveal>

          <Reveal delay={170}>
            <Card title="Timeline bệnh nhân">
              <TimelineList items={patientView.timeline || []} emptyMessage="Chưa có lịch sử cho bệnh nhân này." />
            </Card>
          </Reveal>
        </>
      ) : null}

      {activeTab === "staff" ? (
        <>
          <Reveal delay={80}>
            <Card title="Bộ lọc nhân sự" actions={<span className="admin-summary-tag">{staffView.selectedStaff?.staffCode || "Chưa chọn"}</span>}>
              <div className="grid two-grid">
                <label className="account-inline-field">
                  <span>Loại nhân sự</span>
                  <select
                    value={staffSelectedType}
                    onChange={(event) => {
                      setStaffSelectedType(event.target.value);
                      setStaffSelectedId("");
                    }}
                  >
                    {(staffView.staffTypes || []).map((item) => (
                      <option key={item.value} value={item.value}>
                        {item.label} ({item.count})
                      </option>
                    ))}
                  </select>
                </label>

                <label className="account-inline-field">
                  <span>Chọn nhân sự</span>
                  <select value={staffSelectedId} onChange={(event) => setStaffSelectedId(event.target.value)}>
                    {(staffView.staff || []).map((item) => (
                      <option key={item._id} value={item._id}>
                        {item.staffCode ? `${item.staffCode} - ${item.fullName}` : item.fullName}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              {staffLoading ? <div className="loading-box top-gap">Đang tải nhật ký nhân sự...</div> : null}
              {staffError ? <div className="error-box top-gap">{staffError}</div> : null}
            </Card>
          </Reveal>

          {staffView.selectedStaff ? (
            <Reveal delay={110}>
              <Card
                title={staffView.selectedStaff.fullName || "Nhân sự"}
                subtitle={`${staffView.selectedStaff.capabilities?.label || staffView.selectedStaff.staffType || "-"} • ${
                  staffView.selectedStaff.departmentName || "Chưa có khoa/phòng"
                }`}
                actions={<span className="admin-summary-tag">{staffView.summary?.pendingItems || 0} việc đang mở</span>}
              >
                <SummaryGrid
                  items={[
                    { label: "Mã nhân sự", value: staffView.selectedStaff.staffCode || "-" },
                    { label: "Username", value: staffView.selectedStaff.userId?.username || "-" },
                    { label: "Điện thoại", value: staffView.selectedStaff.phone || "-" },
                    { label: "Lịch làm việc", value: staffView.summary?.schedules || 0 },
                    { label: "Lịch hẹn", value: staffView.summary?.appointments || 0 },
                    { label: "Hoạt động audit", value: staffView.summary?.auditLogs || 0 },
                  ]}
                />

                {(staffView.notes || []).map((note, index) => (
                  <div className="admin-form-hint top-gap" key={`staff-note-${index}`}>
                    {note}
                  </div>
                ))}
              </Card>
            </Reveal>
          ) : null}

          <Reveal delay={140}>
            <Card title="Việc cần giải quyết tiếp">
              <PendingList items={staffView.pendingItems || []} emptyMessage="Nhân sự này hiện không có đầu việc mở theo dữ liệu đang có." />
            </Card>
          </Reveal>

          <Reveal delay={170}>
            <Card title="Timeline nhân sự">
              <TimelineList items={staffView.timeline || []} emptyMessage="Chưa có hoạt động nào cho nhân sự này." />
            </Card>
          </Reveal>
        </>
      ) : null}
    </div>
  );
}
