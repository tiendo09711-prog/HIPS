import React, { useEffect, useMemo, useState } from "react";
import Card from "../components/Card.jsx";
import StatusBadge from "../components/StatusBadge.jsx";
import { getStaffCapabilities } from "../utils/staffAccess.js";

function blankMedication() {
  return {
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
    status: "ISSUED",
    medications: [blankMedication()],
  };
}

function createDispenseForm(item, appointmentId) {
  return {
    id: item?._id || "",
    appointmentId,
    instructionNote: item?.instructionNote || "",
    instructionConfirmed: Boolean(item?.instructionConfirmed),
    medications: (item?.medications || []).map((medication) => ({
      drugCode: medication.drugCode || "",
      drugName: medication.drugName || "",
      quantity: medication.quantity ?? "",
      dispensedQty: medication.dispensedQty ?? 0,
      currentStock: medication.currentStock ?? null,
      dispenseNote: medication.dispenseNote || "",
    })),
  };
}

function canApprovePrescription(item, caps) {
  const status = String(item?.status || "").toUpperCase();
  return caps.canApprovePrescriptions && ["DRAFT", "ISSUED"].includes(status) && (item?.medications || []).length > 0;
}

function canDispensePrescription(item, caps) {
  const status = String(item?.status || "").toUpperCase();
  const dispensingStatus = String(item?.dispensingStatus || "").toUpperCase();
  return caps.canDispensePrescriptions && status === "APPROVED" && dispensingStatus !== "DISPENSED";
}

function fulfillmentLabel(value) {
  switch (String(value || "").toUpperCase()) {
    case "DISPENSED":
      return "Da linh";
    case "PARTIALLY_DISPENSED":
      return "Linh mot phan";
    case "NOT_DISPENSED":
      return "Chua linh";
    default:
      return value || "-";
  }
}

export default function PrescriptionsPage({
  appointments,
  contexts,
  worklist,
  profile,
  onOpenContext,
  onSave,
  onApprove,
  onDispense,
}) {
  const caps = getStaffCapabilities(profile);
  const [appointmentId, setAppointmentId] = useState(appointments?.[0]?._id || "");
  const [selectedId, setSelectedId] = useState("");
  const [form, setForm] = useState(emptyForm());
  const [dispenseTargetId, setDispenseTargetId] = useState("");
  const [dispenseForm, setDispenseForm] = useState(createDispenseForm(null, ""));
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [workflowLoadingId, setWorkflowLoadingId] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const context = appointmentId ? contexts[appointmentId] || null : null;
  const prescriptions = useMemo(() => {
    if (caps.canViewAssignedAppointments) return context?.prescriptions || [];
    return worklist || [];
  }, [caps.canViewAssignedAppointments, context, worklist]);
  const selectedPrescription = useMemo(
    () => prescriptions.find((item) => item._id === selectedId) || null,
    [prescriptions, selectedId]
  );
  const selectedAppointment = useMemo(
    () => appointments.find((item) => item._id === appointmentId) || null,
    [appointments, appointmentId]
  );

  useEffect(() => {
    if (!caps.canViewAssignedAppointments || !appointments?.length) return;
    if (!appointmentId || !appointments.some((item) => item._id === appointmentId)) {
      setAppointmentId(appointments[0]._id);
    }
  }, [appointments, appointmentId, caps.canViewAssignedAppointments]);

  useEffect(() => {
    if (!caps.canViewAssignedAppointments || !appointmentId) return;
    if (contexts[appointmentId]) return;

    setLoading(true);
    setError("");
    onOpenContext(appointmentId)
      .catch((err) => setError(err.message || "Khong tai duoc du lieu don thuoc"))
      .finally(() => setLoading(false));
  }, [appointmentId, caps.canViewAssignedAppointments, contexts, onOpenContext]);

  useEffect(() => {
    if (!selectedId) {
      setForm(emptyForm());
      return;
    }

    if (!selectedPrescription) return;
    setForm({
      id: selectedPrescription._id,
      status: selectedPrescription.status || "ISSUED",
      medications: selectedPrescription.medications?.length
        ? selectedPrescription.medications.map((medication) => ({
            ...medication,
            dose: medication.dose ?? "",
            days: medication.days ?? "",
            quantity: medication.quantity ?? "",
          }))
        : [blankMedication()],
    });
  }, [selectedId, selectedPrescription]);

  function updateMedication(index, key, value) {
    setForm((prev) => ({
      ...prev,
      medications: prev.medications.map((item, itemIndex) => (itemIndex === index ? { ...item, [key]: value } : item)),
    }));
  }

  function updateDispenseMedication(index, key, value) {
    setDispenseForm((prev) => ({
      ...prev,
      medications: prev.medications.map((item, itemIndex) => (itemIndex === index ? { ...item, [key]: value } : item)),
    }));
  }

  function startDispensing(item) {
    setDispenseTargetId(item._id);
    setDispenseForm(createDispenseForm(item, appointmentId || item.appointment?._id || ""));
    setSelectedId("");
    setMessage("");
    setError("");
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!caps.canPrescribe || !appointmentId || !selectedAppointment?.patient?._id) return;

    setSaving(true);
    setError("");
    setMessage("");
    try {
      await onSave({
        ...form,
        appointmentId,
        patientId: selectedAppointment.patient._id,
        medications: form.medications
          .filter((item) => item.drugCode || item.drugName)
          .map((item) => ({
            ...item,
            dose: item.dose === "" ? null : Number(item.dose),
            days: item.days === "" ? null : Number(item.days),
            quantity: item.quantity === "" ? null : Number(item.quantity),
          })),
      });

      setMessage(form.id ? "Cap nhat don thuoc thanh cong." : "Tao don thuoc thanh cong.");
      if (!form.id) setForm(emptyForm());
    } catch (err) {
      setError(err.message || "Luu don thuoc that bai");
    } finally {
      setSaving(false);
    }
  }

  async function handleApproveClick(item) {
    setWorkflowLoadingId(item._id);
    setError("");
    setMessage("");
    try {
      await onApprove({
        id: item._id,
        appointmentId: appointmentId || item.appointment?._id || "",
      });
      setMessage("Don thuoc da duoc duyet.");
    } catch (err) {
      setError(err.message || "Duyet don that bai");
    } finally {
      setWorkflowLoadingId("");
    }
  }

  async function handleDispenseSubmit(e) {
    e.preventDefault();
    if (!dispenseTargetId) return;

    setWorkflowLoadingId(dispenseTargetId);
    setError("");
    setMessage("");
    try {
      await onDispense({
        id: dispenseTargetId,
        appointmentId: dispenseForm.appointmentId,
        medications: dispenseForm.medications.map((item) => ({
          drugCode: item.drugCode,
          drugName: item.drugName,
          dispensedQty: item.dispensedQty === "" ? 0 : Number(item.dispensedQty),
          dispenseNote: item.dispenseNote,
        })),
        instructionNote: dispenseForm.instructionNote,
        instructionConfirmed: dispenseForm.instructionConfirmed,
      });
      setMessage("Da cap phat don thuoc.");
      setDispenseTargetId("");
      setDispenseForm(createDispenseForm(null, ""));
    } catch (err) {
      setError(err.message || "Cap phat that bai");
    } finally {
      setWorkflowLoadingId("");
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
      {caps.canPrescribe ? (
        <Card title="Ke don thuoc" subtitle="Bac si tao va chinh sua toa thuoc tu appointment da duoc phan cong">
          {!appointments?.length ? (
            <div className="muted">Chua co appointment de tao don.</div>
          ) : (
            <div className="grid two-grid">
              <div>
                <label>Appointment</label>
                <select value={appointmentId} onChange={(e) => setAppointmentId(e.target.value)}>
                  {appointments.map((item) => (
                    <option key={item._id} value={item._id}>
                      {item.patient?.fullName || "Benh nhan"} - {item.dateText}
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
                      {item.createdAtText || item._id} - {item.status}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}
        </Card>
      ) : null}

      {loading ? <div className="loading-box">Dang tai du lieu don thuoc...</div> : null}
      {message ? <div className="success-box">{message}</div> : null}
      {error ? <div className="error-box">{error}</div> : null}

      <Card title={caps.isPharmacist ? "Worklist cap phat thuoc" : "Danh sach don thuoc"}>
        {!prescriptions.length ? (
          <div className="muted">Chua co don thuoc.</div>
        ) : (
          <div className="stack-md">
            {prescriptions.map((prescription) => (
              <div className="record-box" key={prescription._id}>
                <div className="row between">
                  <div>
                    <strong>{prescription.patientId?.fullName || "-"}</strong>
                    <div className="muted">{prescription.appointment?.scheduleId?.date || "-"}</div>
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
                        <th>Lieu</th>
                        <th>Tan suat</th>
                        <th>SL ke</th>
                        <th>SL cap</th>
                        <th>Ton</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(prescription.medications || []).map((item, index) => (
                        <tr key={`${prescription._id}-${index}`}>
                          <td>{item.drugName || item.drugCode || "-"}</td>
                          <td>{item.dose ?? "-"} {item.unit || ""}</td>
                          <td>{item.frequency || "-"}</td>
                          <td>{item.quantity ?? "-"}</td>
                          <td>{item.dispensedQty ?? 0}</td>
                          <td>{item.stockAfterDispense ?? item.currentStock ?? "-"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="section-actions">
                  {caps.canPrescribe ? (
                    <button className="btn" type="button" onClick={() => setSelectedId(prescription._id)}>
                      Nap vao form
                    </button>
                  ) : null}
                  {canApprovePrescription(prescription, caps) ? (
                    <button className="btn" type="button" disabled={workflowLoadingId === prescription._id} onClick={() => handleApproveClick(prescription)}>
                      {workflowLoadingId === prescription._id ? "Dang duyet..." : "Duyet don"}
                    </button>
                  ) : null}
                  {canDispensePrescription(prescription, caps) ? (
                    <button className="btn primary" type="button" onClick={() => startDispensing(prescription)}>
                      Cap phat
                    </button>
                  ) : null}
                  {!caps.canPrescribe && !canDispensePrescription(prescription, caps) ? (
                    <span className="muted">{fulfillmentLabel(prescription.dispensingStatus)}</span>
                  ) : null}
                </div>

                {dispenseTargetId === prescription._id ? (
                  <form className="form" onSubmit={handleDispenseSubmit}>
                    <div className="table-wrap top-gap">
                      <table className="table">
                        <thead>
                          <tr>
                            <th>Thuoc</th>
                            <th>SL ke</th>
                            <th>Ton hien tai</th>
                            <th>SL cap</th>
                            <th>Ghi chu cap phat</th>
                          </tr>
                        </thead>
                        <tbody>
                          {dispenseForm.medications.map((item, index) => (
                            <tr key={`${dispenseTargetId}-dispense-${index}`}>
                              <td>{item.drugName || item.drugCode || "-"}</td>
                              <td>{item.quantity === "" ? "-" : item.quantity}</td>
                              <td>{item.currentStock ?? "-"}</td>
                              <td>
                                <input type="number" min="0" value={item.dispensedQty} onChange={(e) => updateDispenseMedication(index, "dispensedQty", e.target.value)} />
                              </td>
                              <td>
                                <input value={item.dispenseNote} onChange={(e) => updateDispenseMedication(index, "dispenseNote", e.target.value)} />
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    <div>
                      <label>Huong dan dung thuoc</label>
                      <textarea rows="3" value={dispenseForm.instructionNote} onChange={(e) => setDispenseForm((prev) => ({ ...prev, instructionNote: e.target.value }))} />
                    </div>

                    <label>
                      <input type="checkbox" checked={dispenseForm.instructionConfirmed} onChange={(e) => setDispenseForm((prev) => ({ ...prev, instructionConfirmed: e.target.checked }))} /> Da huong dan va co xac nhan
                    </label>

                    <div className="section-actions">
                      <button className="btn primary" disabled={workflowLoadingId === prescription._id}>
                        {workflowLoadingId === prescription._id ? "Dang cap phat..." : "Luu cap phat"}
                      </button>
                    </div>
                  </form>
                ) : null}
              </div>
            ))}
          </div>
        )}
      </Card>

      {caps.canPrescribe ? (
        <Card title={form.id ? "Cap nhat don thuoc" : "Tao don moi"}>
          <form className="form" onSubmit={handleSubmit}>
            <div>
              <label>Trang thai don</label>
              <select value={form.status} onChange={(e) => setForm((prev) => ({ ...prev, status: e.target.value }))}>
                <option value="DRAFT">DRAFT</option>
                <option value="ISSUED">ISSUED</option>
                <option value="CANCELLED">CANCELLED</option>
              </select>
            </div>

            <div className="stack-md">
              {form.medications.map((item, index) => (
                <div className="record-box" key={index}>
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
                    <input placeholder="Ghi chu" value={item.note} onChange={(e) => updateMedication(index, "note", e.target.value)} />
                  </div>
                </div>
              ))}
            </div>

            <div className="section-actions">
              <button type="button" className="btn" onClick={() => setForm((prev) => ({ ...prev, medications: [...prev.medications, blankMedication()] }))}>
                Them dong thuoc
              </button>
              <button className="btn primary" disabled={saving || !appointmentId}>
                {saving ? "Dang luu..." : form.id ? "Cap nhat don" : "Tao don"}
              </button>
            </div>
          </form>
        </Card>
      ) : null}
    </div>
  );
}
