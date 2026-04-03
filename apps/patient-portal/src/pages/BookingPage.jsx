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

export default function BookingPage({ appointments = [] }) {
  const [params, setParams] = useSearchParams();
  const [referenceDate] = useState(() => todayISO());
  const rescheduleId = params.get("rescheduleId") || "";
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
  const effectiveRescheduleId = rescheduleTarget?._id || "";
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
      setError(err.message || "Khong tai duoc lich kham");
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
        setError(err.message || "Khong tai duoc du lieu dat lich");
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
        title={rescheduleId ? "Dat lich/Doi lich" : "Dat lich/Doi lich"}
        subtitle={
          effectiveRescheduleId
            ? "Ban dang o che do doi lich. Chon lich hen sap toi o ben duoi hoac giu nguyen ma hen hien tai de tim slot moi."
            : "Tra cuu slot con trong va quan ly doi lich ngay tren cung mot man hinh."
        }
        actions={[<Link key="history" className="btn" to="/appointments">Xem lich su kham</Link>]}
      >
        {rescheduleId ? (
          rescheduleTarget ? (
            <div className="success-box">
              Dang doi lich cho ma hen {rescheduleTarget.bookingCode || rescheduleTarget._id}.
              {" "}Khung hien tai: {rescheduleTarget.dateText || "-"} | {rescheduleTarget.slot?.startTime || "-"} - {rescheduleTarget.slot?.endTime || "-"}.
              {" "}He thong se thu them phi doi lich 25.000d o buoc thanh toan.
            </div>
          ) : expiredRescheduleTarget ? (
            <div className="error-box">
              Da qua thoi gian dat lich hen. Lich nay chi duoc doi den het ngay {expiredRescheduleTarget.dateText || expiredRescheduleTarget.schedule?.date || "-"}.
            </div>
          ) : (
            <div className="error-box">
              Lich hen duoc chon khong con hop le de doi lich. Vui long chon mot lich sap toi khac trong bang ben duoi.
            </div>
          )
        ) : null}

        <div className="row">
          <div>
            <label>Ngay kham</label>
            <input type="date" value={date} onChange={(event) => setDate(event.target.value)} />
          </div>
          <div>
            <label>Khoa/Phong</label>
            <select value={departmentId} onChange={(event) => setDepartmentId(event.target.value)}>
              <option value="">-- Tat ca --</option>
              {departments.map((department) => (
                <option key={department._id} value={department._id}>{department.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label>Bac si</label>
            <select value={staffId} onChange={(event) => setStaffId(event.target.value)}>
              <option value="">-- Tat ca --</option>
              {doctors.map((doctor) => (
                <option key={doctor._id} value={doctor._id}>{doctor.fullName}</option>
              ))}
            </select>
          </div>
          <div style={{ flex: "0 0 180px", alignSelf: "end" }}>
            <button className="btn primary" type="button" onClick={handleSearch} disabled={loading}>
              {loading ? "Dang tim..." : "Tra cuu slot"}
            </button>
          </div>
        </div>
      </Card>

      <Card
        title="Lich kham sap toi co the doi lich"
        subtitle="Chi hien thi cac lich hen sap toi dang o trang thai cho phep doi lich. Nhan Doi lich de dua trang nay vao che do doi lich."
      >
        {!reschedulableAppointments.length ? (
          <div className="stack-sm">
            <div className="muted">Chua co lich kham sap toi co the doi lich.</div>
            {expiredRescheduleAppointments.length ? (
              <div className="muted">Da qua thoi gian dat lich hen doi voi cac lich da sang ngay hom sau.</div>
            ) : null}
          </div>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Ma hen</th>
                  <th>Ngay</th>
                  <th>Khung gio</th>
                  <th>Khoa</th>
                  <th>Bac si</th>
                  <th>Trang thai</th>
                  <th>Thao tac</th>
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
                        <Link className="btn" to={`/booking?${nextQuery.toString()}`}>
                          Doi lich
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

      {error ? <div className="error-box">{error}</div> : null}

      <Card
        title={`Slot phu hop (${items.length})`}
        subtitle={
          effectiveRescheduleId
            ? "Nhan Chon slot moi de sang buoc thanh toan phi doi lich 25.000d va xac nhan doi lich."
            : "Nhan Dat cho de sang buoc thanh toan giu cho 50.000d."
        }
      >
        {rescheduleTarget ? (
          <div className="record-box slot-reference-card">
            <div className="row between">
              <div>
                <strong>Lich hien tai truoc khi doi</strong>
                <div className="muted">Ma hen {rescheduleTarget.bookingCode || rescheduleTarget._id}</div>
              </div>
              <span className="badge badge-current-slot">Dang doi</span>
            </div>
            <div className="grid two-grid top-gap">
              <div><strong>Ngay:</strong> {rescheduleTarget.dateText || "-"}</div>
              <div><strong>Khung gio:</strong> {rescheduleTarget.slot?.startTime || "-"} - {rescheduleTarget.slot?.endTime || "-"}</div>
              <div><strong>Khoa:</strong> {rescheduleTarget.department?.name || "-"}</div>
              <div><strong>Bac si:</strong> {rescheduleTarget.staff?.fullName || "-"}</div>
            </div>
            <div className="muted top-gap">
              Slot hien tai va cac slot da thuoc lich hen khac cua ban se duoc to mau khac va khoa de tranh chon nham.
            </div>
          </div>
        ) : null}

        {!items.length ? (
          <div className="muted">Chua co slot phu hop voi dieu kien ban chon.</div>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Ngay</th>
                  <th>Khoa</th>
                  <th>Bac si</th>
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
                                <span className="badge badge-current-slot">Lich hien tai</span>
                              ) : isOtherBookedSlot ? (
                                <span className="badge badge-booked-slot">Da dat lich khac</span>
                              ) : isKeepTimeDoctorChange ? (
                                <>
                                  <span className="badge badge-keep-time">Giu gio, doi bac si</span>
                                  <Link className="btn primary slot-action-btn" to={`/booking/checkout?${createSlotQuery(schedule, slot).toString()}`}>
                                    Chon slot moi
                                  </Link>
                                </>
                              ) : canBook ? (
                                <Link className="btn primary slot-action-btn" to={`/booking/checkout?${createSlotQuery(schedule, slot).toString()}`}>
                                  {effectiveRescheduleId ? "Chon slot moi" : "Dat cho"}
                                </Link>
                              ) : (
                                <span className="muted">Het cho</span>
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
