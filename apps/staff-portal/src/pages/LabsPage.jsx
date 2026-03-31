import React, { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import Card from "../components/Card.jsx";
import StatusBadge from "../components/StatusBadge.jsx";
import AppointmentLinks from "../components/AppointmentLinks.jsx";
import { downloadCsv, escapeHtml, printHtmlDocument } from "../utils/documentExport.js";

const EMPTY_LABS = [];

function blankItem() {
  return { testCode: "", testName: "", value: "", unit: "", refRange: "", flag: "" };
}

function emptyForm() {
  return {
    id: "",
    status: "FINAL",
    note: "",
    resultAt: "",
    items: [blankItem()],
  };
}

function buildLabPrintHtml(appointment, lab) {
  const rows = (lab.items || [])
    .map(
      (item) => `<tr>
        <td>${escapeHtml(item.testCode || "-")}</td>
        <td>${escapeHtml(item.testName || "-")}</td>
        <td>${escapeHtml(item.value || "-")}</td>
        <td>${escapeHtml(item.unit || "-")}</td>
        <td>${escapeHtml(item.refRange || "-")}</td>
        <td>${escapeHtml(item.flag || "-")}</td>
      </tr>`
    )
    .join("");

  return `
    <h1>Phiếu xét nghiệm</h1>
    <div class="meta">Bệnh nhân: ${escapeHtml(appointment?.patient?.fullName || "-")}</div>
    <div class="meta">Ngày khám: ${escapeHtml(appointment?.dateText || "-")}</div>
    <div class="meta">Khoa: ${escapeHtml(appointment?.department?.name || "-")}</div>
    <div class="meta">Trạng thái phiếu: ${escapeHtml(lab.status || "-")}</div>
    <div class="meta">Thời gian kết quả: ${escapeHtml(lab.resultAtText || "-")}</div>
    <table>
      <thead>
        <tr>
          <th>Mã</th>
          <th>Tên xét nghiệm</th>
          <th>Kết quả</th>
          <th>Đơn vị</th>
          <th>Khoảng tham chiếu</th>
          <th>Cờ</th>
        </tr>
      </thead>
      <tbody>${rows}</tbody>
    </table>
    <div class="section"><strong>Ghi chú:</strong> ${escapeHtml(lab.note || "-")}</div>
  `;
}

function exportLabCsv(appointment, lab) {
  const rows = [
    ["Benh nhan", appointment?.patient?.fullName || ""],
    ["Ngay kham", appointment?.dateText || ""],
    ["Khoa", appointment?.department?.name || ""],
    ["Trang thai phieu", lab.status || ""],
    ["Thoi gian ket qua", lab.resultAtText || ""],
    [],
    ["Ma", "Ten xet nghiem", "Ket qua", "Don vi", "Khoang tham chieu", "Co"],
    ...(lab.items || []).map((item) => [
      item.testCode || "",
      item.testName || "",
      item.value || "",
      item.unit || "",
      item.refRange || "",
      item.flag || "",
    ]),
  ];

  downloadCsv(`phieu-xet-nghiem-${appointment?._id || lab._id}.csv`, rows);
}

export default function LabsPage({ appointments, contexts, onOpenContext, onSave }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const queryAppointmentId = searchParams.get("appointmentId") || "";
  const defaultAppointmentId = queryAppointmentId || appointments?.[0]?._id || "";
  const [appointmentId, setAppointmentId] = useState(defaultAppointmentId);
  const [selectedLabId, setSelectedLabId] = useState("");
  const [form, setForm] = useState(emptyForm());
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const selectedAppointment = useMemo(
    () => appointments.find((item) => item._id === appointmentId) || null,
    [appointments, appointmentId]
  );
  const context = contexts[appointmentId] || null;
  const labs = context?.labs ?? EMPTY_LABS;

  useEffect(() => {
    if (!queryAppointmentId) return;
    const exists = appointments.some((item) => item._id === queryAppointmentId);
    if (exists && queryAppointmentId !== appointmentId) {
      setAppointmentId(queryAppointmentId);
    }
  }, [appointments, appointmentId, queryAppointmentId]);

  useEffect(() => {
    if (!appointments?.length) {
      if (appointmentId !== "") setAppointmentId("");
      if (selectedLabId !== "") setSelectedLabId("");
      return;
    }

    const stillExists = appointments.some((item) => item._id === appointmentId);
    if (!appointmentId || !stillExists) {
      const firstId = appointments[0]._id;
      if (appointmentId !== firstId) setAppointmentId(firstId);
      if (selectedLabId !== "") setSelectedLabId("");
      const nextParams = new URLSearchParams(searchParams);
      nextParams.set("appointmentId", firstId);
      setSearchParams(nextParams, { replace: true });
    }
  }, [appointmentId, appointments, searchParams, selectedLabId, setSearchParams]);

  useEffect(() => {
    if (!selectedLabId) return;
    const exists = labs.some((item) => item._id === selectedLabId);
    if (!exists) {
      setSelectedLabId("");
    }
  }, [labs, selectedLabId]);

  useEffect(() => {
    if (!appointmentId) return;
    if (contexts[appointmentId]) return;
    setLoading(true);
    setError("");
    onOpenContext(appointmentId)
      .catch((err) => setError(err.message || "Không tải được dữ liệu xét nghiệm"))
      .finally(() => setLoading(false));
  }, [appointmentId, contexts, onOpenContext]);

  useEffect(() => {
    if (!selectedLabId) {
      setForm(emptyForm());
      return;
    }

    const lab = labs.find((item) => item._id === selectedLabId);
    if (!lab) return;

    setForm({
      id: lab._id,
      status: lab.status || "FINAL",
      note: lab.note || "",
      resultAt: lab.resultAt ? new Date(lab.resultAt).toISOString().slice(0, 16) : "",
      items: lab.items?.length ? lab.items : [blankItem()],
    });
  }, [labs, selectedLabId]);

  function updateItem(index, key, value) {
    setForm((prev) => ({
      ...prev,
      items: prev.items.map((item, i) => (i === index ? { ...item, [key]: value } : item)),
    }));
  }

  function removeItem(index) {
    setForm((prev) => ({
      ...prev,
      items: prev.items.length === 1
        ? [blankItem()]
        : prev.items.filter((_, itemIndex) => itemIndex !== index),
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
        items: form.items.filter((item) => item.testCode || item.testName || item.value),
      });
      setMessage(form.id ? "Cập nhật phiếu xét nghiệm thành công." : "Tạo phiếu xét nghiệm thành công.");
      if (!form.id) {
        setSelectedLabId("");
        setForm(emptyForm());
      }
    } catch (err) {
      setError(err.message || "Lưu phiếu xét nghiệm thất bại");
    } finally {
      setSaving(false);
    }
  }

  function handleAppointmentChange(nextId) {
    setAppointmentId(nextId);
    setSelectedLabId("");
    setForm(emptyForm());
    setError("");
    setMessage("");
    const nextParams = new URLSearchParams(searchParams);
    if (nextId) nextParams.set("appointmentId", nextId);
    else nextParams.delete("appointmentId");
    setSearchParams(nextParams, { replace: true });
  }

  return (
    <div className="stack-lg">
      <Card
        title="Xem và cập nhật kết quả xét nghiệm"
        subtitle="Bác sĩ tra cứu, nhập mới, xóa từng dòng chỉ số và in/xuất phiếu xét nghiệm của ca khám đang chọn"
        actions={<AppointmentLinks appointmentId={appointmentId} currentPath="/labs" />}
      >
        {!appointments?.length ? (
          <div className="muted">Chưa có lịch hẹn để nhập xét nghiệm.</div>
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
              <label>Phiếu hiện có</label>
              <select value={selectedLabId} onChange={(e) => {
                setSelectedLabId(e.target.value);
                setError("");
                setMessage("");
              }}>
                <option value="">Tạo phiếu mới</option>
                {labs.map((lab) => (
                  <option key={lab._id} value={lab._id}>{lab.resultAtText || lab._id} • {lab.status}</option>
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

      {loading ? <div className="loading-box">Đang tải dữ liệu xét nghiệm...</div> : null}

      {labs.length > 0 ? (
        <Card title="Danh sách phiếu xét nghiệm">
          <div className="stack-md">
            {labs.map((lab) => (
              <div className="record-box" key={lab._id}>
                <div className="row between">
                  <strong>Phiếu xét nghiệm</strong>
                  <div className="row auto-fit">
                    <StatusBadge value={lab.status} />
                    <span className="badge">{lab.resultAtText || "-"}</span>
                  </div>
                </div>
                <div className="table-wrap top-gap">
                  <table className="table">
                    <thead>
                      <tr>
                        <th>Mã</th>
                        <th>Tên xét nghiệm</th>
                        <th>Kết quả</th>
                        <th>Đơn vị</th>
                        <th>Khoảng tham chiếu</th>
                        <th>Cờ</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(lab.items || []).map((item, index) => (
                        <tr key={`${lab._id}-${index}`}>
                          <td>{item.testCode || "-"}</td>
                          <td>{item.testName || "-"}</td>
                          <td>{item.value || "-"}</td>
                          <td>{item.unit || "-"}</td>
                          <td>{item.refRange || "-"}</td>
                          <td>{item.flag || "-"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {lab.note ? <div className="top-gap muted"><strong>Ghi chú:</strong> {lab.note}</div> : null}
                <div className="section-actions">
                  <button type="button" className="btn" onClick={() => setSelectedLabId(lab._id)}>Sửa phiếu</button>
                  <button type="button" className="btn" onClick={() => printHtmlDocument("Phiếu xét nghiệm", buildLabPrintHtml(selectedAppointment, lab))}>In phiếu</button>
                  <button type="button" className="btn" onClick={() => exportLabCsv(selectedAppointment, lab)}>Xuất CSV</button>
                </div>
              </div>
            ))}
          </div>
        </Card>
      ) : null}

      <Card title={form.id ? "Cập nhật phiếu xét nghiệm" : "Tạo phiếu xét nghiệm mới"}>
        <form className="form" onSubmit={handleSubmit}>
          <div className="grid two-grid">
            <div>
              <label>Trạng thái</label>
              <select value={form.status} onChange={(e) => setForm((prev) => ({ ...prev, status: e.target.value }))}>
                <option value="PENDING">PENDING</option>
                <option value="FINAL">FINAL</option>
              </select>
            </div>
            <div>
              <label>Thời gian kết quả</label>
              <input type="datetime-local" value={form.resultAt} onChange={(e) => setForm((prev) => ({ ...prev, resultAt: e.target.value }))} />
            </div>
          </div>

          <div>
            <label>Ghi chú</label>
            <textarea rows="3" value={form.note} onChange={(e) => setForm((prev) => ({ ...prev, note: e.target.value }))} />
          </div>

          <div className="stack-md">
            {form.items.map((item, index) => (
              <div className="record-box" key={index}>
                <div className="grid seven-grid">
                  <input placeholder="Mã xét nghiệm" value={item.testCode} onChange={(e) => updateItem(index, "testCode", e.target.value)} />
                  <input placeholder="Tên xét nghiệm" value={item.testName} onChange={(e) => updateItem(index, "testName", e.target.value)} />
                  <input placeholder="Kết quả" value={item.value} onChange={(e) => updateItem(index, "value", e.target.value)} />
                  <input placeholder="Đơn vị" value={item.unit} onChange={(e) => updateItem(index, "unit", e.target.value)} />
                  <input placeholder="Khoảng tham chiếu" value={item.refRange} onChange={(e) => updateItem(index, "refRange", e.target.value)} />
                  <input placeholder="Cờ" value={item.flag} onChange={(e) => updateItem(index, "flag", e.target.value)} />
                </div>
                <div className="section-actions">
                  <button type="button" className="btn" onClick={() => removeItem(index)}>
                    Xóa dòng xét nghiệm
                  </button>
                </div>
              </div>
            ))}
          </div>
          <div className="section-actions">
            <button type="button" className="btn" onClick={() => setForm((prev) => ({ ...prev, items: [...prev.items, blankItem()] }))}>Thêm dòng xét nghiệm</button>
          </div>
          {message ? <div className="success-box">{message}</div> : null}
          {error ? <div className="error-box">{error}</div> : null}
          <button className="btn primary" disabled={saving || !appointmentId}>{saving ? "Đang lưu..." : form.id ? "Cập nhật phiếu" : "Tạo phiếu"}</button>
        </form>
      </Card>
    </div>
  );
}
