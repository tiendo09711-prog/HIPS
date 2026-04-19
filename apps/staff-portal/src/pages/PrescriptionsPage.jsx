import React, { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import Card from "../components/Card.jsx";
import CollapsibleRecord from "../components/CollapsibleRecord.jsx";
import PageHero from "../components/PageHero.jsx";
import Reveal from "../components/Reveal.jsx";
import StatusBadge from "../components/StatusBadge.jsx";
import { getStaffCapabilities } from "../utils/staffAccess.js";

function getDefaultAppointmentId(appointments = []) {
  return appointments.find((item) => !["CANCELLED", "NO_SHOW"].includes(String(item?.status || "").toUpperCase()))?._id || appointments?.[0]?._id || "";
}

function getPatientIdentity(patient = {}) {
  return patient?.patientCode || patient?.phone || patient?.email || (patient?._id ? `BN-${String(patient._id).slice(-6).toUpperCase()}` : "Chưa có mã định danh");
}

function getAppointmentOptionLabel(item) {
  const patient = item?.patient || {};
  const slotText = `${item?.slot?.startTime || "-"} - ${item?.slot?.endTime || "-"}`;
  return `${patient?.fullName || "Bệnh nhân"} • ${getPatientIdentity(patient)} • ${item?.dateText || "-"} • ${slotText}`;
}

function getPinnedPrescriptionPatient(prescription, appointment) {
  return prescription?.patientId || appointment?.patient || {};
}

function getPrescriptionAppointmentId(prescription, fallbackAppointmentId = "") {
  const rawId =
    prescription?.appointment?._id ||
    prescription?.appointmentId?._id ||
    prescription?.appointmentId ||
    fallbackAppointmentId;
  return rawId ? String(rawId) : "";
}

function getPrescriptionPatientName(prescription, appointmentById, fallbackAppointmentId = "") {
  const directName =
    prescription?.patientId?.fullName ||
    prescription?.appointment?.patientId?.fullName ||
    prescription?.appointmentId?.patientId?.fullName;
  if (directName) return directName;

  const appointmentId = getPrescriptionAppointmentId(prescription, fallbackAppointmentId);
  const appointment = appointmentId ? appointmentById.get(appointmentId) : null;
  return appointment?.patient?.fullName || appointment?.patientName || "-";
}

function getPrescriptionDateLabel(prescription, appointmentById, fallbackAppointmentId = "") {
  const directDate =
    prescription?.appointment?.scheduleId?.date ||
    prescription?.appointmentId?.scheduleId?.date;
  if (directDate) return directDate;

  const appointmentId = getPrescriptionAppointmentId(prescription, fallbackAppointmentId);
  const appointment = appointmentId ? appointmentById.get(appointmentId) : null;
  return appointment?.dateText || prescription?.createdAtText || "-";
}

function blankMedication() {
  return { drugCode: "", drugName: "", dose: "", unit: "", frequency: "", days: "", quantity: "", note: "" };
}

function emptyForm() {
  return { id: "", status: "ISSUED", medications: [blankMedication()] };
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
      return "Đã lĩnh";
    case "PARTIALLY_DISPENSED":
      return "Lĩnh một phần";
    case "NOT_DISPENSED":
      return "Chưa lĩnh";
    default:
      return value || "-";
  }
}

export default function PrescriptionsPage({ appointments, contexts, worklist, profile, onOpenContext, onSave, onApprove, onDispense }) {
  const [searchParams] = useSearchParams();
  const requestedAppointmentId = searchParams.get("appointmentId") || "";
  const caps = getStaffCapabilities(profile);
  const [appointmentId, setAppointmentId] = useState(requestedAppointmentId || getDefaultAppointmentId(appointments));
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
  const prescriptions = useMemo(() => (caps.canViewAssignedAppointments ? context?.prescriptions || [] : worklist || []), [caps.canViewAssignedAppointments, context, worklist]);
  const selectedPrescription = useMemo(() => prescriptions.find((item) => item._id === selectedId) || null, [prescriptions, selectedId]);
  const selectedAppointment = useMemo(() => appointments.find((item) => item._id === appointmentId) || null, [appointments, appointmentId]);
  const appointmentById = useMemo(() => new Map((appointments || []).map((item) => [String(item._id), item])), [appointments]);
  const pinnedPatient = useMemo(() => getPinnedPrescriptionPatient(selectedPrescription, selectedAppointment), [selectedAppointment, selectedPrescription]);
  const waitingApprove = prescriptions.filter((item) => canApprovePrescription(item, caps)).length;
  const waitingDispense = prescriptions.filter((item) => canDispensePrescription(item, caps)).length;

  useEffect(() => {
    if (!caps.canViewAssignedAppointments || !appointments?.length) return;
    if (requestedAppointmentId && appointments.some((item) => item._id === requestedAppointmentId)) {
      setAppointmentId(requestedAppointmentId);
      return;
    }
    if (!appointmentId || !appointments.some((item) => item._id === appointmentId)) {
      setAppointmentId(getDefaultAppointmentId(appointments));
    }
  }, [appointments, appointmentId, caps.canViewAssignedAppointments, requestedAppointmentId]);

  useEffect(() => {
    if (!caps.canViewAssignedAppointments || !appointmentId || contexts[appointmentId]) return;
    setLoading(true);
    setError("");
    onOpenContext(appointmentId)
      .catch((err) => setError(err.message || "Không tải được dữ liệu đơn thuốc"))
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
        ? selectedPrescription.medications.map((medication) => ({ ...medication, dose: medication.dose ?? "", days: medication.days ?? "", quantity: medication.quantity ?? "" }))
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
      setMessage(form.id ? "Cập nhật đơn thuốc thành công." : "Tạo đơn thuốc thành công.");
      if (!form.id) setForm(emptyForm());
    } catch (err) {
      setError(err.message || "Lưu đơn thuốc thất bại");
    } finally {
      setSaving(false);
    }
  }

  async function handleApproveClick(item) {
    setWorkflowLoadingId(item._id);
    setError("");
    setMessage("");
    try {
      await onApprove({ id: item._id, appointmentId: appointmentId || item.appointment?._id || "" });
      setMessage("Đơn thuốc đã được duyệt.");
    } catch (err) {
      setError(err.message || "Duyệt đơn thất bại");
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
      setMessage("Đã cấp phát đơn thuốc.");
      setDispenseTargetId("");
      setDispenseForm(createDispenseForm(null, ""));
    } catch (err) {
      setError(err.message || "Cấp phát thất bại");
    } finally {
      setWorkflowLoadingId("");
    }
  }

  if (!caps.canAccessPrescriptions) {
    return (
      <Card title="Đơn thuốc">
        <div className="error-box">Tài khoản hiện tại không có quyền xử lý đơn thuốc.</div>
      </Card>
    );
  }

  return (
    <div className="stack-lg">
      <PageHero
        kicker="Đơn thuốc"
        title="Đơn thuốc"
        stats={[
          { label: "Tổng đơn", value: prescriptions.length, note: "Số đơn đang hiển thị" },
          { label: "Chờ duyệt", value: waitingApprove, note: "Đơn đủ điều kiện bác sĩ duyệt" },
          { label: "Chờ cấp phát", value: waitingDispense, note: "Đơn đã duyệt nhưng chưa hoàn tất cấp phát" },
          { label: "Phân hệ", value: "Đơn thuốc", note: "Phù hợp với vai trò đang đăng nhập" },
        ]}
        aside={
          selectedPrescription ? (
            <div className="staff-highlight-card">
              <div className="staff-kicker-badge">Đơn đang mở</div>
              <h2 className="staff-highlight-title">{pinnedPatient?.fullName || "Don thuoc"}</h2>
              <div className="staff-highlight-copy">{getPatientIdentity(pinnedPatient)}</div>
              <div className="staff-highlight-copy">{selectedAppointment ? `${selectedAppointment.dateText || "-"} - ${selectedAppointment.slot?.startTime || "-"} - ${selectedAppointment.slot?.endTime || "-"}` : "-"}</div>
              <div className="row auto-fit">
                <StatusBadge value={selectedPrescription.status} />
                <StatusBadge value={selectedPrescription.dispensingStatus} />
              </div>
            </div>
          ) : null
        }
      />

      {caps.canPrescribe ? (
        <Reveal delay={80}>
          <Card title="Kê đơn thuốc" subtitle="Chọn lịch hẹn và mở lại đơn hiện có">
            {!appointments?.length ? (
              <div className="staff-empty-state">Chưa có lịch hẹn.</div>
            ) : (
              <div className="grid two-grid">
                <div>
                  <label>Lịch hẹn</label>
                  <select value={appointmentId} onChange={(e) => setAppointmentId(e.target.value)}>
                    {appointments.map((item) => (
                      <option key={item._id} value={item._id}>
                        {getAppointmentOptionLabel(item)}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label>Đơn hiện có</label>
                  <select value={selectedId} onChange={(e) => setSelectedId(e.target.value)}>
                    <option value="">Tạo đơn mới</option>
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
        </Reveal>
      ) : null}

      {loading ? <div className="loading-box">Đang tải dữ liệu đơn thuốc...</div> : null}
      {message ? <div className="success-box">{message}</div> : null}
      {error ? <div className="error-box">{error}</div> : null}

      <Reveal delay={120}>
        <Card title="Danh sách đơn thuốc" >
          {!prescriptions.length ? (
            <div className="staff-empty-state">Chưa có đơn thuốc.</div>
          ) : (
            <div className="staff-list-grid">
              {prescriptions.map((prescription) => (
                <CollapsibleRecord
                  key={prescription._id}
                  title={getPrescriptionPatientName(prescription, appointmentById, appointmentId)}
                  subtitle={getPrescriptionDateLabel(prescription, appointmentById, appointmentId)}
                  meta={`${(prescription.medications || []).length} thuốc • ${fulfillmentLabel(prescription.dispensingStatus)}`}
                  badges={
                    <>
                      <StatusBadge value={prescription.status} />
                      <StatusBadge value={prescription.dispensingStatus} />
                    </>
                  }
                >
                  <div className="staff-detail-panel">
                    <h4 className="staff-detail-title">Danh sách thuốc</h4>
                    <div className="table-wrap">
                      <table className="table">
                        <thead>
                          <tr>
                            <th>Thuốc</th>
                            <th>Liều</th>
                            <th>Tần suất</th>
                            <th>SL kê</th>
                            <th>SL cấp</th>
                            <th>Tồn</th>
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
                  </div>

                  <div className="section-actions">
                    {caps.canPrescribe ? <button className="btn" type="button" onClick={() => setSelectedId(prescription._id)}>Nạp vào form</button> : null}
                    {canApprovePrescription(prescription, caps) ? (
                      <button className="btn" type="button" disabled={workflowLoadingId === prescription._id} onClick={() => handleApproveClick(prescription)}>
                        {workflowLoadingId === prescription._id ? "Đang duyệt..." : "Duyệt đơn"}
                      </button>
                    ) : null}
                    {canDispensePrescription(prescription, caps) ? <button className="btn primary" type="button" onClick={() => startDispensing(prescription)}>Cấp phát</button> : null}
                    {!caps.canPrescribe && !canDispensePrescription(prescription, caps) ? <span className="muted">{fulfillmentLabel(prescription.dispensingStatus)}</span> : null}
                  </div>

                  {dispenseTargetId === prescription._id ? (
                    <form className="form" onSubmit={handleDispenseSubmit}>
                      <div className="table-wrap">
                        <table className="table">
                          <thead>
                            <tr>
                              <th>Thuốc</th>
                              <th>SL kê</th>
                              <th>Tồn hiện tại</th>
                              <th>SL cấp</th>
                              <th>Ghi chú cấp phát</th>
                            </tr>
                          </thead>
                          <tbody>
                            {dispenseForm.medications.map((item, index) => (
                              <tr key={`${dispenseTargetId}-dispense-${index}`}>
                                <td>{item.drugName || item.drugCode || "-"}</td>
                                <td>{item.quantity === "" ? "-" : item.quantity}</td>
                                <td>{item.currentStock ?? "-"}</td>
                                <td><input type="number" min="0" value={item.dispensedQty} onChange={(e) => updateDispenseMedication(index, "dispensedQty", e.target.value)} /></td>
                                <td><input value={item.dispenseNote} onChange={(e) => updateDispenseMedication(index, "dispenseNote", e.target.value)} /></td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                      <div>
                        <label>Hướng dẫn dùng thuốc</label>
                        <textarea rows="3" value={dispenseForm.instructionNote} onChange={(e) => setDispenseForm((prev) => ({ ...prev, instructionNote: e.target.value }))} />
                      </div>
                      <label className="staff-inline-check">
                        <input type="checkbox" checked={dispenseForm.instructionConfirmed} onChange={(e) => setDispenseForm((prev) => ({ ...prev, instructionConfirmed: e.target.checked }))} />
                        Đã hướng dẫn và xác nhận
                      </label>
                      <div className="section-actions">
                        <button className="btn primary" disabled={workflowLoadingId === prescription._id}>
                          {workflowLoadingId === prescription._id ? "Đang cấp phát..." : "Lưu cấp phát"}
                        </button>
                      </div>
                    </form>
                  ) : null}
                </CollapsibleRecord>
              ))}
            </div>
          )}
        </Card>
      </Reveal>

      {caps.canPrescribe ? (
        <Reveal delay={160}>
          <Card title={form.id ? "Cập nhật đơn thuốc" : "Tạo đơn mới"} >
            <form className="form" onSubmit={handleSubmit}>
              <div>
                <label>Trạng thái đơn</label>
                <select value={form.status} onChange={(e) => setForm((prev) => ({ ...prev, status: e.target.value }))}>
                  <option value="DRAFT">Bản nháp</option>
                  <option value="ISSUED">Đã kê đơn</option>
                  <option value="CANCELLED">Đã hủy</option>
                </select>
              </div>

              <div className="stack-md">
                {form.medications.map((item, index) => (
                  <div className="record-box" key={index}>
                    <div className="grid four-grid">
                      <input placeholder="Mã thuốc" value={item.drugCode} onChange={(e) => updateMedication(index, "drugCode", e.target.value)} />
                      <input placeholder="Tên thuốc" value={item.drugName} onChange={(e) => updateMedication(index, "drugName", e.target.value)} />
                      <input placeholder="Liều" type="number" value={item.dose} onChange={(e) => updateMedication(index, "dose", e.target.value)} />
                      <input placeholder="Đơn vị" value={item.unit} onChange={(e) => updateMedication(index, "unit", e.target.value)} />
                    </div>
                    <div className="grid four-grid">
                      <input placeholder="Tần suất" value={item.frequency} onChange={(e) => updateMedication(index, "frequency", e.target.value)} />
                      <input placeholder="Số ngày" type="number" value={item.days} onChange={(e) => updateMedication(index, "days", e.target.value)} />
                      <input placeholder="Số lượng kê" type="number" value={item.quantity} onChange={(e) => updateMedication(index, "quantity", e.target.value)} />
                      <input placeholder="Ghi chú" value={item.note} onChange={(e) => updateMedication(index, "note", e.target.value)} />
                    </div>
                  </div>
                ))}
              </div>

              <div className="section-actions">
                <button type="button" className="btn" onClick={() => setForm((prev) => ({ ...prev, medications: [...prev.medications, blankMedication()] }))}>Thêm dòng thuốc</button>
                <button className="btn primary" disabled={saving || !appointmentId}>
                  {saving ? "Đang lưu..." : form.id ? "Cập nhật đơn" : "Tạo đơn"}
                </button>
              </div>
            </form>
          </Card>
        </Reveal>
      ) : null}
    </div>
  );
}
