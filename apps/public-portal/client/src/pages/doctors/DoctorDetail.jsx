import React, { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import Card from "../../components/Card.jsx";
import { publicApi } from "../../api/publicApi.js";

export default function DoctorDetail() {
  const { id } = useParams();
  const [doc, setDoc] = useState(null);
  const [err, setErr] = useState("");

  useEffect(() => {
    (async () => {
      try {
        const res = await publicApi.getDoctor(id);
        setDoc(res.item || res);
      } catch (e) {
        setErr(e.message || "Lỗi tải bác sĩ");
      }
    })();
  }, [id]);

  if (err) return <Card title="Lỗi"><div style={{color:"#b00"}}>{err}</div></Card>;
  if (!doc) return <Card title="Đang tải..."><div className="muted">Vui lòng đợi</div></Card>;

  return (
    <Card
      title={doc.fullName}
      subtitle={doc.department?.name ? `Khoa: ${doc.department.name}` : ""}
      actions={[
        <Link key="a" className="btn" to="/doctors">← Danh sách bác sĩ</Link>,
        <Link key="b" className="btn primary" to={`/schedule?staffId=${doc._id}`}>Tra cứu lịch khám</Link>,
      ]}
    >
      <div className="muted">Chuyên khoa: {doc.specialties?.join(", ") || "—"}</div>
      <div className="muted" style={{marginTop: 8}}>SĐT: {doc.phone || "—"}</div>
      <div className="muted" style={{marginTop: 8}}>Trạng thái: {doc.isActive ? "Đang hoạt động" : "Tạm ngưng"}</div>
    </Card>
  );
}
