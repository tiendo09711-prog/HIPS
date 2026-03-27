import React, { useMemo } from "react";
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

function AppointmentTable({ title, subtitle, items, emptyText }) {
  return (
    <Card title={title} subtitle={subtitle}>
      {!items.length ? (
        <div className="muted">{emptyText}</div>
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Ngày khám</th>
                <th>Khoa/Phòng</th>
                <th>Bác sĩ</th>
                <th>Khung giờ</th>
                <th>Trạng thái</th>
                <th>Lý do</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item._id}>
                  <td>{item.dateText || item.createdAtText || "-"}</td>
                  <td>{item.department?.name || "-"}</td>
                  <td>{item.staff?.fullName || "Chưa chỉ định"}</td>
                  <td>{item.slot?.startTime || "-"} - {item.slot?.endTime || "-"}</td>
                  <td><StatusBadge value={item.status} /></td>
                  <td>{item.reason || "-"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}

export default function AppointmentsPage({ items }) {
  const [searchParams] = useSearchParams();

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

  return (
    <div className="stack-lg">
      <Card
        title="Lịch khám"
        subtitle="Theo dõi các lịch sắp tới và các lịch đã khám của chính bạn trong một nơi riêng tư."
        actions={[<Link key="booking" className="btn primary" to="/booking">Đặt lịch mới</Link>]}
      >
        {searchParams.get("created") ? (
          <div className="success-box">
            Đặt lịch giữ chỗ thành công. Mã lịch của bạn là <strong>{searchParams.get("created")}</strong>.
          </div>
        ) : null}

        <div className="grid two-grid">
          <div className="stat-box">
            <div className="stat-label">Lịch sắp tới</div>
            <div className="stat-value">{upcoming.length}</div>
          </div>
          <div className="stat-box">
            <div className="stat-label">Đã khám</div>
            <div className="stat-value">{completed.length}</div>
          </div>
        </div>
      </Card>

      <AppointmentTable
        title="Lịch sắp tới"
        subtitle="Các lịch hẹn còn hiệu lực hoặc đang chờ ngày khám."
        items={upcoming}
        emptyText="Bạn chưa có lịch khám sắp tới."
      />

      <AppointmentTable
        title="Đã khám"
        subtitle="Các lịch đã hoàn thành hoặc đã qua ngày khám."
        items={completed}
        emptyText="Chưa có lịch nào được ghi nhận là đã khám."
      />
    </div>
  );
}
