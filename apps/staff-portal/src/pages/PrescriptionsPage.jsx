import React, { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import Card from "../components/Card.jsx";
import StatusBadge from "../components/StatusBadge.jsx";
import AppointmentLinks from "../components/AppointmentLinks.jsx";
import { getStaffCapabilities } from "../utils/staffAccess.js";
import { downloadCsv, escapeHtml, printHtmlDocument } from "../utils/documentExport.js";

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

function buildPrescriptionPrintHtml(appointment, prescription) {
  const rows = (prescription.medications || [])
    .map(
      (item) => `<tr>
        <td>${escapeHtml(item.drugCode || "-")}</td>
        <td>${escapeHtml(item.drugName || "-")}</td>
        <td>${escapeHtml(item.dose ?? "-")}</td>
        <td>${escapeHtml(item.unit || "-")}</td>
        <td>${escapeHtml(item.frequency || "-")}</td>
        <td>${escapeHtml(item.days ?? "-")}</td>
        <td>${escapeHtml(item.note || "-")}</td>
      </tr>`
    )
    .join("");

  return `
    <h1>Đơn thuốc</h1>
    <div class="meta">Bệnh nhân: ${escapeHtml(appointment?.patient?.fullName || "-")}</div>
    <div class="meta">Ngày khám: ${escapeHtml(appointment?.dateText || "-")}</div>
    <div class="meta">Khoa: ${escapeHtml(appointment?.department?.name || "-")}</div>
    <div class="meta">Trạng thái đơn: ${escapeHtml(prescription.status || "-")}</div>
    <div class="meta">Ngày tạo: ${escapeHtml(prescription.createdAtText || "-")}</div>
    <table>
      <thead>
        <tr>
          <th>Mã thuốc</th>
          <th>Tên thuốc</th>
          <th>Liều</th>
          <th>Đơn vị</th>
          <th>Tần suất</th>
          <th>Số ngày</th>
          <th>Ghi chú</th>
        </tr>
      </thead>
      <tbody>${rows}</tbody>
    </table>
  `;
}

function exportPrescriptionCsv(appointment, prescription) {
  const rows = [
    ["Benh nhan", appointment?.patient?.fullName || ""],
    ["Ngay kham", appointment?.dateText || ""],
    ["Khoa", appointment?.department?.name || ""],
    ["Trang thai don", prescription.status || ""],
    ["Ngay tao", prescription.createdAtText || ""],
    [],
    ["Ma thuoc", "Ten thuoc", "Lieu", "Don vi", "Tan suat", "So ngay", "Ghi chu"],
    ...(prescription.medications || []).map((item) => [
      item.drugCode || "",
      item.drugName || "",
      item.dose ?? "",
      item.unit || "",
      item.frequency || "",
      item.days ?? "",
      item.note || "",
    ]),
  ];

  downloadCsv(`don-thuoc-${appointment?._id || prescription._id}.csv`, rows);
}

export default function PrescriptionsPage({ appointments, contexts, profile, onOpenContext, onSave }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const queryAppointmentId = searchParams.get("appointmentId") || "";
  const defaultAppointmentId = queryAppointmentId || appointments?.[0]?._id || "";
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
  const prescriptions = useMemo(() => context?.prescriptions || [], [context]);

  useEffect(() => {
    if (!queryAppointmentId) return;
    const exists = appointments.some((item) => item._id === queryAppointmentId);
    if (exists && queryAppointmentId !== appointmentId) {
      setAppointmentId(queryAppointmentId);
    }
  }, [appointments, appointmentId, queryAppointmentId]);

  useEffect(() => {
    if (!appointments?.length) {
      if (appointmentId) setAppointmentId("");
      if (selectedId) setSelectedId("");
      return;
    }

    const stillExists = appointments.some((item) => item._id === appointmentId);
    if (!appointmentId || !stillExists) {
      const nextId = appointments[0]._id;
      setAppointmentId(nextId);
      setSelectedId("");
      const nextParams = new URLSearchParams(searchParams);
      nextParams.set("appointmentId", nextId);
      setSearchParams(nextParams, { replace: true });
    }
  }, [appointmentId, appointments, searchParams, selectedId, setSearchParams]);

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
  }, [appointmentId, prescriptions, selectedId]);

  function updateMedication(index, key, value) {
    setForm((prev) => ({
      ...prev,
      medications: prev.medications.map((item, i) => (i === index ? { ...item, [key]: value } : item)),
    }));
  }

  function removeMedication(index) {
    setForm((prev) => ({
      ...prev,
      medications: prev.medications.length === 1
        ? [blankMedication()]
        : prev.medications.filter((_, itemIndex) => itemIndex !== index),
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

  function handleAppointmentChange(nextId) {
    setAppointmentId(nextId);
    setSelectedId("");
    setError("");
    setMessage("");
    const nextParams = new URLSearchParams(searchParams);
    if (nextId) nextParams.set("appointmentId", nextId);
    else nextParams.delete("appointmentId");
    setSearchParams(nextParams, { replace: true });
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
      <Card
        title="Quản lý đơn thuốc"
        subtitle="Bác sĩ tạo hoặc chỉnh sửa đơn thuốc, xóa từng dòng thuốc và in/xuất đơn theo từng lịch hẹn"
        actions={<AppointmentLinks appointmentId={appointmentId} currentPath="/prescriptions" />}
      >
        {!appointments?.length ? (
          <div className="muted">Chưa có lịch hẹn để tạo đơn thuốc.</div>
        ) : (
          <div className="grid two-grid">
            <div>
              <label>Chọn lịch hẹn</label>
              <select value={appointmentId} onChange={(e) => handleAppointmentChange(e.target.value)}>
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

      {selectedAppointment ? (
        <Card title="Thông tin lịch hẹn đang thao tác">
          <div className="grid two-grid">
            <div className="list-rows">
              <div><strong>Bệnh nhân:</strong> {selectedAppointment.patient?.fullName || "-"}</div>
              <div><strong>SĐT:</strong> {selectedAppointment.patient?.phone || "-"}</div>
              <div><strong>Email:</strong> {selectedAppointment.patient?.email || "-"}</div>
            </div>
            <div className="list-rows">
              <div><strong>Khoa:</strong> {selectedAppointment.department?.name || "-"}</div>
              <div><strong>Ngày khám:</strong> {selectedAppointment.dateText}</div>
              <div><strong>Trạng thái:</strong> <StatusBadge value={selectedAppointment.status} /></div>
            </div>
          </div>
        </Card>
      ) : null}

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
                <div className="section-actions">
                  <button type="button" className="btn" onClick={() => setSelectedId(prescription._id)}>Sửa đơn</button>
                  <button type="button" className="btn" onClick={() => printHtmlDocument("Đơn thuốc", buildPrescriptionPrintHtml(selectedAppointment, prescription))}>In đơn</button>
                  <button type="button" className="btn" onClick={() => exportPrescriptionCsv(selectedAppointment, prescription)}>Xuất CSV</button>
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
            <select value={form.status} onChange={(e) => setForm((prev) => ({ ...prev, status: e.target.value }))}>
              <option value="DRAFT">DRAFT</option>
              <option value="ISSUED">ISSUED</option>
              <option value="CANCELLED">CANCELLED</option>
            </select>
          </div>

          <div className="stack-md">
            {form.medications.map((item, index) => (
              <div className="record-box" key={index}>
                <div className="grid seven-grid">
                  <input placeholder="Mã thuốc" value={item.drugCode} onChange={(e) => updateMedication(index, "drugCode", e.target.value)} />
                  <input placeholder="Tên thuốc" value={item.drugName} onChange={(e) => updateMedication(index, "drugName", e.target.value)} />
                  <input placeholder="Liều" type="number" value={item.dose} onChange={(e) => updateMedication(index, "dose", e.target.value)} />
                  <input placeholder="Đơn vị" value={item.unit} onChange={(e) => updateMedication(index, "unit", e.target.value)} />
                  <input placeholder="Tần suất" value={item.frequency} onChange={(e) => updateMedication(index, "frequency", e.target.value)} />
                  <input placeholder="Số ngày" type="number" value={item.days} onChange={(e) => updateMedication(index, "days", e.target.value)} />
                  <input placeholder="Ghi chú" value={item.note} onChange={(e) => updateMedication(index, "note", e.target.value)} />
                </div>
                <div className="section-actions">
                  <button type="button" className="btn" onClick={() => removeMedication(index)}>
                    Xóa dòng thuốc
                  </button>
                </div>
              </div>
            ))}
          </div>
          <div className="section-actions">
            <button type="button" className="btn" onClick={() => setForm((prev) => ({ ...prev, medications: [...prev.medications, blankMedication()] }))}>Thêm dòng thuốc</button>
          </div>
          {message ? <div className="success-box">{message}</div> : null}
          {error ? <div className="error-box">{error}</div> : null}
          <button className="btn primary" disabled={saving || !appointmentId}>{saving ? "Đang lưu..." : form.id ? "Cập nhật đơn" : "Tạo đơn"}</button>
        </form>
      </Card>
    </div>
  );
}
