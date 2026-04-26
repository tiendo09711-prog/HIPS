import React, { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { buildPatientLoginUrl } from "../../auth/navigation.js";
import Card from "../../components/Card.jsx";
import { publicApi } from "../../api/publicApi.js";

export default function DepartmentDetail() {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [err, setErr] = useState("");

  useEffect(() => {
    (async () => {
      try {
        const res = await publicApi.getDepartment(id);
        setData(res);
      } catch (e) {
        setErr(e.message || "Lỗi tải chi tiết khoa");
      }
    })();
  }, [id]);

  if (err) return <Card title="Lỗi"><div style={{ color: "#b00" }}>{err}</div></Card>;
  if (!data) return <Card title="Đang tải..."><div className="muted">Vui lòng đợi</div></Card>;

  const dept = data.department || data.item || data;

  return (
    <div style={{ display: "grid", gap: 12 }}>
      <Card
        title={dept.name}
        subtitle={dept.location || ""}
        actions={[
          <Link key="a" className="btn" to="/departments">← Danh sách khoa</Link>,
          <Link
            key="b"
            className="btn primary"
            to={buildPatientLoginUrl(`/booking?departmentId=${dept._id}`)}
          >
            Đăng nhập để đặt lịch
          </Link>,
        ]}
      >
        <div className="muted">{dept.description || "—"}</div>
        <div className="muted" style={{ marginTop: 8 }}>Điện thoại: {dept.phone || "—"}</div>
      </Card>

      <Card title="Bác sĩ trong khoa" subtitle={`Tổng: ${(data.doctors || []).length}`}>
        <div style={{ display: "grid", gap: 8 }}>
          {(data.doctors || []).map((doc) => (
            <Link key={doc._id} className="btn" to={`/doctors/${doc._id}`} style={{ textAlign: "left" }}>
              <div style={{ fontWeight: 700 }}>{doc.fullName}</div>
              <div className="muted" style={{ fontSize: 12 }}>{doc.specialties?.join(", ") || "—"}</div>
            </Link>
          ))}
          {(!data.doctors || data.doctors.length === 0) ? <div className="muted">Chưa có bác sĩ.</div> : null}
        </div>
      </Card>
    </div>
  );
}
