import React, { useEffect, useMemo, useState } from "react";
import Card from "../components/Card.jsx";
import StatusBadge from "../components/StatusBadge.jsx";
import { getStaffCapabilities } from "../utils/staffAccess.js";

function blankMedication() {
  return { drugCode: "", drugName: "", dose: "", unit: "", frequency: "", days: "", note: "" };
}

function emptyForm() {
  return {
    id: "",
    status: "ISSUED",
    medications: [blankMedication()],
  };
}

export default function PrescriptionsPage({ appointments, contexts, profile, onOpenContext, onSave }) {
  const defaultAppointmentId = appointments?.[0]?._id || "";
  const [appointmentId, setAppointmentId] = useState(defaultAppointmentId);
  const [selectedId, setSelectedId] = useState("");
  const [form, setForm] = useState(emptyForm());
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const caps = getStaffCapabilities(profile);

  const selectedAppointment = useMemo(
    () => appointments.find((item) => item._id === appointmentId) || null,
    [appointments, appointmentId]
  );
  const context = contexts[appointmentId] || null;
  const prescriptions = context?.prescriptions || [];

  useEffect(() => {
    if (!appointments?.length) {
      if (appointmentId) setAppointmentId("");
      if (selectedId) setSelectedId("");
      return;
    }

    const stillExists = appointments.some((item) => item._id === appointmentId);
    if (!appointmentId || !stillExists) {
      setAppointmentId(appointments[0]._id);
      setSelectedId("");
    }
  }, [appointments, appointmentId, selectedId]);

  useEffect(() => {
    if (!appointmentId) return;
    if (contexts[appointmentId]) return;
    setLoading(true);
    setError("");
    onOpenContext(appointmentId)
      .catch((err) => setError(err.message || "Không tải được dữ liệu đơn thuốc"))
      .finally(() => setLoading(false));
  }, [appointmentId, contexts, onOpenContext]);

  useEffect(() => {
    if (!selectedId) {
      setForm(emptyForm());
      return;
    }
    const item = prescriptions.find((doc) => doc._id === selectedId);
    if (!item) return;
    setForm({
      id: item._id,
      status: item.status || "ISSUED",
      medications: item.medications?.length ? item.medications.map((med) => ({
        ...med,
        dose: med.dose ?? "",
        days: med.days ?? "",
      })) : [blankMedication()],
    });
  }, [selectedId, appointmentId, prescriptions]);

  function updateMedication(index, key, value) {
    setForm((prev) => ({
      ...prev,
      medications: prev.medications.map((item, i) => (i === index ? { ...item, [key]: value } : item)),
    }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!appointmentId || !selectedAppointment?.patient?._id) return;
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
          })),
      });
      setMessage(form.id ? "Cập nhật đơn thuốc thành công." : "Tạo đơn thuốc thành công.");
      if (!form.id) {
        setSelectedId("");
        setForm(emptyForm());
      }
    } catch (err) {
      setError(err.message || "Lưu đơn thuốc thất bại");
    } finally {
      setSaving(false);
    }
  }

  if (!caps.canPrescribe) {
    return (
      <Card title="Kê đơn thuốc">
        <div className="error-box">Tài khoản hiện tại không có quyền kê hoặc chỉnh sửa đơn thuốc. Nghiệp vụ này chỉ hiển thị cho bác sĩ.</div>
      </Card>
    );
  }

  return (
    <div className="stack-lg">
      <Card title="Quản lý đơn thuốc" subtitle="Bác sĩ tạo hoặc chỉnh sửa đơn thuốc theo từng lịch hẹn">
        {!appointments?.length ? (
          <div className="muted">Chưa có lịch hẹn để tạo đơn thuốc.</div>
        ) : (
          <div className="grid two-grid">
            <div>
              <label>Chọn lịch hẹn</label>
              <select value={appointmentId} onChange={(e) => { setAppointmentId(e.target.value); setSelectedId(""); }}>
                {appointments.map((item) => (
                  <option key={item._id} value={item._id}>{item.patient?.fullName || "Bệnh nhân"} • {item.dateText}</option>
                ))}
              </select>
            </div>
            <div>
              <label>Đơn hiện có</label>
              <select value={selectedId} onChange={(e) => setSelectedId(e.target.value)}>
                <option value="">Tạo đơn mới</option>
                {prescriptions.map((item) => (
                  <option key={item._id} value={item._id}>{item.createdAtText || item._id} • {item.status}</option>
                ))}
              </select>
            </div>
          </div>
        )}
      </Card>

      {loading ? <div className="loading-box">Đang tải dữ liệu đơn thuốc...</div> : null}

      {prescriptions.length > 0 ? (
        <Card title="Danh sách đơn thuốc hiện có">
          <div className="stack-md">
            {prescriptions.map((prescription) => (
              <div className="record-box" key={prescription._id}>
                <div className="row between">
                  <strong>Đơn thuốc</strong>
                  <div className="row auto-fit">
                    <StatusBadge value={prescription.status} />
                    <span className="badge">{prescription.createdAtText || "-"}</span>
                  </div>
                </div>
                <div className="table-wrap top-gap">
                  <table className="table">
                    <thead>
                      <tr>
                        <th>Tên thuốc</th>
                        <th>Liều</th>
                        <th>Tần suất</th>
                        <th>Số ngày</th>
                        <th>Ghi chú</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(prescription.medications || []).map((item, index) => (
                        <tr key={`${prescription._id}-${index}`}>
                          <td>{item.drugName || "-"}</td>
                          <td>{item.dose ?? "-"} {item.unit || ""}</td>
                          <td>{item.frequency || "-"}</td>
                          <td>{item.days ?? "-"}</td>
                          <td>{item.note || "-"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ))}
          </div>
        </Card>
      ) : null}

      <Card title={form.id ? "Cập nhật đơn thuốc" : "Tạo đơn thuốc mới"}>
        <form className="form" onSubmit={handleSubmit}>
          <div>
            <label>Trạng thái</label>
            <select value={form.status} onChange={(e) => setForm((p) => ({ ...p, status: e.target.value }))}>
              <option value="DRAFT">DRAFT</option>
              <option value="ISSUED">ISSUED</option>
              <option value="CANCELLED">CANCELLED</option>
            </select>
          </div>

          <div className="stack-md">
            {form.medications.map((item, index) => (
              <div className="grid seven-grid" key={index}>
                <input placeholder="Mã thuốc" value={item.drugCode} onChange={(e) => updateMedication(index, "drugCode", e.target.value)} />
                <input placeholder="Tên thuốc" value={item.drugName} onChange={(e) => updateMedication(index, "drugName", e.target.value)} />
                <input placeholder="Liều" type="number" value={item.dose} onChange={(e) => updateMedication(index, "dose", e.target.value)} />
                <input placeholder="Đơn vị" value={item.unit} onChange={(e) => updateMedication(index, "unit", e.target.value)} />
                <input placeholder="Tần suất" value={item.frequency} onChange={(e) => updateMedication(index, "frequency", e.target.value)} />
                <input placeholder="Số ngày" type="number" value={item.days} onChange={(e) => updateMedication(index, "days", e.target.value)} />
                <input placeholder="Ghi chú" value={item.note} onChange={(e) => updateMedication(index, "note", e.target.value)} />
              </div>
            ))}
          </div>
          <div className="section-actions">
            <button type="button" className="btn" onClick={() => setForm((p) => ({ ...p, medications: [...p.medications, blankMedication()] }))}>Thêm dòng thuốc</button>
          </div>
          {message ? <div className="success-box">{message}</div> : null}
          {error ? <div className="error-box">{error}</div> : null}
          <button className="btn primary" disabled={saving || !appointmentId}>{saving ? "Đang lưu..." : form.id ? "Cập nhật đơn" : "Tạo đơn"}</button>
        </form>
      </Card>
    </div>
  );
}
