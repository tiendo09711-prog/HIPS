import React, { useMemo, useState } from "react";
import Card from "../components/Card.jsx";
import CollapsibleRecord from "../components/CollapsibleRecord.jsx";
import PageHero from "../components/PageHero.jsx";
import Reveal from "../components/Reveal.jsx";
import StatusBadge from "../components/StatusBadge.jsx";
import { downloadCsv } from "../utils/documentExport.js";
import { getStaffCapabilities } from "../utils/staffAccess.js";

function currency(value, code = "VND") {
  try {
    return new Intl.NumberFormat("vi-VN", { style: "currency", currency: code }).format(value || 0);
  } catch {
    return `${value || 0} ${code}`;
  }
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

function buildInvoiceExportRows(item) {
  const chargeSummary = item?.chargeSummary || {};
  const paymentSummary = item?.paymentSummary || {};
  const currencyCode = item?.currency || "VND";
  const rows = [
    ["HIPS Pharmacy Bill", ""],
    ["Mã hóa đơn", item?.invoiceNumber || item?._id || ""],
    ["Bệnh nhân", item?.patient?.fullName || "-"],
    ["Số điện thoại", item?.patient?.phone || "-"],
    ["Ngày khám", item?.appointment?.scheduleId?.date || "-"],
    ["Khung giờ", `${item?.appointment?.slot?.startTime || "-"} - ${item?.appointment?.slot?.endTime || "-"}`],
    ["Khoa", item?.appointment?.departmentId?.name || "-"],
    ["Bác sỹ", item?.appointment?.staffId?.fullName || "-"],
    ["Tiền cọc đã thu", currency(paymentSummary.depositPaid, currencyCode)],
    ["Tiền khám", currency(chargeSummary.examAmount, currencyCode)],
    ["Tiền thuốc", currency(chargeSummary.medicationAmount, currencyCode)],
    ["Tiền xét nghiệm", currency(chargeSummary.labAmount, currencyCode)],
    ["Khoản khác", currency(chargeSummary.otherAmount, currencyCode)],
    ["Tổng chi phí", currency(chargeSummary.totalAmount, currencyCode)],
    ["Thu ngân đã thu", currency(paymentSummary.finalPaid, currencyCode)],
    ["Còn lại", currency(paymentSummary.amountOutstanding, currencyCode)],
    [],
    ["Chi tiết hạng mục", "", "", ""],
    ["Loại", "Tên", "Mô tả", "Thành tiền"],
  ];

  (item?.billingItems || []).forEach((charge) => {
    rows.push([
      charge.itemType || "-",
      charge.title || "Chi phí",
      charge.description || charge.note || "-",
      currency(charge.amount, currencyCode),
    ]);
  });

  rows.push([]);
  rows.push(["Đơn thuốc / thuốc đã cấp", "", "", ""]);
  rows.push(["Nguồn", "Tên", "Số lượng", "Giá trị"]);

  (item?.prescriptions || []).forEach((prescription, prescriptionIndex) => {
    const prescriptionTitle = getPrescriptionTitle(prescription, prescriptionIndex);
    (prescription?.medications || [])
      .filter((medication) => Number(medication?.dispensedQty || 0) > 0)
      .forEach((medication) => {
        rows.push([
          prescriptionTitle,
          getMedicationTitle(medication),
          String(Number(medication.dispensedQty || 0)),
          currency(medication.dispensedLineTotal || 0, currencyCode),
        ]);
      });
  });

  return rows;
}

function createBillFilename(item) {
  const invoiceNumber = String(item?.invoiceNumber || item?._id || "hoa-don").replace(/[^\w-]+/g, "-");
  return `${invoiceNumber}.csv`;
}

export default function PaymentsPage({ items, profile, onCollect }) {
  const [loadingId, setLoadingId] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const caps = getStaffCapabilities(profile);

  const pendingItems = useMemo(() => (items || []).filter((item) => item.readyForCashier), [items]);
  const blockedItems = useMemo(
    () => (items || []).filter((item) => !item.readyForCashier && Number(item.paymentSummary?.amountOutstanding || 0) > 0),
    [items]
  );
  const settledItems = useMemo(
    () => (items || []).filter((item) => Number(item.paymentSummary?.amountOutstanding || 0) <= 0),
    [items]
  );
  const totalPending = pendingItems.reduce((sum, item) => sum + Number(item.paymentSummary?.balanceDue || item.balanceDue || 0), 0);

  async function handleCollect(item) {
    if (!onCollect) return;
    setLoadingId(item._id);
    setError("");
    setMessage("");
    try {
      const invoice = await onCollect({
        id: item._id,
        method: "CASH",
      });
      if (invoice) {
        downloadCsv(createBillFilename(invoice), buildInvoiceExportRows(invoice));
      }
      setMessage(`Đã thu tiền chính xác cho hóa đơn ${item.invoiceNumber || item._id} và xuất bill Excel.`);
    } catch (err) {
      setError(err.message || "Thu tiền thất bại");
    } finally {
      setLoadingId("");
    }
  }

  function handleExport(item) {
    downloadCsv(createBillFilename(item), buildInvoiceExportRows(item));
  }

  if (!caps.canManagePayments) {
    return (
      <Card title="Thu ngân">
        <div className="error-box">Tài khoản hiện tại không có quyền xử lý thanh toán.</div>
      </Card>
    );
  }

  function renderPaymentCard(item) {
    return (
      <CollapsibleRecord
        key={item._id}
        title={item.patient?.fullName || "-"}
        subtitle={`${item.invoiceNumber || item._id} • ${item.patient?.phone || "-"}`}
        meta={`${item.appointment?.scheduleId?.date || "-"} • Cần thu: ${currency(item.paymentSummary?.balanceDue, item.currency || "VND")}`}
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
              <span><strong>Ngày khám:</strong> {item.appointment?.scheduleId?.date || "-"}</span>
              <span><strong>Khung giờ:</strong> {item.appointment?.slot?.startTime || "-"} - {item.appointment?.slot?.endTime || "-"}</span>
              <span><strong>Khoa:</strong> {item.appointment?.departmentId?.name || "-"}</span>
              <span><strong>Bác sỹ:</strong> {item.appointment?.staffId?.fullName || "-"}</span>
            </div>
          </div>

          {item.medicalRecord ? (
            <div className="staff-detail-panel">
              <h4 className="staff-detail-title">Thông tin khám</h4>
              <div className="staff-inline-meta">
                <span><strong>Chẩn đoán:</strong> {item.medicalRecord.diagnosis?.name || "Chưa có chẩn đoán"}</span>
                <span><strong>Triệu chứng:</strong> {item.medicalRecord.chiefComplaint || "-"}</span>
                <span><strong>Ghi chú:</strong> {item.medicalRecord.clinicalNotes || "-"}</span>
              </div>
            </div>
          ) : null}
        </div>

        <div className="invoice-summary-grid">
          <div className="stat-box"><div className="stat-label">Đặt cọc đã thu</div><div className="stat-value">{currency(item.paymentSummary?.depositPaid, item.currency || "VND")}</div></div>
          <div className="stat-box"><div className="stat-label">Tiền khám</div><div className="stat-value">{currency(item.chargeSummary?.examAmount, item.currency || "VND")}</div></div>
          <div className="stat-box"><div className="stat-label">Tiền thuốc</div><div className="stat-value">{currency(item.chargeSummary?.medicationAmount, item.currency || "VND")}</div></div>
          <div className="stat-box"><div className="stat-label">Tiền xét nghiệm</div><div className="stat-value">{currency(item.chargeSummary?.labAmount, item.currency || "VND")}</div></div>
          <div className="stat-box"><div className="stat-label">Tổng chi phí</div><div className="stat-value">{currency(item.chargeSummary?.totalAmount, item.currency || "VND")}</div></div>
          <div className="stat-box"><div className="stat-label">Cần thu tại quầy</div><div className="stat-value">{currency(item.paymentSummary?.balanceDue, item.currency || "VND")}</div></div>
        </div>

        <div className="staff-detail-panel">
          <h4 className="staff-detail-title">Chi phí chi tiết</h4>
          {!item.billingItems?.length ? (
            <div className="staff-empty-state">Chưa có hạng mục chi phí.</div>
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
          <h4 className="staff-detail-title">Liên quan dược sỹ</h4>
          <div className="staff-inline-meta">
            <span><strong>Số xét nghiệm:</strong> {(item.labs || []).length}</span>
            <span><strong>Số đơn thuốc:</strong> {(item.prescriptions || []).length}</span>
            <span><strong>Xét nghiệm:</strong> {(item.labs || []).map((lab) => getLabTitle(lab)).join(", ") || "-"}</span>
            <span><strong>Đơn thuốc:</strong> {(item.prescriptions || []).map((prescription, index) => getPrescriptionTitle(prescription, index)).join(" | ") || "-"}</span>
            <span><strong>Thuốc đã cấp:</strong> {getDispensedMedicationSummary(item.prescriptions || []).join(", ") || "-"}</span>
          </div>
        </div>

        {!item.readyForCashier && item.cashierBlockedReason ? (
          <div className="warning-box">{item.cashierBlockedReason}</div>
        ) : null}

        <div className="row between">
          <div className="muted">
            {Number(item.paymentSummary?.amountOutstanding || 0) <= 0
              ? "Hóa đơn đã tất toán."
              : "Thu ngân sẽ thu đúng số tiền còn lại đã được chốt từ hệ thống."}
          </div>
          <div className="section-actions">
            <button className="btn" type="button" onClick={() => handleExport(item)}>
              Xuất bill Excel
            </button>
            {item.readyForCashier ? (
              <button className="btn primary" disabled={loadingId === item._id} onClick={() => handleCollect(item)}>
                {loadingId === item._id ? "Đang thu..." : `Thu đúng ${currency(item.paymentSummary?.balanceDue, item.currency || "VND")}`}
              </button>
            ) : (
              <span className="muted">Chưa đủ điều kiện thu</span>
            )}
          </div>
        </div>
      </CollapsibleRecord>
    );
  }

  return (
    <div className="stack-lg">
      <PageHero
        kicker="Thu ngân"
        title="Kiểm soát hóa đơn và bước thanh toán"
        description="Cashier chỉ thu đúng số tiền còn lại sau khi ca khám hoàn tất và đơn thuốc đã được nhà thuốc xử lý. Bill được xuất ngay từ dữ liệu hóa đơn thật."
        stats={[
          { label: "Ca cần thu", value: pendingItems.length, note: "Đủ điều kiện thu ngân" },
          { label: "Tổng cần thu", value: currency(totalPending), note: "Số dư còn lại của các hóa đơn sẵn sàng" },
          { label: "Đang chờ", value: blockedItems.length, note: "Chờ nhà thuốc hoặc chờ hoàn tất khám" },
          { label: "Đã tất toán", value: settledItems.length, note: "Hóa đơn đã thu đủ" },
        ]}
      />

      <Reveal delay={80}>
        <Card title="Hóa đơn sẵn sàng thu">
          {message ? <div className="success-box">{message}</div> : null}
          {error ? <div className="error-box">{error}</div> : null}
          {!pendingItems.length ? (
            <div className="staff-empty-state">Chưa có hóa đơn nào đủ điều kiện thu.</div>
          ) : (
            <div className="staff-list-grid">{pendingItems.map(renderPaymentCard)}</div>
          )}
        </Card>
      </Reveal>

      <Reveal delay={120}>
        <Card title="Hóa đơn đang chờ xử lý nghiệp vụ">
          {!blockedItems.length ? (
            <div className="staff-empty-state">Không có hóa đơn bị chặn.</div>
          ) : (
            <div className="staff-list-grid">{blockedItems.map(renderPaymentCard)}</div>
          )}
        </Card>
      </Reveal>

      <Reveal delay={160}>
        <Card title="Hóa đơn đã tất toán">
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
