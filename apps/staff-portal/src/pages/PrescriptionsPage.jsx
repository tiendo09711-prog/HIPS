import React, { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import Card from "../components/Card.jsx";
import CollapsibleRecord from "../components/CollapsibleRecord.jsx";
import PageHero from "../components/PageHero.jsx";
import Reveal from "../components/Reveal.jsx";
import StatusBadge from "../components/StatusBadge.jsx";
import { getStaffCapabilities } from "../utils/staffAccess.js";

function blankMedication() {
  return {
    inventoryDrugId: "",
    drugCode: "",
    drugName: "",
    dose: "",
    unit: "",
    frequency: "",
    days: "",
    quantity: "",
    note: "",
  };
}

function emptyForm() {
  return {
    id: "",
    clinicalStatus: "DRAFT",
    medications: [blankMedication()],
  };
}

function createReviewForm() {
  return { reviewNote: "", counselingNote: "" };
}

function createDispenseForm(item = null) {
  return {
    instructionNote: item?.instructionNote || "",
    instructionConfirmed: Boolean(item?.instructionConfirmed),
    counselingNote: item?.counselingNote || "",
    medications: (item?.medications || []).map((medication) => ({
      drugCode: medication.drugCode || "",
      drugName: medication.drugName || "",
      quantity: medication.quantity ?? "",
      dispensedQty: medication.dispensedQty ?? 0,
      currentStock: medication.currentStock ?? null,
      dispenseNote: medication.dispenseNote || "",
      dispensedUnitPriceSnapshot: medication.dispensedUnitPriceSnapshot ?? medication.quotedUnitPrice ?? medication.currentSellingPrice ?? 0,
    })),
  };
}

function getClinicalLabel(value) {
  switch (String(value || "").toUpperCase()) {
    case "DRAFT":
      return "Ban nhap";
    case "SENT_TO_PHARMACY":
      return "Da gui nha thuoc";
    case "CANCELLED_BY_DOCTOR":
      return "Bac sy da huy";
    default:
      return value || "-";
  }
}

function getPharmacyLabel(value) {
  switch (String(value || "").toUpperCase()) {
    case "PENDING_PHARMACY":
      return "Cho duoc sy";
    case "PHARMACY_REVIEWING":
      return "Dang ra soat";
    case "READY_TO_DISPENSE":
      return "San sang cap phat";
    case "PARTIALLY_DISPENSED":
      return "Cap phat mot phan";
    case "DISPENSED":
      return "Da cap phat";
    case "NOT_PURCHASED":
      return "Khong mua";
    case "VOIDED_BY_PHARMACY":
      return "Vo hieu boi nha thuoc";
    default:
      return value || "-";
  }
}

function getDefaultAppointmentId(appointments = []) {
  return appointments.find((item) => !["CANCELLED", "NO_SHOW"].includes(String(item?.status || "").toUpperCase()))?._id || "";
}

export default function PrescriptionsPage({
  appointments,
  contexts,
  worklist,
  inventoryItems,
  profile,
  onOpenContext,
  onSave,
  onSendToPharmacy,
  onCancelPrescription,
  onApprove,
  onDispense,
  onMarkNotPurchased,
  onVoidPrescription,
}) {
  const [searchParams] = useSearchParams();
  const caps = getStaffCapabilities(profile);
  const requestedAppointmentId = searchParams.get("appointmentId") || "";
  const [appointmentId, setAppointmentId] = useState(requestedAppointmentId || getDefaultAppointmentId(appointments));
  const [selectedId, setSelectedId] = useState("");
  const [form, setForm] = useState(emptyForm());
  const [reviewTargetId, setReviewTargetId] = useState("");
  const [reviewForm, setReviewForm] = useState(createReviewForm());
  const [dispenseTargetId, setDispenseTargetId] = useState("");
  const [dispenseForm, setDispenseForm] = useState(createDispenseForm());
  const [pharmacyReasonTarget, setPharmacyReasonTarget] = useState({ id: "", mode: "" });
  const [pharmacyReason, setPharmacyReason] = useState("");
  const [saving, setSaving] = useState(false);
  const [workingId, setWorkingId] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const context = appointmentId ? contexts[appointmentId] || null : null;
  const prescriptions = useMemo(() => (caps.canPrescribe ? context?.prescriptions || [] : worklist || []), [caps.canPrescribe, context, worklist]);
  const selectedPrescription = useMemo(() => prescriptions.find((item) => item._id === selectedId) || null, [prescriptions, selectedId]);
  const appointment = useMemo(() => (appointments || []).find((item) => item._id === appointmentId) || null, [appointments, appointmentId]);
  const inventoryByCode = useMemo(() => new Map((inventoryItems || []).map((item) => [String(item.drugCode || "").toUpperCase(), item])), [inventoryItems]);

  useEffect(() => {
    if (!caps.canPrescribe) return;
    if (!appointmentId || !contexts[appointmentId]) {
      if (!appointmentId && appointments?.length) {
        setAppointmentId(getDefaultAppointmentId(appointments));
      }
      return;
    }
  }, [appointmentId, appointments, caps.canPrescribe, contexts]);

  useEffect(() => {
    if (!caps.canPrescribe || !appointmentId || contexts[appointmentId]) return;
    setLoading(true);
    onOpenContext(appointmentId)
      .catch((err) => setError(err.message || "Khong tai duoc du lieu don thuoc"))
      .finally(() => setLoading(false));
  }, [appointmentId, caps.canPrescribe, contexts, onOpenContext]);

  useEffect(() => {
    if (!selectedPrescription) {
      setForm(emptyForm());
      return;
    }

    setForm({
      id: selectedPrescription._id,
      clinicalStatus: selectedPrescription.clinicalStatus || "DRAFT",
      medications: (selectedPrescription.medications || []).map((item) => ({
        inventoryDrugId: item.inventoryDrugId || "",
        drugCode: item.drugCode || "",
        drugName: item.drugName || "",
        dose: item.dose ?? "",
        unit: item.unit || "",
        frequency: item.frequency || "",
        days: item.days ?? "",
        quantity: item.quantity ?? "",
        note: item.note || "",
      })),
    });
  }, [selectedPrescription]);

  function updateMedication(index, key, value) {
    setForm((prev) => ({
      ...prev,
      medications: prev.medications.map((item, itemIndex) => {
        if (itemIndex !== index) return item;
        const next = { ...item, [key]: value };
        if (key === "drugCode") {
          const stock = inventoryByCode.get(String(value || "").toUpperCase());
          if (stock) {
            next.inventoryDrugId = stock._id;
            next.drugCode = stock.drugCode;
            next.drugName = stock.drugName;
          }
        }
        return next;
      }),
    }));
  }

  function updateDispenseMedication(index, key, value) {
    setDispenseForm((prev) => ({
      ...prev,
      medications: prev.medications.map((item, itemIndex) => (itemIndex === index ? { ...item, [key]: value } : item)),
    }));
  }

  async function handleSaveDraft(event) {
    event.preventDefault();
    if (!appointmentId || !appointment?.patient?._id) return;

    setSaving(true);
    setMessage("");
    setError("");
    try {
      await onSave({
        id: form.id,
        appointmentId,
        patientId: appointment.patient._id,
        clinicalStatus: "DRAFT",
        medications: form.medications
          .filter((item) => item.drugCode || item.drugName)
          .map((item) => ({
            ...item,
            dose: item.dose === "" ? null : Number(item.dose),
            days: item.days === "" ? null : Number(item.days),
            quantity: item.quantity === "" ? null : Number(item.quantity),
          })),
      });
      setMessage(form.id ? "Da cap nhat ban nhap don thuoc." : "Da tao ban nhap don thuoc.");
      if (!form.id) setForm(emptyForm());
    } catch (err) {
      setError(err.message || "Khong luu duoc don thuoc");
    } finally {
      setSaving(false);
    }
  }

  async function handleSend(item) {
    setWorkingId(item._id);
    setMessage("");
    setError("");
    try {
      await onSendToPharmacy({ id: item._id, appointmentId });
      setMessage("Da gui don sang nha thuoc.");
    } catch (err) {
      setError(err.message || "Khong gui duoc don thuoc");
    } finally {
      setWorkingId("");
    }
  }

  async function handleCancel(item) {
    setWorkingId(item._id);
    setMessage("");
    setError("");
    try {
      await onCancelPrescription({ id: item._id, appointmentId });
      setMessage("Da huy don thuoc.");
    } catch (err) {
      setError(err.message || "Khong huy duoc don thuoc");
    } finally {
      setWorkingId("");
    }
  }

  async function handleReviewSubmit(itemId) {
    setWorkingId(itemId);
    setMessage("");
    setError("");
    try {
      await onApprove({
        id: itemId,
        reviewNote: reviewForm.reviewNote,
        counselingNote: reviewForm.counselingNote,
      });
      setReviewTargetId("");
      setReviewForm(createReviewForm());
      setMessage("Da ra soat va chot bao gia don thuoc.");
    } catch (err) {
      setError(err.message || "Khong ra soat duoc don thuoc");
    } finally {
      setWorkingId("");
    }
  }

  async function handleDispenseSubmit(itemId) {
    setWorkingId(itemId);
    setMessage("");
    setError("");
    try {
      await onDispense({
        id: itemId,
        medications: dispenseForm.medications.map((item) => ({
          drugCode: item.drugCode,
          drugName: item.drugName,
          dispensedQty: Number(item.dispensedQty || 0),
          dispenseNote: item.dispenseNote,
          dispensedUnitPriceSnapshot: Number(item.dispensedUnitPriceSnapshot || 0),
        })),
        instructionNote: dispenseForm.instructionNote,
        instructionConfirmed: dispenseForm.instructionConfirmed,
        counselingNote: dispenseForm.counselingNote,
      });
      setDispenseTargetId("");
      setDispenseForm(createDispenseForm());
      setMessage("Da cap phat don thuoc.");
    } catch (err) {
      setError(err.message || "Khong cap phat duoc don thuoc");
    } finally {
      setWorkingId("");
    }
  }

  async function handlePharmacyReasonSubmit() {
    if (!pharmacyReasonTarget.id) return;
    setWorkingId(pharmacyReasonTarget.id);
    setMessage("");
    setError("");
    try {
      if (pharmacyReasonTarget.mode === "NOT_PURCHASED") {
        await onMarkNotPurchased({ id: pharmacyReasonTarget.id, reason: pharmacyReason });
        setMessage("Da danh dau benh nhan khong mua thuoc.");
      } else {
        await onVoidPrescription({ id: pharmacyReasonTarget.id, reason: pharmacyReason });
        setMessage("Da vo hieu hoa don thuoc tai nha thuoc.");
      }
      setPharmacyReasonTarget({ id: "", mode: "" });
      setPharmacyReason("");
    } catch (err) {
      setError(err.message || "Khong cap nhat duoc trang thai nha thuoc");
    } finally {
      setWorkingId("");
    }
  }

  if (!caps.canAccessPrescriptions) {
    return (
      <Card title="Don thuoc">
        <div className="error-box">Tai khoan hien tai khong co quyen xu ly don thuoc.</div>
      </Card>
    );
  }

  return (
    <div className="stack-lg">
      <PageHero
        title="Don thuoc"
        stats={[
          { label: "Tong don", value: prescriptions.length, note: caps.isDoctor ? "Don thuoc theo lich hen" : "Don thuoc cho nha thuoc" },
          { label: "Clinical", value: prescriptions.filter((item) => String(item.clinicalStatus || "").toUpperCase() === "SENT_TO_PHARMACY").length, note: "Don da gui nha thuoc" },
          { label: "Ready", value: prescriptions.filter((item) => String(item.pharmacyFulfillmentStatus || "").toUpperCase() === "READY_TO_DISPENSE").length, note: "San sang cap phat" },
          { label: "Vai tro", value: caps.label, note: caps.isDoctor ? "Ke don va gui nha thuoc" : "Ra soat va cap phat" },
        ]}
      />

      {loading ? <div className="loading-box">Dang tai du lieu don thuoc...</div> : null}
      {message ? <div className="success-box">{message}</div> : null}
      {error ? <div className="error-box">{error}</div> : null}

      {caps.canPrescribe ? (
        <>
          <Reveal delay={80}>
            <Card title="Workspace bac sy">
              <div className="grid two-grid">
                <div>
                  <label>Lich hen</label>
                  <select value={appointmentId} onChange={(e) => setAppointmentId(e.target.value)}>
                    <option value="">Chon lich hen</option>
                    {(appointments || []).map((item) => (
                      <option key={item._id} value={item._id}>
                        {(item.patient?.fullName || "-") + " - " + (item.dateText || "-")}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label>Don hien co</label>
                  <select value={selectedId} onChange={(e) => setSelectedId(e.target.value)}>
                    <option value="">Tao don moi</option>
                    {prescriptions.map((item) => (
                      <option key={item._id} value={item._id}>
                        {(item.createdAtText || item._id) + " - " + getClinicalLabel(item.clinicalStatus)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </Card>
          </Reveal>

          <Reveal delay={120}>
            <Card title={form.id ? "Cap nhat don thuoc" : "Tao don thuoc"}>
              <form className="form" onSubmit={handleSaveDraft}>
                <div className="stack-md">
                  {form.medications.map((item, index) => (
                    <div className="record-box" key={`doctor-med-${index}`}>
                      <div className="grid four-grid">
                        <input placeholder="Ma thuoc" value={item.drugCode} onChange={(e) => updateMedication(index, "drugCode", e.target.value)} />
                        <input placeholder="Ten thuoc" value={item.drugName} onChange={(e) => updateMedication(index, "drugName", e.target.value)} />
                        <input placeholder="Lieu" type="number" value={item.dose} onChange={(e) => updateMedication(index, "dose", e.target.value)} />
                        <input placeholder="Don vi" value={item.unit} onChange={(e) => updateMedication(index, "unit", e.target.value)} />
                      </div>
                      <div className="grid four-grid">
                        <input placeholder="Tan suat" value={item.frequency} onChange={(e) => updateMedication(index, "frequency", e.target.value)} />
                        <input placeholder="So ngay" type="number" value={item.days} onChange={(e) => updateMedication(index, "days", e.target.value)} />
                        <input placeholder="So luong ke" type="number" value={item.quantity} onChange={(e) => updateMedication(index, "quantity", e.target.value)} />
                        <input placeholder="Ghi chu bac sy" value={item.note} onChange={(e) => updateMedication(index, "note", e.target.value)} />
                      </div>
                    </div>
                  ))}
                </div>

                <div className="section-actions">
                  <button type="button" className="btn" onClick={() => setForm((prev) => ({ ...prev, medications: [...prev.medications, blankMedication()] }))}>
                    Them dong thuoc
                  </button>
                  <button className="btn primary" disabled={saving || !appointmentId}>
                    {saving ? "Dang luu..." : "Luu ban nhap"}
                  </button>
                </div>
              </form>
            </Card>
          </Reveal>
        </>
      ) : null}

      <Reveal delay={160}>
        <Card title={caps.isDoctor ? "Danh sach don theo ca kham" : "Hang cho nha thuoc"}>
          {!prescriptions.length ? (
            <div className="staff-empty-state">Chua co don thuoc.</div>
          ) : (
            <div className="staff-list-grid">
              {prescriptions.map((item) => {
                const isDoctorEditable =
                  String(item.clinicalStatus || "").toUpperCase() === "DRAFT" &&
                  String(item.pharmacyFulfillmentStatus || "").toUpperCase() === "PENDING_PHARMACY";
                const canReview = caps.canApprovePrescriptions && String(item.clinicalStatus || "").toUpperCase() === "SENT_TO_PHARMACY" && ["PENDING_PHARMACY", "PHARMACY_REVIEWING"].includes(String(item.pharmacyFulfillmentStatus || "").toUpperCase());
                const canDispense = caps.canDispensePrescriptions && ["READY_TO_DISPENSE", "PARTIALLY_DISPENSED"].includes(String(item.pharmacyFulfillmentStatus || "").toUpperCase());

                return (
                  <CollapsibleRecord
                    key={item._id}
                    title={item.patientId?.fullName || item.appointment?.patientId?.fullName || "Don thuoc"}
                    subtitle={item.createdAtText || "-"}
                    meta={`${getClinicalLabel(item.clinicalStatus)} • ${getPharmacyLabel(item.pharmacyFulfillmentStatus)}`}
                    badges={
                      <>
                        <StatusBadge value={item.clinicalStatus} />
                        <StatusBadge value={item.pharmacyFulfillmentStatus} />
                      </>
                    }
                  >
                    <div className="table-wrap">
                      <table className="table">
                        <thead>
                          <tr>
                            <th>Thuoc</th>
                            <th>SL ke</th>
                            <th>Gia quote</th>
                            <th>SL cap</th>
                            <th>Ton</th>
                          </tr>
                        </thead>
                        <tbody>
                          {(item.medications || []).map((medication, index) => (
                            <tr key={`${item._id}-${index}`}>
                              <td>
                                <strong>{medication.drugName || medication.drugCode || "-"}</strong>
                                <div className="muted">{medication.note || medication.usageInstructions || "-"}</div>
                              </td>
                              <td>{medication.quantity ?? "-"}</td>
                              <td>{medication.quotedUnitPrice != null ? `${Number(medication.quotedUnitPrice || 0).toLocaleString("vi-VN")} VND` : "-"}</td>
                              <td>{medication.dispensedQty ?? 0}</td>
                              <td>{medication.currentStock ?? medication.stockAfterDispense ?? "-"}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    <div className="section-actions">
                      {caps.canPrescribe && (
                        <button type="button" className="btn" onClick={() => setSelectedId(item._id)}>
                          Nap vao form
                        </button>
                      )}
                      {caps.canPrescribe && isDoctorEditable ? (
                        <>
                          <button type="button" className="btn primary" disabled={workingId === item._id} onClick={() => handleSend(item)}>
                            {workingId === item._id ? "Dang gui..." : "Gui nha thuoc"}
                          </button>
                          <button type="button" className="btn" disabled={workingId === item._id} onClick={() => handleCancel(item)}>
                            Huy don
                          </button>
                        </>
                      ) : null}
                      {canReview ? (
                        <button
                          type="button"
                          className="btn"
                          onClick={() => {
                            setReviewTargetId(item._id);
                            setReviewForm(createReviewForm());
                          }}
                        >
                          Ra soat va bao gia
                        </button>
                      ) : null}
                      {canDispense ? (
                        <button
                          type="button"
                          className="btn primary"
                          onClick={() => {
                            setDispenseTargetId(item._id);
                            setDispenseForm(createDispenseForm(item));
                          }}
                        >
                          Cap phat
                        </button>
                      ) : null}
                      {caps.canDispensePrescriptions && !["DISPENSED", "VOIDED_BY_PHARMACY", "NOT_PURCHASED"].includes(String(item.pharmacyFulfillmentStatus || "").toUpperCase()) ? (
                        <>
                          <button type="button" className="btn" onClick={() => { setPharmacyReasonTarget({ id: item._id, mode: "NOT_PURCHASED" }); setPharmacyReason(""); }}>
                            Khong mua
                          </button>
                          <button type="button" className="btn" onClick={() => { setPharmacyReasonTarget({ id: item._id, mode: "VOID" }); setPharmacyReason(""); }}>
                            Vo hieu
                          </button>
                        </>
                      ) : null}
                    </div>

                    {reviewTargetId === item._id ? (
                      <div className="form">
                        <div>
                          <label>Ghi chu ra soat</label>
                          <textarea rows="3" value={reviewForm.reviewNote} onChange={(e) => setReviewForm((prev) => ({ ...prev, reviewNote: e.target.value }))} />
                        </div>
                        <div>
                          <label>Ghi chu tu van</label>
                          <textarea rows="2" value={reviewForm.counselingNote} onChange={(e) => setReviewForm((prev) => ({ ...prev, counselingNote: e.target.value }))} />
                        </div>
                        <div className="section-actions">
                          <button type="button" className="btn primary" disabled={workingId === item._id} onClick={() => handleReviewSubmit(item._id)}>
                            {workingId === item._id ? "Dang xu ly..." : "Chot bao gia"}
                          </button>
                        </div>
                      </div>
                    ) : null}

                    {dispenseTargetId === item._id ? (
                      <div className="form">
                        <div className="table-wrap">
                          <table className="table">
                            <thead>
                              <tr>
                                <th>Thuoc</th>
                                <th>Ton</th>
                                <th>SL cap</th>
                                <th>Gia cap</th>
                                <th>Ghi chu</th>
                              </tr>
                            </thead>
                            <tbody>
                              {dispenseForm.medications.map((medication, index) => (
                                <tr key={`${item._id}-dispense-${index}`}>
                                  <td>{medication.drugName || medication.drugCode || "-"}</td>
                                  <td>{medication.currentStock ?? "-"}</td>
                                  <td><input type="number" min="0" value={medication.dispensedQty} onChange={(e) => updateDispenseMedication(index, "dispensedQty", e.target.value)} /></td>
                                  <td><input type="number" min="0" value={medication.dispensedUnitPriceSnapshot} onChange={(e) => updateDispenseMedication(index, "dispensedUnitPriceSnapshot", e.target.value)} /></td>
                                  <td><input value={medication.dispenseNote} onChange={(e) => updateDispenseMedication(index, "dispenseNote", e.target.value)} /></td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                        <div>
                          <label>Huong dan dung thuoc</label>
                          <textarea rows="3" value={dispenseForm.instructionNote} onChange={(e) => setDispenseForm((prev) => ({ ...prev, instructionNote: e.target.value }))} />
                        </div>
                        <div>
                          <label>Ghi chu tu van</label>
                          <textarea rows="2" value={dispenseForm.counselingNote} onChange={(e) => setDispenseForm((prev) => ({ ...prev, counselingNote: e.target.value }))} />
                        </div>
                        <label className="staff-inline-check">
                          <input type="checkbox" checked={dispenseForm.instructionConfirmed} onChange={(e) => setDispenseForm((prev) => ({ ...prev, instructionConfirmed: e.target.checked }))} />
                          Da huong dan su dung thuoc
                        </label>
                        <div className="section-actions">
                          <button type="button" className="btn primary" disabled={workingId === item._id} onClick={() => handleDispenseSubmit(item._id)}>
                            {workingId === item._id ? "Dang cap phat..." : "Luu cap phat"}
                          </button>
                        </div>
                      </div>
                    ) : null}

                    {pharmacyReasonTarget.id === item._id ? (
                      <div className="form">
                        <div>
                          <label>Ly do</label>
                          <textarea rows="3" value={pharmacyReason} onChange={(e) => setPharmacyReason(e.target.value)} />
                        </div>
                        <div className="section-actions">
                          <button type="button" className="btn primary" disabled={workingId === item._id} onClick={handlePharmacyReasonSubmit}>
                            {workingId === item._id ? "Dang cap nhat..." : pharmacyReasonTarget.mode === "NOT_PURCHASED" ? "Xac nhan khong mua" : "Xac nhan vo hieu"}
                          </button>
                        </div>
                      </div>
                    ) : null}
                  </CollapsibleRecord>
                );
              })}
            </div>
          )}
        </Card>
      </Reveal>
    </div>
  );
}
