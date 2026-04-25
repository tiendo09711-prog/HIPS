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
    missing.push("MÃ£ ICD");
  }
  if (!String(record?.diagnosis?.name || "").trim()) {
    missing.push("TÃªn cháº©n Ä‘oÃ¡n");
  }

  return missing;
}

function formatMissingDiagnosisFields(fields = []) {
  if (!fields.length) return "";
  if (fields.length === 1) return fields[0];
  return `${fields.slice(0, -1).join(", ")} vÃ  ${fields[fields.length - 1]}`;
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
      setError(err.message || "Cáº­p nháº­t tráº¡ng thÃ¡i tháº¥t báº¡i");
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
        kicker={caps.isNurse ? "Tiáº¿p Ä‘Ã³n" : "KhÃ¡m bá»‡nh"}
        title={caps.isNurse ? "Tiáº¿p Ä‘Ã³n vÃ  theo dÃµi bá»‡nh nhÃ¢n" : "KhÃ¡m vÃ  theo dÃµi bá»‡nh nhÃ¢n"}
        stats={[
          { label: "Tá»•ng lá»‹ch háº¹n", value: stats.total, note: "Táº¥t cáº£ lá»‹ch Ä‘Ã£ Ä‘á»“ng bá»™" },
          { label: "Chá» xá»­ lÃ½", value: stats.pending, note: "Lá»‹ch Ä‘ang chá» xÃ¡c nháº­n hoáº·c tiáº¿p nháº­n" },
          { label: "Äang khÃ¡m", value: stats.checkedIn, note: "Há»“ sÆ¡ Ä‘Ã£ check-in vÃ  Ä‘ang theo dÃµi" },
          { label: "HoÃ n táº¥t", value: stats.done, note: "CÃ¡c lÆ°á»£t khÃ¡m Ä‘Ã£ káº¿t thÃºc quy trÃ¬nh" },
        ]}
        aside={
          filteredItems[0] ? (
            <div className="staff-highlight-card">
              <div className="staff-kicker-badge">Lá»‹ch Æ°u tiÃªn</div>
              <h2 className="staff-highlight-title">{filteredItems[0].patient?.fullName || "-"}</h2>
              <div className="staff-highlight-copy">
                {filteredItems[0].dateText} | {filteredItems[0].slot?.startTime || "-"} - {filteredItems[0].slot?.endTime || "-"}
              </div>
              <div className="staff-highlight-copy">{filteredItems[0].reason || "ChÆ°a cÃ³ lÃ½ do khÃ¡m"}</div>
              <StatusBadge value={filteredItems[0].status} />
            </div>
          ) : null
        }
      />

      <Reveal delay={80}>
        <Card title="Bá»™ lá»c lá»‹ch háº¹n" >
          {error ? <div className="error-box">{error}</div> : null}
          {!items?.length ? (
            <div className="staff-empty-state">ChÆ°a cÃ³ lá»‹ch háº¹n.</div>
          ) : (
            <div className="grid two-grid">
              <div>
                <label>TÃ¬m nhanh</label>
                <input
                  placeholder="TÃªn bá»‡nh nhÃ¢n, SÄT, khoa..."
                  value={keyword}
                  onChange={(e) => setKeyword(e.target.value)}
                />
              </div>
              <div>
                <label>Tráº¡ng thÃ¡i</label>
                <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                  <option value="ALL">Táº¥t cáº£</option>
                  <option value="PENDING">Chá» xá»­ lÃ½</option>
                  <option value="CONFIRMED">ÄÃ£ xÃ¡c nháº­n</option>
                  <option value="CHECKED_IN">ÄÃ£ check-in</option>
                  <option value="DONE">ÄÃ£ hoÃ n táº¥t</option>
                  <option value="CANCELLED">ÄÃ£ há»§y</option>
                  <option value="NO_SHOW">Váº¯ng máº·t</option>
                </select>
              </div>
            </div>
          )}
        </Card>
      </Reveal>

      <Reveal delay={120}>
        <Card title="Danh sÃ¡ch lá»‹ch háº¹n" >
          {!items?.length ? (
            <div className="staff-empty-state">ChÆ°a cÃ³ lá»‹ch háº¹n.</div>
          ) : !filteredItems.length ? (
            <div className="staff-empty-state">KhÃ´ng cÃ³ lá»‹ch háº¹n phÃ¹ há»£p.</div>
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
                    subtitle={`${item.dateText || "-"} â€¢ ${item.slot?.startTime || "-"} - ${item.slot?.endTime || "-"} â€¢ ${item.department?.name || "-"}`}
                    meta={`${item.patient?.phone || "-"}${item.reason ? ` â€¢ ${item.reason}` : ""}`}
                    badges={
                      <>
                        <StatusBadge value={item.status} />
                        {isBlockedByLabs ? <span className="badge badge-warn">Chưa xong xét nghiệm</span> : null}
                        {isBlockedByDiagnosis ? <span className="badge badge-warn">Thiáº¿u cháº©n Ä‘oÃ¡n</span> : null}
                      </>
                    }
                  >
                    <div className="staff-record-grid">
                      <div className="staff-detail-panel">
                        <h4 className="staff-detail-title">ThÃ´ng tin bá»‡nh nhÃ¢n</h4>
                        <div className="staff-inline-meta">
                          <span>
                            <strong>Há» tÃªn:</strong> {item.patient?.fullName || "-"}
                          </span>
                          <span>
                            <strong>Äiá»‡n thoáº¡i:</strong> {item.patient?.phone || "-"}
                          </span>
                          <span>
                            <strong>Email:</strong> {item.patient?.email || "-"}
                          </span>
                        </div>
                      </div>

                      <div className="staff-detail-panel">
                        <h4 className="staff-detail-title">Chi tiáº¿t lá»‹ch háº¹n</h4>
                        <div className="staff-inline-meta">
                          <span>
                            <strong>NgÃ y khÃ¡m:</strong> {item.dateText || "-"}
                          </span>
                          <span>
                            <strong>Khung giá»:</strong> {item.slot?.startTime || "-"} - {item.slot?.endTime || "-"}
                          </span>
                          <span>
                            <strong>Khoa:</strong> {item.department?.name || "-"}
                          </span>
                          <span>
                            <strong>LÃ½ do khÃ¡m:</strong> {item.reason || "-"}
                          </span>
                        </div>
                      </div>
                    </div>

                    {rowContext?.medicalRecord ? (
                      <div className="staff-detail-panel">
                        <h4 className="staff-detail-title">ThÃ´ng tin bá»‡nh Ã¡n hiá»‡n cÃ³</h4>
                        <div className="staff-inline-meta">
                          <span>
                            <strong>MÃ£ ICD:</strong> {rowContext.medicalRecord.diagnosis?.code || "-"}
                          </span>
                          <span>
                            <strong>Cháº©n Ä‘oÃ¡n:</strong> {rowContext.medicalRecord.diagnosis?.name || "-"}
                          </span>
                          <span>
                            <strong>Cáº­p nháº­t:</strong> {rowContext.medicalRecord.updatedAtText || "-"}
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
                          XÃ¡c nháº­n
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
                          Há»§y lá»‹ch
                        </button>
                      ) : null}
                      {caps.isNurse ? (
                        <button
                          className="btn"
                          disabled={!canNoShow(item) || loadingKey === `${item._id}:NO_SHOW`}
                          onClick={() => changeStatus(item._id, "NO_SHOW")}
                        >
                          Váº¯ng máº·t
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
                          HoÃ n táº¥t khÃ¡m
                        </button>
                      ) : null}
                      <Link className="btn" to={`/records?appointmentId=${item._id}`}>
                        {caps.isNurse ? "Tiá»n khÃ¡m" : "Bá»‡nh Ã¡n"}
                      </Link>
                      {caps.canManageLabs ? (
                        <Link className="btn" to={`/labs?appointmentId=${item._id}`}>
                          XÃ©t nghiá»‡m
                        </Link>
                      ) : null}
                      {caps.canAccessPrescriptions ? (
                        <Link className="btn" to={`/prescriptions?appointmentId=${item._id}`}>
                          ÄÆ¡n thuá»‘c
                        </Link>
                      ) : null}
                    </div>

                    {isCheckingRecord ? (
                      <div className="table-inline-note">Äang kiá»ƒm tra bá»‡nh Ã¡n trÆ°á»›c khi hoÃ n táº¥t khÃ¡m.</div>
                    ) : null}
                    {isBlockedByDiagnosis ? (
                      <div className="table-inline-warning">
                        Thiáº¿u {formatMissingDiagnosisFields(missingDiagnosisFields)} trong bá»‡nh Ã¡n.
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

