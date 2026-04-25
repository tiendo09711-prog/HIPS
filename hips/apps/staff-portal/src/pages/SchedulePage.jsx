import React, { useMemo } from "react";
import { Link } from "react-router-dom";
import Card from "../components/Card.jsx";
import CollapsibleRecord from "../components/CollapsibleRecord.jsx";
import PageHero from "../components/PageHero.jsx";
import Reveal from "../components/Reveal.jsx";
import StatusBadge from "../components/StatusBadge.jsx";

function getSlotCount(item) {
  return Array.isArray(item?.slots) ? item.slots.length : 0;
}

function getBookedCount(item) {
  return (item?.slots || []).reduce((sum, slot) => sum + Number(slot?.bookedCount || 0), 0);
}

function getCapacityCount(item) {
  return (item?.slots || []).reduce((sum, slot) => sum + Number(slot?.capacity || 0), 0);
}

function getScheduleAppointments(scheduleId, appointments = []) {
  return appointments
    .filter((item) => String(item?.schedule?._id || item?.scheduleId || "") === String(scheduleId || ""))
    .sort((left, right) => {
      const timeCompare = String(left?.slot?.startTime || "").localeCompare(String(right?.slot?.startTime || ""));
      if (timeCompare !== 0) return timeCompare;

      const leftCreatedAt = new Date(left?.createdAt || 0).getTime();
      const rightCreatedAt = new Date(right?.createdAt || 0).getTime();
      return rightCreatedAt - leftCreatedAt;
    });
}

export default function SchedulePage({ items, appointments = [] }) {
  const totalSlots = (items || []).reduce((sum, item) => sum + getSlotCount(item), 0);
  const totalBooked = (items || []).reduce((sum, item) => sum + getBookedCount(item), 0);
  const totalCapacity = (items || []).reduce((sum, item) => sum + getCapacityCount(item), 0);

  const appointmentsByScheduleId = useMemo(() => {
    return (items || []).reduce((acc, item) => {
      acc[String(item?._id || "")] = getScheduleAppointments(item?._id, appointments);
      return acc;
    }, {});
  }, [appointments, items]);

  return (
    <div className="stack-lg">
      <PageHero
        kicker="Lịch làm việc"
        title="Theo dõi lịch trực và phân bổ khung giờ"
        stats={[
          { label: "Ngày đã phân", value: items?.length || 0, note: "Lịch làm việc hiện có" },
          { label: "Khung giờ", value: totalSlots, note: "Tổng số khung giờ đã mở" },
          { label: "Đã đặt", value: totalBooked, note: "Tổng lượt đã giữ chỗ" },
          { label: "Công suất", value: totalCapacity, note: "Sức chứa toàn bộ lịch làm việc" },
        ]}
        aside={
          items?.[0] ? (
            <div className="staff-highlight-card">
              <div className="staff-kicker-badge">Lịch gần nhất</div>
              <h2 className="staff-highlight-title">{items[0].date || "-"}</h2>
              <div className="staff-highlight-copy">{items[0].department?.name || items[0].departmentId?.name || "-"}</div>
              <StatusBadge value={items[0].status} />
            </div>
          ) : null
        }
      />

      <Reveal delay={80}>
        <Card title="Danh sách lịch">
          {!items?.length ? (
            <div className="staff-empty-state">Chưa có lịch làm việc.</div>
          ) : (
            <div className="staff-list-grid">
              {items.map((item) => {
                const scheduleAppointments = appointmentsByScheduleId[String(item._id)] || [];

                return (
                  <CollapsibleRecord
                    key={item._id}
                    title={item.date || "-"}
                    subtitle={item.department?.name || item.departmentId?.name || "Chưa gán khoa"}
                    meta={`${getSlotCount(item)} khung giờ • ${getBookedCount(item)}/${getCapacityCount(item)} lượt đã đặt`}
                    badges={<StatusBadge value={item.status} />}
                  >
                    <div className="staff-record-grid">
                      <div className="staff-detail-panel">
                        <h4 className="staff-detail-title">Thông tin ca trực</h4>
                        <div className="staff-inline-meta">
                          <span>
                            <strong>Ngày:</strong> {item.date || "-"}
                          </span>
                          <span>
                            <strong>Khoa:</strong> {item.department?.name || item.departmentId?.name || "-"}
                          </span>
                          <span>
                            <strong>Trạng thái:</strong> <StatusBadge value={item.status} />
                          </span>
                        </div>
                      </div>

                      <div className="staff-detail-panel">
                        <h4 className="staff-detail-title">Khung giờ</h4>
                        <div className="stack-sm">
                          {(item.slots || []).length ? (
                            item.slots.map((slot, index) => (
                              <div className="staff-inline-meta" key={`${item._id}-slot-${index}`}>
                                <span>
                                  <strong>Khung:</strong> {slot.startTime || "-"} - {slot.endTime || "-"}
                                </span>
                                <span>
                                  <strong>Đã đặt:</strong> {slot.bookedCount || 0}/{slot.capacity || 0}
                                </span>
                              </div>
                            ))
                          ) : (
                            <div className="muted">Chưa có dữ liệu khung giờ.</div>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="staff-detail-panel">
                      <div className="row between">
                        <h4 className="staff-detail-title">Bệnh nhân đã đặt trong lịch</h4>
                        {scheduleAppointments.length ? (
                          <Link className="btn" to="/appointments">
                            Mở tiếp đón
                          </Link>
                        ) : null}
                      </div>

                      {scheduleAppointments.length ? (
                        <div className="table-wrap top-gap">
                          <table className="table">
                            <thead>
                              <tr>
                                <th>Bệnh nhân</th>
                                <th>SĐT</th>
                                <th>Khung giờ</th>
                                <th>Triệu chứng / lý do khám</th>
                                <th>Trạng thái</th>
                              </tr>
                            </thead>
                            <tbody>
                              {scheduleAppointments.map((appointment) => (
                                <tr key={appointment._id}>
                                  <td>{appointment.patient?.fullName || appointment.patientName || "-"}</td>
                                  <td>{appointment.patient?.phone || "-"}</td>
                                  <td>
                                    {appointment.slot?.startTime || "-"} - {appointment.slot?.endTime || "-"}
                                  </td>
                                  <td>{appointment.reason || "Chưa ghi triệu chứng / lý do khám"}</td>
                                  <td>
                                    <StatusBadge value={appointment.status} />
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      ) : (
                        <div className="muted top-gap">Chưa có bệnh nhân nào đặt lịch trong ngày làm việc này.</div>
                      )}
                    </div>
                  </CollapsibleRecord>
                );
              })}
            </div>
          )}
        </Card>
      </Reveal>
    </div>
  );
}
