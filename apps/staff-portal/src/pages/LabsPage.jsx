import React, { useEffect, useMemo, useState } from "react";
import Card from "../components/Card.jsx";
import PageHero from "../components/PageHero.jsx";
import Reveal from "../components/Reveal.jsx";
import StatusBadge from "../components/StatusBadge.jsx";
import { getStaffCapabilities } from "../utils/staffAccess.js";

function getDefaultAppointmentId(appointments = []) {
  return appointments.find((item) => !["CANCELLED", "NO_SHOW"].includes(String(item?.status || "").toUpperCase()))?._id || appointments?.[0]?._id || "";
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
  if (!lab) return "Phiếu xét nghiệm";
  return lab.orderName || lab.testGroup || lab.testCatalog?.name || lab.testCatalog || "Phiếu xét nghiệm";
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
  if (action === "collect") return "Thu mẫu";
  if (action === "start-processing") return "Bắt đầu xử lý";
  if (action === "enter-results") return "Nhập kết quả";
  if (action === "finalize") return "Chốt kết quả";
  if (action === "verify") return "Phát hành";
  if (action === "cancel") return "Huỷ phiếu";
  return action;
}

export default function LabsPage({ appointments, contexts, worklist, profile, onOpenContext, onAction }) {
  const caps = getStaffCapabilities(profile);
  const [appointmentId, setAppointmentId] = useState(getDefaultAppointmentId(appointments));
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
  const activeCount = labs.filter((item) => item.status !== "VERIFIED" && item.status !== "CANCELLED").length;

  useEffect(() => {
    if (!caps.canViewAssignedAppointments || !appointments?.length) return;
    if (!appointmentId || !appointments.some((item) => item._id === appointmentId)) setAppointmentId(getDefaultAppointmentId(appointments));
  }, [appointments, appointmentId, caps.canViewAssignedAppointments]);

  useEffect(() => {
    if (!caps.canViewAssignedAppointments || !appointmentId || contexts[appointmentId]) return;
    setLoading(true);
    setError("");
    onOpenContext(appointmentId)
      .catch((err) => setError(err.message || "Không tải được dữ liệu xét nghiệm"))
      .finally(() => setLoading(false));
  }, [appointmentId, caps.canViewAssignedAppointments, contexts, onOpenContext]);

  useEffect(() => {
    if (!labs.length) return setSelectedLabId("");
    if (!labs.some((item) => item._id === selectedLabId)) setSelectedLabId(labs[0]._id);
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
      setError(err.message || "Thao tác xét nghiệm thất bại");
      return null;
    } finally {
      setSaving("");
    }
  }

  async function handleOrderSubmit(e) {
    e.preventDefault();
    if (!caps.canOrderLabs || !selectedAppointment?.patient?._id) return;
    const item = await runAction("order", {
      appointmentId,
      patientId: selectedAppointment.patient._id,
      orderName: orderForm.orderName,
      testGroup: orderForm.testGroup,
      indication: orderForm.indication,
      clinicalNote: orderForm.clinicalNote,
      note: orderForm.note,
    }, "Đã tạo chỉ định xét nghiệm.");
    if (item) setOrderForm(emptyOrderForm());
  }

  async function handleSaveResults(e) {
    e.preventDefault();
    if (!selectedLab) return;
    await runAction("enter-results", {
      id: selectedLab._id,
      note: resultForm.note,
      summary: resultForm.summary,
      items: resultForm.items.filter((item) => item.testCode || item.testName || item.value === 0 || item.value || item.unit || item.refRange || item.flag),
    }, "Đã cập nhật kết quả xét nghiệm.");
  }

  if (!caps.canManageLabs) {
    return <Card title="Xét nghiệm"><div className="error-box">Tài khoản hiện tại không có quyền thao tác workflow xét nghiệm.</div></Card>;
  }

  return (
    <div className="stack-lg">
      <PageHero
        title={caps.isTechnician ? "Cận lâm sàng" : "Phiếu xét nghiệm"}
        stats={[
          { label: "Phiếu", value: labs.length },
          { label: "Đang xử lý", value: activeCount },
          { label: "Lịch hẹn", value: appointments?.length || 0 },
          { label: "Loại", value: caps.isTechnician ? "Lab" : "Chỉ định" },
        ]}
        aside={
          selectedLab ? (
            <div className="staff-highlight-card">
              <h2 className="staff-highlight-title">{getLabTitle(selectedLab)}</h2>
              <StatusBadge value={selectedLab.status} />
            </div>
          ) : null
        }
      />

      {caps.canOrderLabs ? (
        <Reveal delay={80}>
          <Card title="Chỉ định xét nghiệm">
            {!appointments?.length ? (
              <div className="staff-empty-state">Chưa có lịch hẹn.</div>
            ) : (
              <form className="form" onSubmit={handleOrderSubmit}>
                <div>
                  <label>Lịch hẹn</label>
                  <select value={appointmentId} onChange={(e) => setAppointmentId(e.target.value)}>
                    {appointments.map((item) => (
                      <option key={item._id} value={item._id}>
                        {item.patient?.fullName || "Bệnh nhân"} - {item.dateText}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid two-grid">
                  <div>
                    <label>Tên phiếu</label>
                    <input value={orderForm.orderName} onChange={(e) => setOrderForm((prev) => ({ ...prev, orderName: e.target.value }))} />
                  </div>
                  <div>
                    <label>Nhóm xét nghiệm</label>
                    <input value={orderForm.testGroup} onChange={(e) => setOrderForm((prev) => ({ ...prev, testGroup: e.target.value }))} />
                  </div>
                </div>
                <div>
                  <label>Chỉ định</label>
                  <textarea rows="2" value={orderForm.indication} onChange={(e) => setOrderForm((prev) => ({ ...prev, indication: e.target.value }))} />
                </div>
                <div>
                  <label>Ghi chú lâm sàng</label>
                  <textarea rows="2" value={orderForm.clinicalNote} onChange={(e) => setOrderForm((prev) => ({ ...prev, clinicalNote: e.target.value }))} />
                </div>
                <button className="btn primary" disabled={saving === "order"}>{saving === "order" ? "Đang tạo..." : "Tạo phiếu"}</button>
              </form>
            )}
          </Card>
        </Reveal>
      ) : null}

      <Reveal delay={120}>
        <Card title={caps.isTechnician ? "Danh sách worklist" : "Danh sách phiếu xét nghiệm"}>
          {loading ? <div className="loading-box">Đang tải dữ liệu xét nghiệm...</div> : null}
          {message ? <div className="success-box">{message}</div> : null}
          {error ? <div className="error-box">{error}</div> : null}
          {!labs.length ? (
            <div className="staff-empty-state">Chưa có phiếu xét nghiệm.</div>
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
                      <button type="button" className="btn" onClick={() => setSelectedLabId(lab._id)}>Chi tiết</button>
                    </div>
                  </div>
                  <div className="muted top-gap">{lab.appointmentId?.scheduleId?.date || "-"} | {lab.appointmentId?.departmentId?.name || "-"}</div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </Reveal>

      {selectedLab ? (
        <Reveal delay={160}>
          <Card title={`Chi tiết phiếu: ${getLabTitle(selectedLab)}`}>
            <div className="stack-lg">
              <div className="grid two-grid">
                <div className="staff-info-list">
                  <div className="staff-info-item">
                    <div className="staff-info-label">Bệnh nhân</div>
                    <div className="staff-info-value">{selectedLab.patientId?.fullName || selectedLab.appointmentId?.patientId?.fullName || "-"}</div>
                  </div>
                  <div className="staff-info-item">
                    <div className="staff-info-label">Trạng thái</div>
                    <div className="staff-info-value"><StatusBadge value={selectedLab.status} /></div>
                  </div>
                </div>
                <div className="staff-info-list">
                  <div className="staff-info-item">
                    <div className="staff-info-label">Nhóm xét nghiệm</div>
                    <div className="staff-info-value">{selectedLab.testGroup || "-"}</div>
                  </div>
                  <div className="staff-info-item">
                    <div className="staff-info-label">Tóm tắt</div>
                    <div className="staff-info-value">{selectedLab.summary || "-"}</div>
                  </div>
                </div>
              </div>

              <div className="section-actions">
                {["collect", "start-processing", "finalize", "verify", "cancel"].map((action) => canRunAction(selectedLab, action, caps) ? (
                  <button
                    key={action}
                    type="button"
                    className={action === "verify" ? "btn primary" : "btn"}
                    disabled={saving === action}
                    onClick={() => runAction(action, { id: selectedLab._id }, `${getActionLabel(action)} thành công.`)}
                  >
                    {saving === action ? "Đang xử lý..." : getActionLabel(action)}
                  </button>
                ) : null)}
              </div>

              <div className="record-box">
                <strong>Timeline</strong>
                <div className="stack-md top-gap">
                  {(selectedLab.timeline || []).map((step) => (
                    <div key={step.key} className="row between">
                      <div><StatusBadge value={step.status} /> <strong>{step.label}</strong></div>
                      <div className="muted">{step.atText || "Chưa thực hiện"}</div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="record-box">
                <strong>Kết quả</strong>
                {!selectedLab.items?.length ? (
                  <div className="staff-empty-state top-gap">Chưa có kết quả.</div>
                ) : (
                  <div className="table-wrap top-gap">
                    <table className="table">
                      <thead>
                        <tr>
                          <th>Mã</th>
                          <th>Tên xét nghiệm</th>
                          <th>Kết quả</th>
                          <th>Đơn vị</th>
                          <th>Khoảng tham chiếu</th>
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
                    <label>Ghi chú kết quả</label>
                    <textarea rows="2" value={resultForm.note} onChange={(e) => setResultForm((prev) => ({ ...prev, note: e.target.value }))} />
                  </div>
                  <div>
                    <label>Tóm tắt</label>
                    <textarea rows="2" value={resultForm.summary} onChange={(e) => setResultForm((prev) => ({ ...prev, summary: e.target.value }))} />
                  </div>
                  <div className="stack-md">
                    {resultForm.items.map((item, index) => (
                      <div className="grid seven-grid" key={`${selectedLab._id}-edit-${index}`}>
                        <input placeholder="Mã" value={item.testCode} onChange={(e) => updateResultItem(index, "testCode", e.target.value)} />
                        <input placeholder="Tên xét nghiệm" value={item.testName} onChange={(e) => updateResultItem(index, "testName", e.target.value)} />
                        <input placeholder="Kết quả" value={item.value} onChange={(e) => updateResultItem(index, "value", e.target.value)} />
                        <input placeholder="Đơn vị" value={item.unit} onChange={(e) => updateResultItem(index, "unit", e.target.value)} />
                        <input placeholder="Khoảng tham chiếu" value={item.refRange} onChange={(e) => updateResultItem(index, "refRange", e.target.value)} />
                        <input placeholder="Flag" value={item.flag} onChange={(e) => updateResultItem(index, "flag", e.target.value)} />
                      </div>
                    ))}
                  </div>
                  <div className="section-actions">
                    <button type="button" className="btn" onClick={() => setResultForm((prev) => ({ ...prev, items: [...prev.items, blankItem()] }))}>Thêm dòng</button>
                    <button className="btn primary" disabled={saving === "enter-results"}>{saving === "enter-results" ? "Đang lưu..." : "Lưu kết quả"}</button>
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
