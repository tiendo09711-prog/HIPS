import React, { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { patientApi } from "../api/patientApi.js";
import Card from "../components/Card.jsx";

function todayISO() {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export default function BookingPage() {
  const [params, setParams] = useSearchParams();
  const rescheduleId = params.get("rescheduleId") || "";
  const [date, setDate] = useState(params.get("date") || todayISO());
  const [departmentId, setDepartmentId] = useState(params.get("departmentId") || "");
  const [staffId, setStaffId] = useState(params.get("staffId") || "");
  const [departments, setDepartments] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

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
    if (rescheduleId) next.set("rescheduleId", rescheduleId);
    setParams(next);
    await loadMeta(departmentId);
    await loadSchedules();
  }

  return (
    <div className="stack-lg">
      <Card
        title={rescheduleId ? "Doi lich kham" : "Dat lich kham"}
        subtitle={
          rescheduleId
            ? "Chon slot moi de doi lich tren ma hen hien tai."
            : "Tra cuu slot con trong trong khu vuc rieng tu cua benh nhan truoc khi giu cho."
        }
        actions={[<Link key="appointments" className="btn" to="/appointments">Xem lich kham</Link>]}
      >
        {rescheduleId ? (
          <div className="success-box">Ban dang o che do doi lich. Hay chon slot kham moi phu hop.</div>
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

      {error ? <div className="error-box">{error}</div> : null}

      <Card
        title={`Slot phu hop (${items.length})`}
        subtitle={
          rescheduleId
            ? "Nhan Chon slot moi de xac nhan doi lich."
            : "Nhan Dat cho de chuyen sang buoc thanh toan giu cho 100.000 VND."
        }
      >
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
                          const canBook = remain > 0;
                          const query = new URLSearchParams({
                            scheduleId: schedule._id,
                            departmentId: schedule.department?._id || schedule.departmentId || "",
                            departmentName: schedule.department?.name || "",
                            staffId: schedule.staff?._id || schedule.staffId || "",
                            staffName: schedule.staff?.fullName || "",
                            date: schedule.date,
                            startTime: slot.startTime,
                            endTime: slot.endTime,
                            ...(rescheduleId ? { rescheduleId } : {}),
                          });

                          return (
                            <div key={`${schedule._id}-${index}`} className="slot-pill">
                              <span>{slot.startTime}-{slot.endTime}</span>
                              <span className="muted">({remain}/{slot.capacity})</span>
                              {canBook ? (
                                <Link className="btn primary slot-action-btn" to={`/booking/checkout?${query.toString()}`}>
                                  {rescheduleId ? "Chon slot moi" : "Dat cho"}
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
