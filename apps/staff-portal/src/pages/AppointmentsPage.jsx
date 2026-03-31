import React, { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import Card from "../components/Card.jsx";
import StatusBadge from "../components/StatusBadge.jsx";

export default function AppointmentsPage({ items, onUpdateStatus }) {
  const [loadingKey, setLoadingKey] = useState("");
  const [error, setError] = useState("");
  const [keyword, setKeyword] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");

  const stats = useMemo(
    () => ({
      total: items.length,
      pending: items.filter((item) => ["PENDING", "CONFIRMED"].includes(item.status)).length,
      checkedIn: items.filter((item) => item.status === "CHECKED_IN").length,
      done: items.filter((item) => item.status === "DONE").length,
    }),
    [items]
  );

  const filteredItems = useMemo(() => {
    const query = keyword.trim().toLowerCase();

    return items.filter((item) => {
      if (statusFilter !== "ALL" && item.status !== statusFilter) return false;
      if (!query) return true;

      return [
        item.patient?.fullName,
        item.patient?.phone,
        item.department?.name,
        item.reason,
        item.dateText,
        item.slot?.startTime,
        item.slot?.endTime,
      ]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(query));
    });
  }, [items, keyword, statusFilter]);

  async function changeStatus(id, status) {
    setLoadingKey(`${id}:${status}`);
    setError("");
    try {
      await onUpdateStatus(id, status);
    } catch (err) {
      setError(err.message || "Cập nhật trạng thái thất bại");
    } finally {
      setLoadingKey("");
    }
  }

  function canCheckIn(status) {
    return ["PENDING", "CONFIRMED"].includes(status);
  }

  function canComplete(status) {
    return ["CONFIRMED", "CHECKED_IN"].includes(status);
  }

  return (
    <div className="stack-lg">
      <Card
        title="Khám và theo dõi bệnh nhân"
        subtitle="Bác sĩ xem ca đã phân công, lọc nhanh theo trạng thái và chuyển thẳng sang bệnh án, xét nghiệm hoặc đơn thuốc"
      >
        <div className="grid stats-grid four-grid">
          <div className="stat-box">
            <div className="stat-label">Tổng lịch hẹn</div>
            <div className="stat-value">{stats.total}</div>
          </div>
          <div className="stat-box">
            <div className="stat-label">Chờ xử lý</div>
            <div className="stat-value">{stats.pending}</div>
          </div>
          <div className="stat-box">
            <div className="stat-label">Đang khám</div>
            <div className="stat-value">{stats.checkedIn}</div>
          </div>
          <div className="stat-box">
            <div className="stat-label">Đã hoàn tất</div>
            <div className="stat-value">{stats.done}</div>
          </div>
        </div>
      </Card>

      <Card title="Danh sách lịch hẹn">
        {error ? <div className="error-box">{error}</div> : null}
        {!items?.length ? (
          <div className="muted">Chưa có lịch hẹn nào.</div>
        ) : (
          <>
            <div className="grid two-grid section-space">
              <div>
                <label>Tìm nhanh</label>
                <input
                  placeholder="Tên bệnh nhân, SĐT, khoa, lý do khám..."
                  value={keyword}
                  onChange={(e) => setKeyword(e.target.value)}
                />
              </div>
              <div>
                <label>Trạng thái</label>
                <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                  <option value="ALL">Tất cả</option>
                  <option value="PENDING">PENDING</option>
                  <option value="CONFIRMED">CONFIRMED</option>
                  <option value="CHECKED_IN">CHECKED_IN</option>
                  <option value="DONE">DONE</option>
                  <option value="CANCELLED">CANCELLED</option>
                  <option value="NO_SHOW">NO_SHOW</option>
                </select>
              </div>
            </div>

            {!filteredItems.length ? (
              <div className="muted">Không có lịch hẹn phù hợp bộ lọc hiện tại.</div>
            ) : (
              <div className="table-wrap">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Bệnh nhân</th>
                      <th>Liên hệ</th>
                      <th>Ngày</th>
                      <th>Khung giờ</th>
                      <th>Khoa</th>
                      <th>Trạng thái</th>
                      <th>Lý do</th>
                      <th>Thao tác</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredItems.map((item) => (
                      <tr key={item._id}>
                        <td>{item.patient?.fullName || "-"}</td>
                        <td>
                          <div className="list-rows">
                            <span>{item.patient?.phone || "-"}</span>
                            <span className="muted">{item.patient?.email || "-"}</span>
                          </div>
                        </td>
                        <td>{item.dateText}</td>
                        <td>{item.slot?.startTime || "-"} - {item.slot?.endTime || "-"}</td>
                        <td>{item.department?.name || "-"}</td>
                        <td><StatusBadge value={item.status} /></td>
                        <td>{item.reason || "-"}</td>
                        <td>
                          <div className="row auto-fit compact-actions">
                            <button
                              className="btn"
                              disabled={!canCheckIn(item.status) || loadingKey === `${item._id}:CHECKED_IN`}
                              onClick={() => changeStatus(item._id, "CHECKED_IN")}
                            >
                              Check-in
                            </button>
                            <button
                              className="btn primary"
                              disabled={!canComplete(item.status) || loadingKey === `${item._id}:DONE`}
                              onClick={() => changeStatus(item._id, "DONE")}
                            >
                              Hoàn tất khám
                            </button>
                            <Link className="btn" to={`/records?appointmentId=${item._id}`}>Bệnh án</Link>
                            <Link className="btn" to={`/labs?appointmentId=${item._id}`}>Xét nghiệm</Link>
                            <Link className="btn" to={`/prescriptions?appointmentId=${item._id}`}>Đơn thuốc</Link>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
      </Card>
    </div>
  );
}
