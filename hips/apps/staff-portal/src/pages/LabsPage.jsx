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
  return patient?.patientCode || patient?.phone || patient?.email || (patient?._id ? `BN-${String(patient._id).slice(-6).toUpperCase()}` : "ChÆ°a cÃ³ mÃ£ Ä‘á»‹nh danh");
}

function getAppointmentOptionLabel(item) {
  const patient = item?.patient || {};
  const slotText = `${item?.slot?.startTime || "-"} - ${item?.slot?.endTime || "-"}`;
  return `${patient?.fullName || "Bá»‡nh nhÃ¢n"} â€¢ ${getPatientIdentity(patient)} â€¢ ${item?.dateText || "-"} â€¢ ${slotText}`;
}

function getPinnedPatient(patient = {}, appointmentPatient = {}) {
  if (patient?.fullName || patient?.phone || patient?.email || patient?.patientCode) return patient;
  return appointmentPatient || {};
}

function blankItem() {
  return { testCode: "", testName: "", value: "", unit: "", refRange: "", flag: "" };
}

function emptyOrderForm() {
  return { orderName: "", testGroup: "", indication: "", clinicalNote: "", note: "" };
}

function emptyResultForm() {
  return { note: "", summary: "", items: [blankItem()] };
}

function getLabTitle(lab) {
  if (!lab) return "Phiáº¿u xÃ©t nghiá»‡m";
  return lab.orderName || lab.testGroup || lab.testCatalog?.name || lab.testCatalog || "Phiáº¿u xÃ©t nghiá»‡m";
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
  if (action === "collect") return "Thu máº«u";
  if (action === "start-processing") return "Báº¯t Ä‘áº§u xá»­ lÃ½";
  if (action === "enter-results") return "Nháº­p káº¿t quáº£";
  if (action === "finalize") return "Chá»‘t káº¿t quáº£";
  if (action === "verify") return "PhÃ¡t hÃ nh";
  if (action === "cancel") return "Há»§y phiáº¿u";
  return action;
}

export default function LabsPage({ appointments, contexts, worklist, profile, onOpenContext, onAction }) {
  const [searchParams] = useSearchParams();
  const requestedAppointmentId = searchParams.get("appointmentId") || "";
  const caps = getStaffCapabilities(profile);
  const [appointmentId, setAppointmentId] = useState(requestedAppointmentId || getDefaultAppointmentId(appointments));
  const [selectedLabId, setSelectedLabId] = useState("");
  const [orderForm, setOrderForm] = useState(emptyOrderForm());
  const [resultForm, setResultForm] = useState(emptyResultForm());
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const context = appointmentId ? contexts[appointmentId] || null : null;
  const labs = useMemo(() => (caps.canViewAssignedAppointments ? context?.labs || [] : worklist || []), [caps.canViewAssignedAppointments, context, worklist]);
  const selectedLab = useMemo(() => labs.find((item) => item._id === selectedLabId) || null, [labs, selectedLabId]);
  const selectedAppointment = useMemo(() => appointments.find((item) => item._id === appointmentId) || null, [appointments, appointmentId]);
  const pinnedPatient = useMemo(
    () => getPinnedPatient(selectedLab?.patientId, selectedLab?.appointmentId?.patientId || selectedAppointment?.patient),
    [selectedAppointment?.patient, selectedLab?.appointmentId?.patientId, selectedLab?.patientId]
  );
  const activeCount = labs.filter((item) => item.status !== "VERIFIED" && item.status !== "CANCELLED").length;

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
      .catch((err) => setError(err.message || "KhÃ´ng táº£i Ä‘Æ°á»£c dá»¯ liá»‡u xÃ©t nghiá»‡m"))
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
      const appointmentRef = payload.appointmentId || selectedLab?.appointmentId?._id || selectedLab?.appointmentId || appointmentId;
      const item = await onAction(action, { ...payload, appointmentId: appointmentRef });
      setSelectedLabId(item?._id || "");
      setMessage(successMessage);
      return item;
    } catch (err) {
      setError(err.message || "Thao tÃ¡c xÃ©t nghiá»‡m tháº¥t báº¡i");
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
      "ÄÃ£ táº¡o chá»‰ Ä‘á»‹nh xÃ©t nghiá»‡m."
    );
    if (item) setOrderForm(emptyOrderForm());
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
        items: resultForm.items.filter((item) => item.testCode || item.testName || item.value === 0 || item.value || item.unit || item.refRange || item.flag),
      },
      "ÄÃ£ cáº­p nháº­t káº¿t quáº£ xÃ©t nghiá»‡m."
    );
  }

  if (!caps.canManageLabs) {
    return (
      <Card title="XÃ©t nghiá»‡m">
        <div className="error-box">TÃ i khoáº£n hiá»‡n táº¡i khÃ´ng cÃ³ quyá»n xá»­ lÃ½ xÃ©t nghiá»‡m.</div>
      </Card>
    );
  }

  return (
    <div className="stack-lg">
      <PageHero
        kicker="XÃ©t nghiá»‡m"
        title="Phiáº¿u xÃ©t nghiá»‡m"
        stats={[
          { label: "Phiáº¿u", value: labs.length, note: "Tá»•ng sá»‘ phiáº¿u Ä‘ang hiá»ƒn thá»‹" },
          { label: "Äang xá»­ lÃ½", value: activeCount, note: "CÃ¡c phiáº¿u chÆ°a hoÃ n táº¥t hoáº·c chÆ°a há»§y" },
          { label: "Lá»‹ch háº¹n", value: appointments?.length || 0, note: "Sáºµn sÃ ng Ä‘á»ƒ má»Ÿ chá»‰ Ä‘á»‹nh má»›i" },
          { label: "PhÃ¢n há»‡", value: "XÃ©t nghiá»‡m", note: "PhÃ¹ há»£p vá»›i vai trÃ² Ä‘ang Ä‘Äƒng nháº­p" },
        ]}
        aside={
          selectedLab ? (
            <div className="staff-highlight-card">
              <div className="staff-kicker-badge">Phiáº¿u Ä‘ang má»Ÿ</div>
              <h2 className="staff-highlight-title">{getLabTitle(selectedLab)}</h2>
              <div className="staff-highlight-copy">{pinnedPatient?.fullName || "-"}</div>
              <div className="staff-highlight-copy">{getPatientIdentity(pinnedPatient)}</div>
              <div className="staff-highlight-copy">{selectedAppointment ? `${selectedAppointment.dateText || "-"} â€¢ ${selectedAppointment.slot?.startTime || "-"} - ${selectedAppointment.slot?.endTime || "-"}` : "-"}</div>
              <StatusBadge value={selectedLab.status} />
            </div>
          ) : null
        }
      />

      {caps.canOrderLabs ? (
        <Reveal delay={80}>
          <Card title="Chá»‰ Ä‘á»‹nh xÃ©t nghiá»‡m" >
            {!appointments?.length ? (
              <div className="staff-empty-state">ChÆ°a cÃ³ lá»‹ch háº¹n.</div>
            ) : (
              <form className="form" onSubmit={handleOrderSubmit}>
                <div>
                  <label>Lá»‹ch háº¹n</label>
                  <select value={appointmentId} onChange={(e) => setAppointmentId(e.target.value)}>
                    {appointments.map((item) => (
                      <option key={item._id} value={item._id}>
                        {getAppointmentOptionLabel(item)}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid two-grid">
                  <div>
                    <label>TÃªn phiáº¿u</label>
                    <input value={orderForm.orderName} onChange={(e) => setOrderForm((prev) => ({ ...prev, orderName: e.target.value }))} />
                  </div>
                  <div>
                    <label>NhÃ³m xÃ©t nghiá»‡m</label>
                    <input value={orderForm.testGroup} onChange={(e) => setOrderForm((prev) => ({ ...prev, testGroup: e.target.value }))} />
                  </div>
                </div>
                <div>
                  <label>Chá»‰ Ä‘á»‹nh</label>
                  <textarea rows="2" value={orderForm.indication} onChange={(e) => setOrderForm((prev) => ({ ...prev, indication: e.target.value }))} />
                </div>
                <div>
                  <label>Ghi chÃº lÃ¢m sÃ ng</label>
                  <textarea rows="2" value={orderForm.clinicalNote} onChange={(e) => setOrderForm((prev) => ({ ...prev, clinicalNote: e.target.value }))} />
                </div>
                <button className="btn primary" disabled={saving === "order"}>
                  {saving === "order" ? "Äang táº¡o..." : "Táº¡o phiáº¿u"}
                </button>
              </form>
            )}
          </Card>
        </Reveal>
      ) : null}

      <Reveal delay={120}>
        <Card title="Danh sÃ¡ch phiáº¿u xÃ©t nghiá»‡m">
          {loading ? <div className="loading-box">Äang táº£i dá»¯ liá»‡u xÃ©t nghiá»‡m...</div> : null}
          {message ? <div className="success-box">{message}</div> : null}
          {error ? <div className="error-box">{error}</div> : null}
          {!labs.length ? (
            <div className="staff-empty-state">ChÆ°a cÃ³ phiáº¿u xÃ©t nghiá»‡m.</div>
          ) : (
            <div className="staff-list-grid">
              {labs.map((lab) => (
                <CollapsibleRecord
                  key={lab._id}
                  title={getLabTitle(lab)}
                  subtitle={lab.patientId?.fullName || lab.appointmentId?.patientId?.fullName || "-"}
                  meta={`${lab.appointmentId?.scheduleId?.date || "-"} â€¢ ${lab.appointmentId?.departmentId?.name || "-"}${lab.summary ? ` â€¢ ${lab.summary}` : ""}`}
                  defaultOpen={lab._id === selectedLabId}
                  onOpen={() => setSelectedLabId(lab._id)}
                  badges={
                    <>
                      <StatusBadge value={lab.status} />
                      {lab._id === selectedLabId ? <span className="badge badge-success">Äang má»Ÿ</span> : null}
                    </>
                  }
                >
                  <div className="staff-record-grid">
                    <div className="staff-detail-panel">
                      <h4 className="staff-detail-title">TÃ³m táº¯t phiáº¿u</h4>
                      <div className="staff-inline-meta">
                        <span><strong>NhÃ³m xÃ©t nghiá»‡m:</strong> {lab.testGroup || "-"}</span>
                        <span><strong>Chá»‰ Ä‘á»‹nh:</strong> {lab.indication || "-"}</span>
                        <span><strong>TÃ³m táº¯t:</strong> {lab.summary || "-"}</span>
                      </div>
                    </div>

                    <div className="staff-detail-panel">
                      <h4 className="staff-detail-title">Timeline gáº§n nháº¥t</h4>
                      <div className="stack-sm">
                        {(lab.timeline || []).length ? (
                          lab.timeline.map((step) => (
                            <div className="staff-inline-meta" key={step.key}>
                              <span><strong>{step.label}:</strong> {step.atText || "ChÆ°a thá»±c hiá»‡n"}</span>
                            </div>
                          ))
                        ) : (
                          <div className="muted">ChÆ°a cÃ³ timeline.</div>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="section-actions">
                    <button type="button" className="btn" onClick={() => setSelectedLabId(lab._id)}>Má»Ÿ phiáº¿u thao tÃ¡c</button>
                    {["collect", "start-processing", "finalize", "verify", "cancel"].map((action) =>
                      canRunAction(lab, action, caps) ? (
                        <button
                          key={action}
                          type="button"
                          className={action === "verify" ? "btn primary" : "btn"}
                          disabled={saving === action}
                          onClick={() => runAction(action, { id: lab._id, appointmentId: lab.appointmentId?._id }, `${getActionLabel(action)} thÃ nh cÃ´ng.`)}
                        >
                          {saving === action ? "Äang xá»­ lÃ½..." : getActionLabel(action)}
                        </button>
                      ) : null
                    )}
                  </div>
                </CollapsibleRecord>
              ))}
            </div>
          )}
        </Card>
      </Reveal>

      {selectedLab ? (
        <Reveal delay={160}>
          <Card title={`Chi tiáº¿t phiáº¿u: ${getLabTitle(selectedLab)}`}>
            <div className="stack-lg">
              <div className="staff-record-grid">
                <div className="staff-detail-panel">
                  <h4 className="staff-detail-title">Bá»‡nh nhÃ¢n</h4>
                  <div className="staff-inline-meta">
                    <span><strong>Họ tên:</strong> {pinnedPatient?.fullName || "-"}</span>
                    <span><strong>Tráº¡ng thÃ¡i:</strong> <StatusBadge value={selectedLab.status} /></span>
                    <span><strong>Ma ghim:</strong> {getPatientIdentity(pinnedPatient)}</span>
                  </div>
                </div>
                <div className="staff-detail-panel">
                  <h4 className="staff-detail-title">TÃ³m táº¯t káº¿t quáº£</h4>
                  <div className="staff-inline-meta">
                    <span><strong>NhÃ³m:</strong> {selectedLab.testGroup || "-"}</span>
                    <span><strong>TÃ³m táº¯t:</strong> {selectedLab.summary || "-"}</span>
                  </div>
                </div>
              </div>

              <div className="section-actions">
                {["collect", "start-processing", "finalize", "verify", "cancel"].map((action) =>
                  canRunAction(selectedLab, action, caps) ? (
                    <button key={action} type="button" className={action === "verify" ? "btn primary" : "btn"} disabled={saving === action} onClick={() => runAction(action, { id: selectedLab._id }, `${getActionLabel(action)} thÃ nh cÃ´ng.`)}>
                      {saving === action ? "Äang xá»­ lÃ½..." : getActionLabel(action)}
                    </button>
                  ) : null
                )}
              </div>

              <div className="staff-detail-panel">
                <h4 className="staff-detail-title">Timeline</h4>
                <div className="stack-md">
                  {(selectedLab.timeline || []).map((step) => (
                    <div key={step.key} className="row between">
                      <div><StatusBadge value={step.status} /> <strong>{step.label}</strong></div>
                      <div className="muted">{step.atText || "ChÆ°a thá»±c hiá»‡n"}</div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="staff-detail-panel">
                <h4 className="staff-detail-title">Káº¿t quáº£ hiá»‡n cÃ³</h4>
                {!selectedLab.items?.length ? (
                  <div className="staff-empty-state">ChÆ°a cÃ³ káº¿t quáº£.</div>
                ) : (
                  <div className="table-wrap">
                    <table className="table">
                      <thead>
                        <tr>
                          <th>MÃ£</th>
                          <th>TÃªn xÃ©t nghiá»‡m</th>
                          <th>Káº¿t quáº£</th>
                          <th>ÄÆ¡n vá»‹</th>
                          <th>Khoáº£ng tham chiáº¿u</th>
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
                    <label>Ghi chÃº káº¿t quáº£</label>
                    <textarea rows="2" value={resultForm.note} onChange={(e) => setResultForm((prev) => ({ ...prev, note: e.target.value }))} />
                  </div>
                  <div>
                    <label>TÃ³m táº¯t</label>
                    <textarea rows="2" value={resultForm.summary} onChange={(e) => setResultForm((prev) => ({ ...prev, summary: e.target.value }))} />
                  </div>
                  <div className="stack-md">
                    {resultForm.items.map((item, index) => (
                      <div className="grid seven-grid" key={`${selectedLab._id}-edit-${index}`}>
                        <input placeholder="MÃ£" value={item.testCode} onChange={(e) => updateResultItem(index, "testCode", e.target.value)} />
                        <input placeholder="TÃªn xÃ©t nghiá»‡m" value={item.testName} onChange={(e) => updateResultItem(index, "testName", e.target.value)} />
                        <input placeholder="Káº¿t quáº£" value={item.value} onChange={(e) => updateResultItem(index, "value", e.target.value)} />
                        <input placeholder="ÄÆ¡n vá»‹" value={item.unit} onChange={(e) => updateResultItem(index, "unit", e.target.value)} />
                        <input placeholder="Khoáº£ng tham chiáº¿u" value={item.refRange} onChange={(e) => updateResultItem(index, "refRange", e.target.value)} />
                        <input placeholder="Flag" value={item.flag} onChange={(e) => updateResultItem(index, "flag", e.target.value)} />
                      </div>
                    ))}
                  </div>
                  <div className="section-actions">
                    <button type="button" className="btn" onClick={() => setResultForm((prev) => ({ ...prev, items: [...prev.items, blankItem()] }))}>ThÃªm dÃ²ng</button>
                    <button className="btn primary" disabled={saving === "enter-results"}>
                      {saving === "enter-results" ? "Äang lÆ°u..." : "LÆ°u káº¿t quáº£"}
                    </button>
                  </div>
                </form>
              ) : null}
            </div>
          </Card>
        </Reveal>
      ) : null}
    </div>
  );
}

