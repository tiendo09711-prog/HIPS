import React, { useMemo, useState } from "react";
import Card from "../components/Card.jsx";
import PageHero from "../components/PageHero.jsx";
import Reveal from "../components/Reveal.jsx";
import { getStaffCapabilities } from "../utils/staffAccess.js";

function createEmptyForm() {
  return {
    drugCode: "",
    drugName: "",
    category: "",
    ingredient: "",
    manufacturer: "",
    origin: "",
    purchasePrice: "",
    sellingPrice: "",
    quantity: "",
    usageInstructions: "",
    manufactureDate: "",
    isActive: true,
  };
}

export default function InventoryPage({ items, profile, onCreate, onUpdate, onDelete }) {
  const caps = getStaffCapabilities(profile);
  const [editingId, setEditingId] = useState("");
  const [form, setForm] = useState(createEmptyForm());
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const summary = useMemo(() => {
    return (items || []).reduce(
      (acc, item) => {
        acc.totalItems += 1;
        acc.totalQuantity += Number(item.quantity || 0);
        if (Number(item.quantity || 0) <= 10) acc.lowStock += 1;
        return acc;
      },
      { totalItems: 0, totalQuantity: 0, lowStock: 0 }
    );
  }, [items]);

  if (!caps.canManageDrugInventory) {
    return (
      <Card title="Kho thuoc">
        <div className="error-box">Tai khoan hien tai khong co quyen quan ly kho thuoc.</div>
      </Card>
    );
  }

  function startEdit(item) {
    setEditingId(item._id);
    setForm({
      drugCode: item.drugCode || "",
      drugName: item.drugName || "",
      category: item.category || "",
      ingredient: item.ingredient || "",
      manufacturer: item.manufacturer || "",
      origin: item.origin || "",
      purchasePrice: item.purchasePrice ?? "",
      sellingPrice: item.sellingPrice ?? "",
      quantity: item.quantity ?? "",
      usageInstructions: item.usageInstructions || "",
      manufactureDate: item.manufactureDate ? new Date(item.manufactureDate).toISOString().slice(0, 10) : "",
      isActive: item.isActive !== false,
    });
    setMessage("");
    setError("");
  }

  function resetForm() {
    setEditingId("");
    setForm(createEmptyForm());
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setSaving(true);
    setMessage("");
    setError("");

    const payload = {
      ...form,
      purchasePrice: Number(form.purchasePrice || 0),
      sellingPrice: Number(form.sellingPrice || 0),
      quantity: Number(form.quantity || 0),
      manufactureDate: form.manufactureDate || null,
    };

    try {
      if (editingId) {
        await onUpdate(editingId, payload);
        setMessage("Da cap nhat thuoc trong kho.");
      } else {
        await onCreate(payload);
        setMessage("Da them thuoc moi vao kho.");
      }
      resetForm();
    } catch (err) {
      setError(err.message || "Khong luu duoc kho thuoc");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id) {
    setMessage("");
    setError("");
    try {
      await onDelete(id);
      if (editingId === id) {
        resetForm();
      }
      setMessage("Da xoa thuoc khoi danh muc hoat dong.");
    } catch (err) {
      setError(err.message || "Khong xoa duoc thuoc");
    }
  }

  return (
    <div className="stack-lg">
      <PageHero
        title="Kho thuoc"
        stats={[
          { label: "Mat hang", value: summary.totalItems, note: "Tong so thuoc dang quan ly" },
          { label: "Ton kho", value: summary.totalQuantity, note: "Tong so luong con lai" },
          { label: "Sap het", value: summary.lowStock, note: "So thuoc ton <= 10" },
          { label: "Vai tro", value: caps.label, note: "Toan quyen CRUD kho thuoc" },
        ]}
      />

      <Reveal delay={80}>
        <Card title={editingId ? "Cap nhat thuoc" : "Them thuoc moi"}>
          <form className="form" onSubmit={handleSubmit}>
            <div className="grid two-grid">
              <div>
                <label>Ma thuoc</label>
                <input value={form.drugCode} onChange={(e) => setForm((prev) => ({ ...prev, drugCode: e.target.value }))} />
              </div>
              <div>
                <label>Ten thuoc</label>
                <input value={form.drugName} onChange={(e) => setForm((prev) => ({ ...prev, drugName: e.target.value }))} />
              </div>
              <div>
                <label>Nhom thuoc</label>
                <input value={form.category} onChange={(e) => setForm((prev) => ({ ...prev, category: e.target.value }))} />
              </div>
              <div>
                <label>Hoat chat</label>
                <input value={form.ingredient} onChange={(e) => setForm((prev) => ({ ...prev, ingredient: e.target.value }))} />
              </div>
              <div>
                <label>Hang san xuat</label>
                <input value={form.manufacturer} onChange={(e) => setForm((prev) => ({ ...prev, manufacturer: e.target.value }))} />
              </div>
              <div>
                <label>Xuat xu</label>
                <input value={form.origin} onChange={(e) => setForm((prev) => ({ ...prev, origin: e.target.value }))} />
              </div>
              <div>
                <label>Gia nhap</label>
                <input type="number" min="0" value={form.purchasePrice} onChange={(e) => setForm((prev) => ({ ...prev, purchasePrice: e.target.value }))} />
              </div>
              <div>
                <label>Gia ban</label>
                <input type="number" min="0" value={form.sellingPrice} onChange={(e) => setForm((prev) => ({ ...prev, sellingPrice: e.target.value }))} />
              </div>
              <div>
                <label>So luong</label>
                <input type="number" min="0" value={form.quantity} onChange={(e) => setForm((prev) => ({ ...prev, quantity: e.target.value }))} />
              </div>
              <div>
                <label>Ngay san xuat</label>
                <input type="date" value={form.manufactureDate} onChange={(e) => setForm((prev) => ({ ...prev, manufactureDate: e.target.value }))} />
              </div>
            </div>

            <div>
              <label>Huong dan su dung</label>
              <textarea rows="3" value={form.usageInstructions} onChange={(e) => setForm((prev) => ({ ...prev, usageInstructions: e.target.value }))} />
            </div>

            <label className="staff-inline-check">
              <input type="checkbox" checked={form.isActive} onChange={(e) => setForm((prev) => ({ ...prev, isActive: e.target.checked }))} />
              Dang hoat dong
            </label>

            {message ? <div className="success-box">{message}</div> : null}
            {error ? <div className="error-box">{error}</div> : null}

            <div className="section-actions">
              <button className="btn primary" disabled={saving}>
                {saving ? "Dang luu..." : editingId ? "Cap nhat" : "Them moi"}
              </button>
              {editingId ? (
                <button type="button" className="btn" onClick={resetForm}>
                  Huy sua
                </button>
              ) : null}
            </div>
          </form>
        </Card>
      </Reveal>

      <Reveal delay={120}>
        <Card title="Danh muc thuoc">
          {!items?.length ? (
            <div className="staff-empty-state">Chua co thuoc trong kho.</div>
          ) : (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Ma</th>
                    <th>Thuoc</th>
                    <th>Nhom</th>
                    <th>Gia ban</th>
                    <th>Ton</th>
                    <th>Cap nhat</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((item) => (
                    <tr key={item._id}>
                      <td>{item.drugCode || "-"}</td>
                      <td>
                        <strong>{item.drugName || "-"}</strong>
                        <div className="muted">{item.ingredient || item.manufacturer || "-"}</div>
                      </td>
                      <td>{item.category || "-"}</td>
                      <td>{Number(item.sellingPrice || 0).toLocaleString("vi-VN")} VND</td>
                      <td>{item.quantity ?? 0}</td>
                      <td>{item.updatedAtText || "-"}</td>
                      <td>
                        <div className="section-actions">
                          <button type="button" className="btn" onClick={() => startEdit(item)}>
                            Sua
                          </button>
                          <button type="button" className="btn" onClick={() => handleDelete(item._id)}>
                            Xoa
                          </button>
                        </div>
                      </td>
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
