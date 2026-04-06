import React, { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { adminApi } from "../api/adminApi.js";
import Card from "../components/Card.jsx";
import StatusBadge from "../components/StatusBadge.jsx";

function toDateText(input) {
  if (!input) return "-";
  const date = new Date(input);
  if (Number.isNaN(date.getTime())) return "-";
  return date.toLocaleString("vi-VN");
}

function toDateOnlyText(input) {
  if (!input) return "-";
  const date = new Date(`${input}T00:00:00`);
  if (Number.isNaN(date.getTime())) return input;
  return date.toLocaleDateString("vi-VN");
}

function toCurrencyText(amount) {
  return new Intl.NumberFormat("vi-VN", {
    style: "currency",
    currency: "VND",
    maximumFractionDigits: 0,
  }).format(Number(amount || 0));
}

function toSlotText(slot) {
  if (!slot?.startTime || !slot?.endTime) return "-";
  return `${slot.startTime} - ${slot.endTime}`;
}

function AppointmentTable({ items, emptyText }) {
  if (!items.length) {
    return <div className="muted">{emptyText}</div>;
  }

  return (
    <div className="table-wrap">
      <table className="table">
        <thead>
          <tr>
            <th>Ngày khám</th>
            <th>Khung giờ</th>
            <th>Khoa/phòng</th>
            <th>Bác sĩ</th>
            <th>Trạng thái</th>
            <th>Mã đặt lịch</th>
          </tr>
        </thead>
        <tbody>
          {items.map((item) => (
            <tr key={item._id}>
              <td>{toDateOnlyText(item.date)}</td>
              <td>{toSlotText(item.slot)}</td>
              <td>{item.department?.name || "-"}</td>
              <td>{item.staff?.fullName || "-"}</td>
              <td>
                <StatusBadge value={item.status} />
              </td>
              <td>{item.bookingCode || "-"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function UserDetailPage() {
  const { id } = useParams();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [detail, setDetail] = useState(null);

  useEffect(() => {
    let active = true;

    async function loadDetail() {
      setLoading(true);
      setError("");

      try {
        const response = await adminApi.getUserDetail(id);
        if (active) {
          setDetail(response.item || null);
        }
      } catch (err) {
        if (active) {
          setError(err.message || "Không tải được chi tiết bệnh nhân");
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    loadDetail();
    return () => {
      active = false;
    };
  }, [id]);

  const patient = detail?.patient || null;
  const stats = detail?.stats || {};

  return (
    <div className="stack-lg">
      <div className="row between">
        <div>
          <div className="brand-title">Chi tiết bệnh nhân</div>
          <div className="muted">Xem nhanh lịch khám và tổng thanh toán của bệnh nhân.</div>
        </div>
        <Link className="btn" to="/accounts/patients">
          Quay lại danh sách
        </Link>
      </div>

      {loading ? <div className="loading-box">Đang tải chi tiết bệnh nhân...</div> : null}
      {error ? <div className="error-box">{error}</div> : null}

      {!loading && !error && patient ? (
        <>
          <Card title={patient.patientName || "Bệnh nhân"} subtitle={patient.account || patient.email || "-"}>
            <div className="grid two-grid detail-grid">
              <div className="record-box">
                <div>
                  <strong>Tài khoản:</strong> {patient.account || patient.email || "-"}
                </div>
                <div>
                  <strong>Họ tên:</strong> {patient.patientName || "-"}
                </div>
                <div>
                  <strong>Status:</strong> <StatusBadge value={patient.status} />
                </div>
                <div>
                  <strong>Đăng nhập cuối:</strong> {toDateText(patient.lastLoginAt)}
                </div>
                <div>
                  <strong>Thời gian tạo:</strong> {toDateText(patient.createdAt)}
                </div>
              </div>

              <div className="record-box">
                <div>
                  <strong>Điện thoại:</strong> {patient.phone || "-"}
                </div>
                <div>
                  <strong>Email liên hệ:</strong> {patient.email || "-"}
                </div>
                <div>
                  <strong>Ngày sinh:</strong> {patient.dob ? toDateOnlyText(String(patient.dob).slice(0, 10)) : "-"}
                </div>
                <div>
                  <strong>Giới tính:</strong> {patient.gender || "-"}
                </div>
                <div>
                  <strong>Địa chỉ:</strong> {patient.address || "-"}
                </div>
              </div>
            </div>
          </Card>

          <div className="grid four-grid">
            <div className="stat-box">
              <div className="stat-label">Lịch khám đã khám</div>
              <div className="stat-value">{stats.completedAppointments || 0}</div>
            </div>
            <div className="stat-box">
              <div className="stat-label">Lịch khám sắp tới</div>
              <div className="stat-value">{stats.upcomingAppointments || 0}</div>
            </div>
            <div className="stat-box">
              <div className="stat-label">Số chỗ đã hẹn lịch</div>
              <div className="stat-value">{stats.totalBookedAppointments || 0}</div>
            </div>
            <div className="stat-box">
              <div className="stat-label">Tổng thanh toán</div>
              <div className="stat-value stat-value-sm">{toCurrencyText(stats.totalPaymentAmount || 0)}</div>
            </div>
          </div>

          <Card title="Lịch khám đã khám">
            <AppointmentTable
              items={detail?.completedAppointments || []}
              emptyText="Bệnh nhân chưa có lịch khám hoàn tất."
            />
          </Card>

          <Card title="Lịch khám sắp tới">
            <AppointmentTable
              items={detail?.upcomingAppointments || []}
              emptyText="Bệnh nhân chưa có lịch khám sắp tới."
            />
          </Card>
        </>
      ) : null}
    </div>
  );
}
