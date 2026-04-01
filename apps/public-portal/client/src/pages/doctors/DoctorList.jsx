import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import Card from "../../components/Card.jsx";
import { getDepartments, getDoctors } from "../../api/publicApi.js";

export default function DoctorListPage() {
  const [searchParams, setSearchParams] = useSearchParams();

  const [departmentId, setDepartmentId] = useState(searchParams.get("departmentId") || "");
  const [q, setQ] = useState(searchParams.get("q") || "");

  const [items, setItems] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [error, setError] = useState("");

  async function fetchData(params = {}) {
    try {
      setError("");

      const [doctorData, departmentData] = await Promise.all([
        getDoctors(params),
        getDepartments(),
      ]);

      setItems(doctorData.items || []);
      setDepartments(departmentData.items || []);
    } catch (err) {
      setError(err.message || "Không thể tải danh sách bác sĩ");
    }
  }

  useEffect(() => {
    fetchData({
      departmentId: searchParams.get("departmentId") || "",
      q: searchParams.get("q") || "",
    });
  }, [searchParams]);

  function handleApply() {
    const next = new URLSearchParams();

    if (departmentId) next.set("departmentId", departmentId);
    if (q) next.set("q", q);

    setSearchParams(next);
  }

  return (
    <div style={{ display: "grid", gap: 12 }}>
      <Card title="Danh sách bác sĩ" subtitle={`Tổng: ${items.length}`}>
        <div className="form">
          <div className="row">
            <div>
              <label>Khoa</label>
              <select
                value={departmentId}
                onChange={(e) => setDepartmentId(e.target.value)}
              >
                <option value="">-- Tất cả --</option>
                {departments.map((item) => (
                  <option key={item._id} value={item._id}>
                    {item.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label>Tên bác sĩ</label>
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Nhập tên bác sĩ"
              />
            </div>

            <div style={{ alignSelf: "end" }}>
              <button className="btn primary" onClick={handleApply}>
                Lọc
              </button>
            </div>
          </div>
        </div>
      </Card>

      {error ? (
        <Card title="Lỗi">
          <div style={{ color: "#b00" }}>{error}</div>
        </Card>
      ) : null}

      <div className="grid">
        {items.map((doc) => (
          <Card
            key={doc._id}
            title={doc.fullName}
            subtitle={doc.department?.name || ""}
            actions={[
              <Link key="detail" className="btn" to={`/doctors/${doc._id}`}>
                Chi tiết
              </Link>,
            ]}
          >
            <div className="muted">
              {doc.specialties?.join(", ") || "Chưa có chuyên khoa"}
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
