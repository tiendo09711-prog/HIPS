import React, { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import Card from "../components/Card.jsx";
import PageHero from "../components/PageHero.jsx";
import Reveal from "../components/Reveal.jsx";
import { getStaffCapabilities } from "../utils/staffAccess.js";

function getDefaultAppointmentId(appointments = []) {
  return (
    appointments.find((item) => !["CANCELLED", "NO_SHOW"].includes(String(item?.status || "").toUpperCase()))?._id ||
    appointments?.[0]?._id ||
    ""
  );
}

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

function getMissingDiagnosisFields(values) {
  const missing = [];

  if (!String(values?.diagnosisCode || "").trim()) {
    missing.push("Mã ICD");
  }
  if (!String(values?.diagnosisName || "").trim()) {
    missing.push("Tên chẩn đoán");
  }

  return missing;
}

function formatMissingDiagnosisFields(fields = []) {
  if (!fields.length) return "";
  if (fields.length === 1) return fields[0];
  return `${fields.slice(0, -1).join(", ")} và ${fields[fields.length - 1]}`;
}

export default function RecordsPage({ appointments, contexts, profile, onOpenContext, onSave }) {
  const [searchParams] = useSearchParams();
  const requestedAppointmentId = searchParams.get("appointmentId") || "";
  const defaultId = requestedAppointmentId || getDefaultAppointmentId(appointments);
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
  const missingDiagnosisFields = useMemo(
    () => (caps.canEditDiagnosis ? getMissingDiagnosisFields(form) : []),
    [caps.canEditDiagnosis, form]
  );

  useEffect(() => {
    if (!appointments?.length) {
      if (appointmentId) setAppointmentId("");
      return;
    }

    if (requestedAppointmentId && appointments.some((item) => item._id === requestedAppointmentId)) {
      setAppointmentId(requestedAppointmentId);
      return;
    }

    const stillExists = appointments.some((item) => item._id === appointmentId);
    if (!appointmentId || !stillExists) setAppointmentId(getDefaultAppointmentId(appointments));
  }, [appointments, appointmentId, requestedAppointmentId]);

  useEffect(() => {
    if (!appointmentId || contexts[appointmentId]) return;
    setLoading(true);
    setError("");
    onOpenContext(appointmentId)
      .catch((err) => setError(err.message || "Không tải được hồ sơ"))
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
      setMessage(caps.canEditDiagnosis ? "Lưu bệnh án thành công." : "Lưu phiếu tiếp nhận thành công.");
    } catch (err) {
      setError(err.message || "Lưu thất bại");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="stack-lg">
      <PageHero
        kicker={caps.canEditDiagnosis ? "Bệnh án" : "Tiếp nhận ban đầu"}
        title={caps.canEditDiagnosis ? "Bệnh án" : "Tiếp nhận ban đầu"}
        description="Thông tin hành chính, lý do khám và dấu hiệu sinh tồn được gom gọn để staff mở đúng hồ sơ rồi cập nhật liên tục trong một luồng làm việc."
        aside={
          selectedAppointment ? (
            <div className="staff-highlight-card">
              <div className="staff-kicker-badge">Hồ sơ đang mở</div>
              <h2 className="staff-highlight-title">{selectedAppointment.patient?.fullName || "-"}</h2>
              <div className="staff-highlight-copy">
                {selectedAppointment.dateText} | {selectedAppointment.department?.name || "-"}
              </div>
              <div className="staff-highlight-copy">{selectedAppointment.reason || "Chưa có lý do khám"}</div>
            </div>
          ) : null
        }
      />

      <Reveal delay={80}>
        <Card title="Chọn lịch hẹn" subtitle="Khi đi từ lịch hẹn sang, hồ sơ sẽ tự ưu tiên đúng appointment nếu có trong query">
          {!appointments?.length ? (
            <div className="staff-empty-state">Chưa có lịch hẹn.</div>
          ) : (
            <div className="form-inline">
              <div className="grow">
                <label>Lịch hẹn</label>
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
      </Reveal>

      {selectedAppointment ? (
        <Reveal delay={120}>
          <Card title="Thông tin bệnh nhân" subtitle="Các thông tin hành chính và bảo hiểm được nhóm lại để xem nhanh trước khi nhập bệnh án">
            <div className="grid two-grid">
              <div className="staff-info-list">
                <div className="staff-info-item">
                  <div className="staff-info-label">Bệnh nhân</div>
                  <div className="staff-info-value">{selectedAppointment.patient?.fullName || "-"}</div>
                </div>
                <div className="staff-info-item">
                  <div className="staff-info-label">Liên hệ</div>
                  <div className="staff-info-value">
                    {selectedAppointment.patient?.phone || "-"} | {selectedAppointment.patient?.email || "-"}
                  </div>
                </div>
                <div className="staff-info-item">
                  <div className="staff-info-label">Giấy tờ</div>
                  <div className="staff-info-value">
                    {selectedAppointment.patient?.identityNo || "-"} | {selectedAppointment.patient?.identityDocument || "-"}
                  </div>
                </div>
                <div className="staff-info-item">
                  <div className="staff-info-label">BHYT</div>
                  <div className="staff-info-value">
                    {selectedAppointment.patient?.healthInsurance?.insuranceObject || "-"} |{" "}
                    {selectedAppointment.patient?.healthInsurance?.cardNumber || "-"}
                  </div>
                </div>
              </div>

              <div className="staff-info-list">
                <div className="staff-info-item">
                  <div className="staff-info-label">Khoa / ngày khám</div>
                  <div className="staff-info-value">
                    {selectedAppointment.department?.name || "-"} | {selectedAppointment.dateText}
                  </div>
                </div>
                <div className="staff-info-item">
                  <div className="staff-info-label">Lý do khám</div>
                  <div className="staff-info-value">{selectedAppointment.reason || "-"}</div>
                </div>
                <div className="staff-info-item">
                  <div className="staff-info-label">Nơi đăng ký ban đầu</div>
                  <div className="staff-info-value">
                    {selectedAppointment.patient?.healthInsurance?.initialRegistrationPlace || "-"}
                  </div>
                </div>
                <div className="staff-info-item">
                  <div className="staff-info-label">Mức hưởng / giấy chuyển tuyến</div>
                  <div className="staff-info-value">
                    {selectedAppointment.patient?.healthInsurance?.benefitLevel || "-"} |{" "}
                    {selectedAppointment.patient?.healthInsurance?.referralPaper || "-"}
                  </div>
                </div>
              </div>
            </div>
          </Card>
        </Reveal>
      ) : null}

      <Reveal delay={160}>
        <Card
          title={caps.canEditDiagnosis ? "Bệnh án" : "Phiếu tiếp nhận"}
          subtitle="Giữ nguyên logic nhập liệu hiện tại nhưng dồn thông điệp trạng thái lên đầu để staff không bỏ sót"
        >
          {loading ? <div className="loading-box">Đang tải hồ sơ...</div> : null}
          {context?.medicalRecord ? (
            <div className="staff-empty-state">Cập nhật lúc: {context.medicalRecord.updatedAtText || "-"}</div>
          ) : null}
          {!caps.canEditDiagnosis ? (
            <div className="staff-empty-state">Chỉ cập nhật phần tiếp nhận ban đầu.</div>
          ) : null}
          {caps.canEditDiagnosis && missingDiagnosisFields.length ? (
            <div className="warning-box">
              Chưa thể hoàn tất khám. Cần cập nhật {formatMissingDiagnosisFields(missingDiagnosisFields)} trước khi bác sĩ bấm Hoàn tất khám.
            </div>
          ) : null}

          <form className="form" onSubmit={handleSubmit}>
            <div>
              <label>Lý do khám</label>
              <input
                value={form.chiefComplaint}
                onChange={(e) => setForm((prev) => ({ ...prev, chiefComplaint: e.target.value }))}
              />
            </div>

            <div className="grid two-grid">
              <div>
                <label>Mã ICD (Mã chẩn đoán)</label>
                <input
                  value={form.diagnosisCode}
                  disabled={!caps.canEditDiagnosis}
                  onChange={(e) => setForm((prev) => ({ ...prev, diagnosisCode: e.target.value }))}
                />
              </div>
              <div>
                <label>Tên chẩn đoán</label>
                <input
                  value={form.diagnosisName}
                  disabled={!caps.canEditDiagnosis}
                  onChange={(e) => setForm((prev) => ({ ...prev, diagnosisName: e.target.value }))}
                />
              </div>
            </div>

            <div>
              <label>{caps.canEditDiagnosis ? "Ghi chú lâm sàng" : "Ghi chú điều dưỡng"}</label>
              <textarea
                rows="4"
                value={form.clinicalNotes}
                onChange={(e) => setForm((prev) => ({ ...prev, clinicalNotes: e.target.value }))}
              />
            </div>

            <div className="grid vitals-grid">
              <div>
                <label>Huyết áp</label>
                <input value={form.bp} onChange={(e) => setForm((prev) => ({ ...prev, bp: e.target.value }))} />
              </div>
              <div>
                <label>Mạch</label>
                <input
                  type="number"
                  value={form.pulse}
                  onChange={(e) => setForm((prev) => ({ ...prev, pulse: e.target.value }))}
                />
              </div>
              <div>
                <label>Nhiệt độ</label>
                <input
                  type="number"
                  step="0.1"
                  value={form.temp}
                  onChange={(e) => setForm((prev) => ({ ...prev, temp: e.target.value }))}
                />
              </div>
              <div>
                <label>SpO2</label>
                <input
                  type="number"
                  value={form.spo2}
                  onChange={(e) => setForm((prev) => ({ ...prev, spo2: e.target.value }))}
                />
              </div>
              <div>
                <label>Cân nặng</label>
                <input
                  type="number"
                  step="0.1"
                  value={form.weight}
                  onChange={(e) => setForm((prev) => ({ ...prev, weight: e.target.value }))}
                />
              </div>
            </div>

            {message ? <div className="success-box">{message}</div> : null}
            {error ? <div className="error-box">{error}</div> : null}

            <button className="btn primary" disabled={saving || !appointmentId}>
              {saving ? "Đang lưu..." : caps.canEditDiagnosis ? "Lưu bệnh án" : "Lưu phiếu tiếp nhận"}
            </button>
          </form>
        </Card>
      </Reveal>
    </div>
  );
}
