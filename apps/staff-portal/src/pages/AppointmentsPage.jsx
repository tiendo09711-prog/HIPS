import React, { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import Card from "../components/Card.jsx";
import StatusBadge from "../components/StatusBadge.jsx";
import { getStaffCapabilities } from "../utils/staffAccess.js";

export default function AppointmentsPage({ items, profile, onUpdateStatus }) {
  const [loadingKey, setLoadingKey] = useState("");
  const [error, setError] = useState("");
  const [keyword, setKeyword] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const caps = getStaffCapabilities(profile);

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
      setError(err.message || "Cap nhat trang thai that bai");
    } finally {
      setLoadingKey("");
    }
  }

  function canCheckIn(status) {
    return caps.canTakeIntake && ["PENDING", "CONFIRMED"].includes(status);
  }

  function canConfirm(status) {
    return caps.isNurse && ["PENDING"].includes(status);
  }

  function canCancel(status) {
    return caps.isNurse && ["PENDING", "CONFIRMED"].includes(status);
  }

  function canComplete(status) {
    return caps.canFinalizeVisit && ["CONFIRMED", "CHECKED_IN"].includes(status);
  }

  return (
    <div className="stack-lg">
      <Card
        title={caps.isNurse ? "Tiep don va theo doi benh nhan" : "Kham va theo doi benh nhan"}
        subtitle={
          caps.isNurse
            ? "Dieu duong tiep don xem danh sach benh nhan trong khoa, thuc hien check-in va mo nhanh phieu tien kham."
            : "Bac si xem ca da phan cong, loc nhanh theo trang thai va chuyen thang sang benh an, xet nghiem hoac don thuoc."
        }
      >
        <div className="grid stats-grid four-grid">
          <div className="stat-box">
            <div className="stat-label">Tong lich hen</div>
            <div className="stat-value">{stats.total}</div>
          </div>
          <div className="stat-box">
            <div className="stat-label">Cho xu ly</div>
            <div className="stat-value">{stats.pending}</div>
          </div>
          <div className="stat-box">
            <div className="stat-label">Dang kham</div>
            <div className="stat-value">{stats.checkedIn}</div>
          </div>
          <div className="stat-box">
            <div className="stat-label">Da hoan tat</div>
            <div className="stat-value">{stats.done}</div>
          </div>
        </div>
      </Card>

      <Card title="Danh sach lich hen">
        {error ? <div className="error-box">{error}</div> : null}
        {!items?.length ? (
          <div className="muted">Chua co lich hen nao.</div>
        ) : (
          <>
            <div className="grid two-grid section-space">
              <div>
                <label>Tim nhanh</label>
                <input
                  placeholder="Ten benh nhan, SDT, khoa, ly do kham..."
                  value={keyword}
                  onChange={(e) => setKeyword(e.target.value)}
                />
              </div>
              <div>
                <label>Trang thai</label>
                <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                  <option value="ALL">Tat ca</option>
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
              <div className="muted">Khong co lich hen phu hop bo loc hien tai.</div>
            ) : (
              <div className="table-wrap">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Benh nhan</th>
                      <th>Lien he</th>
                      <th>Ngay</th>
                      <th>Khung gio</th>
                      <th>Khoa</th>
                      <th>Trang thai</th>
                      <th>Ly do</th>
                      <th>Thao tac</th>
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
                            {caps.isNurse ? (
                              <button
                                className="btn"
                                disabled={!canConfirm(item.status) || loadingKey === `${item._id}:CONFIRMED`}
                                onClick={() => changeStatus(item._id, "CONFIRMED")}
                              >
                                Xac nhan
                              </button>
                            ) : null}
                            {caps.isNurse ? (
                              <button
                                className="btn"
                                disabled={!canCheckIn(item.status) || loadingKey === `${item._id}:CHECKED_IN`}
                                onClick={() => changeStatus(item._id, "CHECKED_IN")}
                              >
                                Check-in
                              </button>
                            ) : null}
                            {caps.isNurse ? (
                              <button
                                className="btn"
                                disabled={!canCancel(item.status) || loadingKey === `${item._id}:CANCELLED`}
                                onClick={() => changeStatus(item._id, "CANCELLED")}
                              >
                                Huy lich
                              </button>
                            ) : null}
                            {caps.isDoctor ? (
                              <button
                                className="btn primary"
                                disabled={!canComplete(item.status) || loadingKey === `${item._id}:DONE`}
                                onClick={() => changeStatus(item._id, "DONE")}
                              >
                                Hoan tat kham
                              </button>
                            ) : null}
                            <Link className="btn" to={`/records?appointmentId=${item._id}`}>
                              {caps.isNurse ? "Tien kham" : "Benh an"}
                            </Link>
                            {caps.canManageLabs ? (
                              <Link className="btn" to={`/labs?appointmentId=${item._id}`}>Xet nghiem</Link>
                            ) : null}
                            {caps.canAccessPrescriptions ? (
                              <Link className="btn" to={`/prescriptions?appointmentId=${item._id}`}>Don thuoc</Link>
                            ) : null}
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
