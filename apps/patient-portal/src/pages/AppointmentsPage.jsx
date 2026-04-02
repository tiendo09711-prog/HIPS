import React, { useEffect, useMemo, useState } from "react";
import Card from "../components/Card.jsx";
import StatusBadge from "../components/StatusBadge.jsx";
import { patientApi } from "../api/patientApi.js";

const BOOKING_DEPOSIT = 50000;

function todayISO() {
  return new Date().toISOString().slice(0, 10);
}

function currency(value, code = "VND") {
  try {
    return new Intl.NumberFormat("vi-VN", { style: "currency", currency: code }).format(value || 0);
  } catch {
    return `${value || 0} ${code}`;
  }
}

function createSlotKey(scheduleId, slot) {
  return JSON.stringify({
    scheduleId,
    startTime: slot.startTime,
    endTime: slot.endTime,
  });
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
  if (Number(paymentSummary?.depositPaid || 0) > 0) return "Da dat coc";
  return "Cho dat coc";
}

function MockQrCode() {
  const cells = [
    "111111001010111111",
    "100001101010100001",
    "101101001010101101",
    "101101111010101101",
    "101101001110101101",
    "100001001000100001",
    "111111101010111111",
    "000000000000000000",
    "111011101110100010",
    "001000001001001110",
    "111010111101111010",
    "100011000111001000",
    "001110111000101110",
    "000000000000000000",
    "111111001101100010",
    "100001100100011100",
    "101101001111010010",
    "100001110001011110",
    "111111001101000100",
  ];

  return (
    <div className="mock-qr" aria-hidden="true">
      {cells.join("").split("").map((cell, index) => (
        <span key={index} className={`mock-qr-cell${cell === "1" ? " active" : ""}`} />
      ))}
    </div>
  );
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

function VisitHistoryCard({ item, loadingId, waitStatus, onCancel, onStartReschedule }) {
  const billing = item.billing;
  const visitHistory = item.visitHistory || {};
  const medicalRecord = visitHistory.medicalRecord;
  const paymentSummary = billing?.paymentSummary;
  const chargeSummary = billing?.chargeSummary;
  const canCancel = ["PENDING", "CONFIRMED"].includes(String(item.status || "").toUpperCase());

  return (
    <div className="record-box" key={item._id}>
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
              <div className="stat-label">Da dat coc</div>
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
              : "He thong giu nguyen dat coc 50.000d trong luong booking."}
        </div>
        <div className="row auto-fit compact-actions">
          {canCancel ? (
            <>
              <button className="btn" disabled={loadingId === item._id} onClick={() => onCancel(item._id)}>
                {loadingId === item._id ? "Dang huy..." : "Huy lich"}
              </button>
              <button className="btn" type="button" onClick={() => onStartReschedule(item._id)}>
                Doi lich
              </button>
            </>
          ) : (
            <span className="muted">Khong co thao tac online sau khi kham.</span>
          )}
        </div>
      </div>
    </div>
  );
}

export default function AppointmentsPage({ items, waitStatuses, onCancel, onCreate, onReschedule }) {
  const [loadingId, setLoadingId] = useState("");
  const [saving, setSaving] = useState(false);
  const [scheduleLoading, setScheduleLoading] = useState(false);
  const [paymentLoading, setPaymentLoading] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [date, setDate] = useState(todayISO());
  const [schedules, setSchedules] = useState([]);
  const [selectedSlotKey, setSelectedSlotKey] = useState("");
  const [reason, setReason] = useState("");
  const [rescheduleTargetId, setRescheduleTargetId] = useState("");
  const [pendingPayment, setPendingPayment] = useState(null);

  const waitStatusMap = useMemo(
    () => new Map((waitStatuses || []).map((item) => [item._id, item.waitStatus || null])),
    [waitStatuses]
  );

  useEffect(() => {
    loadSchedules(date).catch(() => null);
  }, [date]);

  async function loadSchedules(selectedDate) {
    setScheduleLoading(true);
    setError("");
    setSelectedSlotKey("");
    setPendingPayment(null);
    try {
      const res = await patientApi.getSchedules({ date: selectedDate });
      setSchedules(res.items || []);
    } catch (err) {
      setError(err.message || "Khong tai duoc lich kham");
    } finally {
      setScheduleLoading(false);
    }
  }

  async function handleCancel(id) {
    if (!onCancel) return;
    setLoadingId(id);
    setError("");
    setMessage("");
    try {
      await onCancel(id);
      setMessage("Da huy lich hen. Neu da dat coc, he thong se xu ly refund theo luong hien co.");
    } catch (err) {
      setError(err.message || "Khong the huy lich hen");
    } finally {
      setLoadingId("");
    }
  }

  function buildPayloadFromSelection() {
    if (!selectedSlotKey) {
      throw new Error("Vui long chon slot kham.");
    }

    let selectedSlot;
    try {
      selectedSlot = JSON.parse(selectedSlotKey);
    } catch {
      throw new Error("Khong doc duoc slot da chon.");
    }

    const { scheduleId, startTime, endTime } = selectedSlot || {};
    const schedule = schedules.find((item) => item._id === scheduleId);
    if (!schedule) {
      throw new Error("Khong tim thay lich kham da chon.");
    }

    return {
      schedule,
      payload: {
        scheduleId,
        departmentId: schedule.department?._id || schedule.departmentId,
        staffId: schedule.staff?._id || schedule.staffId,
        slot: { startTime, endTime },
        reason,
      },
    };
  }

  async function handleSubmit() {
    setError("");
    setMessage("");

    let nextSelection;
    try {
      nextSelection = buildPayloadFromSelection();
    } catch (err) {
      setError(err.message || "Khong tao duoc lich hen");
      return;
    }

    if (rescheduleTargetId) {
      setSaving(true);
      try {
        await onReschedule(rescheduleTargetId, nextSelection.payload);
        setMessage("Da doi lich thanh cong.");
        setRescheduleTargetId("");
        setReason("");
        setSelectedSlotKey("");
      } catch (err) {
        setError(err.message || "Khong luu duoc lich hen");
      } finally {
        setSaving(false);
      }
      return;
    }

    setPendingPayment(nextSelection);
  }

  async function handleConfirmPayment() {
    if (!pendingPayment) {
      setError("Vui long chon slot kham truoc khi thanh toan.");
      return;
    }

    setPaymentLoading(true);
    setError("");
    setMessage("");
    try {
      await onCreate({
        ...pendingPayment.payload,
        paymentConfirmed: true,
      });
      setMessage("Da thanh toan dat coc va tao lich hen thanh cong.");
      setPendingPayment(null);
      setReason("");
      setSelectedSlotKey("");
    } catch (err) {
      setError(err.message || "Khong the xac nhan thanh toan");
    } finally {
      setPaymentLoading(false);
    }
  }

  return (
    <div className="stack-lg">
      <Card
        title={rescheduleTargetId ? "Doi lich kham" : "Dat lich moi"}
        subtitle="Benh nhan chi thanh toan online khoan giu cho 50.000d trong luong booking. Phan con lai sau kham se do thu ngan xu ly."
      >
        <div className="grid two-grid">
          <div>
            <label>Ngay kham</label>
            <input type="date" value={date} onChange={(event) => setDate(event.target.value)} />
          </div>
          <div>
            <label>Ly do kham</label>
            <input value={reason} onChange={(event) => setReason(event.target.value)} placeholder="Mo ta ngan gon" />
          </div>
        </div>

        {scheduleLoading ? <div className="loading-box top-gap">Dang tai lich trong ngay...</div> : null}

        {!scheduleLoading ? (
          <div className="stack-md top-gap">
            {(schedules || []).map((schedule) => (
              <div className="record-box" key={schedule._id}>
                <div className="row between">
                  <div>
                    <strong>{schedule.department?.name || "-"}</strong>
                    <div className="muted">{schedule.staff?.fullName || "-"}</div>
                  </div>
                  <span className="badge">{schedule.date || "-"}</span>
                </div>
                <div className="row auto-fit top-gap">
                  {(schedule.slots || []).map((slot, index) => {
                    const remain = Number(slot.capacity || 0) - Number(slot.bookedCount || 0);
                    const slotKey = createSlotKey(schedule._id, slot);
                    return (
                      <button
                        key={`${schedule._id}-${index}`}
                        type="button"
                        className={`btn${selectedSlotKey === slotKey ? " primary" : ""}`}
                        disabled={remain <= 0}
                        onClick={() => {
                          setSelectedSlotKey(slotKey);
                          setPendingPayment(null);
                        }}
                      >
                        {slot.startTime}-{slot.endTime} ({remain}/{slot.capacity || 0})
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
            {!schedules.length ? <div className="muted">Khong co lich phu hop trong ngay da chon.</div> : null}
          </div>
        ) : null}

        {message ? <div className="success-box top-gap">{message}</div> : null}
        {error ? <div className="error-box top-gap">{error}</div> : null}

        <div className="section-actions top-gap">
          <button className="btn primary" type="button" disabled={saving || !selectedSlotKey} onClick={handleSubmit}>
            {saving ? "Dang luu..." : rescheduleTargetId ? "Xac nhan doi lich" : "Tiep tuc dat coc"}
          </button>
          {rescheduleTargetId ? (
            <button
              className="btn"
              type="button"
              onClick={() => {
                setRescheduleTargetId("");
                setPendingPayment(null);
                setMessage("");
              }}
            >
              Huy doi lich
            </button>
          ) : null}
        </div>
      </Card>

      {pendingPayment && !rescheduleTargetId ? (
        <Card
          title="Thanh toan giu cho"
          subtitle="Khoan 50.000d duoc xac nhan trong luong dat lich. Sau khi den kham, thu ngan se chot phan chi phi con lai."
        >
          <div className="payment-qr-shell">
            <MockQrCode />
            <div className="stack-md">
              <div className="record-box">
                <div><strong>Ngay kham:</strong> {pendingPayment.schedule?.date || "-"}</div>
                <div><strong>Khung gio:</strong> {pendingPayment.payload.slot.startTime} - {pendingPayment.payload.slot.endTime}</div>
                <div><strong>Khoa/Phong:</strong> {pendingPayment.schedule?.department?.name || "-"}</div>
                <div><strong>Bac si:</strong> {pendingPayment.schedule?.staff?.fullName || "-"}</div>
              </div>

              <div className="list-rows">
                <div><strong>Nguoi nhan:</strong> HIPS Hospital</div>
                <div><strong>Noi dung:</strong> Dat coc giu cho lich hen</div>
                <div><strong>So tien:</strong> {currency(BOOKING_DEPOSIT)}</div>
              </div>

              <div className="section-actions">
                <button className="btn primary" type="button" disabled={paymentLoading} onClick={handleConfirmPayment}>
                  {paymentLoading ? "Dang xac nhan..." : "Toi da thanh toan thanh cong"}
                </button>
                <button className="btn" type="button" disabled={paymentLoading} onClick={() => setPendingPayment(null)}>
                  Quay lai chon slot
                </button>
              </div>
            </div>
          </div>
        </Card>
      ) : null}

      <Card
        title="Lich su kham"
        subtitle="Moi lan kham gom thong tin lich hen, chan doan, thuoc, xet nghiem, chi phi, dat coc va trang thai thanh toan cuoi cung."
      >
        {!items?.length ? (
          <div className="muted">Chua co lich su kham.</div>
        ) : (
          <div className="stack-md">
            {items.map((item) => (
              <VisitHistoryCard
                key={item._id}
                item={item}
                loadingId={loadingId}
                waitStatus={waitStatusMap.get(item._id)}
                onCancel={handleCancel}
                onStartReschedule={(appointmentId) => {
                  setRescheduleTargetId(appointmentId);
                  setPendingPayment(null);
                  setMessage("");
                  setError("");
                }}
              />
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
