import React, { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import Card from "../components/Card.jsx";
import CollapsibleRecord from "../components/CollapsibleRecord.jsx";
import PageHero from "../components/PageHero.jsx";
import Reveal from "../components/Reveal.jsx";
import StatusBadge from "../components/StatusBadge.jsx";
import { getStaffCapabilities } from "../utils/staffAccess.js";

function blankMedication() {
  return {
    inventoryDrugId: "",
    selectedCategory: "",
    searchTerm: "",
    drugCode: "",
    drugName: "",
    dose: "",
    unit: "",
    frequency: "",
    days: "",
    quantity: "",
    note: "",
  };
}

function emptyForm() {
  return {
    id: "",
    clinicalStatus: "DRAFT",
    medications: [blankMedication()],
  };
}

function createReviewForm() {
  return { reviewNote: "", counselingNote: "" };
}

function createDispenseForm(item = null) {
  return {
    instructionNote: item?.instructionNote || "",
    instructionConfirmed: Boolean(item?.instructionConfirmed),
    counselingNote: item?.counselingNote || "",
    medications: (item?.medications || []).map((medication) => ({
      drugCode: medication.drugCode || "",
      drugName: medication.drugName || "",
      quantity: medication.quantity ?? "",
      dispensedQty: medication.dispensedQty ?? 0,
      currentStock: medication.currentStock ?? null,
      dispenseNote: medication.dispenseNote || "",
      dispensedUnitPriceSnapshot:
        medication.dispensedUnitPriceSnapshot ?? medication.quotedUnitPrice ?? medication.currentSellingPrice ?? 0,
    })),
  };
}

function getClinicalLabel(value) {
  switch (String(value || "").toUpperCase()) {
    case "DRAFT":
      return "Ban nhap";
    case "SENT_TO_PHARMACY":
      return "Đã gửi nhà thuốc";
    case "CANCELLED_BY_DOCTOR":
      return "Bac sy da huy";
    default:
      return value || "-";
  }
}

function getPharmacyLabel(value) {
  switch (String(value || "").toUpperCase()) {
    case "PENDING_PHARMACY":
      return "Chờ dược sĩ";
    case "PHARMACY_REVIEWING":
      return "Đang rà soát";
    case "READY_TO_DISPENSE":
      return "San sang cap phat";
    case "PARTIALLY_DISPENSED":
      return "Cap phat mot phan";
    case "DISPENSED":
      return "Da cap phat";
    case "NOT_PURCHASED":
      return "Không mua";
    case "VOIDED_BY_PHARMACY":
      return "Vô hiệu bởi nhà thuốc";
    default:
      return value || "-";
  }
}

function getDefaultAppointmentId(appointments = []) {
  return (
    appointments.find((item) => !["CANCELLED", "NO_SHOW"].includes(String(item?.status || "").toUpperCase()))?._id || ""
  );
}

function isMedicationTouched(item) {
  return Boolean(
    item?.inventoryDrugId ||
      item?.selectedCategory ||
      item?.searchTerm ||
      item?.dose !== "" ||
      item?.unit ||
      item?.frequency ||
      item?.days !== "" ||
      item?.quantity !== "" ||
      item?.note
  );
}

function isDoctorEditablePrescription(item) {
  return (
    String(item?.clinicalStatus || "").toUpperCase() === "DRAFT" &&
    String(item?.pharmacyFulfillmentStatus || "").toUpperCase() === "PENDING_PHARMACY"
  );
}

function formatMoney(value) {
  return `${Number(value || 0).toLocaleString("vi-VN")} VND`;
}

export default function PrescriptionsPage({
  appointments,
  contexts,
  worklist,
  inventoryItems,
  profile,
  onOpenContext,
  onSave,
  onSendToPharmacy,
  onCancelPrescription,
  onApprove,
  onDispense,
  onMarkNotPurchased,
  onVoidPrescription,
}) {
  const [searchParams] = useSearchParams();
  const caps = getStaffCapabilities(profile);
  const requestedAppointmentId = searchParams.get("appointmentId") || "";
  const [appointmentId, setAppointmentId] = useState(requestedAppointmentId || getDefaultAppointmentId(appointments));
  const [selectedId, setSelectedId] = useState("");
  const [form, setForm] = useState(emptyForm());
  const [reviewTargetId, setReviewTargetId] = useState("");
  const [reviewForm, setReviewForm] = useState(createReviewForm());
  const [dispenseTargetId, setDispenseTargetId] = useState("");
  const [dispenseForm, setDispenseForm] = useState(createDispenseForm());
  const [pharmacyReasonTarget, setPharmacyReasonTarget] = useState({ id: "", mode: "" });
  const [pharmacyReason, setPharmacyReason] = useState("");
  const [saving, setSaving] = useState(false);
  const [workingId, setWorkingId] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const context = appointmentId ? contexts[appointmentId] || null : null;
  const prescriptions = useMemo(
    () => (caps.canPrescribe ? context?.prescriptions || [] : worklist || []),
    [caps.canPrescribe, context, worklist]
  );
  const selectedPrescription = useMemo(
    () => prescriptions.find((item) => item._id === selectedId) || null,
    [prescriptions, selectedId]
  );
  const appointment = useMemo(
    () => (appointments || []).find((item) => item._id === appointmentId) || null,
    [appointments, appointmentId]
  );
  const inventoryById = useMemo(
    () => new Map((inventoryItems || []).map((item) => [String(item._id || ""), item])),
    [inventoryItems]
  );
  const inventoryByCode = useMemo(
    () => new Map((inventoryItems || []).map((item) => [String(item.drugCode || "").toUpperCase(), item])),
    [inventoryItems]
  );
  const categories = useMemo(
    () =>
      Array.from(new Set((inventoryItems || []).map((item) => String(item.category || "").trim()).filter(Boolean))).sort(
        (left, right) => left.localeCompare(right, "vi")
      ),
    [inventoryItems]
  );
  const isDoctorFormEditable = !selectedPrescription || isDoctorEditablePrescription(selectedPrescription);

  useEffect(() => {
    if (!caps.canPrescribe) return;
    if (!appointmentId || !contexts[appointmentId]) {
      if (!appointmentId && appointments?.length) {
        setAppointmentId(getDefaultAppointmentId(appointments));
      }
      return;
    }
  }, [appointmentId, appointments, caps.canPrescribe, contexts]);

  useEffect(() => {
    if (!caps.canPrescribe || !appointmentId || contexts[appointmentId]) return;
    setLoading(true);
    onOpenContext(appointmentId)
      .catch((err) => setError(err.message || "Không tải được dữ liệu đơn thuốc"))
      .finally(() => setLoading(false));
  }, [appointmentId, caps.canPrescribe, contexts, onOpenContext]);

  useEffect(() => {
    if (!selectedPrescription) {
      setForm(emptyForm());
      return;
    }

    setForm({
      id: selectedPrescription._id,
      clinicalStatus: selectedPrescription.clinicalStatus || "DRAFT",
      medications: (selectedPrescription.medications || []).map((item) => {
        const matchedInventory =
          inventoryById.get(String(item.inventoryDrugId || "")) ||
          inventoryByCode.get(String(item.drugCode || "").toUpperCase()) ||
          null;

        return {
          inventoryDrugId: matchedInventory?._id || item.inventoryDrugId || "",
            selectedCategory: String(matchedInventory?.category || item.category || "").trim(),
          searchTerm: matchedInventory?.drugName || item.drugName || "",
          drugCode: matchedInventory?.drugCode || item.drugCode || "",
          drugName: matchedInventory?.drugName || item.drugName || "",
          dose: item.dose ?? "",
          unit: item.unit || "",
          frequency: item.frequency || "",
          days: item.days ?? "",
          quantity: item.quantity ?? "",
          note: item.note || "",
        };
      }),
    });
  }, [inventoryByCode, inventoryById, selectedPrescription]);

  function updateMedication(index, key, value) {
    setForm((prev) => ({
      ...prev,
      medications: prev.medications.map((item, itemIndex) => {
        if (itemIndex !== index) return item;

        if (key === "selectedCategory") {
          return {
            ...item,
            selectedCategory: value,
            searchTerm: "",
            inventoryDrugId: "",
            drugCode: "",
            drugName: "",
          };
        }

        if (key === "searchTerm") {
          return {
            ...item,
            searchTerm: value,
            inventoryDrugId: "",
            drugCode: "",
            drugName: "",
          };
        }

        if (key === "inventoryDrugId") {
          const selectedInventory = inventoryById.get(String(value || ""));
          if (!selectedInventory) {
            return {
              ...item,
              inventoryDrugId: "",
              drugCode: "",
              drugName: "",
            };
          }

          return {
            ...item,
            inventoryDrugId: selectedInventory._id,
              selectedCategory: String(selectedInventory.category || item.selectedCategory || "").trim(),
            searchTerm: selectedInventory.drugName || "",
            drugCode: selectedInventory.drugCode || "",
            drugName: selectedInventory.drugName || "",
          };
        }

        return { ...item, [key]: value };
      }),
    }));
  }

  function updateDispenseMedication(index, key, value) {
    setDispenseForm((prev) => ({
      ...prev,
      medications: prev.medications.map((item, itemIndex) => (itemIndex === index ? { ...item, [key]: value } : item)),
    }));
  }

  async function handleSaveDraft(event) {
    event.preventDefault();
    if (!appointmentId || !appointment?.patient?._id) return;

    const touchedRows = form.medications.filter(isMedicationTouched);
    if (!touchedRows.length) {
      setError("Cần thêm ít nhất một thuốc từ kho trước khi lưu đơn.");
      return;
    }

    if (touchedRows.some((item) => !item.inventoryDrugId)) {
      setError("Mỗi dòng thuốc phải được chọn từ kho thuốc, không được kê thuốc ngoài danh mục.");
      return;
    }

    setSaving(true);
    setMessage("");
    setError("");
    try {
      await onSave({
        id: form.id,
        appointmentId,
        patientId: appointment.patient._id,
        clinicalStatus: "DRAFT",
        medications: touchedRows.map((item) => ({
          inventoryDrugId: item.inventoryDrugId,
          drugCode: item.drugCode,
          drugName: item.drugName,
          dose: item.dose === "" ? null : Number(item.dose),
          unit: item.unit || "",
          frequency: item.frequency || "",
          days: item.days === "" ? null : Number(item.days),
          quantity: item.quantity === "" ? null : Number(item.quantity),
          note: item.note || "",
        })),
      });
      setMessage(form.id ? "Đã cập nhật bản nháp đơn thuốc." : "Đã tạo bản nháp đơn thuốc.");
      if (!form.id) setForm(emptyForm());
    } catch (err) {
      setError(err.message || "Không lưu được đơn thuốc");
    } finally {
      setSaving(false);
    }
  }

  async function handleSend(item) {
    setWorkingId(item._id);
    setMessage("");
    setError("");
    try {
      await onSendToPharmacy({ id: item._id, appointmentId });
      setMessage("Đã gửi đơn sang nhà thuốc.");
    } catch (err) {
      setError(err.message || "Không gửi được đơn thuốc");
    } finally {
      setWorkingId("");
    }
  }

  async function handleCancel(item) {
    setWorkingId(item._id);
    setMessage("");
    setError("");
    try {
      await onCancelPrescription({ id: item._id, appointmentId });
      setMessage("Đã hủy đơn thuốc.");
    } catch (err) {
      setError(err.message || "Không hủy được đơn thuốc");
    } finally {
      setWorkingId("");
    }
  }

  async function handleReviewSubmit(itemId) {
    setWorkingId(itemId);
    setMessage("");
    setError("");
    try {
      await onApprove({
        id: itemId,
        reviewNote: reviewForm.reviewNote,
        counselingNote: reviewForm.counselingNote,
      });
      setReviewTargetId("");
      setReviewForm(createReviewForm());
      setMessage("Đã rà soát và chốt báo giá đơn thuốc.");
    } catch (err) {
      setError(err.message || "Không rà soát được đơn thuốc");
    } finally {
      setWorkingId("");
    }
  }

  async function handleDispenseSubmit(itemId) {
    setWorkingId(itemId);
    setMessage("");
    setError("");
    try {
      await onDispense({
        id: itemId,
        medications: dispenseForm.medications.map((item) => ({
          drugCode: item.drugCode,
          drugName: item.drugName,
          dispensedQty: Number(item.dispensedQty || 0),
          dispenseNote: item.dispenseNote,
          dispensedUnitPriceSnapshot: Number(item.dispensedUnitPriceSnapshot || 0),
        })),
        instructionNote: dispenseForm.instructionNote,
        instructionConfirmed: dispenseForm.instructionConfirmed,
        counselingNote: dispenseForm.counselingNote,
      });
      setDispenseTargetId("");
      setDispenseForm(createDispenseForm());
      setMessage("Đã cấp phát đơn thuốc.");
    } catch (err) {
      setError(err.message || "Không cấp phát được đơn thuốc");
    } finally {
      setWorkingId("");
    }
  }

  async function handlePharmacyReasonSubmit() {
    if (!pharmacyReasonTarget.id) return;
    setWorkingId(pharmacyReasonTarget.id);
    setMessage("");
    setError("");
    try {
      if (pharmacyReasonTarget.mode === "NOT_PURCHASED") {
        await onMarkNotPurchased({ id: pharmacyReasonTarget.id, reason: pharmacyReason });
        setMessage("Đã đánh dấu bệnh nhân không mua thuốc.");
      } else {
        await onVoidPrescription({ id: pharmacyReasonTarget.id, reason: pharmacyReason });
        setMessage("Đã vô hiệu hóa đơn thuốc tại nhà thuốc.");
      }
      setPharmacyReasonTarget({ id: "", mode: "" });
      setPharmacyReason("");
    } catch (err) {
      setError(err.message || "Không cập nhật được trạng thái nhà thuốc");
    } finally {
      setWorkingId("");
    }
  }

  if (!caps.canAccessPrescriptions) {
    return (
      <Card title="Đơn thuốc">
        <div className="error-box">Tài khoản hiện tại không có quyền xử lý đơn thuốc.</div>
      </Card>
    );
  }

  return (
    <div className="stack-lg">
      <PageHero
        title="Đơn thuốc"
        description={
          caps.canPrescribe
            ? "Bác sĩ chỉ kê đơn từ danh mục thuốc có sẵn trong kho và gửi sang nhà thuốc khi sẵn sàng."
            : "Dược sĩ tiếp nhận đơn, áp giá theo kho, cấp phát và ghi nhận tư vấn sử dụng thuốc."
        }
        stats={[
          {
            label: "Tổng don",
            value: prescriptions.length,
            note: caps.canPrescribe ? "Đơn thuốc theo lịch hẹn" : "Đơn thuốc cho nhà thuốc",
          },
          {
            label: "Clinical",
            value: prescriptions.filter((item) => String(item.clinicalStatus || "").toUpperCase() === "SENT_TO_PHARMACY")
              .length,
            note: "Đơn đã gửi nhà thuốc",
          },
          {
            label: "Ready",
            value: prescriptions.filter((item) => String(item.pharmacyFulfillmentStatus || "").toUpperCase() === "READY_TO_DISPENSE")
              .length,
            note: "San sang cap phat",
          },
          {
            label: "Vai tro",
            value: caps.label,
            note: caps.isDoctor ? "Kê đơn và gửi nhà thuốc" : "Rà soát và cấp phát",
          },
        ]}
      />

      {loading ? <div className="loading-box">Đang tải dữ liệu đơn thuốc...</div> : null}
      {message ? <div className="success-box">{message}</div> : null}
      {error ? <div className="error-box">{error}</div> : null}

      {caps.canPrescribe ? (
        <>
          <Reveal delay={80}>
            <Card title="Không gian bác sĩ" subtitle="Chọn lịch hẹn và bản nháp trước khi kê đơn từ kho thuốc">
              <div className="grid two-grid">
                <div>
                  <label>Lịch hẹn</label>
                  <select
                    value={appointmentId}
                    onChange={(e) => {
                      setAppointmentId(e.target.value);
                      setSelectedId("");
                    }}
                  >
                    <option value="">Chọn lịch hẹn</option>
                    {(appointments || []).map((item) => (
                      <option key={item._id} value={item._id}>
                        {(item.patient?.fullName || "-") + " - " + (item.dateText || "-")}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label>Don hien co</label>
                  <select value={selectedId} onChange={(e) => setSelectedId(e.target.value)}>
                    <option value="">Tao don moi</option>
                    {prescriptions.map((item) => (
                      <option key={item._id} value={item._id}>
                        {(item.createdAtText || item._id) + " - " + getClinicalLabel(item.clinicalStatus)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </Card>
          </Reveal>

          <Reveal delay={120}>
            <Card
              className="prescription-doctor-card"
              title={form.id ? "Cập nhật đơn thuốc" : "Tạo đơn thuốc"}
              subtitle={
                isDoctorFormEditable
                  ? "Bác sĩ được tìm trong toàn bộ kho thuốc. Danh mục chỉ là bộ lọc tùy chọn trước khi nhập chi tiết kê đơn."
                  : "Đơn đã được gửi hoặc khóa nghiệp vụ, bác sĩ chỉ còn quyền xem."
              }
            >
              {!inventoryItems?.length ? (
                <div className="error-box">
                  Chưa tải được kho thuốc. Vui lòng kiểm tra dữ liệu kho trước khi kê đơn.
                </div>
              ) : (
                <form className="form" onSubmit={handleSaveDraft}>
                  <div className="stack-md">
                    {form.medications.map((item, index) => {
                      const selectedInventory = inventoryById.get(String(item.inventoryDrugId || "")) || null;
                      const searchValue = String(item.searchTerm || "").trim().toLowerCase();
                      const availableOptions = (inventoryItems || [])
                        .filter((inventoryItem) => {
                          if (!inventoryItem?.isActive && inventoryItem?.isActive !== undefined) return false;
                          if (item.selectedCategory && String(inventoryItem.category || "").trim() !== item.selectedCategory) return false;
                          if (!searchValue) return true;

                          const haystack = [
                            inventoryItem.drugCode,
                            inventoryItem.drugName,
                            inventoryItem.ingredient,
                            inventoryItem.manufacturer,
                            inventoryItem.category,
                          ]
                            .filter(Boolean)
                            .join(" ")
                            .toLowerCase();

                          return haystack.includes(searchValue);
                        });

                      return (
                        <div className="record-box rx-medication-card" key={`doctor-med-${index}`}>
                          <div className="rx-medication-head">
                            <div>
                              <strong>Thuốc #{index + 1}</strong>
                              <div className="muted">Bắt buộc chọn từ kho thuốc bệnh viện</div>
                            </div>
                            {form.medications.length > 1 ? (
                              <button
                                type="button"
                                className="btn"
                                disabled={!isDoctorFormEditable}
                                onClick={() =>
                                  setForm((prev) => ({
                                    ...prev,
                                    medications: prev.medications.filter((_, itemIndex) => itemIndex !== index),
                                  }))
                                }
                              >
                                Xóa dòng
                              </button>
                            ) : null}
                          </div>

                          <div className="rx-selector-grid">
                            <div>
                              <label>Danh mục</label>
                              <select
                                value={item.selectedCategory}
                                disabled={!isDoctorFormEditable}
                                onChange={(e) => updateMedication(index, "selectedCategory", e.target.value)}
                              >
                                <option value="">Tat ca danh muc</option>
                                {categories.map((category) => (
                                  <option key={category} value={category}>
                                    {category}
                                  </option>
                                ))}
                              </select>
                            </div>

                            <div>
                              <label>Tìm tên thuốc / loại thuốc</label>
                              <input
                                placeholder="Nhập tên, mã thuốc, hoạt chất, nhóm..."
                                value={item.searchTerm}
                                disabled={!isDoctorFormEditable}
                                onChange={(e) => updateMedication(index, "searchTerm", e.target.value)}
                              />
                            </div>

                            <div>
                              <label>Chọn thuốc trong kho</label>
                              <select
                                value={item.inventoryDrugId}
                                disabled={!isDoctorFormEditable}
                                onChange={(e) => updateMedication(index, "inventoryDrugId", e.target.value)}
                              >
                                <option value="">
                                  {item.selectedCategory ? "Chọn thuốc trong danh mục đã lọc" : "Chọn thuốc trong toàn kho"}
                                </option>
                                {availableOptions.map((inventoryItem) => (
                                  <option key={inventoryItem._id} value={inventoryItem._id}>
                                    {(inventoryItem.drugName || inventoryItem.drugCode || "-") +
                                      " - " +
                                      (inventoryItem.drugCode || "-")}
                                  </option>
                                ))}
                              </select>
                              <div className="muted">
                                {selectedInventory
                                  ? `Đã chọn ${selectedInventory.drugName || selectedInventory.drugCode}`
                                  : item.selectedCategory
                                    ? `${availableOptions.length} kết quả trong danh mục ${item.selectedCategory}`
                                    : `${availableOptions.length} kết quả trong toàn kho`}
                              </div>
                            </div>
                          </div>

                          {selectedInventory ? (
                            <div className="rx-selected-drug">
                              <div className="rx-selected-drug-title">
                                {selectedInventory.drugName || "-"} <span>{selectedInventory.drugCode || "-"}</span>
                              </div>
                              <div className="rx-selected-drug-meta">
                                <span>Nhom: {selectedInventory.category || "-"}</span>
                                <span>Tồn kho: {selectedInventory.quantity ?? 0}</span>
                                <span>Gia hien hanh: {formatMoney(selectedInventory.sellingPrice)}</span>
                              </div>
                            </div>
                          ) : null}

                          <div className="rx-business-grid">
                            <div>
                              <label>Lieu</label>
                              <input
                                type="number"
                                min="0"
                                placeholder="Vi du 2"
                                value={item.dose}
                                disabled={!isDoctorFormEditable}
                                onChange={(e) => updateMedication(index, "dose", e.target.value)}
                              />
                            </div>
                            <div>
                              <label>Don vi</label>
                              <input
                                placeholder="Viên, gói, chai..."
                                value={item.unit}
                                disabled={!isDoctorFormEditable}
                                onChange={(e) => updateMedication(index, "unit", e.target.value)}
                              />
                            </div>
                            <div>
                              <label>Tần suất</label>
                              <input
                                placeholder="2 lần/ngày"
                                value={item.frequency}
                                disabled={!isDoctorFormEditable}
                                onChange={(e) => updateMedication(index, "frequency", e.target.value)}
                              />
                            </div>
                            <div>
                              <label>Số ngày</label>
                              <input
                                type="number"
                                min="0"
                                placeholder="5"
                                value={item.days}
                                disabled={!isDoctorFormEditable}
                                onChange={(e) => updateMedication(index, "days", e.target.value)}
                              />
                            </div>
                            <div>
                              <label>So luong ke</label>
                              <input
                                type="number"
                                min="0"
                                placeholder="10"
                                value={item.quantity}
                                disabled={!isDoctorFormEditable}
                                onChange={(e) => updateMedication(index, "quantity", e.target.value)}
                              />
                            </div>
                          </div>

                          <div>
                            <label>Ghi chu bac sy</label>
                            <textarea
                              rows="2"
                              placeholder="Chỉ dẫn bổ sung cho dược sĩ và bệnh nhân"
                              value={item.note}
                              disabled={!isDoctorFormEditable}
                              onChange={(e) => updateMedication(index, "note", e.target.value)}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <div className="section-actions">
                    <button
                      type="button"
                      className="btn"
                      disabled={!isDoctorFormEditable}
                      onClick={() => setForm((prev) => ({ ...prev, medications: [...prev.medications, blankMedication()] }))}
                    >
                      Thêm dòng thuốc
                    </button>
                    <button className="btn primary" disabled={saving || !appointmentId || !isDoctorFormEditable}>
                      {saving ? "Đang lưu..." : "Lưu bản nháp"}
                    </button>
                  </div>
                </form>
              )}
            </Card>
          </Reveal>
        </>
      ) : null}

      <Reveal delay={160}>
        <Card title={caps.isDoctor ? "Danh sách đơn theo ca khám" : "Hàng chờ nhà thuốc"}>
          {!prescriptions.length ? (
            <div className="staff-empty-state">Chưa có đơn thuốc.</div>
          ) : (
            <div className="staff-list-grid">
              {prescriptions.map((item) => {
                const canReview =
                  caps.canApprovePrescriptions &&
                  String(item.clinicalStatus || "").toUpperCase() === "SENT_TO_PHARMACY" &&
                  ["PENDING_PHARMACY", "PHARMACY_REVIEWING"].includes(
                    String(item.pharmacyFulfillmentStatus || "").toUpperCase()
                  );
                const canDispense =
                  caps.canDispensePrescriptions &&
                  ["READY_TO_DISPENSE", "PARTIALLY_DISPENSED"].includes(
                    String(item.pharmacyFulfillmentStatus || "").toUpperCase()
                  );

                return (
                  <CollapsibleRecord
                    key={item._id}
                    title={item.patientId?.fullName || item.appointment?.patientId?.fullName || "Đơn thuốc"}
                    subtitle={item.createdAtText || "-"}
                    meta={`${getClinicalLabel(item.clinicalStatus)} - ${getPharmacyLabel(item.pharmacyFulfillmentStatus)}`}
                    badges={
                      <>
                        <StatusBadge value={item.clinicalStatus} />
                        <StatusBadge value={item.pharmacyFulfillmentStatus} />
                      </>
                    }
                  >
                    <div className="table-wrap">
                      <table className="table">
                        <thead>
                          <tr>
                            <th>Thuốc</th>
                            <th>SL ke</th>
                            <th>Gia quote</th>
                            <th>SL cap</th>
                            <th>Ton</th>
                          </tr>
                        </thead>
                        <tbody>
                          {(item.medications || []).map((medication, index) => (
                            <tr key={`${item._id}-${index}`}>
                              <td>
                                <strong>{medication.drugName || medication.drugCode || "-"}</strong>
                                <div className="muted">{medication.note || medication.usageInstructions || "-"}</div>
                              </td>
                              <td>{medication.quantity ?? "-"}</td>
                              <td>{medication.quotedUnitPrice != null ? formatMoney(medication.quotedUnitPrice) : "-"}</td>
                              <td>{medication.dispensedQty ?? 0}</td>
                              <td>{medication.currentStock ?? medication.stockAfterDispense ?? "-"}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    <div className="section-actions">
                      {caps.canPrescribe ? (
                        <button type="button" className="btn" onClick={() => setSelectedId(item._id)}>
                          Nap vao form
                        </button>
                      ) : null}

                      {caps.canPrescribe && isDoctorEditablePrescription(item) ? (
                        <>
                          <button
                            type="button"
                            className="btn primary"
                            disabled={workingId === item._id}
                            onClick={() => handleSend(item)}
                          >
                            {workingId === item._id ? "Đang gửi..." : "Gửi nhà thuốc"}
                          </button>
                          <button
                            type="button"
                            className="btn"
                            disabled={workingId === item._id}
                            onClick={() => handleCancel(item)}
                          >
                            Huy don
                          </button>
                        </>
                      ) : null}

                      {canReview ? (
                        <button
                          type="button"
                          className="btn"
                          onClick={() => {
                            setReviewTargetId(item._id);
                            setReviewForm(createReviewForm());
                          }}
                        >
                          Ra soat va bao gia
                        </button>
                      ) : null}

                      {canDispense ? (
                        <button
                          type="button"
                          className="btn primary"
                          onClick={() => {
                            setDispenseTargetId(item._id);
                            setDispenseForm(createDispenseForm(item));
                          }}
                        >
                          Cap phat
                        </button>
                      ) : null}

                      {caps.canDispensePrescriptions &&
                      !["DISPENSED", "VOIDED_BY_PHARMACY", "NOT_PURCHASED"].includes(
                        String(item.pharmacyFulfillmentStatus || "").toUpperCase()
                      ) ? (
                        <>
                          <button
                            type="button"
                            className="btn"
                            onClick={() => {
                              setPharmacyReasonTarget({ id: item._id, mode: "NOT_PURCHASED" });
                              setPharmacyReason("");
                            }}
                          >
                            Không mua
                          </button>
                          <button
                            type="button"
                            className="btn"
                            onClick={() => {
                              setPharmacyReasonTarget({ id: item._id, mode: "VOID" });
                              setPharmacyReason("");
                            }}
                          >
                            Vo hieu
                          </button>
                        </>
                      ) : null}
                    </div>

                    {reviewTargetId === item._id ? (
                      <div className="form">
                        <div>
                          <label>Ghi chu ra soat</label>
                          <textarea
                            rows="3"
                            value={reviewForm.reviewNote}
                            onChange={(e) => setReviewForm((prev) => ({ ...prev, reviewNote: e.target.value }))}
                          />
                        </div>
                        <div>
                          <label>Ghi chu tu van</label>
                          <textarea
                            rows="2"
                            value={reviewForm.counselingNote}
                            onChange={(e) => setReviewForm((prev) => ({ ...prev, counselingNote: e.target.value }))}
                          />
                        </div>
                        <div className="section-actions">
                          <button
                            type="button"
                            className="btn primary"
                            disabled={workingId === item._id}
                            onClick={() => handleReviewSubmit(item._id)}
                          >
                            {workingId === item._id ? "Đang xử lý..." : "Chốt báo giá"}
                          </button>
                        </div>
                      </div>
                    ) : null}

                    {dispenseTargetId === item._id ? (
                      <div className="form">
                        <div className="table-wrap">
                          <table className="table">
                            <thead>
                              <tr>
                                <th>Thuốc</th>
                                <th>Ton</th>
                                <th>SL cap</th>
                                <th>Gia cap</th>
                                <th>Ghi chu</th>
                              </tr>
                            </thead>
                            <tbody>
                              {dispenseForm.medications.map((medication, index) => (
                                <tr key={`${item._id}-dispense-${index}`}>
                                  <td>{medication.drugName || medication.drugCode || "-"}</td>
                                  <td>{medication.currentStock ?? "-"}</td>
                                  <td>
                                    <input
                                      type="number"
                                      min="0"
                                      value={medication.dispensedQty}
                                      onChange={(e) => updateDispenseMedication(index, "dispensedQty", e.target.value)}
                                    />
                                  </td>
                                  <td>
                                    <input
                                      type="number"
                                      min="0"
                                      value={medication.dispensedUnitPriceSnapshot}
                                      onChange={(e) =>
                                        updateDispenseMedication(index, "dispensedUnitPriceSnapshot", e.target.value)
                                      }
                                    />
                                  </td>
                                  <td>
                                    <input
                                      value={medication.dispenseNote}
                                      onChange={(e) => updateDispenseMedication(index, "dispenseNote", e.target.value)}
                                    />
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                        <div>
                          <label>Hướng dẫn dùng thuốc</label>
                          <textarea
                            rows="3"
                            value={dispenseForm.instructionNote}
                            onChange={(e) => setDispenseForm((prev) => ({ ...prev, instructionNote: e.target.value }))}
                          />
                        </div>
                        <div>
                          <label>Ghi chu tu van</label>
                          <textarea
                            rows="2"
                            value={dispenseForm.counselingNote}
                            onChange={(e) => setDispenseForm((prev) => ({ ...prev, counselingNote: e.target.value }))}
                          />
                        </div>
                        <label className="staff-inline-check">
                          <input
                            type="checkbox"
                            checked={dispenseForm.instructionConfirmed}
                            onChange={(e) =>
                              setDispenseForm((prev) => ({ ...prev, instructionConfirmed: e.target.checked }))
                            }
                          />
                          Đã hướng dẫn sử dụng thuốc
                        </label>
                        <div className="section-actions">
                          <button
                            type="button"
                            className="btn primary"
                            disabled={workingId === item._id}
                            onClick={() => handleDispenseSubmit(item._id)}
                          >
                            {workingId === item._id ? "Đang cấp phát..." : "Lưu cấp phát"}
                          </button>
                        </div>
                      </div>
                    ) : null}

                    {pharmacyReasonTarget.id === item._id ? (
                      <div className="form">
                        <div>
                          <label>Ly do</label>
                          <textarea rows="3" value={pharmacyReason} onChange={(e) => setPharmacyReason(e.target.value)} />
                        </div>
                        <div className="section-actions">
                          <button
                            type="button"
                            className="btn primary"
                            disabled={workingId === item._id}
                            onClick={handlePharmacyReasonSubmit}
                          >
                            {workingId === item._id
                              ? "Đang cập nhật..."
                              : pharmacyReasonTarget.mode === "NOT_PURCHASED"
                                ? "Xác nhận không mua"
                                : "Xac nhan vo hieu"}
                          </button>
                        </div>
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


