import React, { useEffect, useMemo, useState } from "react";
import Card from "../components/Card.jsx";
import StatusBadge from "../components/StatusBadge.jsx";
import { getStaffCapabilities } from "../utils/staffAccess.js";

function blankItem() {
  return { testCode: "", testName: "", value: "", unit: "", refRange: "", flag: "" };
}

function emptyOrderForm() {
  return {
    orderName: "",
    testGroup: "",
    indication: "",
    clinicalNote: "",
    note: "",
  };
}

function emptyResultForm() {
  return {
    note: "",
    summary: "",
    items: [blankItem()],
  };
}

function getLabTitle(lab) {
  if (!lab) return "Phieu xet nghiem";
  return lab.orderName || lab.testGroup || lab.testCatalog?.name || lab.testCatalog || "Phieu xet nghiem";
}

function buildResultFormFromLab(lab) {
  if (!lab) return emptyResultForm();
  return {
    note: lab.note || "",
    summary: lab.summary || "",
    items: lab.items?.length ? lab.items.map((item) => ({ ...blankItem(), ...item })) : [blankItem()],
  };
}

function canRunAction(lab, action, caps) {
  const allowed = lab?.allowedActions?.includes(action);
  if (!allowed) return false;
  if (action === "collect") return caps.canCollectLabs;
  if (action === "start-processing") return caps.canProcessLabs;
  if (action === "enter-results") return caps.canEnterLabResults;
  if (action === "finalize") return caps.canFinalizeLabResults;
  if (action === "verify") return caps.canVerifyLabResults;
  if (action === "cancel") return caps.canManageLabs;
  return allowed;
}

function getActionLabel(action) {
  if (action === "collect") return "Thu mau";
  if (action === "start-processing") return "Bat dau xu ly";
  if (action === "enter-results") return "Nhap ket qua";
  if (action === "finalize") return "Chot ket qua";
  if (action === "verify") return "Phat hanh";
  if (action === "cancel") return "Huy phieu";
  return action;
}

export default function LabsPage({ appointments, contexts, worklist, profile, onOpenContext, onAction }) {
  const caps = getStaffCapabilities(profile);
  const [appointmentId, setAppointmentId] = useState(appointments?.[0]?._id || "");
  const [selectedLabId, setSelectedLabId] = useState("");
  const [orderForm, setOrderForm] = useState(emptyOrderForm());
  const [resultForm, setResultForm] = useState(emptyResultForm());
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const context = appointmentId ? contexts[appointmentId] || null : null;
  const labs = useMemo(() => {
    if (caps.canViewAssignedAppointments) return context?.labs || [];
    return worklist || [];
  }, [caps.canViewAssignedAppointments, context, worklist]);
  const selectedLab = useMemo(
    () => labs.find((item) => item._id === selectedLabId) || null,
    [labs, selectedLabId]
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
      .catch((err) => setError(err.message || "Khong tai duoc du lieu xet nghiem"))
      .finally(() => setLoading(false));
  }, [appointmentId, caps.canViewAssignedAppointments, contexts, onOpenContext]);

  useEffect(() => {
    if (!labs.length) {
      setSelectedLabId("");
      return;
    }
    if (!labs.some((item) => item._id === selectedLabId)) {
      setSelectedLabId(labs[0]._id);
    }
  }, [labs, selectedLabId]);

  useEffect(() => {
    setResultForm(buildResultFormFromLab(selectedLab));
  }, [selectedLab]);

  function updateResultItem(index, key, value) {
    setResultForm((prev) => ({
      ...prev,
      items: prev.items.map((item, itemIndex) => (itemIndex === index ? { ...item, [key]: value } : item)),
    }));
  }

  async function runAction(action, payload, successMessage) {
    setSaving(action);
    setError("");
    setMessage("");
    try {
      const appointmentRef =
        payload.appointmentId ||
        selectedLab?.appointmentId?._id ||
        selectedLab?.appointmentId ||
        appointmentId;
      const item = await onAction(action, {
        ...payload,
        appointmentId: appointmentRef,
      });
      setSelectedLabId(item?._id || "");
      setMessage(successMessage);
      return item;
    } catch (err) {
      setError(err.message || "Thao tac xet nghiem that bai");
      return null;
    } finally {
      setSaving("");
    }
  }

  async function handleOrderSubmit(e) {
    e.preventDefault();
    if (!caps.canOrderLabs || !selectedAppointment?.patient?._id) return;

    const item = await runAction(
      "order",
      {
        appointmentId,
        patientId: selectedAppointment.patient._id,
        orderName: orderForm.orderName,
        testGroup: orderForm.testGroup,
        indication: orderForm.indication,
        clinicalNote: orderForm.clinicalNote,
        note: orderForm.note,
      },
      "Da tao chi dinh xet nghiem."
    );

    if (item) {
      setOrderForm(emptyOrderForm());
    }
  }

  async function handleSaveResults(e) {
    e.preventDefault();
    if (!selectedLab) return;

    await runAction(
      "enter-results",
      {
        id: selectedLab._id,
        note: resultForm.note,
        summary: resultForm.summary,
        items: resultForm.items.filter(
          (item) =>
            item.testCode ||
            item.testName ||
            item.value === 0 ||
            item.value ||
            item.unit ||
            item.refRange ||
            item.flag
        ),
      },
      "Da cap nhat ket qua xet nghiem."
    );
  }

  if (!caps.canManageLabs) {
    return (
      <Card title="Xet nghiem">
        <div className="error-box">Tai khoan hien tai khong co quyen thao tac workflow xet nghiem.</div>
      </Card>
    );
  }

  return (
    <div className="stack-lg">
      {caps.canOrderLabs ? (
        <Card title="Chi dinh xet nghiem" subtitle="Bac si tao phieu xet nghiem tu appointment da duoc phan cong">
          {!appointments?.length ? (
            <div className="muted">Chua co lich hen de tao chi dinh.</div>
          ) : (
            <form className="form" onSubmit={handleOrderSubmit}>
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
              <div className="grid two-grid">
                <div>
                  <label>Ten phieu</label>
                  <input value={orderForm.orderName} onChange={(e) => setOrderForm((prev) => ({ ...prev, orderName: e.target.value }))} />
                </div>
                <div>
                  <label>Nhom xet nghiem</label>
                  <input value={orderForm.testGroup} onChange={(e) => setOrderForm((prev) => ({ ...prev, testGroup: e.target.value }))} />
                </div>
              </div>
              <div>
                <label>Chi dinh / indication</label>
                <textarea rows="2" value={orderForm.indication} onChange={(e) => setOrderForm((prev) => ({ ...prev, indication: e.target.value }))} />
              </div>
              <div>
                <label>Ghi chu lam sang</label>
                <textarea rows="2" value={orderForm.clinicalNote} onChange={(e) => setOrderForm((prev) => ({ ...prev, clinicalNote: e.target.value }))} />
              </div>
              <button className="btn primary" disabled={saving === "order"}>{saving === "order" ? "Dang tao..." : "Tao phieu"}</button>
            </form>
          )}
        </Card>
      ) : null}

      <Card title={caps.isTechnician ? "Worklist can lam sang" : "Danh sach phieu xet nghiem"}>
        {loading ? <div className="loading-box">Dang tai du lieu xet nghiem...</div> : null}
        {message ? <div className="success-box">{message}</div> : null}
        {error ? <div className="error-box">{error}</div> : null}
        {!labs.length ? (
          <div className="muted">Chua co phieu xet nghiem.</div>
        ) : (
          <div className="stack-md">
            {labs.map((lab) => (
              <div className="record-box" key={lab._id}>
                <div className="row between">
                  <div>
                    <strong>{getLabTitle(lab)}</strong>
                    <div className="muted">{lab.patientId?.fullName || lab.appointmentId?.patientId?.fullName || "-"}</div>
                  </div>
                  <div className="row auto-fit">
                    <StatusBadge value={lab.status} />
                    <button type="button" className="btn" onClick={() => setSelectedLabId(lab._id)}>Chi tiet</button>
                  </div>
                </div>
                <div className="muted top-gap">
                  {lab.appointmentId?.scheduleId?.date || "-"} - {lab.appointmentId?.departmentId?.name || "-"}
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      {selectedLab ? (
        <Card title={`Chi tiet phieu: ${getLabTitle(selectedLab)}`}>
          <div className="stack-lg">
            <div className="list-rows">
              <div><strong>Benh nhan:</strong> {selectedLab.patientId?.fullName || selectedLab.appointmentId?.patientId?.fullName || "-"}</div>
              <div><strong>Trang thai:</strong> <StatusBadge value={selectedLab.status} /></div>
              <div><strong>Nhom:</strong> {selectedLab.testGroup || "-"}</div>
              <div><strong>Tom tat:</strong> {selectedLab.summary || "-"}</div>
            </div>

            <div className="section-actions">
              {["collect", "start-processing", "finalize", "verify", "cancel"].map((action) =>
                canRunAction(selectedLab, action, caps) ? (
                  <button
                    key={action}
                    type="button"
                    className={action === "verify" ? "btn primary" : "btn"}
                    disabled={saving === action}
                    onClick={() => runAction(action, { id: selectedLab._id }, `${getActionLabel(action)} thanh cong.`)}
                  >
                    {saving === action ? "Dang xu ly..." : getActionLabel(action)}
                  </button>
                ) : null
              )}
            </div>

            <div className="record-box">
              <strong>Timeline</strong>
              <div className="stack-md top-gap">
                {(selectedLab.timeline || []).map((step) => (
                  <div key={step.key} className="row between">
                    <div>
                      <StatusBadge value={step.status} /> <strong>{step.label}</strong>
                    </div>
                    <div className="muted">{step.atText || "Chua thuc hien"}</div>
                  </div>
                ))}
              </div>
            </div>

            <div className="record-box">
              <strong>Ket qua hien co</strong>
              {!selectedLab.items?.length ? (
                <div className="muted top-gap">Chua co ket qua.</div>
              ) : (
                <div className="table-wrap top-gap">
                  <table className="table">
                    <thead>
                      <tr>
                        <th>Ma</th>
                        <th>Ten xet nghiem</th>
                        <th>Ket qua</th>
                        <th>Don vi</th>
                        <th>Khoang tham chieu</th>
                        <th>Flag</th>
                      </tr>
                    </thead>
                    <tbody>
                      {selectedLab.items.map((item, index) => (
                        <tr key={`${selectedLab._id}-${index}`}>
                          <td>{item.testCode || "-"}</td>
                          <td>{item.testName || "-"}</td>
                          <td>{item.value ?? "-"}</td>
                          <td>{item.unit || "-"}</td>
                          <td>{item.refRange || "-"}</td>
                          <td>{item.flag || "-"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {canRunAction(selectedLab, "enter-results", caps) ? (
              <form className="form" onSubmit={handleSaveResults}>
                <div>
                  <label>Ghi chu ket qua</label>
                  <textarea rows="2" value={resultForm.note} onChange={(e) => setResultForm((prev) => ({ ...prev, note: e.target.value }))} />
                </div>
                <div>
                  <label>Tom tat</label>
                  <textarea rows="2" value={resultForm.summary} onChange={(e) => setResultForm((prev) => ({ ...prev, summary: e.target.value }))} />
                </div>

                <div className="stack-md">
                  {resultForm.items.map((item, index) => (
                    <div className="grid seven-grid" key={`${selectedLab._id}-edit-${index}`}>
                      <input placeholder="Ma" value={item.testCode} onChange={(e) => updateResultItem(index, "testCode", e.target.value)} />
                      <input placeholder="Ten xet nghiem" value={item.testName} onChange={(e) => updateResultItem(index, "testName", e.target.value)} />
                      <input placeholder="Ket qua" value={item.value} onChange={(e) => updateResultItem(index, "value", e.target.value)} />
                      <input placeholder="Don vi" value={item.unit} onChange={(e) => updateResultItem(index, "unit", e.target.value)} />
                      <input placeholder="Khoang tham chieu" value={item.refRange} onChange={(e) => updateResultItem(index, "refRange", e.target.value)} />
                      <input placeholder="Flag" value={item.flag} onChange={(e) => updateResultItem(index, "flag", e.target.value)} />
                    </div>
                  ))}
                </div>

                <div className="section-actions">
                  <button type="button" className="btn" onClick={() => setResultForm((prev) => ({ ...prev, items: [...prev.items, blankItem()] }))}>
                    Them dong
                  </button>
                  <button className="btn primary" disabled={saving === "enter-results"}>
                    {saving === "enter-results" ? "Dang luu..." : "Luu ket qua"}
                  </button>
                </div>
              </form>
            ) : null}
          </div>
        </Card>
      ) : null}
    </div>
  );
}
