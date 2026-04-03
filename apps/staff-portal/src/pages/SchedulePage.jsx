import React from "react";
import Card from "../components/Card.jsx";
import PageHero from "../components/PageHero.jsx";
import Reveal from "../components/Reveal.jsx";
import StatusBadge from "../components/StatusBadge.jsx";

export default function SchedulePage({ items }) {
  return (
    <div className="stack-lg">
      <PageHero title="Lịch làm việc" />

      <Reveal delay={80}>
        <Card title="Danh sách lịch">
          {!items?.length ? (
            <div className="staff-empty-state">Chưa có lịch làm việc.</div>
          ) : (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Ngày</th>
                    <th>Khoa</th>
                    <th>Khung giờ</th>
                    <th>Trạng thái</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((item) => (
                    <tr key={item._id}>
                      <td>{item.date || "-"}</td>
                      <td>{item.department?.name || item.departmentId?.name || "-"}</td>
                      <td>{item.slotsSummary || "-"}</td>
                      <td><StatusBadge value={item.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </Reveal>
    </div>
  );
}
