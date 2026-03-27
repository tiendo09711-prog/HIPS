import React from "react";
import { Link } from "react-router-dom";
import Card from "../components/Card.jsx";
import StatusBadge from "../components/StatusBadge.jsx";

export default function UsersPage({ users }) {
  return (
    <div className="stack-lg">
      <Card
        title="Quản lý người dùng"
        subtitle="Tab này chỉ thống kê lại các bệnh nhân đã có tài khoản từ Public Portal."
      >
        <div className="grid four-grid">
          <div className="stat-box">
            <div className="stat-label">Số lượng bệnh nhân</div>
            <div className="stat-value">{users.length}</div>
          </div>
        </div>
      </Card>

      <Card title="Danh sách bệnh nhân">
        {users.length ? (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Tài khoản</th>
                  <th>Tên bệnh nhân</th>
                  <th>Status</th>
                  <th>Đăng nhập cuối</th>
                  <th>Thời gian tạo</th>
                  <th>Chi tiết</th>
                </tr>
              </thead>
              <tbody>
                {users.map((item) => (
                  <tr key={item._id}>
                    <td>{item.account || item.email || "-"}</td>
                    <td>{item.patientName || "-"}</td>
                    <td>
                      <StatusBadge value={item.status} />
                    </td>
                    <td>{item.lastLoginAtText || "-"}</td>
                    <td>{item.createdAtText || "-"}</td>
                    <td>
                      <Link className="btn" to={`/users/${item.patientId || item._id}`}>
                        Chi tiết
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="muted">Chưa có bệnh nhân nào được liên kết với tài khoản Public Portal.</div>
        )}
      </Card>
    </div>
  );
}
