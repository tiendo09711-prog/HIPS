import React, { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { patientApi } from "../api/patientApi.js";
import Card from "../components/Card.jsx";
import StatusBadge from "../components/StatusBadge.jsx";

function todayISO() {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function getAppointmentTimestamp(item) {
  const date = item?.schedule?.date || item?.scheduleId?.date || item?.dateText || "";
  const startTime = item?.slot?.startTime || "00:00";
  if (!date) return null;

  const parsed = new Date(`${date}T${startTime}:00`);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.getTime();
}

function getAppointmentDate(item) {
  return item?.schedule?.date || item?.scheduleId?.date || item?.dateText || "";
}

function getAppointmentScheduleId(item) {
  return item?.schedule?._id || item?.scheduleId?._id || item?.scheduleId || "";
}

function createSlotIdentity(scheduleId, slot) {
  return JSON.stringify({
    scheduleId: String(scheduleId || ""),
    startTime: slot?.startTime || "",
    endTime: slot?.endTime || "",
  });
}

function isKeepTimeChangeDoctorOption(targetAppointment, schedule, slot) {
  if (!targetAppointment) return false;

  const targetDate = getAppointmentDate(targetAppointment);
  const targetStaffId = String(targetAppointment?.staff?._id || targetAppointment?.staffId || "");
  const nextStaffId = String(schedule?.staff?._id || schedule?.staffId || "");

  return (
    Boolean(targetDate) &&
    targetDate === String(schedule?.date || "") &&
    String(targetAppointment?.slot?.startTime || "") === String(slot?.startTime || "") &&
    String(targetAppointment?.slot?.endTime || "") === String(slot?.endTime || "") &&
    Boolean(targetStaffId) &&
    Boolean(nextStaffId) &&
    targetStaffId !== nextStaffId
  );
}

function canRescheduleAppointment(item, referenceDate) {
  const status = String(item?.status || "").toUpperCase();
  const date = getAppointmentDate(item);
  return ["PENDING", "CONFIRMED"].includes(status) && Boolean(date && date >= referenceDate);
}

function isRescheduleDeadlinePassed(item, referenceDate) {
  const status = String(item?.status || "").toUpperCase();
  const date = getAppointmentDate(item);
  return ["PENDING", "CONFIRMED"].includes(status) && Boolean(date && date < referenceDate);
}

export default function BookingPage({ appointments = [], mode = "booking" }) {
  const [params, setParams] = useSearchParams();
  const [referenceDate] = useState(() => todayISO());
  const rescheduleId = params.get("rescheduleId") || "";
  const isRescheduleView = mode === "reschedule";
  const isRescheduleFlow = isRescheduleView || Boolean(rescheduleId);
  const [date, setDate] = useState(params.get("date") || todayISO());
  const [departmentId, setDepartmentId] = useState(params.get("departmentId") || "");
  const [staffId, setStaffId] = useState(params.get("staffId") || "");
  const [departments, setDepartments] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const reschedulableAppointments = useMemo(
    () =>
      [...(appointments || [])]
        .filter((item) => canRescheduleAppointment(item, referenceDate))
        .sort((left, right) => (getAppointmentTimestamp(left) || 0) - (getAppointmentTimestamp(right) || 0)),
    [appointments, referenceDate]
  );
  const expiredRescheduleAppointments = useMemo(
    () =>
      [...(appointments || [])]
        .filter((item) => isRescheduleDeadlinePassed(item, referenceDate))
        .sort((left, right) => (getAppointmentTimestamp(right) || 0) - (getAppointmentTimestamp(left) || 0)),
    [appointments, referenceDate]
  );

  const rescheduleTarget = useMemo(
    () => reschedulableAppointments.find((item) => item._id === rescheduleId) || null,
    [reschedulableAppointments, rescheduleId]
  );
  const expiredRescheduleTarget = useMemo(
    () => expiredRescheduleAppointments.find((item) => item._id === rescheduleId) || null,
    [expiredRescheduleAppointments, rescheduleId]
  );
  const effectiveRescheduleId = isRescheduleFlow ? rescheduleTarget?._id || "" : "";
  const bookedSlotMap = useMemo(() => {
    const map = new Map();

    reschedulableAppointments.forEach((item) => {
      const slotKey = createSlotIdentity(getAppointmentScheduleId(item), item.slot);
      map.set(slotKey, {
        appointmentId: item._id,
        bookingCode: item.bookingCode || "",
        isCurrentTarget: item._id === effectiveRescheduleId,
        dateText: item.dateText || getAppointmentDate(item) || "-",
        startTime: item.slot?.startTime || "-",
        endTime: item.slot?.endTime || "-",
      });
    });

    return map;
  }, [effectiveRescheduleId, reschedulableAppointments]);

  async function loadMeta(nextDepartmentId = departmentId) {
    const [departmentRes, doctorRes] = await Promise.all([
      patientApi.getDepartments(),
      patientApi.getDoctors({ departmentId: nextDepartmentId || "", q: "" }),
    ]);

    setDepartments(departmentRes.items || []);
    setDoctors(doctorRes.items || []);
  }

  async function loadSchedules(nextFilters = {}) {
    setLoading(true);
    setError("");

    try {
      const response = await patientApi.getSchedules({
        date: nextFilters.date ?? date,
        departmentId: nextFilters.departmentId ?? departmentId,
        staffId: nextFilters.staffId ?? staffId,
      });
      setItems(response.items || []);
    } catch (err) {
      setError(err.message || "Không tải được lịch khám");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    (async () => {
      try {
        await loadMeta(departmentId);
        await loadSchedules({
          date: params.get("date") || todayISO(),
          departmentId: params.get("departmentId") || "",
          staffId: params.get("staffId") || "",
        });
      } catch (err) {
        setError(err.message || "Không tải được dữ liệu đặt lịch");
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleSearch() {
    const next = new URLSearchParams();
    if (date) next.set("date", date);
    if (departmentId) next.set("departmentId", departmentId);
    if (staffId) next.set("staffId", staffId);
    if (effectiveRescheduleId) next.set("rescheduleId", effectiveRescheduleId);
    setParams(next);
    await loadMeta(departmentId);
    await loadSchedules();
  }

  function createSlotQuery(schedule, slot) {
    const query = new URLSearchParams({
      scheduleId: schedule._id,
      departmentId: schedule.department?._id || schedule.departmentId || "",
      departmentName: schedule.department?.name || "",
      staffId: schedule.staff?._id || schedule.staffId || "",
      staffName: schedule.staff?.fullName || "",
      date: schedule.date,
      startTime: slot.startTime,
      endTime: slot.endTime,
    });

    if (isKeepTimeChangeDoctorOption(rescheduleTarget, schedule, slot)) {
      query.set("changeMode", "doctor-only");
    }
    if (effectiveRescheduleId) query.set("rescheduleId", effectiveRescheduleId);
    return query;
  }

  return (
    <div className="stack-lg">
      <Card
        title={isRescheduleFlow ? "Đổi lịch khám" : "Đặt lịch khám"}
        subtitle={
          isRescheduleFlow
            ? "Chọn lịch hẹn sắp tới bên dưới rồi tìm slot mới phù hợp hơn cho lần đổi lịch này."
            : "Tra cứu slot còn trống để đặt lịch mới nhanh và gọn hơn."
        }
        actions={[
          <Link key="history" className="btn" to="/appointments">Xem lịch sử khám</Link>,
          isRescheduleFlow ? <Link key="booking" className="btn" to="/booking">Chuyển sang đặt lịch</Link> : <Link key="reschedule" className="btn" to="/reschedule">Chuyển sang đổi lịch</Link>,
        ]}
      >
        {rescheduleId ? (
          rescheduleTarget ? (
            <div className="success-box">
              Đang đổi lịch cho mã hẹn {rescheduleTarget.bookingCode || rescheduleTarget._id}.
              {" "}Khung hiện tại: {rescheduleTarget.dateText || "-"} | {rescheduleTarget.slot?.startTime || "-"} - {rescheduleTarget.slot?.endTime || "-"}.
              {" "}Hệ thống sẽ thu thêm phí đổi lịch 25.000đ ở bước thanh toán.
            </div>
          ) : expiredRescheduleTarget ? (
            <div className="error-box">
              Đã quá thời gian đổi lịch hẹn. Lịch này chỉ được đổi đến hết ngày {expiredRescheduleTarget.dateText || expiredRescheduleTarget.schedule?.date || "-"}.
            </div>
          ) : (
            <div className="error-box">
              Lịch hẹn được chọn không còn hợp lệ để đổi lịch. Vui lòng chọn một lịch sắp tới khác trong bảng bên dưới.
            </div>
          )
        ) : null}

        <div className="row">
          <div>
            <label>Ngày khám</label>
            <input type="date" value={date} onChange={(event) => setDate(event.target.value)} />
          </div>
          <div>
            <label>Khoa/Phòng</label>
            <select value={departmentId} onChange={(event) => setDepartmentId(event.target.value)}>
              <option value="">-- Tất cả --</option>
              {departments.map((department) => (
                <option key={department._id} value={department._id}>{department.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label>Bác sĩ</label>
            <select value={staffId} onChange={(event) => setStaffId(event.target.value)}>
              <option value="">-- Tất cả --</option>
              {doctors.map((doctor) => (
                <option key={doctor._id} value={doctor._id}>{doctor.fullName}</option>
              ))}
            </select>
          </div>
          <div style={{ flex: "0 0 180px", alignSelf: "end" }}>
            <button className="btn primary" type="button" onClick={handleSearch} disabled={loading}>
              {loading ? "Đang tìm..." : "Tra cứu slot"}
            </button>
          </div>
        </div>
      </Card>

      {isRescheduleView ? (
        <Card
          title="Lịch khám sắp tới có thể đổi lịch"
          subtitle="Chỉ hiển thị các lịch hẹn sắp tới đang ở trạng thái cho phép đổi lịch. Nhấn Đổi lịch để đưa trang này vào chế độ chuyên biệt."
        >
          {!reschedulableAppointments.length ? (
            <div className="stack-sm">
              <div className="muted">Chưa có lịch khám sắp tới có thể đổi lịch.</div>
              {expiredRescheduleAppointments.length ? (
                <div className="muted">Đã quá thời gian đổi lịch hẹn đối với các lịch đã sang ngày hôm sau.</div>
              ) : null}
            </div>
          ) : (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Mã hẹn</th>
                    <th>Ngày</th>
                    <th>Khung giờ</th>
                    <th>Khoa</th>
                    <th>Bác sĩ</th>
                    <th>Trạng thái</th>
                    <th>Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {reschedulableAppointments.map((item) => {
                    const nextQuery = new URLSearchParams();
                    if (date) nextQuery.set("date", date);
                    if (departmentId) nextQuery.set("departmentId", departmentId);
                    if (staffId) nextQuery.set("staffId", staffId);
                    nextQuery.set("rescheduleId", item._id);

                    return (
                      <tr key={item._id}>
                        <td>{item.bookingCode || item._id}</td>
                        <td>{item.dateText || "-"}</td>
                        <td>{item.slot?.startTime || "-"} - {item.slot?.endTime || "-"}</td>
                        <td>{item.department?.name || "-"}</td>
                        <td>{item.staff?.fullName || "-"}</td>
                        <td><StatusBadge value={item.status} /></td>
                        <td>
                          <Link className="btn" to={`/reschedule?${nextQuery.toString()}`}>
                            Đổi lịch
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      ) : null}

      {error ? <div className="error-box">{error}</div> : null}

      <Card
        title={`Slot phù hợp (${items.length})`}
        subtitle={
          isRescheduleFlow
            ? "Nhấn Chọn slot mới để sang bước thanh toán phí đổi lịch 25.000đ và xác nhận đổi lịch."
            : "Nhấn Tiếp tục để xác nhận lịch khám và hoàn tất bước thanh toán 50.000đ."
        }
      >
        {rescheduleTarget ? (
          <div className="record-box slot-reference-card">
            <div className="row between">
              <div>
                <strong>Lịch hiện tại trước khi đổi</strong>
                <div className="muted">Mã hẹn {rescheduleTarget.bookingCode || rescheduleTarget._id}</div>
              </div>
              <span className="badge badge-current-slot">Đang đổi</span>
            </div>
            <div className="grid two-grid top-gap">
              <div><strong>Ngày:</strong> {rescheduleTarget.dateText || "-"}</div>
              <div><strong>Khung giờ:</strong> {rescheduleTarget.slot?.startTime || "-"} - {rescheduleTarget.slot?.endTime || "-"}</div>
              <div><strong>Khoa:</strong> {rescheduleTarget.department?.name || "-"}</div>
              <div><strong>Bác sĩ:</strong> {rescheduleTarget.staff?.fullName || "-"}</div>
            </div>
            <div className="muted top-gap">
              Slot hiện tại và các slot đã thuộc lịch hẹn khác của bạn sẽ được tô màu khác và khóa để tránh chọn nhầm.
            </div>
          </div>
        ) : null}

        {!items.length ? (
          <div className="muted">Chưa có slot phù hợp với điều kiện bạn chọn.</div>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Ngày</th>
                  <th>Khoa</th>
                  <th>Bác sĩ</th>
                  <th>Slots</th>
                </tr>
              </thead>
              <tbody>
                {items.map((schedule) => (
                  <tr key={schedule._id}>
                    <td>{schedule.date}</td>
                    <td>{schedule.department?.name || "-"}</td>
                    <td>{schedule.staff?.fullName || "-"}</td>
                    <td>
                      <div className="slot-list">
                        {(schedule.slots || []).map((slot, index) => {
                          const remain = (slot.capacity ?? 0) - (slot.bookedCount ?? 0);
                          const slotIdentity = createSlotIdentity(schedule._id, slot);
                          const bookedSlot = bookedSlotMap.get(slotIdentity) || null;
                          const isCurrentTargetSlot = Boolean(bookedSlot?.isCurrentTarget);
                          const isOtherBookedSlot = Boolean(bookedSlot && !bookedSlot.isCurrentTarget);
                          const isKeepTimeDoctorChange = isKeepTimeChangeDoctorOption(rescheduleTarget, schedule, slot);
                          const canBook = remain > 0;
                          const slotClassName = [
                            "slot-pill",
                            isCurrentTargetSlot ? "slot-pill-current" : "",
                            isOtherBookedSlot ? "slot-pill-booked" : "",
                          ]
                            .filter(Boolean)
                            .join(" ");

                          return (
                            <div key={`${schedule._id}-${index}`} className={slotClassName}>
                              <span>{slot.startTime}-{slot.endTime}</span>
                              <span className="muted">({remain}/{slot.capacity})</span>
                              {isCurrentTargetSlot ? (
                                <span className="badge badge-current-slot">Lịch hiện tại</span>
                              ) : isOtherBookedSlot ? (
                                <span className="badge badge-booked-slot">Đã đặt lịch khác</span>
                              ) : isKeepTimeDoctorChange ? (
                                <>
                                  <span className="badge badge-keep-time">Giữ giờ, đổi bác sĩ</span>
                                  <Link className="btn primary slot-action-btn" to={`/booking/checkout?${createSlotQuery(schedule, slot).toString()}`}>
                                    Chọn slot mới
                                  </Link>
                                </>
                              ) : canBook ? (
                                <Link className="btn primary slot-action-btn" to={`/booking/checkout?${createSlotQuery(schedule, slot).toString()}`}>
                                  {effectiveRescheduleId ? "Chọn slot mới" : "Đặt chỗ"}
                                </Link>
                              ) : (
                                <span className="muted">Hết chỗ</span>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
