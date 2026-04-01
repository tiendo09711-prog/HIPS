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
    if (rescheduleId) next.set("rescheduleId", rescheduleId);
    setParams(next);
    await loadMeta(departmentId);
    await loadSchedules();
  }

  return (
    <div className="stack-lg">
      <Card
        title={rescheduleId ? "Đổi lịch khám" : "Đặt lịch khám"}
        subtitle={
          rescheduleId
            ? "Chọn slot mới để đổi lịch trên mã hẹn hiện tại."
            : "Tra cứu slot còn trống trong khu vực riêng tư của bệnh nhân trước khi giữ chỗ."
        }
        actions={[<Link key="appointments" className="btn" to="/appointments">Xem lịch khám</Link>]}
      >
        {rescheduleId ? (
          <div className="success-box">Bạn đang ở chế độ đổi lịch. Hãy chọn slot khám mới phù hợp.</div>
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

      {error ? <div className="error-box">{error}</div> : null}

      <Card
        title={`Slot phù hợp (${items.length})`}
        subtitle={
          rescheduleId
            ? "Nhấn Chọn slot mới để xác nhận đổi lịch."
            : "Nhấn Đặt chỗ để chuyển sang bước thanh toán giữ chỗ 100.000 VND."
        }
      >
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
                                  {rescheduleId ? "Chọn slot mới" : "Đặt chỗ"}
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
