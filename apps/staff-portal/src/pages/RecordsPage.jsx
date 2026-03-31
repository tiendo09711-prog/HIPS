import React, { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { staffApi } from "../api/staffApi.js";
import Card from "../components/Card.jsx";
import StatusBadge from "../components/StatusBadge.jsx";
import AppointmentLinks from "../components/AppointmentLinks.jsx";

const MAX_UPLOAD_SIZE_BYTES = 5 * 1024 * 1024;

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
    attachments: [],
  };
}

function getAttachmentUrl(item) {
  if (typeof item === "string") return item;
  if (item && typeof item.url === "string") return item.url;
  return "";
}

function getAttachmentLabel(url) {
  try {
    const pathname = new URL(url).pathname;
    const filename = decodeURIComponent(pathname.split("/").pop() || "tep-dinh-kem");
    return filename.includes("__") ? filename.split("__").slice(1).join("__") : filename;
  } catch {
    const filename = String(url || "").split("/").pop() || "tep-dinh-kem";
    return filename.includes("__") ? filename.split("__").slice(1).join("__") : filename;
  }
}

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error(`Không đọc được tệp ${file.name}`));
    reader.readAsDataURL(file);
  });
}

export default function RecordsPage({ appointments, contexts, onOpenContext, onSave }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const queryAppointmentId = searchParams.get("appointmentId") || "";
  const defaultId = queryAppointmentId || appointments?.[0]?._id || "";
  const [appointmentId, setAppointmentId] = useState(defaultId);
  const [form, setForm] = useState(makeEmptyForm());
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [selectedFiles, setSelectedFiles] = useState([]);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const selectedAppointment = useMemo(
    () => appointments.find((item) => item._id === appointmentId) || null,
    [appointments, appointmentId]
  );
  const context = contexts[appointmentId] || null;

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
      return;
    }

    const stillExists = appointments.some((item) => item._id === appointmentId);
    if (!appointmentId || !stillExists) {
      const nextId = appointments[0]._id;
      setAppointmentId(nextId);
      const nextParams = new URLSearchParams(searchParams);
      nextParams.set("appointmentId", nextId);
      setSearchParams(nextParams, { replace: true });
    }
  }, [appointmentId, appointments, searchParams, setSearchParams]);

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
      attachments: Array.isArray(record.attachments)
        ? record.attachments.map(getAttachmentUrl).filter(Boolean)
        : [],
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
          code: form.diagnosisCode,
          name: form.diagnosisName,
        },
        clinicalNotes: form.clinicalNotes,
        vitalSigns: {
          bp: form.bp,
          pulse: form.pulse === "" ? null : Number(form.pulse),
          temp: form.temp === "" ? null : Number(form.temp),
          spo2: form.spo2 === "" ? null : Number(form.spo2),
          weight: form.weight === "" ? null : Number(form.weight),
        },
        attachments: form.attachments,
      });
      setMessage("Lưu bệnh án thành công.");
    } catch (err) {
      setError(err.message || "Lưu bệnh án thất bại");
    } finally {
      setSaving(false);
    }
  }

  async function handleUploadAttachments() {
    if (!appointmentId || !selectedFiles.length) return;

    setUploading(true);
    setError("");
    setMessage("");

    try {
      const uploadedUrls = [];

      for (const file of selectedFiles) {
        if (file.size > MAX_UPLOAD_SIZE_BYTES) {
          throw new Error(`Tệp ${file.name} vượt quá giới hạn 5MB.`);
        }

        const contentBase64 = await readFileAsDataUrl(file);
        const result = await staffApi.uploadMedicalRecordAttachment({
          appointmentId,
          fileName: file.name,
          mimeType: file.type,
          contentBase64,
        });

        const uploadedUrl = result?.item?.url;
        if (uploadedUrl) {
          uploadedUrls.push(uploadedUrl);
        }
      }

      if (uploadedUrls.length) {
        setForm((prev) => ({
          ...prev,
          attachments: [...new Set([...prev.attachments, ...uploadedUrls])],
        }));
      }

      setSelectedFiles([]);
      setMessage(`Đã tải lên ${uploadedUrls.length} tệp đính kèm.`);
    } catch (err) {
      setError(err.message || "Tải tệp đính kèm thất bại");
    } finally {
      setUploading(false);
    }
  }

  function handleAppointmentChange(nextId) {
    setAppointmentId(nextId);
    setSelectedFiles([]);
    const nextParams = new URLSearchParams(searchParams);
    if (nextId) nextParams.set("appointmentId", nextId);
    else nextParams.delete("appointmentId");
    setSearchParams(nextParams, { replace: true });
  }

  function removeAttachment(url) {
    setForm((prev) => ({
      ...prev,
      attachments: prev.attachments.filter((item) => item !== url),
    }));
  }

  return (
    <div className="stack-lg">
      <Card
        title="Quản lý và cập nhật bệnh án"
        subtitle="Bác sĩ cập nhật bệnh án điện tử, chẩn đoán, dấu hiệu sinh tồn và tệp đính kèm theo từng lịch hẹn"
        actions={<AppointmentLinks appointmentId={appointmentId} currentPath="/records" />}
      >
        {!appointments?.length ? (
          <div className="muted">Chưa có lịch hẹn để thao tác hồ sơ.</div>
        ) : (
          <div className="form-inline">
            <div className="grow">
              <label>Chọn lịch hẹn</label>
              <select value={appointmentId} onChange={(e) => handleAppointmentChange(e.target.value)}>
                {appointments.map((item) => (
                  <option key={item._id} value={item._id}>
                    {item.patient?.fullName || "Bệnh nhân"} • {item.dateText} • {item.slot?.startTime || "-"}
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}
      </Card>

      {selectedAppointment ? (
        <Card title="Thông tin bệnh nhân và lịch hẹn">
          <div className="grid two-grid">
            <div className="list-rows">
              <div><strong>Bệnh nhân:</strong> {selectedAppointment.patient?.fullName || "-"}</div>
              <div><strong>SĐT:</strong> {selectedAppointment.patient?.phone || "-"}</div>
              <div><strong>Email:</strong> {selectedAppointment.patient?.email || "-"}</div>
              <div><strong>CCCD/CMND:</strong> {selectedAppointment.patient?.identityNo || "-"}</div>
            </div>
            <div className="list-rows">
              <div><strong>Khoa:</strong> {selectedAppointment.department?.name || "-"}</div>
              <div><strong>Ngày:</strong> {selectedAppointment.dateText}</div>
              <div><strong>Trạng thái:</strong> <StatusBadge value={selectedAppointment.status} /></div>
              <div><strong>Lý do khám:</strong> {selectedAppointment.reason || "-"}</div>
              <div><strong>Địa chỉ:</strong> {selectedAppointment.patient?.address || "-"}</div>
            </div>
          </div>
        </Card>
      ) : null}

      <Card title="Form bệnh án">
        {loading ? <div className="loading-box">Đang tải hồ sơ liên quan...</div> : null}
        {context?.medicalRecord ? (
          <div className="muted section-space">
            Hồ sơ hiện tại cập nhật lúc: {context.medicalRecord.updatedAtText || "-"}
          </div>
        ) : null}
        {selectedAppointment && !["CHECKED_IN", "DONE"].includes(selectedAppointment.status) ? (
          <div className="muted section-space">
            Gợi ý: nên check-in lịch hẹn trước khi hoàn thiện bệnh án để luồng khám rõ ràng hơn.
          </div>
        ) : null}
        <form className="form" onSubmit={handleSubmit}>
          <div>
            <label>Lý do khám</label>
            <input value={form.chiefComplaint} onChange={(e) => setForm((prev) => ({ ...prev, chiefComplaint: e.target.value }))} />
          </div>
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
          <div>
            <label>Ghi chú lâm sàng</label>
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

          <div className="stack-md">
            <div>
              <label>Tệp đính kèm bệnh án</label>
              <input
                type="file"
                multiple
                onChange={(e) => setSelectedFiles(Array.from(e.target.files || []))}
              />
              <div className="muted top-gap">
                Hỗ trợ PDF, ảnh, TXT, DOC, DOCX. Mỗi tệp tối đa 5MB.
              </div>
            </div>

            {selectedFiles.length ? (
              <div className="record-box">
                <strong>Tệp chờ tải lên</strong>
                <div className="list-rows top-gap">
                  {selectedFiles.map((file) => (
                    <div key={`${file.name}-${file.lastModified}`}>
                      {file.name} ({Math.ceil(file.size / 1024)} KB)
                    </div>
                  ))}
                </div>
                <div className="section-actions">
                  <button type="button" className="btn" disabled={uploading || !appointmentId} onClick={handleUploadAttachments}>
                    {uploading ? "Đang tải lên..." : "Tải lên tệp đính kèm"}
                  </button>
                </div>
              </div>
            ) : null}

            <div className="record-box">
              <strong>Tệp đã gắn vào bệnh án</strong>
              {form.attachments.length ? (
                <div className="list-rows top-gap">
                  {form.attachments.map((url) => (
                    <div className="row between" key={url}>
                      <a href={url} target="_blank" rel="noreferrer">{getAttachmentLabel(url)}</a>
                      <button type="button" className="btn" onClick={() => removeAttachment(url)}>
                        Gỡ khỏi bệnh án
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="muted top-gap">Chưa có tệp đính kèm nào.</div>
              )}
            </div>
          </div>

          {message ? <div className="success-box">{message}</div> : null}
          {error ? <div className="error-box">{error}</div> : null}
          <button className="btn primary" disabled={saving || !appointmentId || uploading}>
            {saving ? "Đang lưu..." : "Lưu bệnh án"}
          </button>
        </form>
      </Card>
    </div>
  );
}
