import React, { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import Card from "../components/Card.jsx";
import CollapsibleRecord from "../components/CollapsibleRecord.jsx";
import StatusBadge from "../components/StatusBadge.jsx";

function todayISO() {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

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
  if (typeof lab?.testCatalog === "string" && lab.testCatalog) return lab.testCatalog;
  if (typeof lab?.testCatalog === "object" && lab?.testCatalog?.name) return lab.testCatalog.name;
  return "Xét nghiệm";
}

function getPaymentLabel(item) {
  const appointmentStatus = String(item?.status || "").toUpperCase();
  const billing = item?.billing;
  const paymentSummary = billing?.paymentSummary;

  if (appointmentStatus === "CANCELLED") return "Đã hủy";
  if (!billing) return "Chưa phát sinh hóa đơn";
  if (paymentSummary?.isSettled) return "Đã tất toán";
  if (appointmentStatus === "DONE") return "Chờ thu ngân quyết toán";
  if (Number(paymentSummary?.depositPaid || 0) > 0) return "Đã thanh toán tạm ứng";
  return "Chờ thanh toán";
}

function getAppointmentDate(item) {
  return item?.schedule?.date || item?.scheduleId?.date || item?.dateText || "";
}

function canRescheduleAppointment(item, referenceDate) {
  const status = String(item?.status || "").toUpperCase();
  const date = getAppointmentDate(item);
  return ["PENDING", "CONFIRMED"].includes(status) && Boolean(date && date >= referenceDate);
}

function isRescheduleDeadlinePassed(item, referenceDate) {
  const status = String(item?.status || "").toUpperCase();
  const date = getAppointmentDate(item);
  return ["PENDING", "CONFIRMED"].includes(status) && Boolean(date && date < referenceDate);
}

function BillingItems({ billing }) {
  if (!billing?.billingItems?.length) {
    return <div className="muted">Chưa có chi phí chi tiết.</div>;
  }

  return (
    <div className="invoice-item-list">
      {billing.billingItems.map((charge, index) => (
        <div className="invoice-item-row" key={`${charge.sourceKey || charge.sourceId || charge.title}-${index}`}>
          <div>
            <strong>{charge.title || "Chi phí"}</strong>
            <div className="muted">{charge.description || charge.itemType || "-"}</div>
          </div>
          <div className="invoice-item-amount">{currency(charge.amount, billing.currency || "VND")}</div>
        </div>
      ))}
    </div>
  );
}

function PrescriptionsTable({ prescriptions }) {
  if (!prescriptions?.length) {
    return <div className="muted">Không có đơn thuốc.</div>;
  }

  return (
    <div className="stack-md">
      {prescriptions.map((prescription) => (
        <div className="record-box" key={prescription._id}>
          <div className="row between">
            <div>
              <strong>Đơn thuốc</strong>
              <div className="muted">{prescription.createdAtText || "-"}</div>
            </div>
            <div className="row auto-fit">
              <StatusBadge value={prescription.status} />
              <StatusBadge value={prescription.dispensingStatus} />
            </div>
          </div>
          <div className="table-wrap top-gap">
            <table className="table">
              <thead>
                <tr>
                  <th>Thuốc</th>
                  <th>Liều dùng</th>
                  <th>Tần suất</th>
                  <th>SL kê</th>
                  <th>SL đã lĩnh</th>
                  <th>Ghi chú</th>
                </tr>
              </thead>
              <tbody>
                {(prescription.medications || []).map((medication, index) => (
                  <tr key={`${prescription._id}-${index}`}>
                    <td>{medication.drugName || medication.drugCode || "-"}</td>
                    <td>
                      {medication.dose ?? "-"} {medication.unit || ""}
                    </td>
                    <td>{medication.frequency || "-"}</td>
                    <td>{medication.quantity ?? "-"}</td>
                    <td>{medication.dispensedQty ?? 0}</td>
                    <td>{medication.note || medication.dispenseNote || "-"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ))}
    </div>
  );
}

function LabsList({ labs }) {
  if (!labs?.length) {
    return <div className="muted">Không có xét nghiệm hiển thị trong lần khám này.</div>;
  }

  return (
    <div className="stack-md">
      {labs.map((lab) => (
        <div className="record-box" key={lab._id}>
          <div className="row between">
            <div>
              <strong>{getLabTitle(lab)}</strong>
              <div className="muted">{lab.testGroup || "-"}</div>
            </div>
            <div className="row auto-fit">
              <StatusBadge value={lab.status} />
              <span className="badge">{lab.verifiedAtText || lab.finalizedAtText || lab.resultAtText || "-"}</span>
            </div>
          </div>
          <div className="list-rows top-gap">
            <div><strong>Chỉ định:</strong> {lab.indication || "-"}</div>
            <div><strong>Tóm tắt:</strong> {lab.summary || "-"}</div>
            <div><strong>Bất thường:</strong> {lab.isAbnormal ? "Có" : "Không"}</div>
          </div>
        </div>
      ))}
    </div>
  );
}

function VisitHistoryCard({ item, waitStatus, referenceDate }) {
  const billing = item.billing;
  const visitHistory = item.visitHistory || {};
  const medicalRecord = visitHistory.medicalRecord;
  const paymentSummary = billing?.paymentSummary;
  const chargeSummary = billing?.chargeSummary;
  const canReschedule = canRescheduleAppointment(item, referenceDate);
  const deadlinePassed = isRescheduleDeadlinePassed(item, referenceDate);

  return (
    <CollapsibleRecord
      title={item.dateText || item.createdAtText || "-"}
      subtitle={`${item.department?.name || "-"} | ${item.staff?.fullName || "Chưa chỉ định"}`}
      meta={
        <span className="muted">
          {item.slot?.startTime || "-"} - {item.slot?.endTime || "-"} • {getPaymentLabel(item)}
        </span>
      }
      badges={
        <>
          <StatusBadge value={item.status} />
          <span className="badge">{getPaymentLabel(item)}</span>
        </>
      }
    >
      <div className="grid two-grid">
        <div>
          <strong>Khung giờ:</strong> {item.slot?.startTime || "-"} - {item.slot?.endTime || "-"}
        </div>
        <div>
          <strong>Lý do khám:</strong> {item.reason || "-"}
        </div>
        <div>
          <strong>Chờ khám:</strong> {waitStatus ? `${waitStatus.stage} | Ahead ${waitStatus.patientsAhead ?? 0}` : "-"}
        </div>
        <div>
          <strong>Trạng thái thanh toán:</strong> {billing?.settlementStatus || "-"}
        </div>
      </div>

      {medicalRecord ? (
        <div className="top-gap">
          <strong>Thông tin lần khám</strong>
          <div className="list-rows top-gap">
            <div><strong>Chẩn đoán:</strong> {medicalRecord.diagnosis?.name || "Chưa có chẩn đoán"}</div>
            <div><strong>Mã ICD:</strong> {medicalRecord.diagnosis?.code || "-"}</div>
            <div><strong>Triệu chứng:</strong> {medicalRecord.chiefComplaint || "-"}</div>
            <div><strong>Ghi chú lâm sàng:</strong> {medicalRecord.clinicalNotes || "-"}</div>
          </div>
        </div>
      ) : null}

      <div className="top-gap">
        <strong>Đơn thuốc</strong>
        <div className="top-gap">
          <PrescriptionsTable prescriptions={visitHistory.prescriptions || []} />
        </div>
      </div>

      <div className="top-gap">
        <strong>Xét nghiệm</strong>
        <div className="top-gap">
          <LabsList labs={visitHistory.labs || []} />
        </div>
      </div>

      {billing ? (
        <div className="top-gap">
          <strong>Chi phí và thanh toán</strong>
          <div className="invoice-summary-grid top-gap">
            <div className="stat-box">
              <div className="stat-label">Tiền khám</div>
              <div className="stat-value">{currency(chargeSummary?.examAmount, billing.currency || "VND")}</div>
            </div>
            <div className="stat-box">
              <div className="stat-label">Thuốc</div>
              <div className="stat-value">{currency(chargeSummary?.medicationAmount, billing.currency || "VND")}</div>
            </div>
            <div className="stat-box">
              <div className="stat-label">Xét nghiệm</div>
              <div className="stat-value">{currency(chargeSummary?.labAmount, billing.currency || "VND")}</div>
            </div>
            <div className="stat-box">
              <div className="stat-label">Chi phí khác</div>
              <div className="stat-value">{currency(chargeSummary?.otherAmount, billing.currency || "VND")}</div>
            </div>
            <div className="stat-box">
              <div className="stat-label">Tạm ứng đã thu</div>
              <div className="stat-value">{currency(paymentSummary?.depositPaid, billing.currency || "VND")}</div>
            </div>
            <div className="stat-box">
              <div className="stat-label">Thu ngân đã thu</div>
              <div className="stat-value">{currency(paymentSummary?.finalPaid, billing.currency || "VND")}</div>
            </div>
            <div className="stat-box">
              <div className="stat-label">Tổng tiền</div>
              <div className="stat-value">{currency(chargeSummary?.totalAmount, billing.currency || "VND")}</div>
            </div>
            <div className="stat-box">
              <div className="stat-label">Còn lại</div>
              <div className="stat-value">{currency(paymentSummary?.amountOutstanding, billing.currency || "VND")}</div>
            </div>
          </div>

          {Number(billing.amountRefunded || 0) > 0 ? (
            <div className="muted top-gap">
              Đã hoàn tiền: {currency(billing.amountRefunded, billing.currency || "VND")}
            </div>
          ) : null}

          <div className="top-gap">
            <BillingItems billing={billing} />
          </div>
        </div>
      ) : null}

      <div className="row between top-gap">
        <div className="muted">
          {paymentSummary?.isSettled
            ? "Lần khám này đã được tất toán."
            : String(item.status || "").toUpperCase() === "DONE"
              ? "Các cập nhật thanh toán bổ sung sẽ được bệnh viện ghi nhận sau khi hoàn tất đối soát."
              : "Bạn có thể xem lại toàn bộ thông tin liên quan đến lần khám tại đây."}
        </div>
        {canReschedule ? (
          <Link className="btn" to={`/reschedule?rescheduleId=${item._id}`}>
            Đổi lịch
          </Link>
        ) : deadlinePassed ? (
          <span className="muted">Đã quá thời gian đổi lịch hẹn.</span>
        ) : (
          <span className="muted">Hiện chưa có thao tác bổ sung cho lịch khám này.</span>
        )}
      </div>
    </CollapsibleRecord>
  );
}

export default function AppointmentsPage({ items, waitStatuses }) {
  const [referenceDate] = useState(() => todayISO());
  const waitStatusMap = useMemo(
    () => new Map((waitStatuses || []).map((item) => [item._id, item.waitStatus || null])),
    [waitStatuses]
  );

  return (
    <div className="stack-lg">
      <Card
        title="Lịch sử khám"
        subtitle="Trang này chỉ hiển thị lịch khám và hoạt động lịch sử. Nếu cần đổi lịch, bạn sẽ được chuyển sang màn hình riêng để thao tác."
        actions={[
          <Link key="booking" className="btn primary" to="/booking">Đặt lịch</Link>,
          <Link key="reschedule" className="btn" to="/reschedule">Đổi lịch</Link>,
        ]}
      >
        {!items?.length ? (
          <div className="muted">Chưa có lịch sử khám.</div>
        ) : (
          <div className="stack-md">
            {items.map((item) => (
              <VisitHistoryCard
                key={item._id}
                item={item}
                waitStatus={waitStatusMap.get(item._id)}
                referenceDate={referenceDate}
              />
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
