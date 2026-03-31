import React, { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import Card from "../components/Card.jsx";
import StatusBadge from "../components/StatusBadge.jsx";

function parseDateOnly(value) {
  if (!value) return null;
  const [year, month, day] = String(value).split("-").map(Number);
  if (!year || !month || !day) return null;
  return new Date(year, month - 1, day);
}

function sortByDate(items, direction = "asc") {
  const factor = direction === "asc" ? 1 : -1;
  return [...items].sort((left, right) => {
    const leftDate = parseDateOnly(left.dateRaw)?.getTime() || 0;
    const rightDate = parseDateOnly(right.dateRaw)?.getTime() || 0;
    if (leftDate === rightDate) {
      return factor * String(left.slot?.startTime || "").localeCompare(String(right.slot?.startTime || ""));
    }
    return factor * (leftDate - rightDate);
  });
}

function toDateTimeText(value) {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";
  return date.toLocaleString("vi-VN");
}

function AppointmentTable({
  title,
  subtitle,
  items,
  emptyText,
  loadingKey,
  onCancel,
  onConfirmNoShow,
}) {
  return (
    <Card title={title} subtitle={subtitle}>
      {!items.length ? (
        <div className="muted">{emptyText}</div>
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Ma hen</th>
                <th>Ngay kham</th>
                <th>Khoa/Phong</th>
                <th>Bac si</th>
                <th>Khung gio</th>
                <th>Trang thai</th>
                <th>Ly do</th>
                <th>Thao tac</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => {
                const management = item.management || {};
                const canCancel = Boolean(management.canCancel);
                const canReschedule = Boolean(management.canReschedule);
                const canConfirmNoShow = Boolean(management.canConfirmNoShow);
                const rescheduleQuery = new URLSearchParams({
                  rescheduleId: item._id,
                  date: item.dateRaw || "",
                  departmentId: item.department?._id || item.departmentId || "",
                  staffId: item.staff?._id || item.staffId || "",
                });

                return (
                  <tr key={item._id}>
                    <td>{item.bookingCode || "-"}</td>
                    <td>{item.dateText || item.createdAtText || "-"}</td>
                    <td>{item.department?.name || "-"}</td>
                    <td>{item.staff?.fullName || "Chua chi dinh"}</td>
                    <td>{item.slot?.startTime || "-"} - {item.slot?.endTime || "-"}</td>
                    <td>
                      <div className="list-rows">
                        <StatusBadge value={item.status} />
                        {management.cancelCutoffAt ? (
                          <span className="muted text-sm">
                            Cutoff huy/doi: {toDateTimeText(management.cancelCutoffAt)}
                          </span>
                        ) : null}
                      </div>
                    </td>
                    <td>{item.reason || "-"}</td>
                    <td>
                      <div className="list-rows">
                        <div className="row auto-fit">
                          {canReschedule ? (
                            <Link className="btn" to={`/booking?${rescheduleQuery.toString()}`}>
                              Doi lich
                            </Link>
                          ) : null}
                          {canCancel ? (
                            <button
                              type="button"
                              className="btn"
                              disabled={loadingKey === `${item._id}:cancel`}
                              onClick={() => onCancel(item)}
                            >
                              {loadingKey === `${item._id}:cancel` ? "Dang huy..." : "Huy lich"}
                            </button>
                          ) : null}
                          {!canCancel && canConfirmNoShow ? (
                            <button
                              type="button"
                              className="btn"
                              disabled={loadingKey === `${item._id}:no-show`}
                              onClick={() => onConfirmNoShow(item)}
                            >
                              {loadingKey === `${item._id}:no-show` ? "Dang cap nhat..." : "Bao khong den"}
                            </button>
                          ) : null}
                        </div>

                        {!canCancel && canConfirmNoShow ? (
                          <span className="muted text-sm">
                            Da qua cutoff huy lich, ban chi co the bao khong den.
                          </span>
                        ) : null}

                        {!canCancel && !canConfirmNoShow && ["CONFIRMED", "PENDING"].includes(String(item.status || "").toUpperCase()) ? (
                          <span className="muted text-sm">
                            Lich nay khong con trong thoi gian cho phep huy hoac doi.
                          </span>
                        ) : null}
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
  );
}

export default function AppointmentsPage({ items, policy, onCancelAppointment, onConfirmNoShow }) {
  const [searchParams] = useSearchParams();
  const [loadingKey, setLoadingKey] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const { upcoming, completed } = useMemo(() => {
    const upcomingItems = [];
    const completedItems = [];

    (items || []).forEach((item) => {
      if (item.timelineGroup === "completed") {
        completedItems.push(item);
        return;
      }
      upcomingItems.push(item);
    });

    return {
      upcoming: sortByDate(upcomingItems, "asc"),
      completed: sortByDate(completedItems, "desc"),
    };
  }, [items]);

  async function handleCancel(item) {
    const confirmed = window.confirm(`Huy lich ${item.bookingCode || ""}? Slot se duoc mo lai neu huy thanh cong.`);
    if (!confirmed) return;

    setLoadingKey(`${item._id}:cancel`);
    setError("");
    setMessage("");

    try {
      await onCancelAppointment(item._id, { reason: "PATIENT_CANCELLED" });
      setMessage(`Da huy lich ${item.bookingCode || ""} va giai phong slot.`);
    } catch (err) {
      setError(err.message || "Khong the huy lich");
    } finally {
      setLoadingKey("");
    }
  }

  async function handleConfirmNoShow(item) {
    const confirmed = window.confirm(
      `Xac nhan khong den cho lich ${item.bookingCode || ""}? Hanh dong nay khong giai phong lai slot.`
    );
    if (!confirmed) return;

    setLoadingKey(`${item._id}:no-show`);
    setError("");
    setMessage("");

    try {
      await onConfirmNoShow(item._id);
      setMessage(`Da ghi nhan lich ${item.bookingCode || ""} la khong den.`);
    } catch (err) {
      setError(err.message || "Khong the cap nhat trang thai khong den");
    } finally {
      setLoadingKey("");
    }
  }

  return (
    <div className="stack-lg">
      <Card
        title="Lich kham"
        subtitle="Theo doi lich sap toi, huy lich dung han, doi lich sang slot moi hoac bao khong den khi da qua cutoff."
        actions={[<Link key="booking" className="btn primary" to="/booking">Dat lich moi</Link>]}
      >
        {searchParams.get("created") ? (
          <div className="success-box">
            Dat lich giu cho thanh cong. Ma lich cua ban la <strong>{searchParams.get("created")}</strong>.
          </div>
        ) : null}
        {searchParams.get("rescheduled") ? (
          <div className="success-box">
            Doi lich thanh cong cho ma hen <strong>{searchParams.get("rescheduled")}</strong>.
          </div>
        ) : null}
        {message ? <div className="success-box">{message}</div> : null}
        {error ? <div className="error-box">{error}</div> : null}

        <div className="grid stats-grid three-grid">
          <div className="stat-box">
            <div className="stat-label">Lich sap toi</div>
            <div className="stat-value">{upcoming.length}</div>
          </div>
          <div className="stat-box">
            <div className="stat-label">Da dong</div>
            <div className="stat-value">{completed.length}</div>
          </div>
          <div className="stat-box">
            <div className="stat-label">Cutoff huy lich</div>
            <div className="stat-value">{policy?.cancelCutoffHours ?? 24}h</div>
          </div>
        </div>
      </Card>

      <AppointmentTable
        title="Lich sap toi"
        subtitle="Ban co the huy hoac doi lich truoc cutoff. Sau cutoff, he thong chi cho phep bao khong den."
        items={upcoming}
        emptyText="Ban chua co lich kham sap toi."
        loadingKey={loadingKey}
        onCancel={handleCancel}
        onConfirmNoShow={handleConfirmNoShow}
      />

      <AppointmentTable
        title="Lich da dong"
        subtitle="Bao gom lich da kham, da huy va cac lich da bao khong den."
        items={completed}
        emptyText="Chua co lich nao trong lich su."
        loadingKey={loadingKey}
        onCancel={handleCancel}
        onConfirmNoShow={handleConfirmNoShow}
      />
    </div>
  );
}
