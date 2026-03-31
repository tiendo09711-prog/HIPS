import React, { useEffect, useMemo, useState } from "react";
import Card from "../components/Card.jsx";
import StatusBadge from "../components/StatusBadge.jsx";
import { patientApi } from "../api/patientApi.js";

function todayISO() {
  return new Date().toISOString().slice(0, 10);
}

function createSlotKey(scheduleId, slot) {
  return `${scheduleId}:${slot.startTime}:${slot.endTime}`;
}

export default function AppointmentsPage({ items, waitStatuses, onCancel, onCreate, onReschedule }) {
  const [loadingId, setLoadingId] = useState("");
  const [saving, setSaving] = useState(false);
  const [scheduleLoading, setScheduleLoading] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [date, setDate] = useState(todayISO());
  const [schedules, setSchedules] = useState([]);
  const [selectedSlotKey, setSelectedSlotKey] = useState("");
  const [reason, setReason] = useState("");
  const [rescheduleTargetId, setRescheduleTargetId] = useState("");

  const waitStatusMap = useMemo(
    () => new Map((waitStatuses || []).map((item) => [item._id, item.waitStatus || null])),
    [waitStatuses]
  );

  useEffect(() => {
    loadSchedules(date).catch(() => null);
  }, [date]);

  async function loadSchedules(selectedDate) {
    setScheduleLoading(true);
    setError("");
    setSelectedSlotKey("");
    try {
      const res = await patientApi.getSchedules({ date: selectedDate });
      setSchedules(res.items || []);
    } catch (err) {
      setError(err.message || "Khong tai duoc lich kham");
    } finally {
      setScheduleLoading(false);
    }
  }

  async function handleCancel(id) {
    if (!onCancel) return;
    setLoadingId(id);
    setError("");
    setMessage("");
    try {
      await onCancel(id);
      setMessage("Da huy lich hen.");
    } catch (err) {
      setError(err.message || "Khong the huy lich hen");
    } finally {
      setLoadingId("");
    }
  }

  async function handleSubmit() {
    if (!selectedSlotKey) {
      setError("Vui long chon slot kham.");
      return;
    }

    const [scheduleId, startTime, endTime] = selectedSlotKey.split(":");
    const schedule = schedules.find((item) => item._id === scheduleId);
    if (!schedule) {
      setError("Khong tim thay lich kham da chon.");
      return;
    }

    const payload = {
      scheduleId,
      departmentId: schedule.department?._id || schedule.departmentId,
      staffId: schedule.staff?._id || schedule.staffId,
      slot: { startTime, endTime },
      reason,
    };

    setSaving(true);
    setError("");
    setMessage("");
    try {
      if (rescheduleTargetId) {
        await onReschedule(rescheduleTargetId, payload);
        setMessage("Da doi lich thanh cong.");
        setRescheduleTargetId("");
      } else {
        await onCreate(payload);
        setMessage("Da tao lich hen moi.");
      }
      setReason("");
      setSelectedSlotKey("");
    } catch (err) {
      setError(err.message || "Khong luu duoc lich hen");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="stack-lg">
      <Card
        title={rescheduleTargetId ? "Doi lich kham" : "Dat lich moi"}
        subtitle="Benh nhan da dang nhap co the tu dat lich, doi lich va theo doi trang thai cho kham ngay trong patient portal"
      >
        <div className="grid two-grid">
          <div>
            <label>Ngay kham</label>
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
          <div>
            <label>Ly do kham</label>
            <input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Mo ta ngan gon" />
          </div>
        </div>

        {scheduleLoading ? <div className="loading-box top-gap">Dang tai lich trong ngay...</div> : null}

        {!scheduleLoading ? (
          <div className="stack-md top-gap">
            {(schedules || []).map((schedule) => (
              <div className="record-box" key={schedule._id}>
                <div className="row between">
                  <div>
                    <strong>{schedule.department?.name || "-"}</strong>
                    <div className="muted">{schedule.staff?.fullName || "-"}</div>
                  </div>
                  <span className="badge">{schedule.date || "-"}</span>
                </div>
                <div className="row auto-fit top-gap">
                  {(schedule.slots || []).map((slot, index) => {
                    const remain = Number(slot.capacity || 0) - Number(slot.bookedCount || 0);
                    const slotKey = createSlotKey(schedule._id, slot);
                    return (
                      <button
                        key={`${schedule._id}-${index}`}
                        type="button"
                        className={`btn${selectedSlotKey === slotKey ? " primary" : ""}`}
                        disabled={remain <= 0}
                        onClick={() => setSelectedSlotKey(slotKey)}
                      >
                        {slot.startTime}-{slot.endTime} ({remain}/{slot.capacity || 0})
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
            {!schedules.length ? <div className="muted">Khong co lich phu hop trong ngay da chon.</div> : null}
          </div>
        ) : null}

        {message ? <div className="success-box top-gap">{message}</div> : null}
        {error ? <div className="error-box top-gap">{error}</div> : null}

        <div className="section-actions top-gap">
          <button className="btn primary" type="button" disabled={saving || !selectedSlotKey} onClick={handleSubmit}>
            {saving ? "Dang luu..." : rescheduleTargetId ? "Xac nhan doi lich" : "Dat lich moi"}
          </button>
          {rescheduleTargetId ? (
            <button
              className="btn"
              type="button"
              onClick={() => {
                setRescheduleTargetId("");
                setMessage("");
              }}
            >
              Huy doi lich
            </button>
          ) : null}
        </div>
      </Card>

      <Card title="Lich su kham benh" subtitle="Danh sach lich hen va lan kham cua chinh benh nhan">
        {!items?.length ? (
          <div className="muted">Chua co lich su kham.</div>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Ngay</th>
                  <th>Khoa/Phong</th>
                  <th>Bac si</th>
                  <th>Khung gio</th>
                  <th>Trang thai</th>
                  <th>Cho kham</th>
                  <th>Ly do</th>
                  <th>Thao tac</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => {
                  const canCancel = ["PENDING", "CONFIRMED"].includes(String(item.status || "").toUpperCase());
                  const waitStatus = waitStatusMap.get(item._id);

                  return (
                    <tr key={item._id}>
                      <td>{item.dateText || item.createdAtText || "-"}</td>
                      <td>{item.department?.name || "-"}</td>
                      <td>{item.staff?.fullName || "Chua chi dinh"}</td>
                      <td>{item.slot?.startTime || "-"} - {item.slot?.endTime || "-"}</td>
                      <td><StatusBadge value={item.status} /></td>
                      <td>
                        {waitStatus ? (
                          <div className="stack-sm">
                            <div>{waitStatus.stage}</div>
                            <div className="muted">Ahead: {waitStatus.patientsAhead ?? 0}</div>
                          </div>
                        ) : (
                          <span className="muted">-</span>
                        )}
                      </td>
                      <td>{item.reason || "-"}</td>
                      <td>
                        <div className="row auto-fit compact-actions">
                          {canCancel ? (
                            <>
                              <button
                                className="btn"
                                disabled={loadingId === item._id}
                                onClick={() => handleCancel(item._id)}
                              >
                                {loadingId === item._id ? "Dang huy..." : "Huy lich"}
                              </button>
                              <button
                                className="btn"
                                type="button"
                                onClick={() => {
                                  setRescheduleTargetId(item._id);
                                  setMessage("");
                                  setError("");
                                }}
                              >
                                Doi lich
                              </button>
                            </>
                          ) : (
                            <span className="muted">-</span>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
