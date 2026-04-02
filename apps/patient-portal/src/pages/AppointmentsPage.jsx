import React, { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import Card from "../components/Card.jsx";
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
  return "Xet nghiem";
}

function getPaymentLabel(item) {
  const appointmentStatus = String(item?.status || "").toUpperCase();
  const billing = item?.billing;
  const paymentSummary = billing?.paymentSummary;

  if (appointmentStatus === "CANCELLED") return "Da huy";
  if (!billing) return "Chua phat sinh hoa don";
  if (paymentSummary?.isSettled) return "Da tat toan";
  if (appointmentStatus === "DONE") return "Cho thu ngan quyet toan";
  if (Number(paymentSummary?.depositPaid || 0) > 0) return "Da thanh toan tam ung";
  return "Cho thanh toan";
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
    return <div className="muted">Chua co chi phi chi tiet.</div>;
  }

  return (
    <div className="invoice-item-list">
      {billing.billingItems.map((charge, index) => (
        <div className="invoice-item-row" key={`${charge.sourceKey || charge.sourceId || charge.title}-${index}`}>
          <div>
            <strong>{charge.title || "Chi phi"}</strong>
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
    return <div className="muted">Khong co don thuoc.</div>;
  }

  return (
    <div className="stack-md">
      {prescriptions.map((prescription) => (
        <div className="record-box" key={prescription._id}>
          <div className="row between">
            <div>
              <strong>Don thuoc</strong>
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
                  <th>Thuoc</th>
                  <th>Lieu dung</th>
                  <th>Tan suat</th>
                  <th>SL ke</th>
                  <th>SL da linh</th>
                  <th>Ghi chu</th>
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
    return <div className="muted">Khong co xet nghiem hien thi trong lan kham nay.</div>;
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
            <div><strong>Chi dinh:</strong> {lab.indication || "-"}</div>
            <div><strong>Tom tat:</strong> {lab.summary || "-"}</div>
            <div><strong>Bat thuong:</strong> {lab.isAbnormal ? "Co" : "Khong"}</div>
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
    <div className="record-box">
      <div className="row between">
        <div>
          <strong>{item.dateText || item.createdAtText || "-"}</strong>
          <div className="muted">
            {item.department?.name || "-"} | {item.staff?.fullName || "Chua chi dinh"}
          </div>
        </div>
        <div className="row auto-fit">
          <StatusBadge value={item.status} />
          <span className="badge">{getPaymentLabel(item)}</span>
        </div>
      </div>

      <div className="grid two-grid top-gap">
        <div>
          <strong>Khung gio:</strong> {item.slot?.startTime || "-"} - {item.slot?.endTime || "-"}
        </div>
        <div>
          <strong>Ly do kham:</strong> {item.reason || "-"}
        </div>
        <div>
          <strong>Cho kham:</strong>{" "}
          {waitStatus ? `${waitStatus.stage} | Ahead ${waitStatus.patientsAhead ?? 0}` : "-"}
        </div>
        <div>
          <strong>Trang thai thanh toan:</strong> {billing?.settlementStatus || "-"}
        </div>
      </div>

      {medicalRecord ? (
        <div className="top-gap">
          <strong>Thong tin lan kham</strong>
          <div className="list-rows top-gap">
            <div><strong>Chan doan:</strong> {medicalRecord.diagnosis?.name || "Chua co chan doan"}</div>
            <div><strong>Ma ICD:</strong> {medicalRecord.diagnosis?.code || "-"}</div>
            <div><strong>Trieu chung:</strong> {medicalRecord.chiefComplaint || "-"}</div>
            <div><strong>Ghi chu lam sang:</strong> {medicalRecord.clinicalNotes || "-"}</div>
          </div>
        </div>
      ) : null}

      <div className="top-gap">
        <strong>Don thuoc</strong>
        <div className="top-gap">
          <PrescriptionsTable prescriptions={visitHistory.prescriptions || []} />
        </div>
      </div>

      <div className="top-gap">
        <strong>Xet nghiem</strong>
        <div className="top-gap">
          <LabsList labs={visitHistory.labs || []} />
        </div>
      </div>

      {billing ? (
        <div className="top-gap">
          <strong>Chi phi va thanh toan</strong>
          <div className="invoice-summary-grid top-gap">
            <div className="stat-box">
              <div className="stat-label">Tien kham</div>
              <div className="stat-value">{currency(chargeSummary?.examAmount, billing.currency || "VND")}</div>
            </div>
            <div className="stat-box">
              <div className="stat-label">Thuoc</div>
              <div className="stat-value">{currency(chargeSummary?.medicationAmount, billing.currency || "VND")}</div>
            </div>
            <div className="stat-box">
              <div className="stat-label">Xet nghiem</div>
              <div className="stat-value">{currency(chargeSummary?.labAmount, billing.currency || "VND")}</div>
            </div>
            <div className="stat-box">
              <div className="stat-label">Chi phi khac</div>
              <div className="stat-value">{currency(chargeSummary?.otherAmount, billing.currency || "VND")}</div>
            </div>
            <div className="stat-box">
              <div className="stat-label">Tam ung da thu</div>
              <div className="stat-value">{currency(paymentSummary?.depositPaid, billing.currency || "VND")}</div>
            </div>
            <div className="stat-box">
              <div className="stat-label">Thu ngan da thu</div>
              <div className="stat-value">{currency(paymentSummary?.finalPaid, billing.currency || "VND")}</div>
            </div>
            <div className="stat-box">
              <div className="stat-label">Tong tien</div>
              <div className="stat-value">{currency(chargeSummary?.totalAmount, billing.currency || "VND")}</div>
            </div>
            <div className="stat-box">
              <div className="stat-label">Con lai</div>
              <div className="stat-value">{currency(paymentSummary?.amountOutstanding, billing.currency || "VND")}</div>
            </div>
          </div>

          {Number(billing.amountRefunded || 0) > 0 ? (
            <div className="muted top-gap">
              Da hoan tien: {currency(billing.amountRefunded, billing.currency || "VND")}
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
            ? "Lan kham nay da duoc tat toan."
            : String(item.status || "").toUpperCase() === "DONE"
              ? "Phan con lai do thu ngan xu ly tren staff portal."
              : "Trang nay chi de xem lich su va tra cuu thong tin lich kham."}
        </div>
        {canReschedule ? (
          <Link className="btn" to={`/booking?rescheduleId=${item._id}`}>
            Doi lich
          </Link>
        ) : deadlinePassed ? (
          <span className="muted">Da qua thoi gian dat lich hen.</span>
        ) : (
          <span className="muted">Khong co thao tac online khac tren man nay.</span>
        )}
      </div>
    </div>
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
        title="Lich su kham"
        subtitle="Trang nay chi hien thi lich kham va hoat dong lich su. Neu can doi lich, ban se duoc chuyen sang man hinh Dat lich/Doi lich."
        actions={[<Link key="booking" className="btn primary" to="/booking">Dat lich/Doi lich</Link>]}
      >
        {!items?.length ? (
          <div className="muted">Chua co lich su kham.</div>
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
