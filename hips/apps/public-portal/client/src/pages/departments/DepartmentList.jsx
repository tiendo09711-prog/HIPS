import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Card from "../../components/Card.jsx";
import { publicApi } from "../../api/publicApi.js";

export default function DepartmentList() {
  const [items, setItems] = useState([]);
  const [err, setErr] = useState("");

  useEffect(() => {
    (async () => {
      try {
        const res = await publicApi.listDepartments();
        setItems(res.items || res);
      } catch (e) {
        setErr(e.message || "Lỗi tải khoa/phòng");
      }
    })();
  }, []);

  return (
    <div style={{ display: "grid", gap: 12 }}>
      <Card title="Danh sách khoa điều trị" subtitle={`Tổng: ${items.length} khoa`} />
      {err ? <Card title="Lỗi"><div style={{ color: "#b00" }}>{err}</div></Card> : null}
      <div className="grid">
        {items.map((d) => (
          <Card key={d._id} title={d.name} subtitle={d.location || ""} actions={[
            <Link key="a" className="btn" to={`/departments/${d._id}`}>Chi tiết</Link>,
            <Link key="b" className="btn" to={`/doctors?departmentId=${d._id}`}>Bác sĩ trong khoa</Link>,
          ]}>
            <div className="muted" style={{ fontSize: 13 }}>{d.description || "—"}</div>
            <div className="muted" style={{ fontSize: 13, marginTop: 8 }}>Điện thoại: {d.phone || "—"}</div>
          </Card>
        ))}
      </div>
    </div>
  );
}
