import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Card from "../components/Card.jsx";
import { publicApi } from "../api/publicApi.js";

export default function Home() {
  const [news, setNews] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [err, setErr] = useState("");

  useEffect(() => {
    (async () => {
      try {
        const n = await publicApi.listNews({ page: 1, limit: 6 });
        const d = await publicApi.listDepartments();
        setNews(n.items || []);
        setDepartments(d.items || d);
      } catch (e) {
        setErr(e.message || "Lỗi tải dữ liệu");
      }
    })();
  }, []);

  return (
    <div style={{display:"grid", gap: 12}}>
      <Card
        title="Cổng thông tin điện tử bệnh viện"
        subtitle="Người dùng chưa đăng nhập vẫn xem thông tin và đăng ký khám online"
        actions={[
          <Link key="a" className="btn primary" to="/appointment">Đăng ký khám online</Link>,
          <Link key="b" className="btn" to="/schedule">Tra cứu lịch khám</Link>,
        ]}
      >
        <div className="muted">
          Demo theo HIPS: Tin tức • Khoa/Phòng • Bác sĩ • Lịch khám • Đặt lịch (Appointment)
        </div>
      </Card>

      {err ? <Card title="Thông báo"><div style={{color:"#b00"}}>{err}</div></Card> : null}

      <div className="grid">
        <Card title="Tin mới" subtitle="Danh sách tin đã publish">
          <div style={{display:"grid", gap: 8}}>
            {news.map(p => (
              <Link key={p._id} to={`/news/${p.slug}`} className="btn" style={{textAlign:"left"}}>
                <div style={{fontWeight:700}}>{p.title}</div>
                <div className="muted" style={{fontSize:12}}>{p.publishedAt ? new Date(p.publishedAt).toLocaleString() : ""}</div>
              </Link>
            ))}
            <Link className="btn" to="/news">Xem tất cả</Link>
          </div>
        </Card>

        <Card title="Khoa/Phòng" subtitle="Danh sách khoa đang hoạt động">
          <div style={{display:"grid", gap: 8}}>
            {departments.slice(0, 6).map(d => (
              <Link key={d._id} to={`/departments/${d._id}`} className="btn" style={{textAlign:"left"}}>
                <div style={{fontWeight:700}}>{d.name}</div>
                <div className="muted" style={{fontSize:12}}>{d.location || ""}</div>
              </Link>
            ))}
            <Link className="btn" to="/departments">Xem tất cả</Link>
          </div>
        </Card>

        <Card title="Hướng dẫn nhanh" subtitle="Luồng đặt lịch">
          <ol className="muted" style={{margin:0, paddingLeft: 18}}>
            <li>Vào trang Lịch khám → chọn ngày/khoa/bác sĩ</li>
            <li>Chọn slot còn chỗ → bấm Đặt lịch</li>
            <li>Điền thông tin và gửi → nhận mã booking</li>
          </ol>
        </Card>
      </div>
    </div>
  );
}
