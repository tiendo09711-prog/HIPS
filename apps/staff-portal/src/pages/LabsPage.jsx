import React, { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import Card from "../components/Card.jsx";
import CollapsibleRecord from "../components/CollapsibleRecord.jsx";
import PageHero from "../components/PageHero.jsx";
import Reveal from "../components/Reveal.jsx";
import StatusBadge from "../components/StatusBadge.jsx";
import { getStaffCapabilities } from "../utils/staffAccess.js";

function getDefaultAppointmentId(appointments = []) {
  return (
    appointments.find((item) => !["CANCELLED", "NO_SHOW"].includes(String(item?.status || "").toUpperCase()))?._id ||
    appointments?.[0]?._id ||
    ""
  );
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
  const labs = useMemo(
    () => (caps.canViewAssignedAppointments ? context?.labs || [] : worklist || []),
    [caps.canViewAssignedAppointments, context, worklist]
  );
  const selectedLab = useMemo(() => labs.find((item) => item._id === selectedLabId) || null, [labs, selectedLabId]);
  const selectedAppointment = useMemo(
    () => appointments.find((item) => item._id === appointmentId) || null,
    [appointments, appointmentId]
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
      .catch((err) => setError(err.message || "Không tải được dữ liệu xét nghiệm"))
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
        payload.appointmentId || selectedLab?.appointmentId?._id || selectedLab?.appointmentId || appointmentId;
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
      "Đã tạo chỉ định xét nghiệm."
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
      "Đã cập nhật kết quả xét nghiệm."
    );
  }

  if (!caps.canManageLabs) {
    return (
      <Card title="Xét nghiệm">
        <div className="error-box">Tài khoản hiện tại không có quyền thao tác workflow xét nghiệm.</div>
      </Card>
    );
  }

  return (
    <div className="stack-lg">
      <PageHero
        kicker={caps.isTechnician ? "Cận lâm sàng" : "Chỉ định xét nghiệm"}
        title={caps.isTechnician ? "Cận lâm sàng" : "Phiếu xét nghiệm"}
        description="Danh sách phiếu được thu gọn theo từng hồ sơ, còn vùng thao tác chi tiết chỉ mở khi staff chọn đúng phiếu đang xử lý."
        stats={[
          { label: "Phiếu", value: labs.length, note: "Tổng số phiếu trong ngữ cảnh hiện tại" },
          { label: "Đang xử lý", value: activeCount, note: "Chưa VERIFIED hoặc CANCELLED" },
          { label: "Lịch hẹn", value: appointments?.length || 0, note: "Sẵn sàng để mở chỉ định mới" },
          { label: "Loại", value: caps.isTechnician ? "Lab" : "Chỉ định", note: "Theo quyền hạn staff" },
        ]}
        aside={
          selectedLab ? (
            <div className="staff-highlight-card">
              <div className="staff-kicker-badge">Phiếu đang mở</div>
              <h2 className="staff-highlight-title">{getLabTitle(selectedLab)}</h2>
              <div className="staff-highlight-copy">
                {selectedLab.patientId?.fullName || selectedLab.appointmentId?.patientId?.fullName || "-"}
              </div>
              <StatusBadge value={selectedLab.status} />
            </div>
          ) : null
        }
      />

      {caps.canOrderLabs ? (
        <Reveal delay={80}>
          <Card title="Chỉ định xét nghiệm" subtitle="Giữ nguyên luồng tạo phiếu, chỉ tinh gọn cách trình bày">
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
                    <input
                      value={orderForm.orderName}
                      onChange={(e) => setOrderForm((prev) => ({ ...prev, orderName: e.target.value }))}
                    />
                  </div>
                  <div>
                    <label>Nhóm xét nghiệm</label>
                    <input
                      value={orderForm.testGroup}
                      onChange={(e) => setOrderForm((prev) => ({ ...prev, testGroup: e.target.value }))}
                    />
                  </div>
                </div>
                <div>
                  <label>Chỉ định</label>
                  <textarea
                    rows="2"
                    value={orderForm.indication}
                    onChange={(e) => setOrderForm((prev) => ({ ...prev, indication: e.target.value }))}
                  />
                </div>
                <div>
                  <label>Ghi chú lâm sàng</label>
                  <textarea
                    rows="2"
                    value={orderForm.clinicalNote}
                    onChange={(e) => setOrderForm((prev) => ({ ...prev, clinicalNote: e.target.value }))}
                  />
                </div>
                <button className="btn primary" disabled={saving === "order"}>
                  {saving === "order" ? "Đang tạo..." : "Tạo phiếu"}
                </button>
              </form>
            )}
          </Card>
        </Reveal>
      ) : null}

      <Reveal delay={120}>
        <Card
          title={caps.isTechnician ? "Danh sách worklist" : "Danh sách phiếu xét nghiệm"}
          subtitle="Preview ngắn gọn trước, mở đúng phiếu khi cần thao tác sâu"
        >
          {loading ? <div className="loading-box">Đang tải dữ liệu xét nghiệm...</div> : null}
          {message ? <div className="success-box">{message}</div> : null}
          {error ? <div className="error-box">{error}</div> : null}
          {!labs.length ? (
            <div className="staff-empty-state">Chưa có phiếu xét nghiệm.</div>
          ) : (
            <div className="staff-list-grid">
              {labs.map((lab) => (
                <CollapsibleRecord
                  key={lab._id}
                  title={getLabTitle(lab)}
                  subtitle={lab.patientId?.fullName || lab.appointmentId?.patientId?.fullName || "-"}
                  meta={`${lab.appointmentId?.scheduleId?.date || "-"} • ${lab.appointmentId?.departmentId?.name || "-"}${lab.summary ? ` • ${lab.summary}` : ""}`}
                  defaultOpen={lab._id === selectedLabId}
                  onOpen={() => setSelectedLabId(lab._id)}
                  badges={
                    <>
                      <StatusBadge value={lab.status} />
                      {lab._id === selectedLabId ? <span className="badge badge-success">Đang mở</span> : null}
                    </>
                  }
                >
                  <div className="staff-record-grid">
                    <div className="staff-detail-panel">
                      <h4 className="staff-detail-title">Tóm tắt phiếu</h4>
                      <div className="staff-inline-meta">
                        <span>
                          <strong>Nhóm xét nghiệm:</strong> {lab.testGroup || "-"}
                        </span>
                        <span>
                          <strong>Chỉ định:</strong> {lab.indication || "-"}
                        </span>
                        <span>
                          <strong>Tóm tắt:</strong> {lab.summary || "-"}
                        </span>
                      </div>
                    </div>

                    <div className="staff-detail-panel">
                      <h4 className="staff-detail-title">Timeline gần nhất</h4>
                      <div className="stack-sm">
                        {(lab.timeline || []).length ? (
                          lab.timeline.map((step) => (
                            <div className="staff-inline-meta" key={step.key}>
                              <span>
                                <strong>{step.label}:</strong> {step.atText || "Chưa thực hiện"}
                              </span>
                            </div>
                          ))
                        ) : (
                          <div className="muted">Chưa có timeline.</div>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="section-actions">
                    <button type="button" className="btn" onClick={() => setSelectedLabId(lab._id)}>
                      Mở phiếu thao tác
                    </button>
                    {["collect", "start-processing", "finalize", "verify", "cancel"].map((action) =>
                      canRunAction(lab, action, caps) ? (
                        <button
                          key={action}
                          type="button"
                          className={action === "verify" ? "btn primary" : "btn"}
                          disabled={saving === action}
                          onClick={() =>
                            runAction(action, { id: lab._id, appointmentId: lab.appointmentId?._id }, `${getActionLabel(action)} thành công.`)
                          }
                        >
                          {saving === action ? "Đang xử lý..." : getActionLabel(action)}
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
          <Card title={`Chi tiết phiếu: ${getLabTitle(selectedLab)}`} subtitle="Khu vực tập trung toàn bộ thao tác của phiếu đang chọn">
            <div className="stack-lg">
              <div className="staff-record-grid">
                <div className="staff-detail-panel">
                  <h4 className="staff-detail-title">Bệnh nhân</h4>
                  <div className="staff-inline-meta">
                    <span>
                      <strong>Họ tên:</strong> {selectedLab.patientId?.fullName || selectedLab.appointmentId?.patientId?.fullName || "-"}
                    </span>
                    <span>
                      <strong>Trạng thái:</strong> <StatusBadge value={selectedLab.status} />
                    </span>
                  </div>
                </div>
                <div className="staff-detail-panel">
                  <h4 className="staff-detail-title">Tóm tắt kết quả</h4>
                  <div className="staff-inline-meta">
                    <span>
                      <strong>Nhóm:</strong> {selectedLab.testGroup || "-"}
                    </span>
                    <span>
                      <strong>Tóm tắt:</strong> {selectedLab.summary || "-"}
                    </span>
                  </div>
                </div>
              </div>

              <div className="section-actions">
                {["collect", "start-processing", "finalize", "verify", "cancel"].map((action) =>
                  canRunAction(selectedLab, action, caps) ? (
                    <button
                      key={action}
                      type="button"
                      className={action === "verify" ? "btn primary" : "btn"}
                      disabled={saving === action}
                      onClick={() => runAction(action, { id: selectedLab._id }, `${getActionLabel(action)} thành công.`)}
                    >
                      {saving === action ? "Đang xử lý..." : getActionLabel(action)}
                    </button>
                  ) : null
                )}
              </div>

              <div className="staff-detail-panel">
                <h4 className="staff-detail-title">Timeline</h4>
                <div className="stack-md">
                  {(selectedLab.timeline || []).map((step) => (
                    <div key={step.key} className="row between">
                      <div>
                        <StatusBadge value={step.status} /> <strong>{step.label}</strong>
                      </div>
                      <div className="muted">{step.atText || "Chưa thực hiện"}</div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="staff-detail-panel">
                <h4 className="staff-detail-title">Kết quả hiện có</h4>
                {!selectedLab.items?.length ? (
                  <div className="staff-empty-state">Chưa có kết quả.</div>
                ) : (
                  <div className="table-wrap">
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
                    <textarea
                      rows="2"
                      value={resultForm.note}
                      onChange={(e) => setResultForm((prev) => ({ ...prev, note: e.target.value }))}
                    />
                  </div>
                  <div>
                    <label>Tóm tắt</label>
                    <textarea
                      rows="2"
                      value={resultForm.summary}
                      onChange={(e) => setResultForm((prev) => ({ ...prev, summary: e.target.value }))}
                    />
                  </div>
                  <div className="stack-md">
                    {resultForm.items.map((item, index) => (
                      <div className="grid seven-grid" key={`${selectedLab._id}-edit-${index}`}>
                        <input placeholder="Mã" value={item.testCode} onChange={(e) => updateResultItem(index, "testCode", e.target.value)} />
                        <input
                          placeholder="Tên xét nghiệm"
                          value={item.testName}
                          onChange={(e) => updateResultItem(index, "testName", e.target.value)}
                        />
                        <input placeholder="Kết quả" value={item.value} onChange={(e) => updateResultItem(index, "value", e.target.value)} />
                        <input placeholder="Đơn vị" value={item.unit} onChange={(e) => updateResultItem(index, "unit", e.target.value)} />
                        <input
                          placeholder="Khoảng tham chiếu"
                          value={item.refRange}
                          onChange={(e) => updateResultItem(index, "refRange", e.target.value)}
                        />
                        <input placeholder="Flag" value={item.flag} onChange={(e) => updateResultItem(index, "flag", e.target.value)} />
                      </div>
                    ))}
                  </div>
                  <div className="section-actions">
                    <button
                      type="button"
                      className="btn"
                      onClick={() => setResultForm((prev) => ({ ...prev, items: [...prev.items, blankItem()] }))}
                    >
                      Thêm dòng
                    </button>
                    <button className="btn primary" disabled={saving === "enter-results"}>
                      {saving === "enter-results" ? "Đang lưu..." : "Lưu kết quả"}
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
