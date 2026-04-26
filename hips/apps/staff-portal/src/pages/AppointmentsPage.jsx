import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import Card from "../components/Card.jsx";
import CollapsibleRecord from "../components/CollapsibleRecord.jsx";
import PageHero from "../components/PageHero.jsx";
import Reveal from "../components/Reveal.jsx";
import StatusBadge from "../components/StatusBadge.jsx";
import { getStaffCapabilities } from "../utils/staffAccess.js";

const NO_SHOW_GRACE_MS = 15 * 60 * 1000;

function getAppointmentEndAt(item) {
  const date = item?.schedule?.date;
  const endTime = item?.slot?.endTime;
  if (!date || !endTime) return null;

  const parsed = new Date(`${date}T${endTime}:00`);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed;
}

function getMissingDiagnosisFields(record) {
  const missing = [];

  if (!String(record?.diagnosis?.code || "").trim()) {
    missing.push("Mã ICD");
  }
  if (!String(record?.diagnosis?.name || "").trim()) {
    missing.push("Tên chẩn đoán");
  }

  return missing;
}

function formatMissingDiagnosisFields(fields = []) {
  if (!fields.length) return "";
  if (fields.length === 1) return fields[0];
  return `${fields.slice(0, -1).join(", ")} và ${fields[fields.length - 1]}`;
}

function getIncompleteLabs(labs = []) {
  return (labs || []).filter((item) => !["FINAL", "VERIFIED", "CANCELLED"].includes(String(item?.status || "").toUpperCase()));
}

function formatIncompleteLabMessage(count) {
  if (!count) return "";
  return count === 1
    ? "Còn 1 phiếu xét nghiệm chưa hoàn tất."
    : `Còn ${count} phiếu xét nghiệm chưa hoàn tất.`;
}

export default function AppointmentsPage({ items, profile, contexts, onOpenContext, onUpdateStatus }) {
  const [loadingKey, setLoadingKey] = useState("");
  const [error, setError] = useState("");
  const [keyword, setKeyword] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const caps = getStaffCapabilities(profile);

  const stats = useMemo(
    () => ({
      total: items.length,
      pending: items.filter((item) => ["PENDING", "CONFIRMED"].includes(item.status)).length,
      checkedIn: items.filter((item) => item.status === "CHECKED_IN").length,
      done: items.filter((item) => item.status === "DONE").length,
    }),
    [items]
  );

  const filteredItems = useMemo(() => {
    const query = keyword.trim().toLowerCase();

    return items.filter((item) => {
      if (statusFilter !== "ALL" && item.status !== statusFilter) return false;
      if (!query) return true;

      return [
        item.patient?.fullName,
        item.patient?.phone,
        item.department?.name,
        item.reason,
        item.dateText,
        item.slot?.startTime,
        item.slot?.endTime,
      ]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(query));
    });
  }, [items, keyword, statusFilter]);

  async function changeStatus(id, status) {
    setLoadingKey(`${id}:${status}`);
    setError("");
    try {
      await onUpdateStatus(id, status);
    } catch (err) {
      setError(err.message || "Cập nhật trạng thái thất bại");
    } finally {
      setLoadingKey("");
    }
  }

  function canCheckIn(status) {
    return caps.canTakeIntake && ["PENDING", "CONFIRMED"].includes(status);
  }

  function canConfirm(status) {
    return caps.isNurse && ["PENDING"].includes(status);
  }

  function canCancel(status) {
    return caps.isNurse && ["PENDING", "CONFIRMED"].includes(status);
  }

  function canNoShow(item) {
    if (!caps.isNurse || !["PENDING", "CONFIRMED"].includes(item?.status)) return false;
    const endAt = getAppointmentEndAt(item);
    if (!endAt) return false;
    return Date.now() >= endAt.getTime() + NO_SHOW_GRACE_MS;
  }

  function canComplete(status) {
    return caps.canFinalizeVisit && ["CONFIRMED", "CHECKED_IN"].includes(status);
  }

  useEffect(() => {
    if (!caps.isDoctor || typeof onOpenContext !== "function") return;

    const targetIds = filteredItems
      .filter(
        (item) =>
          caps.canFinalizeVisit &&
          ["CONFIRMED", "CHECKED_IN"].includes(item.status) &&
          !contexts?.[item._id]
      )
      .map((item) => item._id);

    if (!targetIds.length) return;

    targetIds.forEach((id) => {
      onOpenContext(id).catch(() => null);
    });
  }, [caps.canFinalizeVisit, caps.isDoctor, contexts, filteredItems, onOpenContext]);

  return (
    <div className="stack-lg">
      <PageHero
        kicker={caps.isNurse ? "Tiếp đón" : "Khám bệnh"}
        title={caps.isNurse ? "Tiếp đón và theo dõi bệnh nhân" : "Khám và theo dõi bệnh nhân"}
        stats={[
          { label: "Tổng lịch hẹn", value: stats.total, note: "Tất cả lịch đã đồng bộ" },
          { label: "Chờ xử lý", value: stats.pending, note: "Lịch đang chờ xác nhận hoặc tiếp nhận" },
          { label: "Đang khám", value: stats.checkedIn, note: "Hồ sơ đã check-in và đang theo dõi" },
          { label: "Hoàn tất", value: stats.done, note: "Các lượt khám đã kết thúc quy trình" },
        ]}
        aside={
          filteredItems[0] ? (
            <div className="staff-highlight-card">
              <div className="staff-kicker-badge">Lịch ưu tiên</div>
              <h2 className="staff-highlight-title">{filteredItems[0].patient?.fullName || "-"}</h2>
              <div className="staff-highlight-copy">
                {filteredItems[0].dateText} | {filteredItems[0].slot?.startTime || "-"} - {filteredItems[0].slot?.endTime || "-"}
              </div>
              <div className="staff-highlight-copy">{filteredItems[0].reason || "Chưa có lý do khám"}</div>
              <StatusBadge value={filteredItems[0].status} />
            </div>
          ) : null
        }
      />

      <Reveal delay={80}>
        <Card title="Bộ lọc lịch hẹn" >
          {error ? <div className="error-box">{error}</div> : null}
          {!items?.length ? (
            <div className="staff-empty-state">Chưa có lịch hẹn.</div>
          ) : (
            <div className="grid two-grid">
              <div>
                <label>Tìm nhanh</label>
                <input
                  placeholder="Tên bệnh nhân, SĐT, khoa..."
                  value={keyword}
                  onChange={(e) => setKeyword(e.target.value)}
                />
              </div>
              <div>
                <label>Trạng thái</label>
                <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                  <option value="ALL">Tất cả</option>
                  <option value="PENDING">Chờ xử lý</option>
                  <option value="CONFIRMED">Đã xác nhận</option>
                  <option value="CHECKED_IN">Đã check-in</option>
                  <option value="DONE">Đã hoàn tất</option>
                  <option value="CANCELLED">Đã hủy</option>
                  <option value="NO_SHOW">Vắng mặt</option>
                </select>
              </div>
            </div>
          )}
        </Card>
      </Reveal>

      <Reveal delay={120}>
        <Card title="Danh sách lịch hẹn" >
          {!items?.length ? (
            <div className="staff-empty-state">Chưa có lịch hẹn.</div>
          ) : !filteredItems.length ? (
            <div className="staff-empty-state">Không có lịch hẹn phù hợp.</div>
          ) : (
            <div className="staff-list-grid">
              {filteredItems.map((item) => {
                const rowContext = contexts?.[item._id] || null;
                const missingDiagnosisFields = getMissingDiagnosisFields(rowContext?.medicalRecord);
                const incompleteLabs = getIncompleteLabs(rowContext?.labs);
                const isCheckingRecord = caps.isDoctor && canComplete(item.status) && !rowContext;
                const isBlockedByDiagnosis =
                  caps.isDoctor &&
                  canComplete(item.status) &&
                  !isCheckingRecord &&
                  missingDiagnosisFields.length > 0;
                const isBlockedByLabs =
                  caps.isDoctor &&
                  canComplete(item.status) &&
                  !isCheckingRecord &&
                  incompleteLabs.length > 0;

                return (
                  <CollapsibleRecord
                    key={item._id}
                    title={item.patient?.fullName || "-"}
                    subtitle={`${item.dateText || "-"} • ${item.slot?.startTime || "-"} - ${item.slot?.endTime || "-"} • ${item.department?.name || "-"}`}
                    meta={`${item.patient?.phone || "-"}${item.reason ? ` • ${item.reason}` : ""}`}
                    badges={
                      <>
                        <StatusBadge value={item.status} />
                        {isBlockedByLabs ? <span className="badge badge-warn">Chưa xong xét nghiệm</span> : null}
                        {isBlockedByDiagnosis ? <span className="badge badge-warn">Thiếu chẩn đoán</span> : null}
                      </>
                    }
                  >
                    <div className="staff-record-grid">
                      <div className="staff-detail-panel">
                        <h4 className="staff-detail-title">Thông tin bệnh nhân</h4>
                        <div className="staff-inline-meta">
                          <span>
                            <strong>Họ tên:</strong> {item.patient?.fullName || "-"}
                          </span>
                          <span>
                            <strong>Điện thoại:</strong> {item.patient?.phone || "-"}
                          </span>
                          <span>
                            <strong>Email:</strong> {item.patient?.email || "-"}
                          </span>
                        </div>
                      </div>

                      <div className="staff-detail-panel">
                        <h4 className="staff-detail-title">Chi tiết lịch hẹn</h4>
                        <div className="staff-inline-meta">
                          <span>
                            <strong>Ngày khám:</strong> {item.dateText || "-"}
                          </span>
                          <span>
                            <strong>Khung giờ:</strong> {item.slot?.startTime || "-"} - {item.slot?.endTime || "-"}
                          </span>
                          <span>
                            <strong>Khoa:</strong> {item.department?.name || "-"}
                          </span>
                          <span>
                            <strong>Lý do khám:</strong> {item.reason || "-"}
                          </span>
                        </div>
                      </div>
                    </div>

                    {rowContext?.medicalRecord ? (
                      <div className="staff-detail-panel">
                        <h4 className="staff-detail-title">Thông tin bệnh án hiện có</h4>
                        <div className="staff-inline-meta">
                          <span>
                            <strong>Mã ICD:</strong> {rowContext.medicalRecord.diagnosis?.code || "-"}
                          </span>
                          <span>
                            <strong>Chẩn đoán:</strong> {rowContext.medicalRecord.diagnosis?.name || "-"}
                          </span>
                          <span>
                            <strong>Cập nhật:</strong> {rowContext.medicalRecord.updatedAtText || "-"}
                          </span>
                        </div>
                      </div>
                    ) : null}

                    <div className="section-actions">
                      {caps.isNurse ? (
                        <button
                          className="btn"
                          disabled={!canConfirm(item.status) || loadingKey === `${item._id}:CONFIRMED`}
                          onClick={() => changeStatus(item._id, "CONFIRMED")}
                        >
                          Xác nhận
                        </button>
                      ) : null}
                      {caps.isNurse ? (
                        <button
                          className="btn"
                          disabled={!canCheckIn(item.status) || loadingKey === `${item._id}:CHECKED_IN`}
                          onClick={() => changeStatus(item._id, "CHECKED_IN")}
                        >
                          Check-in
                        </button>
                      ) : null}
                      {caps.isNurse ? (
                        <button
                          className="btn"
                          disabled={!canCancel(item.status) || loadingKey === `${item._id}:CANCELLED`}
                          onClick={() => changeStatus(item._id, "CANCELLED")}
                        >
                          Hủy lịch
                        </button>
                      ) : null}
                      {caps.isNurse ? (
                        <button
                          className="btn"
                          disabled={!canNoShow(item) || loadingKey === `${item._id}:NO_SHOW`}
                          onClick={() => changeStatus(item._id, "NO_SHOW")}
                        >
                          Vắng mặt
                        </button>
                      ) : null}
                      {caps.isDoctor ? (
                        <button
                          className="btn primary"
                          disabled={
                            !canComplete(item.status) ||
                            loadingKey === `${item._id}:DONE` ||
                            isCheckingRecord ||
                            isBlockedByDiagnosis ||
                            isBlockedByLabs
                          }
                          onClick={() => changeStatus(item._id, "DONE")}
                        >
                          Hoàn tất khám
                        </button>
                      ) : null}
                      <Link className="btn" to={`/records?appointmentId=${item._id}`}>
                        {caps.isNurse ? "Tiền khám" : "Bệnh án"}
                      </Link>
                      {caps.canManageLabs ? (
                        <Link className="btn" to={`/labs?appointmentId=${item._id}`}>
                          Xét nghiệm
                        </Link>
                      ) : null}
                      {caps.canAccessPrescriptions ? (
                        <Link className="btn" to={`/prescriptions?appointmentId=${item._id}`}>
                          Đơn thuốc
                        </Link>
                      ) : null}
                    </div>

                    {isCheckingRecord ? (
                      <div className="table-inline-note">Đang kiểm tra bệnh án trước khi hoàn tất khám.</div>
                    ) : null}
                    {isBlockedByDiagnosis ? (
                      <div className="table-inline-warning">
                        Thiếu {formatMissingDiagnosisFields(missingDiagnosisFields)} trong bệnh án.
                      </div>
                    ) : null}
                    {isBlockedByLabs ? (
                      <div className="table-inline-warning">
                        {formatIncompleteLabMessage(incompleteLabs.length)} Hoàn tất hoặc hủy các phiếu xét nghiệm này trước khi bấm Hoàn tất khám.
                      </div>
                    ) : null}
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

