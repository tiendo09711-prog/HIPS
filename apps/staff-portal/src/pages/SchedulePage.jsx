import React from "react";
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

export default function SchedulePage({ items }) {
  const totalSlots = (items || []).reduce((sum, item) => sum + getSlotCount(item), 0);
  const totalBooked = (items || []).reduce((sum, item) => sum + getBookedCount(item), 0);
  const totalCapacity = (items || []).reduce((sum, item) => sum + getCapacityCount(item), 0);

  return (
    <div className="stack-lg">
      <PageHero
        kicker="Lịch làm việc"
        title="Theo dõi lịch trực và phân bổ khung giờ"
        description="Lịch làm việc được trình bày theo từng ngày để theo dõi nhanh năng lực tiếp nhận, mức độ đã đặt và trạng thái phân ca."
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
        <Card title="Danh sách lịch" subtitle="Mỗi lịch được thu gọn để dễ quét nhanh trên cả desktop và mobile">
          {!items?.length ? (
            <div className="staff-empty-state">Chưa có lịch làm việc.</div>
          ) : (
            <div className="staff-list-grid">
              {items.map((item) => (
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
                </CollapsibleRecord>
              ))}
            </div>
          )}
        </Card>
      </Reveal>
    </div>
  );
}
