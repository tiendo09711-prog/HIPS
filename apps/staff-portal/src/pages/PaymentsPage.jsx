import React, { useEffect, useMemo, useState } from "react";
import Card from "../components/Card.jsx";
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
  return "Xet nghiem";
}

function getMedicationTitle(medication) {
  return medication?.drugName || medication?.drugCode || "Thuoc";
}

function getPrescriptionTitle(prescription, index = 0) {
  const medications = Array.isArray(prescription?.medications) ? prescription.medications : [];
  const names = medications.map(getMedicationTitle).filter(Boolean);
  if (names.length) return `Don ${index + 1}: ${names.join(", ")}`;
  return `Don ${index + 1}`;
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

  const pendingItems = useMemo(
    () => (items || []).filter((item) => item.readyForCashier),
    [items]
  );
  const settledItems = useMemo(
    () => (items || []).filter((item) => !item.readyForCashier),
    [items]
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
      setMessage(`Da thu tien va cap nhat hoa don ${item.invoiceNumber || item._id}.`);
    } catch (err) {
      setError(err.message || "Thu tien that bai");
    } finally {
      setLoadingId("");
    }
  }

  if (!caps.canManagePayments) {
    return (
      <Card title="Thu ngan">
        <div className="error-box">Tai khoan hien tai khong co quyen xu ly thanh toan.</div>
      </Card>
    );
  }

  function renderChargeEditor(item) {
    const rows = getDraftRows(item._id);

    return (
      <div className="stack-sm top-gap">
        {!rows.length ? <div className="muted">Chua co chi phi phat sinh do cashier nhap.</div> : null}
        {rows.map((row, index) => (
          <div className="grid two-grid" key={row.sourceKey || `${item._id}-charge-${index}`}>
            <div>
              <label>Ten chi phi</label>
              <input
                value={row.title}
                onChange={(event) => {
                  const nextRows = [...rows];
                  nextRows[index] = { ...row, title: event.target.value };
                  updateDraft(item._id, nextRows);
                }}
                placeholder="Thu thuat / vat tu / chi phi khac"
              />
            </div>
            <div>
              <label>So tien</label>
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
              <label>Mo ta</label>
              <input
                value={row.description}
                onChange={(event) => {
                  const nextRows = [...rows];
                  nextRows[index] = { ...row, description: event.target.value };
                  updateDraft(item._id, nextRows);
                }}
                placeholder="Chi tiet phat sinh"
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
                Bo dong nay
              </button>
            </div>
          </div>
        ))}
        <div className="section-actions">
          <button
            className="btn"
            type="button"
            onClick={() => updateDraft(item._id, [...rows, createEmptyCharge()])}
          >
            Them chi phi khac
          </button>
        </div>
      </div>
    );
  }

  function renderPaymentCard(item) {
    return (
      <div className="record-box" key={item._id}>
        <div className="row between">
          <div>
            <strong>{item.patient?.fullName || "-"}</strong>
            <div className="muted">
              {item.invoiceNumber || item._id} | {item.patient?.phone || "-"}
            </div>
          </div>
          <div className="row auto-fit">
            <StatusBadge value={item.status} />
            <StatusBadge value={item.settlementStatus} />
          </div>
        </div>

        <div className="grid two-grid top-gap">
          <div><strong>Ngay kham:</strong> {item.appointment?.scheduleId?.date || "-"}</div>
          <div><strong>Khung gio:</strong> {item.appointment?.slot?.startTime || "-"} - {item.appointment?.slot?.endTime || "-"}</div>
          <div><strong>Khoa:</strong> {item.appointment?.departmentId?.name || "-"}</div>
          <div><strong>Bac si:</strong> {item.appointment?.staffId?.fullName || "-"}</div>
        </div>

        {item.medicalRecord ? (
          <div className="top-gap">
            <strong>Thong tin kham</strong>
            <div className="list-rows top-gap">
              <div><strong>Chan doan:</strong> {item.medicalRecord.diagnosis?.name || "Chua co chan doan"}</div>
              <div><strong>Trieu chung:</strong> {item.medicalRecord.chiefComplaint || "-"}</div>
              <div><strong>Ghi chu:</strong> {item.medicalRecord.clinicalNotes || "-"}</div>
            </div>
          </div>
        ) : null}

        <div className="invoice-summary-grid top-gap">
          <div className="stat-box">
            <div className="stat-label">Tien kham</div>
            <div className="stat-value">{currency(item.chargeSummary?.examAmount, item.currency || "VND")}</div>
          </div>
          <div className="stat-box">
            <div className="stat-label">Tien thuoc</div>
            <div className="stat-value">{currency(item.chargeSummary?.medicationAmount, item.currency || "VND")}</div>
          </div>
          <div className="stat-box">
            <div className="stat-label">Tien xet nghiem</div>
            <div className="stat-value">{currency(item.chargeSummary?.labAmount, item.currency || "VND")}</div>
          </div>
          <div className="stat-box">
            <div className="stat-label">Chi phi khac</div>
            <div className="stat-value">{currency(item.chargeSummary?.otherAmount, item.currency || "VND")}</div>
          </div>
          <div className="stat-box">
            <div className="stat-label">Da dat coc</div>
            <div className="stat-value">{currency(item.paymentSummary?.depositPaid, item.currency || "VND")}</div>
          </div>
          <div className="stat-box">
            <div className="stat-label">Can thu cuoi cung</div>
            <div className="stat-value">{currency(item.paymentSummary?.balanceDue, item.currency || "VND")}</div>
          </div>
        </div>

        <div className="top-gap">
          <strong>Chi phi chi tiet</strong>
          {!item.billingItems?.length ? (
            <div className="muted top-gap">Chua co billing items.</div>
          ) : (
            <div className="invoice-item-list top-gap">
              {item.billingItems.map((charge, index) => (
                <div className="invoice-item-row" key={`${charge.sourceKey || charge.sourceId || charge.title}-${index}`}>
                  <div>
                    <strong>{charge.title || "Chi phi"}</strong>
                    <div className="muted">{charge.description || charge.itemType || "-"}</div>
                  </div>
                  <div className="invoice-item-amount">{currency(charge.amount, item.currency || "VND")}</div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="top-gap">
          <strong>Chi phi phat sinh do cashier cap nhat</strong>
          {renderChargeEditor(item)}
        </div>

        <div className="top-gap">
          <strong>Thong tin ho tro thu ngan</strong>
          <div className="list-rows top-gap">
            <div><strong>So xet nghiem:</strong> {(item.labs || []).length}</div>
            <div><strong>So don thuoc:</strong> {(item.prescriptions || []).length}</div>
            <div>
              <strong>Danh sach xet nghiem:</strong>{" "}
              {(item.labs || []).map((lab) => getLabTitle(lab)).join(", ") || "-"}
            </div>
            <div>
              <strong>Danh sach don thuoc:</strong>{" "}
              {(item.prescriptions || []).map((prescription, index) => getPrescriptionTitle(prescription, index)).join(" | ") || "-"}
            </div>
            <div>
              <strong>Thuoc da cap:</strong>{" "}
              {getDispensedMedicationSummary(item.prescriptions || []).join(", ") || "-"}
            </div>
          </div>
        </div>

        <div className="row between top-gap">
          <div className="muted">
            {item.readyForCashier
              ? "Cashier co the cap nhat chi phi phat sinh va thu phan con lai ngay tai day."
              : item.cashierBlockedReason || "Hoa don nay da duoc tat toan hoac khong con khoan can thu."}
          </div>
          {item.readyForCashier ? (
            <button
              className="btn primary"
              disabled={loadingId === item._id}
              onClick={() => handleCollect(item)}
            >
              {loadingId === item._id
                ? "Dang thu..."
                : `Thu tien va tat toan (${currency(item.paymentSummary?.balanceDue, item.currency || "VND")})`}
            </button>
          ) : (
            <span className="muted">Da tat toan</span>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="stack-lg">
      <Card
        title="Cong viec thu ngan sau kham"
        subtitle="Cashier xem cac ca da hoan tat, bo sung chi phi phat sinh neu can va thu phan con lai sau khi tru dat coc."
      >
        {message ? <div className="success-box">{message}</div> : null}
        {error ? <div className="error-box">{error}</div> : null}
        {!pendingItems.length ? (
          <div className="muted">Chua co ca kham nao can cashier xu ly.</div>
        ) : (
          <div className="stack-md">
            {pendingItems.map(renderPaymentCard)}
          </div>
        )}
      </Card>

      <Card
        title="Hoa don da xu ly"
        subtitle="Bao gom hoa don da xu ly va cac ca cung khoa chua du dieu kien thu ngan de doi chieu khi can."
      >
        {!settledItems.length ? (
          <div className="muted">Chua co hoa don nao da xu ly hoac cho doi dieu kien thu ngan.</div>
        ) : (
          <div className="stack-md">
            {settledItems.map(renderPaymentCard)}
          </div>
        )}
      </Card>
    </div>
  );
}
