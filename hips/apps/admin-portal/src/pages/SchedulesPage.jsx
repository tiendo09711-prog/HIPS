import React, { useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import Card from "../components/Card.jsx";
import PageHero from "../components/PageHero.jsx";
import Reveal from "../components/Reveal.jsx";
import StatusBadge from "../components/StatusBadge.jsx";

const emptyForm = {
  staffId: "",
  departmentId: "",
  dateInput: "",
  slotsText: "08:00-09:00|10|0",
};

const TIME_OPTIONS = Array.from({ length: 32 }, (_, index) => {
  const totalMinutes = 6 * 60 + index * 30;
  const hours = String(Math.floor(totalMinutes / 60)).padStart(2, "0");
  const minutes = String(totalMinutes % 60).padStart(2, "0");
  return `${hours}:${minutes}`;
});

function createSlotRow(partial = {}) {
  return {
    id: partial.id || `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    startTime: partial.startTime || "08:00",
    endTime: partial.endTime || "09:00",
    capacity: Number(partial.capacity || 10),
    bookedCount: Number(partial.bookedCount || 0),
  };
}

function parseSlotsText(text = "") {
  const rows = String(text)
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const [timePart, capacity = "10", bookedCount = "0"] = line.split("|");
      const [startTime = "08:00", endTime = "09:00"] = String(timePart || "").split("-");
      return createSlotRow({
        startTime: startTime.trim(),
        endTime: endTime.trim(),
        capacity: Number(capacity || 10),
        bookedCount: Number(bookedCount || 0),
      });
    });

  return rows.length ? rows : [createSlotRow()];
}

function serializeSlots(rows = []) {
  return rows
    .map((row) => `${row.startTime}-${row.endTime}|${Number(row.capacity || 0)}|${Number(row.bookedCount || 0)}`)
    .join("\n");
}

function getTimeIndex(time) {
  return TIME_OPTIONS.indexOf(String(time || ""));
}

function getNextTime(time, step = 2) {
  const index = getTimeIndex(time);
  if (index === -1) return TIME_OPTIONS[Math.min(step, TIME_OPTIONS.length - 1)];
  return TIME_OPTIONS[Math.min(index + step, TIME_OPTIONS.length - 1)];
}

function validateSlotRows(rows = []) {
  if (!rows.length) return "Cần ít nhất một slot.";

  const signatures = new Set();
  for (const row of rows) {
    if (!row.startTime || !row.endTime) return "Mỗi slot phải có giờ bắt đầu và giờ kết thúc.";
    if (getTimeIndex(row.startTime) === -1 || getTimeIndex(row.endTime) === -1) {
      return "Giờ của slot không hợp lệ.";
    }
    if (getTimeIndex(row.startTime) >= getTimeIndex(row.endTime)) {
      return "Giờ kết thúc phải sau giờ bắt đầu.";
    }
    if (Number(row.capacity || 0) < 1) {
      return "Sức chứa của mỗi slot phải lớn hơn 0.";
    }
    if (Number(row.bookedCount || 0) > Number(row.capacity || 0)) {
      return "Số lượng đã đặt không được lớn hơn sức chứa.";
    }

    const signature = `${row.startTime}-${row.endTime}`;
    if (signatures.has(signature)) {
      return "Không thể có hai slot trùng cùng một khung giờ.";
    }
    signatures.add(signature);
  }

  return "";
}

function countSlots(text = "") {
  return String(text)
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean).length;
}

function normalizeAppointmentStatus(value) {
  return String(value || "").toUpperCase();
}

function isClosedAppointmentStatus(value) {
  return ["CANCELLED", "NO_SHOW"].includes(normalizeAppointmentStatus(value));
}

function getEffectiveAppointments(appointments = []) {
  return appointments.filter((item) => !isClosedAppointmentStatus(item?.status));
}

function summarizeAppointmentStatuses(appointments = []) {
  const counts = appointments.reduce((acc, item) => {
    const key = String(item?.status || "").toUpperCase();
    if (!key) return acc;
    acc[key] = (acc[key] || 0) + 1;
    return acc;
  }, {});

  const order = ["PENDING", "CONFIRMED", "CHECKED_IN", "DONE", "CANCELLED", "NO_SHOW"];
  const labels = {
    PENDING: "chờ tiếp nhận",
    CONFIRMED: "đã xác nhận",
    CHECKED_IN: "đã tiếp nhận",
    DONE: "đã khám",
    CANCELLED: "đã hủy",
    NO_SHOW: "vắng mặt",
  };

  return order
    .filter((key) => counts[key] > 0)
    .map((key) => `${counts[key]} ${labels[key]}`)
    .join(" • ");
}

function getAppointmentStatusNote(item) {
  const status = String(item?.status || "").toUpperCase();
  if (status === "PENDING") return "Chờ nurse tiếp nhận";
  if (status === "CONFIRMED") return "Đã xác nhận lịch hẹn";
  if (status === "CHECKED_IN") return "Nurse đã tiếp nhận";
  if (status === "DONE") return "Bác sĩ đã khám";
  if (status === "CANCELLED") {
    const actor = String(item?.cancelledByRole || "").toUpperCase();
    const actorLabels = {
      NURSE: "nurse",
      DOCTOR: "bác sĩ",
      ADMIN: "admin",
      PATIENT: "bệnh nhân",
    };
    if (actor) return `Đã hủy bởi ${actorLabels[actor] || actor.toLowerCase()}`;
    return "Lịch hẹn đã bị hủy";
  }
  if (status === "NO_SHOW") return "Bệnh nhân vắng mặt";
  return "";
}

function isScheduleLocked(item) {
  if (String(item?.status || "").toUpperCase() !== "OPEN") {
    return true;
  }

  return (item?.appointments || []).some((appointment) =>
    ["CHECKED_IN", "DONE", "NO_SHOW"].includes(String(appointment?.status || "").toUpperCase())
  );
}

export default function SchedulesPage({ items, doctors, departments, onCreate, onUpdate, onDelete }) {
  const navigate = useNavigate();
  const composerRef = useRef(null);
  const [form, setForm] = useState(emptyForm);
  const [slotRows, setSlotRows] = useState(() => parseSlotsText(emptyForm.slotsText));
  const [editingId, setEditingId] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [formOpen, setFormOpen] = useState(false);

  const openCount = useMemo(() => items.filter((item) => item.status === "OPEN").length, [items]);
  const totalSlots = useMemo(() => items.reduce((sum, item) => sum + countSlots(item.slotsText), 0), [items]);
  const sortedItems = useMemo(() => {
    return [...items].sort((left, right) => {
      const leftCreatedAt = new Date(left?.createdAt || 0).getTime();
      const rightCreatedAt = new Date(right?.createdAt || 0).getTime();

      if (rightCreatedAt !== leftCreatedAt) {
        return rightCreatedAt - leftCreatedAt;
      }

      return String(right?._id || "").localeCompare(String(left?._id || ""));
    });
  }, [items]);
  const filteredDoctors = useMemo(() => {
    return doctors.filter((item) => {
      const doctorDepartmentId = item.departmentId?._id || item.departmentId || "";
      return form.departmentId ? String(doctorDepartmentId) === String(form.departmentId) : false;
    });
  }, [doctors, form.departmentId]);

  function syncSlotRows(nextRows) {
    setSlotRows(nextRows);
    setForm((prev) => ({ ...prev, slotsText: serializeSlots(nextRows) }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setMessage("");
    setError("");

    const validationError = validateSlotRows(slotRows);
    if (validationError) {
      setError(validationError);
      return;
    }

    const nextForm = {
      ...form,
      slotsText: serializeSlots(slotRows),
    };

    try {
      if (editingId) {
        await onUpdate(editingId, nextForm);
        setMessage("Cập nhật lịch khám thành công.");
      } else {
        await onCreate(nextForm);
        setMessage("Tạo lịch khám thành công.");
      }
      setEditingId("");
      setForm(emptyForm);
      setSlotRows(parseSlotsText(emptyForm.slotsText));
      setFormOpen(false);
    } catch (err) {
      setError(err.message || "Lưu lịch khám thất bại");
    }
  }

  function openCreateForm() {
    setEditingId("");
    setForm(emptyForm);
    setSlotRows(parseSlotsText(emptyForm.slotsText));
    setMessage("");
    setError("");
    setFormOpen(true);
    requestAnimationFrame(() => {
      composerRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  }

  function startEdit(item) {
    if (isScheduleLocked(item)) {
      setMessage("");
      setError("Không thể chỉnh sửa lịch khám khi đã có lượt hẹn từ trạng thái tiếp nhận trở lên.");
      return;
    }

    setEditingId(item._id);
    setForm({
      staffId: item.staffId?._id || item.staffId || "",
      departmentId: item.departmentId?._id || item.departmentId || "",
      dateInput: item.dateInput || "",
      slotsText: item.slotsText || "",
    });
    setSlotRows(parseSlotsText(item.slotsText || ""));
    setMessage("");
    setError("");
    setFormOpen(true);
    requestAnimationFrame(() => {
      composerRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  }

  function resetComposer() {
    setEditingId("");
    setForm(emptyForm);
    setSlotRows(parseSlotsText(emptyForm.slotsText));
    setFormOpen(false);
  }

  function updateSlotRow(id, patch) {
    syncSlotRows(slotRows.map((row) => (row.id === id ? { ...row, ...patch } : row)));
  }

  function addSlotRow() {
    const lastRow = slotRows[slotRows.length - 1];
    syncSlotRows([
      ...slotRows,
      createSlotRow({
        startTime: lastRow?.endTime || "08:00",
        endTime: getNextTime(lastRow?.endTime || "08:00"),
        capacity: lastRow?.capacity || 10,
      }),
    ]);
  }

  function removeSlotRow(id) {
    if (slotRows.length <= 1) return;
    syncSlotRows(slotRows.filter((row) => row.id !== id));
  }

  async function handleDelete(id) {
    if (!window.confirm("Xóa lịch khám này?")) return;
    setMessage("");
    setError("");
    try {
      await onDelete(id);
      setMessage("Đã xóa lịch khám.");
      if (editingId === id) resetComposer();
    } catch (err) {
      setError(err.message || "Xóa thất bại");
    }
  }

  return (
    <div className="stack-lg">
      <PageHero
       
        title="Quản lý lịch khám"
        compact
        className="schedules-hero"
        actions={[
          <button key="new" className="btn primary" type="button" onClick={() => (formOpen ? resetComposer() : openCreateForm())}>
            {formOpen ? "Thu gọn biểu mẫu" : "Tạo lịch khám"}
          </button>,
          <button key="chart" className="btn primary" type="button" onClick={() => navigate("/schedules/chart")}>
            Biểu đồ lịch khám
          </button>,
        ]}
        stats={[
          { label: "Tổng lịch", value: items.length },
          { label: "Đang mở", value: openCount },
          { label: "Đã đóng", value: items.length - openCount },
          { label: "Tổng slots", value: totalSlots },
        ]}
        asidePanel={false}
        aside={
          <div className="staff-hero-stat staff-hero-stat-featured">
            <div className="staff-hero-stat-label">Bác sĩ khả dụng</div>
            <div className="staff-hero-stat-value">{doctors.length}</div>
            <div className="staff-hero-stat-note">{departments.length} khoa hỗ trợ</div>
          </div>
        }
      />

      {formOpen ? (
        <Reveal delay={80}>
          <div ref={composerRef}>
            <Card
              title="Biểu mẫu lịch khám"
              subtitle={editingId ? "Đang chỉnh sửa lịch khám" : undefined}
            >
              <form className="form" onSubmit={handleSubmit}>
                <div className="grid two-grid">
                  <div>
                    <label>Khoa</label>
                    <select
                      value={form.departmentId}
                      onChange={(e) => {
                        const nextDepartmentId = e.target.value;
                        setForm((prev) => {
                          const nextDoctors = doctors.filter((item) => {
                            const doctorDepartmentId = item.departmentId?._id || item.departmentId || "";
                            return nextDepartmentId ? String(doctorDepartmentId) === String(nextDepartmentId) : false;
                          });
                          const keepStaff = nextDoctors.some((item) => item._id === prev.staffId);
                          return {
                            ...prev,
                            departmentId: nextDepartmentId,
                            staffId: keepStaff ? prev.staffId : "",
                          };
                        });
                      }}
                    >
                      <option value="">Chọn khoa</option>
                      {departments.map((item) => (
                        <option key={item._id} value={item._id}>
                          {item.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label>Bác sĩ</label>
                    <select
                      value={form.staffId}
                      disabled={!form.departmentId}
                      onChange={(e) => setForm((p) => ({ ...p, staffId: e.target.value }))}
                    >
                      <option value="">{form.departmentId ? "Chọn bác sĩ" : "Chọn khoa trước"}</option>
                      {filteredDoctors.map((item) => (
                        <option key={item._id} value={item._id}>
                          {item.fullName}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label>Ngày</label>
                    <input type="date" value={form.dateInput} onChange={(e) => setForm((p) => ({ ...p, dateInput: e.target.value }))} />
                  </div>
                </div>

                <div className="schedule-slots-builder">
                  <div className="schedule-slots-toolbar">
                    <div>
                      <label>Tạo slots</label>
                      <div className="muted">Chọn giờ theo từng slot và kéo thanh để chỉnh sức chứa.</div>
                    </div>
                    <button className="btn" type="button" onClick={addSlotRow}>
                      Thêm slot
                    </button>
                  </div>

                  <div className="schedule-slots-list">
                    {slotRows.map((row, index) => (
                      <div className="schedule-slot-card" key={row.id}>
                        <div className="schedule-slot-card-head">
                          <div className="schedule-slot-title">Slot {String(index + 1).padStart(2, "0")}</div>
                          <button className="btn" type="button" onClick={() => removeSlotRow(row.id)} disabled={slotRows.length === 1}>
                            Xóa
                          </button>
                        </div>

                        <div className="schedule-slot-grid">
                          <div>
                            <label>Bắt đầu</label>
                            <select value={row.startTime} onChange={(e) => updateSlotRow(row.id, { startTime: e.target.value })}>
                              {TIME_OPTIONS.map((time) => (
                                <option key={`start-${time}`} value={time}>
                                  {time}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div>
                            <label>Kết thúc</label>
                            <select value={row.endTime} onChange={(e) => updateSlotRow(row.id, { endTime: e.target.value })}>
                              {TIME_OPTIONS.map((time) => (
                                <option key={`end-${time}`} value={time}>
                                  {time}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div className="schedule-slot-capacity">
                            <label>Sức chứa</label>
                            <input
                              type="range"
                              min={Math.max(1, Number(row.bookedCount || 0))}
                              max="30"
                              step="1"
                              value={row.capacity}
                              onChange={(e) => updateSlotRow(row.id, { capacity: Number(e.target.value) })}
                            />
                            <div className="schedule-slot-capacity-value">{row.capacity} chỗ</div>
                          </div>
                          <div>
                            <label>Đã đặt</label>
                            <div className="schedule-slot-booked">{row.bookedCount}</div>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {message ? <div className="success-box">{message}</div> : null}
                {error ? <div className="error-box">{error}</div> : null}

                <div className="section-actions">
                  <button className="btn primary">{editingId ? "Cập nhật" : "Tạo mới"}</button>
                  {editingId || formOpen ? (
                    <button type="button" className="btn" onClick={resetComposer}>
                      Hủy
                    </button>
                  ) : null}
                </div>
              </form>
            </Card>
          </div>
        </Reveal>
      ) : null}

      <Reveal delay={140}>
        <Card title="Danh sách lịch khám">
          {message ? <div className="success-box">{message}</div> : null}
          {error ? <div className="error-box">{error}</div> : null}
          {!sortedItems.length ? (
            <div className="admin-empty-state">Chưa có lịch khám nào.</div>
          ) : (
            <div>
              {sortedItems.map((item) => (
                <details className="admin-collapsible" key={item._id}>
                  <summary className="admin-collapsible-summary">
                    <div className="admin-collapsible-main">
                      <div className="admin-collapsible-eyebrow">Schedule</div>
                      <div className="admin-collapsible-title">{item.dateInput || "-"}</div>
                      <div className="admin-collapsible-meta">
                        <span>{item.staffId?.fullName || "Chưa có bác sĩ"}</span>
                        <span>{item.departmentId?.name || "Chưa có khoa"}</span>
                        <span>{countSlots(item.slotsText)} slots</span>
                        <span>{getEffectiveAppointments(item.appointments || []).length || 0} lượt hẹn hiệu lực</span>
                        {item.appointments?.length ? <span>{summarizeAppointmentStatuses(item.appointments)}</span> : null}
                      </div>
                    </div>
                    <div className="admin-collapsible-side">
                      <StatusBadge value={item.status} />
                    </div>
                  </summary>

                  <div className="admin-collapsible-content">

                    <div className="admin-detail-grid">
                      <div className="admin-detail-block">
                        <div className="admin-detail-label">Ngày</div>
                        <div className="admin-detail-value">{item.dateInput || "-"}</div>
                      </div>
                      <div className="admin-detail-block">
                        <div className="admin-detail-label">Bác sĩ</div>
                        <div className="admin-detail-value">{item.staffId?.fullName || "-"}</div>
                      </div>
                      <div className="admin-detail-block">
                        <div className="admin-detail-label">Khoa</div>
                        <div className="admin-detail-value">{item.departmentId?.name || "-"}</div>
                      </div>
                      <div className="admin-detail-block">
                        <div className="admin-detail-label">Trạng thái</div>
                        <div className="admin-detail-value">
                          <StatusBadge value={item.status} />
                        </div>
                      </div>
                    </div>

                    <div className="admin-rich-text">
                      <strong>Chi tiết slots</strong>
                      <pre className="pre-box top-gap">{item.slotsText || "-"}</pre>
                    </div>

                    <div className="admin-rich-text">
                      <strong>Trạng thái cuộc hẹn theo lịch</strong>
                      {item.appointments?.length ? (
                        <div className="table-wrap top-gap">
                          <table className="table">
                            <thead>
                              <tr>
                                <th>Bệnh nhân</th>
                                <th>Mã đặt lịch</th>
                                <th>Khung giờ</th>
                                <th>Trạng thái</th>
                                <th>Ghi chú</th>
                              </tr>
                            </thead>
                            <tbody>
                              {item.appointments.map((appointment) => (
                                <tr key={appointment._id}>
                                  <td>{appointment.patientName || "-"}</td>
                                  <td>{appointment.bookingCode || "-"}</td>
                                  <td>{appointment.slot?.startTime || "-"} - {appointment.slot?.endTime || "-"}</td>
                                  <td>
                                    <StatusBadge value={appointment.status} />
                                  </td>
                                  <td>{getAppointmentStatusNote(appointment) || "-"}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      ) : (
                        <div className="muted top-gap">Chưa có bệnh nhân đặt lịch ở schedule này.</div>
                      )}
                    </div>

                    {!isScheduleLocked(item) ? (
                      <div className="section-actions">
                        <button className="btn" type="button" onClick={() => startEdit(item)}>
                          Sửa
                        </button>
                        <button className="btn" type="button" onClick={() => handleDelete(item._id)}>
                          Xóa
                        </button>
                      </div>
                    ) : null}
                  </div>
                </details>
              ))}
            </div>
          )}
        </Card>
      </Reveal>
    </div>
  );
}
