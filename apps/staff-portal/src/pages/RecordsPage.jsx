import React, { useEffect, useMemo, useState } from "react";
import Card from "../components/Card.jsx";
import { getStaffCapabilities } from "../utils/staffAccess.js";

function makeEmptyForm() {
  return {
    chiefComplaint: "",
    diagnosisCode: "",
    diagnosisName: "",
    clinicalNotes: "",
    bp: "",
    pulse: "",
    temp: "",
    spo2: "",
    weight: "",
  };
}

export default function RecordsPage({ appointments, contexts, profile, onOpenContext, onSave }) {
  const defaultId = appointments?.[0]?._id || "";
  const [appointmentId, setAppointmentId] = useState(defaultId);
  const [form, setForm] = useState(makeEmptyForm());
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

  useEffect(() => {
    if (!appointments?.length) {
      if (appointmentId) setAppointmentId("");
      return;
    }

    const stillExists = appointments.some((item) => item._id === appointmentId);
    if (!appointmentId || !stillExists) {
      setAppointmentId(appointments[0]._id);
    }
  }, [appointments, appointmentId]);

  useEffect(() => {
    if (!appointmentId) return;
    if (contexts[appointmentId]) return;
    setLoading(true);
    setError("");
    onOpenContext(appointmentId)
      .catch((err) => setError(err.message || "Không tải được ngữ cảnh hồ sơ"))
      .finally(() => setLoading(false));
  }, [appointmentId, contexts, onOpenContext]);

  useEffect(() => {
    const record = contexts[appointmentId]?.medicalRecord;
    if (!record) {
      setForm(makeEmptyForm());
      return;
    }
    setForm({
      chiefComplaint: record.chiefComplaint || "",
      diagnosisCode: record.diagnosis?.code || "",
      diagnosisName: record.diagnosis?.name || "",
      clinicalNotes: record.clinicalNotes || "",
      bp: record.vitalSigns?.bp || "",
      pulse: record.vitalSigns?.pulse ?? "",
      temp: record.vitalSigns?.temp ?? "",
      spo2: record.vitalSigns?.spo2 ?? "",
      weight: record.vitalSigns?.weight ?? "",
    });
  }, [appointmentId, contexts]);

  async function handleSubmit(e) {
    e.preventDefault();
    if (!appointmentId || !selectedAppointment?.patient?._id) return;
    setSaving(true);
    setError("");
    setMessage("");
    try {
      await onSave({
        appointmentId,
        patientId: selectedAppointment.patient._id,
        chiefComplaint: form.chiefComplaint,
        diagnosis: {
          code: caps.canEditDiagnosis ? form.diagnosisCode : "",
          name: caps.canEditDiagnosis ? form.diagnosisName : "",
        },
        clinicalNotes: form.clinicalNotes,
        vitalSigns: {
          bp: form.bp,
          pulse: form.pulse === "" ? null : Number(form.pulse),
          temp: form.temp === "" ? null : Number(form.temp),
          spo2: form.spo2 === "" ? null : Number(form.spo2),
          weight: form.weight === "" ? null : Number(form.weight),
        },
      });
      setMessage(caps.canEditDiagnosis ? "Lưu bệnh án thành công." : "Lưu phiếu tiền khám thành công.");
    } catch (err) {
      setError(err.message || "Lưu bệnh án thất bại");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="stack-lg">
      <Card
        title={caps.canEditDiagnosis ? "Quản lý và cập nhật bệnh án" : "Tiếp nhận và ghi nhận ban đầu"}
        subtitle={
          caps.canEditDiagnosis
            ? "Bác sĩ cập nhật bệnh án điện tử và chẩn đoán"
            : "Điều dưỡng ghi nhận dấu hiệu sinh tồn, lý do khám và ghi chú tiền khám"
        }
      >
        {!appointments?.length ? (
          <div className="muted">Chưa có lịch hẹn để thao tác hồ sơ.</div>
        ) : (
          <div className="form-inline">
            <div className="grow">
              <label>Chọn lịch hẹn</label>
              <select value={appointmentId} onChange={(e) => setAppointmentId(e.target.value)}>
                {appointments.map((item) => (
                  <option key={item._id} value={item._id}>
                    {item.patient?.fullName || "Bệnh nhân"} - {item.dateText} - {item.slot?.startTime || "-"}
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}
      </Card>

      {selectedAppointment ? (
        <Card title="Thông tin bệnh nhân / lịch hẹn">
          <div className="grid two-grid">
            <div className="list-rows">
              <div><strong>Bệnh nhân:</strong> {selectedAppointment.patient?.fullName || "-"}</div>
              <div><strong>SĐT:</strong> {selectedAppointment.patient?.phone || "-"}</div>
              <div><strong>Email:</strong> {selectedAppointment.patient?.email || "-"}</div>
              <div><strong>Số CCCD / giấy tờ:</strong> {selectedAppointment.patient?.identityNo || "-"}</div>
              <div><strong>Giấy tờ xác minh:</strong> {selectedAppointment.patient?.identityDocument || "-"}</div>
              <div><strong>Đối tượng BHYT:</strong> {selectedAppointment.patient?.healthInsurance?.insuranceObject || "-"}</div>
              <div><strong>Số thẻ BHYT:</strong> {selectedAppointment.patient?.healthInsurance?.cardNumber || "-"}</div>
            </div>
            <div className="list-rows">
              <div><strong>Khoa:</strong> {selectedAppointment.department?.name || "-"}</div>
              <div><strong>Ngày:</strong> {selectedAppointment.dateText}</div>
              <div><strong>Lý do khám:</strong> {selectedAppointment.reason || "-"}</div>
              <div><strong>Nơi ĐK ban đầu:</strong> {selectedAppointment.patient?.healthInsurance?.initialRegistrationPlace || "-"}</div>
              <div><strong>Mức hưởng:</strong> {selectedAppointment.patient?.healthInsurance?.benefitLevel || "-"}</div>
              <div><strong>Giấy chuyển tuyến:</strong> {selectedAppointment.patient?.healthInsurance?.referralPaper || "-"}</div>
            </div>
          </div>
        </Card>
      ) : null}

      <Card title={caps.canEditDiagnosis ? "Form bệnh án" : "Form tiền khám / điều dưỡng"}>
        {loading ? <div className="loading-box">Đang tải hồ sơ liên quan...</div> : null}
        {context?.medicalRecord ? (
          <div className="muted section-space">Hồ sơ hiện tại cập nhật lúc: {context.medicalRecord.updatedAtText || "-"}</div>
        ) : null}
        {!caps.canEditDiagnosis ? (
          <div className="muted section-space">
            Điều dưỡng chỉ được cập nhật dấu hiệu sinh tồn, lý do khám và ghi chú ban đầu. Chẩn đoán thuộc thẩm quyền bác sĩ.
          </div>
        ) : null}
        <form className="form" onSubmit={handleSubmit}>
          <div>
            <label>Lý do khám</label>
            <input value={form.chiefComplaint} onChange={(e) => setForm((prev) => ({ ...prev, chiefComplaint: e.target.value }))} />
          </div>
          {caps.canEditDiagnosis ? (
            <div className="grid two-grid">
              <div>
                <label>Mã chẩn đoán</label>
                <input value={form.diagnosisCode} onChange={(e) => setForm((prev) => ({ ...prev, diagnosisCode: e.target.value }))} />
              </div>
              <div>
                <label>Tên chẩn đoán</label>
                <input value={form.diagnosisName} onChange={(e) => setForm((prev) => ({ ...prev, diagnosisName: e.target.value }))} />
              </div>
            </div>
          ) : (
            <div className="grid two-grid">
              <div>
                <label>Mã chẩn đoán</label>
                <input value={form.diagnosisCode} disabled placeholder="Chỉ bác sĩ được nhập" />
              </div>
              <div>
                <label>Tên chẩn đoán</label>
                <input value={form.diagnosisName} disabled placeholder="Chỉ bác sĩ được nhập" />
              </div>
            </div>
          )}
          <div>
            <label>{caps.canEditDiagnosis ? "Ghi chú lâm sàng" : "Ghi chú điều dưỡng"}</label>
            <textarea rows="4" value={form.clinicalNotes} onChange={(e) => setForm((prev) => ({ ...prev, clinicalNotes: e.target.value }))} />
          </div>
          <div className="grid vitals-grid">
            <div>
              <label>Huyết áp</label>
              <input value={form.bp} onChange={(e) => setForm((prev) => ({ ...prev, bp: e.target.value }))} />
            </div>
            <div>
              <label>Mạch</label>
              <input type="number" value={form.pulse} onChange={(e) => setForm((prev) => ({ ...prev, pulse: e.target.value }))} />
            </div>
            <div>
              <label>Nhiệt độ</label>
              <input type="number" step="0.1" value={form.temp} onChange={(e) => setForm((prev) => ({ ...prev, temp: e.target.value }))} />
            </div>
            <div>
              <label>SpO2</label>
              <input type="number" value={form.spo2} onChange={(e) => setForm((prev) => ({ ...prev, spo2: e.target.value }))} />
            </div>
            <div>
              <label>Cân nặng</label>
              <input type="number" step="0.1" value={form.weight} onChange={(e) => setForm((prev) => ({ ...prev, weight: e.target.value }))} />
            </div>
          </div>
          {message ? <div className="success-box">{message}</div> : null}
          {error ? <div className="error-box">{error}</div> : null}
          <button className="btn primary" disabled={saving || !appointmentId}>
            {saving ? "Đang lưu..." : caps.canEditDiagnosis ? "Lưu bệnh án" : "Lưu phiếu tiền khám"}
          </button>
        </form>
      </Card>
    </div>
  );
}
