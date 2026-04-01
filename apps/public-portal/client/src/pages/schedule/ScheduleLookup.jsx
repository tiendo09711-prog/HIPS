import React, { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import Card from "../../components/Card.jsx";
import { publicApi } from "../../api/publicApi.js";

function todayISO() {
  const d = new Date();
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

export default function ScheduleLookup() {
  const [params, setParams] = useSearchParams();
  const [date, setDate] = useState(params.get("date") || todayISO());
  const [departmentId, setDepartmentId] = useState(params.get("departmentId") || "");
  const [staffId, setStaffId] = useState(params.get("staffId") || "");

  const [departments, setDepartments] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [items, setItems] = useState([]);
  const [err, setErr] = useState("");

  const loadMeta = async () => {
    const [depts, docs] = await Promise.all([
      publicApi.listDepartments(),
      publicApi.listDoctors({ departmentId: departmentId || "", q: "" }),
    ]);
    setDepartments(depts.items || depts);
    setDoctors(docs.items || docs);
  };

  const loadSchedules = async () => {
    setErr("");
    try {
      const res = await publicApi.listSchedules({ date, departmentId, staffId });
      setItems(res.items || res);
    } catch (e) {
      setErr(e.message || "Lỗi tải lịch khám");
    }
  };

  useEffect(() => {
    (async () => {
      try {
        await loadMeta();
        await loadSchedules();
      } catch (e) {
        setErr(e.message || "Lỗi tải dữ liệu");
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onSearch = async () => {
    const next = new URLSearchParams();
    if (date) next.set("date", date);
    if (departmentId) next.set("departmentId", departmentId);
    if (staffId) next.set("staffId", staffId);
    setParams(next);
    await loadMeta();
    await loadSchedules();
  };

  return (
    <div style={{ display: "grid", gap: 12 }}>
      <Card title="Tra cứu lịch khám" subtitle="Chọn ngày/khoa/bác sĩ để xem slot còn trống">
        <div className="row">
          <div>
            <label>Ngày</label>
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
          <div>
            <label>Khoa/Phòng</label>
            <select value={departmentId} onChange={(e) => setDepartmentId(e.target.value)}>
              <option value="">-- Tất cả --</option>
              {departments.map((d) => <option key={d._id} value={d._id}>{d.name}</option>)}
            </select>
          </div>
          <div>
            <label>Bác sĩ</label>
            <select value={staffId} onChange={(e) => setStaffId(e.target.value)}>
              <option value="">-- Tất cả --</option>
              {doctors.map((d) => <option key={d._id} value={d._id}>{d.fullName}</option>)}
            </select>
          </div>
          <div style={{ flex: "0 0 160px", alignSelf: "end" }}>
            <button className="btn primary" onClick={onSearch}>Tra cứu</button>
          </div>
        </div>
      </Card>

      {err ? <Card title="Lỗi"><div style={{ color: "#b00" }}>{err}</div></Card> : null}

      <Card title={`Kết quả (${items.length})`} subtitle="Bấm Đặt lịch ở slot còn chỗ">
        {items.length === 0 ? (
          <div className="muted">Không có lịch khám phù hợp.</div>
        ) : (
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
              {items.map((s) => (
                <tr key={s._id}>
                  <td>{s.date}</td>
                  <td>{s.department?.name || "—"}</td>
                  <td>
                    <Link to={`/doctors/${s.staff?._id || s.staffId}`} className="badge">
                      {s.staff?.fullName || "—"}
                    </Link>
                  </td>
                  <td>
                    <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                      {(s.slots || []).map((slot, idx) => {
                        const remain = (slot.capacity ?? 0) - (slot.bookedCount ?? 0);
                        const canBook = remain > 0;
                        const qs = new URLSearchParams({
                          scheduleId: s._id,
                          staffId: s.staff?._id || s.staffId || "",
                          departmentId: s.department?._id || s.departmentId || "",
                          date: s.date,
                          startTime: slot.startTime,
                          endTime: slot.endTime,
                        });
                        return (
                          <div key={idx} className="badge" style={{ display: "flex", alignItems: "center", gap: 8 }}>
                            <span>{slot.startTime}-{slot.endTime}</span>
                            <span className="muted">({remain}/{slot.capacity})</span>
                            {canBook ? (
                              <Link className="btn primary" to={`/appointment?${qs.toString()}`} style={{ padding: "6px 10px" }}>
                                Đặt lịch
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
        )}
      </Card>
    </div>
  );
}
