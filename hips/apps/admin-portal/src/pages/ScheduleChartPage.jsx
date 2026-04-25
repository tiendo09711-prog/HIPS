import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import Card from "../components/Card.jsx";
import Reveal from "../components/Reveal.jsx";
import StatusBadge from "../components/StatusBadge.jsx";

const MINUTES_STEP = 30;
const CALENDAR_START_MINUTES = 6 * 60;
const CALENDAR_END_MINUTES = 22 * 60;
const TOTAL_ROWS = (CALENDAR_END_MINUTES - CALENDAR_START_MINUTES) / MINUTES_STEP;
const DAY_LABELS = ["Thứ 2", "Thứ 3", "Thứ 4", "Thứ 5", "Thứ 6", "Thứ 7", "Chủ nhật"];
const WEEKDAY_LABELS = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];
const APPOINTMENT_STATUS_ORDER = ["PENDING", "CONFIRMED", "CHECKED_IN", "DONE", "CANCELLED", "NO_SHOW"];
const APPOINTMENT_STATUS_LABELS = {
  PENDING: "Chờ tiếp nhận",
  CONFIRMED: "Đã xác nhận",
  CHECKED_IN: "Đã tiếp nhận",
  DONE: "Đã khám",
  CANCELLED: "Đã hủy",
  NO_SHOW: "Vắng mặt",
};

function normalizeAppointmentStatus(value) {
  return String(value || "").trim().toUpperCase();
}

function isClosedAppointmentStatus(value) {
  return ["CANCELLED", "NO_SHOW"].includes(normalizeAppointmentStatus(value));
}

function parseDateOnly(value) {
  const raw = String(value || "").trim();
  if (!raw) return null;
  const parsed = new Date(`${raw}T00:00:00`);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function formatDateInput(date) {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) return "";
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function startOfDay(date) {
  const next = new Date(date);
  next.setHours(0, 0, 0, 0);
  return next;
}

function addDays(date, amount) {
  const next = new Date(date);
  next.setDate(next.getDate() + amount);
  return next;
}

function getWeekStart(date) {
  const base = startOfDay(date);
  const dayIndex = (base.getDay() + 6) % 7;
  base.setDate(base.getDate() - dayIndex);
  return base;
}

function formatWeekday(date) {
  return WEEKDAY_LABELS[date.getDay()] || "";
}

function formatFullDate(date) {
  return `${formatWeekday(date)} ${String(date.getDate()).padStart(2, "0")}/${String(date.getMonth() + 1).padStart(2, "0")}`;
}

function formatWeekRange(date) {
  const end = addDays(date, 6);
  return `${String(date.getDate()).padStart(2, "0")}/${String(date.getMonth() + 1).padStart(2, "0")} - ${String(end.getDate()).padStart(2, "0")}/${String(end.getMonth() + 1).padStart(2, "0")}/${end.getFullYear()}`;
}

function toMinutes(time) {
  const [hours = "0", minutes = "0"] = String(time || "").split(":");
  return Number(hours) * 60 + Number(minutes);
}

function buildDateTime(dateValue, timeValue) {
  const date = String(dateValue || "").trim();
  const time = String(timeValue || "").trim();
  if (!date || !time) return null;
  const parsed = new Date(`${date}T${time}:00`);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function getSlotRowStart(slot) {
  const offset = Math.floor((toMinutes(slot?.startTime) - CALENDAR_START_MINUTES) / MINUTES_STEP);
  return Math.max(0, Math.min(TOTAL_ROWS - 1, offset));
}

function getSlotRowEnd(slot) {
  const offset = Math.ceil((toMinutes(slot?.endTime) - CALENDAR_START_MINUTES) / MINUTES_STEP);
  return Math.max(1, Math.min(TOTAL_ROWS, offset));
}

function isSameSlot(appointment, slot) {
  return appointment?.slot?.startTime === slot?.startTime && appointment?.slot?.endTime === slot?.endTime;
}

function summarizeStatuses(appointments = []) {
  const counts = appointments.reduce((acc, item) => {
    const key = String(item?.status || "").toUpperCase();
    if (!key) return acc;
    acc[key] = (acc[key] || 0) + 1;
    return acc;
  }, {});

  return APPOINTMENT_STATUS_ORDER.filter((key) => counts[key] > 0)
    .map((key) => `${counts[key]} ${APPOINTMENT_STATUS_LABELS[key]?.toLowerCase() || key.toLowerCase()}`)
    .join(" • ");
}

function getSlotState(slotDate, slot) {
  const now = new Date();
  const startAt = buildDateTime(slotDate, slot?.startTime);
  const endAt = buildDateTime(slotDate, slot?.endTime);

  if (endAt && endAt.getTime() < now.getTime()) return "past";
  if (startAt && endAt && startAt.getTime() <= now.getTime() && endAt.getTime() >= now.getTime()) return "active";
  return "future";
}

function getStatusNote(item) {
  const status = normalizeAppointmentStatus(item?.status);
  if (status === "CANCELLED") return "Lịch hẹn đã bị hủy";
  if (status === "NO_SHOW") return "Bệnh nhân vắng mặt";
  if (status === "DONE") return "Đã hoàn tất khám";
  if (status === "CHECKED_IN") return "Đã tiếp nhận tại quầy";
  if (status === "CONFIRMED") return "Đã xác nhận lịch";
  if (status === "PENDING") return "Đang chờ tiếp nhận";
  return "-";
}

function getBookedSeats(slot, appointmentCount) {
  return Number(appointmentCount || 0);
}

export default function ScheduleChartPage({ items, doctors, departments }) {
  const navigate = useNavigate();
  const today = useMemo(() => new Date(), []);
  const [selectedDepartmentId, setSelectedDepartmentId] = useState("");
  const [selectedDoctorId, setSelectedDoctorId] = useState("");
  const [selectedDate, setSelectedDate] = useState(() => formatDateInput(today));
  const [selectedSlot, setSelectedSlot] = useState(null);

  const filteredDoctors = useMemo(() => {
    return doctors.filter((doctor) => {
      const doctorDepartmentId = doctor.departmentId?._id || doctor.departmentId || "";
      return selectedDepartmentId ? String(doctorDepartmentId) === String(selectedDepartmentId) : true;
    });
  }, [doctors, selectedDepartmentId]);

  useEffect(() => {
    if (!filteredDoctors.length) {
      setSelectedDoctorId("");
      return;
    }

    const isCurrentDoctorAvailable = filteredDoctors.some((doctor) => String(doctor._id) === String(selectedDoctorId));
    if (!isCurrentDoctorAvailable) {
      setSelectedDoctorId(filteredDoctors[0]._id);
    }
  }, [filteredDoctors, selectedDoctorId]);

  useEffect(() => {
    setSelectedSlot(null);
  }, [selectedDepartmentId, selectedDoctorId, selectedDate]);

  const selectedDoctor = useMemo(
    () => doctors.find((doctor) => String(doctor._id) === String(selectedDoctorId)) || null,
    [doctors, selectedDoctorId]
  );

  const selectedWeekStart = useMemo(() => {
    const baseDate = parseDateOnly(selectedDate) || today;
    return getWeekStart(baseDate);
  }, [selectedDate, today]);

  const weekDays = useMemo(
    () =>
      Array.from({ length: 7 }, (_, index) => {
        const date = addDays(selectedWeekStart, index);
        return {
          key: formatDateInput(date),
          date,
          label: DAY_LABELS[index],
          caption: formatFullDate(date),
          isToday: formatDateInput(date) === formatDateInput(today),
        };
      }),
    [selectedWeekStart, today]
  );

  const dayIndexByDate = useMemo(() => {
    return weekDays.reduce((acc, item, index) => {
      acc[item.key] = index;
      return acc;
    }, {});
  }, [weekDays]);

  const weeklySchedules = useMemo(() => {
    return items
      .filter((item) => {
        if (!selectedDoctorId) return false;
        const scheduleDoctorId = item.staffId?._id || item.staffId || "";
        return String(scheduleDoctorId) === String(selectedDoctorId) && Object.prototype.hasOwnProperty.call(dayIndexByDate, item.dateInput);
      })
      .sort((a, b) => {
        const dateCompare = String(a.dateInput || "").localeCompare(String(b.dateInput || ""));
        if (dateCompare !== 0) return dateCompare;
        return String(a._id || "").localeCompare(String(b._id || ""));
      });
  }, [items, selectedDoctorId, dayIndexByDate]);

  const slotEntries = useMemo(() => {
    return weeklySchedules.flatMap((schedule) =>
      (schedule.slots || []).map((slot, slotIndex) => {
        const appointments = (schedule.appointments || []).filter(
          (appointment) => isSameSlot(appointment, slot) && !isClosedAppointmentStatus(appointment?.status)
        );
        const dayIndex = dayIndexByDate[schedule.dateInput];
        const state = getSlotState(schedule.dateInput, slot);
        return {
          key: `${schedule._id}-${slot.startTime}-${slot.endTime}-${slotIndex}`,
          schedule,
          slot,
          appointments,
          appointmentCount: appointments.length,
          appointmentSummary: summarizeStatuses(appointments),
          dayIndex,
          state,
          rowStart: getSlotRowStart(slot),
          rowEnd: getSlotRowEnd(slot),
        };
      })
    );
  }, [weeklySchedules, dayIndexByDate]);

  const totalAppointments = useMemo(
    () => slotEntries.reduce((sum, item) => sum + item.appointmentCount, 0),
    [slotEntries]
  );

  const scheduleStats = useMemo(() => {
    const past = slotEntries.filter((item) => item.state === "past").length;
    const active = slotEntries.filter((item) => item.state === "active").length;
    return {
      weeklySchedules: weeklySchedules.length,
      slotCount: slotEntries.length,
      appointmentCount: totalAppointments,
      pastSlotCount: past,
      activeSlotCount: active,
    };
  }, [slotEntries, totalAppointments, weeklySchedules.length]);

  const timeRows = useMemo(() => {
    return Array.from({ length: TOTAL_ROWS }, (_, index) => {
      const totalMinutes = CALENDAR_START_MINUTES + index * MINUTES_STEP;
      const hours = String(Math.floor(totalMinutes / 60)).padStart(2, "0");
      const minutes = String(totalMinutes % 60).padStart(2, "0");
      return `${hours}:${minutes}`;
    });
  }, []);

  function shiftWeek(amount) {
    const nextDate = addDays(selectedWeekStart, amount * 7);
    setSelectedDate(formatDateInput(nextDate));
  }

  function resetCurrentWeek() {
    setSelectedDate(formatDateInput(today));
  }

  return (
    <div className="stack-lg">
      <Reveal className="schedule-chart-shell-wrap" delay={40}>
        <section className="schedule-chart-shell">
          <div className="schedule-chart-shell-top">
            <div className="schedule-chart-shell-copy">
            
              <h1 className="schedule-chart-shell-title">Biểu đồ lịch khám</h1>
              

              <div className="schedule-chart-shell-actions">
                <button className="btn" type="button" onClick={() => navigate("/schedules")}>
                  Quay lại quản lý lịch
                </button>
                <button className="btn primary" type="button" onClick={resetCurrentWeek}>
                  Tuần hiện tại
                </button>
              </div>
            </div>

            <div className="schedule-chart-shell-aside">
              <div className="schedule-chart-doctor-card">
                <div className="schedule-chart-doctor-label">Bác sỹ đang xem</div>
                <div className="schedule-chart-doctor-name">{selectedDoctor?.fullName || "Chưa chọn bác sỹ"}</div>
              </div>
            </div>
          </div>

          <div className="schedule-chart-shell-stats">
            <div className="schedule-chart-stat-card">
              <div className="schedule-chart-stat-label">Lịch trong tuần</div>
              <div className="schedule-chart-stat-value">{scheduleStats.weeklySchedules}</div>
            </div>
            <div className="schedule-chart-stat-card">
              <div className="schedule-chart-stat-label">Tổng ca trực</div>
              <div className="schedule-chart-stat-value">{scheduleStats.slotCount}</div>
            </div>
            <div className="schedule-chart-stat-card">
              <div className="schedule-chart-stat-label">Lượt hẹn</div>
              <div className="schedule-chart-stat-value">{scheduleStats.appointmentCount}</div>
            </div>
            <div className="schedule-chart-stat-card">
              <div className="schedule-chart-stat-label">Ca đang diễn ra</div>
              <div className="schedule-chart-stat-value">{scheduleStats.activeSlotCount}</div>
              <div className="schedule-chart-stat-note">{scheduleStats.pastSlotCount} ca đã qua</div>
            </div>
          </div>

          <div className="schedule-chart-shell-filter">
            <div className="schedule-chart-filter-head">
              <div>
                <h2 className="schedule-chart-filter-title">Bộ lọc biểu đồ</h2>
                
              </div>
            </div>

            <div className="grid schedule-chart-filter-grid">
              <div>
                <label>Khoa</label>
                <select value={selectedDepartmentId} onChange={(e) => setSelectedDepartmentId(e.target.value)}>
                  <option value="">Tất cả khoa</option>
                  {departments.map((department) => (
                    <option key={department._id} value={department._id}>
                      {department.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label>Bác sỹ</label>
                <select value={selectedDoctorId} onChange={(e) => setSelectedDoctorId(e.target.value)} disabled={!filteredDoctors.length}>
                  {!filteredDoctors.length ? <option value="">Không có bác sỹ phù hợp</option> : null}
                  {filteredDoctors.map((doctor) => (
                    <option key={doctor._id} value={doctor._id}>
                      {doctor.fullName}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label>Ngày tham chiếu</label>
                <input type="date" value={selectedDate} onChange={(e) => setSelectedDate(e.target.value)} />
              </div>
            </div>

            <div className="schedule-chart-week-toolbar">
              <div className="schedule-chart-week-copy">
                <div className="schedule-chart-week-label">Tuần đang xem</div>
                <div className="schedule-chart-week-range">{formatWeekRange(selectedWeekStart)}</div>
              </div>

              <div className="schedule-chart-week-actions">
                <button className="btn" type="button" onClick={() => shiftWeek(-1)}>
                  Tuần trước
                </button>
                <button className="btn" type="button" onClick={() => shiftWeek(1)}>
                  Tuần sau
                </button>
              </div>
            </div>
          </div>
        </section>
      </Reveal>

      <Reveal delay={90}>
        <Card
          title="Lịch cá nhân theo tuần"
          
          className="schedule-chart-board-card"
        >
          {!selectedDoctor ? (
            <div className="admin-empty-state">Chưa chọn bác sỹ để xem biểu đồ.</div>
          ) : (
            <>
              <div className="schedule-chart-legend">
                <span className="schedule-chart-legend-item">
                  <span className="schedule-chart-legend-dot is-future" />
                  Ca sắp tới
                </span>
                <span className="schedule-chart-legend-item">
                  <span className="schedule-chart-legend-dot is-active" />
                  Ca đang diễn ra
                </span>
                <span className="schedule-chart-legend-item">
                  <span className="schedule-chart-legend-dot is-past" />
                  Ca đã qua
                </span>
              </div>

              <div className="schedule-chart-board">
                <div
                  className="schedule-chart-grid"
                  style={{
                    gridTemplateColumns: "92px repeat(7, minmax(180px, 1fr))",
                    gridTemplateRows: `64px repeat(${TOTAL_ROWS}, 42px)`,
                  }}
                >
                  <div className="schedule-chart-corner">Khung giờ</div>

                  {weekDays.map((day, index) => (
                    <div
                      key={day.key}
                      className={`schedule-chart-day${day.isToday ? " is-today" : ""}`}
                      style={{ gridColumn: index + 2, gridRow: 1 }}
                    >
                      <strong>{day.label}</strong>
                      <span>{day.caption}</span>
                    </div>
                  ))}

                  {timeRows.map((time, rowIndex) => (
                    <React.Fragment key={time}>
                      <div className="schedule-chart-time" style={{ gridColumn: 1, gridRow: rowIndex + 2 }}>
                        {time}
                      </div>
                      {weekDays.map((day, dayIndex) => (
                        <div
                          key={`${day.key}-${time}`}
                          className={`schedule-chart-cell${day.isToday ? " is-today" : ""}`}
                          style={{ gridColumn: dayIndex + 2, gridRow: rowIndex + 2 }}
                        />
                      ))}
                    </React.Fragment>
                  ))}

                  {slotEntries.map((entry) => (
                    <button
                      key={entry.key}
                      type="button"
                      className={`schedule-chart-slot is-${entry.state}`}
                      title={
                        entry.state === "past"
                          ? `${entry.slot.startTime} - ${entry.slot.endTime}: ${entry.appointmentCount} khách đã đặt${
                              entry.appointmentSummary ? ` (${entry.appointmentSummary})` : ""
                            }`
                          : `${entry.slot.startTime} - ${entry.slot.endTime}`
                      }
                      style={{
                        gridColumn: entry.dayIndex + 2,
                        gridRow: `${entry.rowStart + 2} / ${entry.rowEnd + 2}`,
                      }}
                      onClick={() => setSelectedSlot(entry)}
                    >
                      <strong className="schedule-chart-slot-time">
                        {entry.slot.startTime} - {entry.slot.endTime}
                      </strong>
                      <span className="schedule-chart-slot-line">
                        Còn lại{" "}
                        {Math.max((entry.slot.capacity || 0) - getBookedSeats(entry.slot, entry.appointmentCount), 0)}/
                        {entry.slot.capacity || 0} chỗ
                      </span>
                      <span className="schedule-chart-slot-line">
                        Số khách đã đặt: {getBookedSeats(entry.slot, entry.appointmentCount)}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {!slotEntries.length ? (
                <div className="admin-empty-state schedule-chart-empty-state">
                  Bác sỹ này chưa có lịch khám nào trong tuần đang chọn.
                </div>
              ) : null}
            </>
          )}
        </Card>
      </Reveal>

      {selectedSlot ? (
        <div className="schedule-chart-modal-backdrop" onClick={() => setSelectedSlot(null)}>
          <div className="schedule-chart-modal" onClick={(event) => event.stopPropagation()}>
            <div className="schedule-chart-modal-head">
              <div>
                <h3>Khách đã đặt trong khung giờ</h3>
                <div className="muted section-space">
                  {selectedSlot.schedule.staffId?.fullName || "Bác sỹ"} • {selectedSlot.schedule.dateInput} •{" "}
                  {selectedSlot.slot.startTime} - {selectedSlot.slot.endTime}
                </div>
              </div>
              <button type="button" className="btn" onClick={() => setSelectedSlot(null)}>
                Đóng
              </button>
            </div>

            <div className="schedule-chart-modal-summary">
              <div className="schedule-chart-modal-metric">
                <span>Tổng lượt đặt</span>
                <strong>{selectedSlot.appointmentCount}</strong>
              </div>
              <div className="schedule-chart-modal-metric">
                <span>Sức chứa slot</span>
                <strong>{selectedSlot.slot.capacity || 0}</strong>
              </div>
              <div className="schedule-chart-modal-metric">
                <span>Trạng thái ca</span>
                <strong>
                  {selectedSlot.state === "past" ? "Đã qua" : selectedSlot.state === "active" ? "Đang diễn ra" : "Sắp tới"}
                </strong>
              </div>
            </div>

            {selectedSlot.appointments.length ? (
              <div className="table-wrap">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Khách hàng</th>
                      <th>SĐT</th>
                      <th>Mã đặt lịch</th>
                      <th>Trạng thái</th>
                      <th>Ghi chú</th>
                    </tr>
                  </thead>
                  <tbody>
                    {selectedSlot.appointments.map((appointment) => (
                      <tr key={appointment._id}>
                        <td>
                          <div className="schedule-chart-patient-cell">
                            <strong>{appointment.patientName || "-"}</strong>
                            <span>{appointment.patientCode || appointment.patientId?.patientCode || "Chưa có mã BN"}</span>
                          </div>
                        </td>
                        <td>{appointment.patientPhone || appointment.patientId?.phone || "-"}</td>
                        <td>{appointment.bookingCode || "-"}</td>
                        <td>
                          <StatusBadge value={appointment.status} />
                        </td>
                        <td>{appointment.reason || getStatusNote(appointment)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="admin-empty-state schedule-chart-empty-state">
                Chưa có khách nào đặt lịch trong khung giờ này.
              </div>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
