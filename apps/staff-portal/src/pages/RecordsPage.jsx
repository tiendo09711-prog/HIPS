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
      .catch((err) => setError(err.message || "Khong tai duoc ngu canh ho so"))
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
      setMessage(caps.canEditDiagnosis ? "Luu benh an thanh cong." : "Luu phieu tien kham thanh cong.");
    } catch (err) {
      setError(err.message || "Luu benh an that bai");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="stack-lg">
      <Card
        title={caps.canEditDiagnosis ? "Quan ly va cap nhat benh an" : "Tiep nhan va ghi nhan ban dau"}
        subtitle={
          caps.canEditDiagnosis
            ? "Bac si cap nhat benh an dien tu va chan doan"
            : "Dieu duong ghi nhan dau hieu sinh ton, ly do kham va ghi chu tien kham"
        }
      >
        {!appointments?.length ? (
          <div className="muted">Chua co lich hen de thao tac ho so.</div>
        ) : (
          <div className="form-inline">
            <div className="grow">
              <label>Chon lich hen</label>
              <select value={appointmentId} onChange={(e) => setAppointmentId(e.target.value)}>
                {appointments.map((item) => (
                  <option key={item._id} value={item._id}>
                    {item.patient?.fullName || "Benh nhan"} • {item.dateText} • {item.slot?.startTime || "-"}
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}
      </Card>

      {selectedAppointment ? (
        <Card title="Thong tin benh nhan / lich hen">
          <div className="grid two-grid">
            <div className="list-rows">
              <div><strong>Benh nhan:</strong> {selectedAppointment.patient?.fullName || "-"}</div>
              <div><strong>SDT:</strong> {selectedAppointment.patient?.phone || "-"}</div>
              <div><strong>Email:</strong> {selectedAppointment.patient?.email || "-"}</div>
              <div><strong>So CCCD / giay to:</strong> {selectedAppointment.patient?.identityNo || "-"}</div>
              <div><strong>Giay to xac minh:</strong> {selectedAppointment.patient?.identityDocument || "-"}</div>
              <div><strong>Doi tuong BHYT:</strong> {selectedAppointment.patient?.healthInsurance?.insuranceObject || "-"}</div>
              <div><strong>So the BHYT:</strong> {selectedAppointment.patient?.healthInsurance?.cardNumber || "-"}</div>
            </div>
            <div className="list-rows">
              <div><strong>Khoa:</strong> {selectedAppointment.department?.name || "-"}</div>
              <div><strong>Ngay:</strong> {selectedAppointment.dateText}</div>
              <div><strong>Ly do kham:</strong> {selectedAppointment.reason || "-"}</div>
              <div><strong>Noi DK ban dau:</strong> {selectedAppointment.patient?.healthInsurance?.initialRegistrationPlace || "-"}</div>
              <div><strong>Muc huong:</strong> {selectedAppointment.patient?.healthInsurance?.benefitLevel || "-"}</div>
              <div><strong>Giay chuyen tuyen:</strong> {selectedAppointment.patient?.healthInsurance?.referralPaper || "-"}</div>
            </div>
          </div>
        </Card>
      ) : null}

      <Card title={caps.canEditDiagnosis ? "Form benh an" : "Form tien kham / dieu duong"}>
        {loading ? <div className="loading-box">Dang tai ho so lien quan...</div> : null}
        {context?.medicalRecord ? (
          <div className="muted section-space">Ho so hien tai cap nhat luc: {context.medicalRecord.updatedAtText || "-"}</div>
        ) : null}
        {!caps.canEditDiagnosis ? (
          <div className="muted section-space">
            Dieu duong chi duoc cap nhat dau hieu sinh ton, ly do kham va ghi chu ban dau. Chan doan thuoc tham quyen bac si.
          </div>
        ) : null}
        <form className="form" onSubmit={handleSubmit}>
          <div>
            <label>Ly do kham</label>
            <input value={form.chiefComplaint} onChange={(e) => setForm((prev) => ({ ...prev, chiefComplaint: e.target.value }))} />
          </div>
          {caps.canEditDiagnosis ? (
            <div className="grid two-grid">
              <div>
                <label>Ma chan doan</label>
                <input value={form.diagnosisCode} onChange={(e) => setForm((prev) => ({ ...prev, diagnosisCode: e.target.value }))} />
              </div>
              <div>
                <label>Ten chan doan</label>
                <input value={form.diagnosisName} onChange={(e) => setForm((prev) => ({ ...prev, diagnosisName: e.target.value }))} />
              </div>
            </div>
          ) : (
            <div className="grid two-grid">
              <div>
                <label>Ma chan doan</label>
                <input value={form.diagnosisCode} disabled placeholder="Chi bac si duoc nhap" />
              </div>
              <div>
                <label>Ten chan doan</label>
                <input value={form.diagnosisName} disabled placeholder="Chi bac si duoc nhap" />
              </div>
            </div>
          )}
          <div>
            <label>{caps.canEditDiagnosis ? "Ghi chu lam sang" : "Ghi chu dieu duong"}</label>
            <textarea rows="4" value={form.clinicalNotes} onChange={(e) => setForm((prev) => ({ ...prev, clinicalNotes: e.target.value }))} />
          </div>
          <div className="grid vitals-grid">
            <div>
              <label>Huyet ap</label>
              <input value={form.bp} onChange={(e) => setForm((prev) => ({ ...prev, bp: e.target.value }))} />
            </div>
            <div>
              <label>Mach</label>
              <input type="number" value={form.pulse} onChange={(e) => setForm((prev) => ({ ...prev, pulse: e.target.value }))} />
            </div>
            <div>
              <label>Nhiet do</label>
              <input type="number" step="0.1" value={form.temp} onChange={(e) => setForm((prev) => ({ ...prev, temp: e.target.value }))} />
            </div>
            <div>
              <label>SpO2</label>
              <input type="number" value={form.spo2} onChange={(e) => setForm((prev) => ({ ...prev, spo2: e.target.value }))} />
            </div>
            <div>
              <label>Can nang</label>
              <input type="number" step="0.1" value={form.weight} onChange={(e) => setForm((prev) => ({ ...prev, weight: e.target.value }))} />
            </div>
          </div>
          {message ? <div className="success-box">{message}</div> : null}
          {error ? <div className="error-box">{error}</div> : null}
          <button className="btn primary" disabled={saving || !appointmentId}>
            {saving ? "Dang luu..." : caps.canEditDiagnosis ? "Luu benh an" : "Luu phieu tien kham"}
          </button>
        </form>
      </Card>
    </div>
  );
}
