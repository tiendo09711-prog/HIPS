import React, { useEffect, useMemo, useState } from "react";
import Card from "../components/Card.jsx";
import CollapsibleRecord from "../components/CollapsibleRecord.jsx";
import PageHero from "../components/PageHero.jsx";
import Reveal from "../components/Reveal.jsx";
import StatusBadge from "../components/StatusBadge.jsx";
import { getStaffCapabilities } from "../utils/staffAccess.js";

function currency(value, code = "VND") {
  try {
    return new Intl.NumberFormat("vi-VN", { style: "currency", currency: code }).format(value || 0);
  } catch {
    return `${value || 0} ${code}`;
  }
}

function createEmptyCharge() {
  return {
    sourceKey: `draft-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    title: "",
    description: "",
    amount: 0,
    category: "OTHER",
  };
}

function normalizeDrafts(items = []) {
  return Object.fromEntries(
    items.map((item) => [
      item._id,
      (item.cashierAdjustments || []).map((charge) => ({
        sourceKey: charge.sourceKey || createEmptyCharge().sourceKey,
        title: charge.title || "",
        description: charge.description || "",
        amount: Number(charge.amount || 0),
        category: charge.metadata?.category || "OTHER",
      })),
    ])
  );
}

function getLabTitle(lab) {
  if (lab?.orderName) return lab.orderName;
  if (lab?.testGroup) return lab.testGroup;
  return "Xét nghiệm";
}

function getMedicationTitle(medication) {
  return medication?.drugName || medication?.drugCode || "Thuốc";
}

function getPrescriptionTitle(prescription, index = 0) {
  const medications = Array.isArray(prescription?.medications) ? prescription.medications : [];
  const names = medications.map(getMedicationTitle).filter(Boolean);
  if (names.length) return `Đơn ${index + 1}: ${names.join(", ")}`;
  return `Đơn ${index + 1}`;
}

function getDispensedMedicationSummary(prescriptions = []) {
  return prescriptions
    .flatMap((prescription) => prescription?.medications || [])
    .filter((medication) => Number(medication?.dispensedQty || 0) > 0)
    .map((medication) => `${getMedicationTitle(medication)} x ${Number(medication.dispensedQty || 0)}`);
}

function buildAdjustmentPayload(rows = []) {
  return rows
    .map((row) => ({
      sourceKey: row.sourceKey,
      title: String(row.title || "").trim(),
      description: String(row.description || "").trim(),
      amount: Number(row.amount || 0),
      category: row.category || "OTHER",
    }))
    .filter((row) => row.title && row.amount > 0);
}

export default function PaymentsPage({ items, profile, onCollect }) {
  const [loadingId, setLoadingId] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [drafts, setDrafts] = useState({});
  const caps = getStaffCapabilities(profile);

  useEffect(() => {
    setDrafts(normalizeDrafts(items));
  }, [items]);

  const pendingItems = useMemo(() => (items || []).filter((item) => item.readyForCashier), [items]);
  const settledItems = useMemo(() => (items || []).filter((item) => !item.readyForCashier), [items]);
  const totalPending = pendingItems.reduce(
    (sum, item) => sum + Number(item.paymentSummary?.balanceDue || item.balanceDue || 0),
    0
  );

  function getDraftRows(itemId) {
    return drafts[itemId] || [];
  }

  function updateDraft(itemId, nextRows) {
    setDrafts((prev) => ({
      ...prev,
      [itemId]: nextRows,
    }));
  }

  async function handleCollect(item) {
    if (!onCollect) return;
    setLoadingId(item._id);
    setError("");
    setMessage("");
    try {
      await onCollect({
        id: item._id,
        amount: item.paymentSummary?.balanceDue || item.balanceDue || 0,
        method: "CASH",
        adjustments: buildAdjustmentPayload(getDraftRows(item._id)),
      });
      setMessage(`Đã thu tiền và cập nhật hóa đơn ${item.invoiceNumber || item._id}.`);
    } catch (err) {
      setError(err.message || "Thu tiền thất bại");
    } finally {
      setLoadingId("");
    }
  }

  if (!caps.canManagePayments) {
    return (
      <Card title="Thu ngân">
        <div className="error-box">Tài khoản hiện tại không có quyền xử lý thanh toán.</div>
      </Card>
    );
  }

  function renderChargeEditor(item) {
    const rows = getDraftRows(item._id);

    return (
      <div className="stack-sm">
        {rows.map((row, index) => (
          <div className="grid two-grid" key={row.sourceKey || `${item._id}-charge-${index}`}>
            <div>
              <label>Tên chi phí</label>
              <input
                value={row.title}
                onChange={(event) => {
                  const nextRows = [...rows];
                  nextRows[index] = { ...row, title: event.target.value };
                  updateDraft(item._id, nextRows);
                }}
                placeholder="Chi phí"
              />
            </div>
            <div>
              <label>Số tiền</label>
              <input
                type="number"
                min="0"
                value={row.amount}
                onChange={(event) => {
                  const nextRows = [...rows];
                  nextRows[index] = { ...row, amount: Number(event.target.value || 0) };
                  updateDraft(item._id, nextRows);
                }}
              />
            </div>
            <div>
              <label>Mô tả</label>
              <input
                value={row.description}
                onChange={(event) => {
                  const nextRows = [...rows];
                  nextRows[index] = { ...row, description: event.target.value };
                  updateDraft(item._id, nextRows);
                }}
              />
            </div>
            <div className="section-actions">
              <button
                className="btn"
                type="button"
                onClick={() => {
                  const nextRows = rows.filter((_, rowIndex) => rowIndex !== index);
                  updateDraft(item._id, nextRows);
                }}
              >
                Bỏ dòng này
              </button>
            </div>
          </div>
        ))}
        <div className="section-actions">
          <button className="btn" type="button" onClick={() => updateDraft(item._id, [...rows, createEmptyCharge()])}>
            Thêm chi phí
          </button>
        </div>
      </div>
    );
  }

  function renderPaymentCard(item) {
    return (
      <CollapsibleRecord
        key={item._id}
        title={item.patient?.fullName || "-"}
        subtitle={`${item.invoiceNumber || item._id} • ${item.patient?.phone || "-"}`}
        meta={`${item.appointment?.scheduleId?.date || "-"} • ${currency(item.paymentSummary?.balanceDue, item.currency || "VND")}`}
        badges={
          <>
            <StatusBadge value={item.status} />
            <StatusBadge value={item.settlementStatus} />
          </>
        }
      >
        <div className="staff-record-grid">
          <div className="staff-detail-panel">
            <h4 className="staff-detail-title">Thông tin lượt khám</h4>
            <div className="staff-inline-meta">
              <span>
                <strong>Ngày khám:</strong> {item.appointment?.scheduleId?.date || "-"}
              </span>
              <span>
                <strong>Khung giờ:</strong> {item.appointment?.slot?.startTime || "-"} - {item.appointment?.slot?.endTime || "-"}
              </span>
              <span>
                <strong>Khoa:</strong> {item.appointment?.departmentId?.name || "-"}
              </span>
              <span>
                <strong>Bác sĩ:</strong> {item.appointment?.staffId?.fullName || "-"}
              </span>
            </div>
          </div>

          {item.medicalRecord ? (
            <div className="staff-detail-panel">
              <h4 className="staff-detail-title">Thông tin khám</h4>
              <div className="staff-inline-meta">
                <span>
                  <strong>Chẩn đoán:</strong> {item.medicalRecord.diagnosis?.name || "Chưa có chẩn đoán"}
                </span>
                <span>
                  <strong>Triệu chứng:</strong> {item.medicalRecord.chiefComplaint || "-"}
                </span>
                <span>
                  <strong>Ghi chú:</strong> {item.medicalRecord.clinicalNotes || "-"}
                </span>
              </div>
            </div>
          ) : null}
        </div>

        <div className="invoice-summary-grid">
          <div className="stat-box">
            <div className="stat-label">Tiền khám</div>
            <div className="stat-value">{currency(item.chargeSummary?.examAmount, item.currency || "VND")}</div>
          </div>
          <div className="stat-box">
            <div className="stat-label">Tiền thuốc</div>
            <div className="stat-value">{currency(item.chargeSummary?.medicationAmount, item.currency || "VND")}</div>
          </div>
          <div className="stat-box">
            <div className="stat-label">Tiền xét nghiệm</div>
            <div className="stat-value">{currency(item.chargeSummary?.labAmount, item.currency || "VND")}</div>
          </div>
          <div className="stat-box">
            <div className="stat-label">Chi phí khác</div>
            <div className="stat-value">{currency(item.chargeSummary?.otherAmount, item.currency || "VND")}</div>
          </div>
          <div className="stat-box">
            <div className="stat-label">Đã đặt cọc</div>
            <div className="stat-value">{currency(item.paymentSummary?.depositPaid, item.currency || "VND")}</div>
          </div>
          <div className="stat-box">
            <div className="stat-label">Cần thu</div>
            <div className="stat-value">{currency(item.paymentSummary?.balanceDue, item.currency || "VND")}</div>
          </div>
        </div>

        <div className="staff-detail-panel">
          <h4 className="staff-detail-title">Chi phí chi tiết</h4>
          {!item.billingItems?.length ? (
            <div className="staff-empty-state">Chưa có billing items.</div>
          ) : (
            <div className="invoice-item-list">
              {item.billingItems.map((charge, index) => (
                <div className="invoice-item-row" key={`${charge.sourceKey || charge.sourceId || charge.title}-${index}`}>
                  <div>
                    <strong>{charge.title || "Chi phí"}</strong>
                    <div className="muted">{charge.description || charge.itemType || "-"}</div>
                  </div>
                  <div className="invoice-item-amount">{currency(charge.amount, item.currency || "VND")}</div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="staff-detail-panel">
          <h4 className="staff-detail-title">Chi phí phát sinh</h4>
          {renderChargeEditor(item)}
        </div>

        <div className="staff-detail-panel">
          <h4 className="staff-detail-title">Liên quan</h4>
          <div className="staff-inline-meta">
            <span>
              <strong>Số xét nghiệm:</strong> {(item.labs || []).length}
            </span>
            <span>
              <strong>Số đơn thuốc:</strong> {(item.prescriptions || []).length}
            </span>
            <span>
              <strong>Xét nghiệm:</strong> {(item.labs || []).map((lab) => getLabTitle(lab)).join(", ") || "-"}
            </span>
            <span>
              <strong>Đơn thuốc:</strong>{" "}
              {(item.prescriptions || []).map((prescription, index) => getPrescriptionTitle(prescription, index)).join(" | ") || "-"}
            </span>
            <span>
              <strong>Thuốc đã cấp:</strong> {getDispensedMedicationSummary(item.prescriptions || []).join(", ") || "-"}
            </span>
          </div>
        </div>

        <div className="row between">
          <div className="muted">{item.readyForCashier ? "" : item.cashierBlockedReason || "Đã tất toán"}</div>
          {item.readyForCashier ? (
            <button className="btn primary" disabled={loadingId === item._id} onClick={() => handleCollect(item)}>
              {loadingId === item._id
                ? "Đang thu..."
                : `Thu tiền (${currency(item.paymentSummary?.balanceDue, item.currency || "VND")})`}
            </button>
          ) : (
            <span className="muted">Đã tất toán</span>
          )}
        </div>
      </CollapsibleRecord>
    );
  }

  return (
    <div className="stack-lg">
      <PageHero
        kicker="Thu ngân"
        title="Kiểm soát hóa đơn và bước thanh toán"
        description="Các hồ sơ thanh toán được tóm tắt trước theo số dư cần thu, còn phần chi phí chi tiết và chi phí phát sinh chỉ mở khi cần thao tác."
        stats={[
          { label: "Ca cần thu", value: pendingItems.length, note: "Hồ sơ sẵn sàng cho thu ngân" },
          { label: "Tổng cần thu", value: currency(totalPending), note: "Số dư còn lại của toàn bộ hồ sơ mở" },
          { label: "Đã xử lý", value: settledItems.length, note: "Hóa đơn đã tất toán hoặc chưa sẵn sàng" },
          { label: "Phí phát sinh", value: Object.values(drafts).flat().length, note: "Số dòng điều chỉnh đang soạn" },
        ]}
        aside={
          pendingItems[0] ? (
            <div className="staff-highlight-card">
              <div className="staff-kicker-badge">Hồ sơ cần thu trước</div>
              <h2 className="staff-highlight-title">{pendingItems[0].patient?.fullName || "Thanh toán"}</h2>
              <div className="staff-highlight-copy">
                {currency(pendingItems[0].paymentSummary?.balanceDue, pendingItems[0].currency || "VND")}
              </div>
            </div>
          ) : null
        }
      />

      <Reveal delay={80}>
        <Card title="Hóa đơn cần xử lý" subtitle="Worklist thu ngân gọn hơn nhưng vẫn giữ đủ ngữ cảnh bệnh án, cận lâm sàng và đơn thuốc">
          {message ? <div className="success-box">{message}</div> : null}
          {error ? <div className="error-box">{error}</div> : null}
          {!pendingItems.length ? (
            <div className="staff-empty-state">Chưa có ca cần xử lý.</div>
          ) : (
            <div className="staff-list-grid">{pendingItems.map(renderPaymentCard)}</div>
          )}
        </Card>
      </Reveal>

      <Reveal delay={140}>
        <Card title="Hóa đơn đã xử lý" subtitle="Các hồ sơ đã hoàn tất vẫn có thể mở lại để xem chi tiết khi cần đối soát">
          {!settledItems.length ? (
            <div className="staff-empty-state">Chưa có dữ liệu.</div>
          ) : (
            <div className="staff-list-grid">{settledItems.map(renderPaymentCard)}</div>
          )}
        </Card>
      </Reveal>
    </div>
  );
}
