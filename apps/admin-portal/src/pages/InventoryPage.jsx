import React, { useMemo } from "react";
import Card from "../components/Card.jsx";
import PageHero from "../components/PageHero.jsx";
import Reveal from "../components/Reveal.jsx";

export default function InventoryPage({ items }) {
  const summary = useMemo(() => {
    return (items || []).reduce(
      (acc, item) => {
        acc.totalItems += 1;
        acc.totalQuantity += Number(item.quantity || 0);
        acc.totalPurchaseValue += Number(item.purchasePrice || 0) * Number(item.quantity || 0);
        acc.totalSellingValue += Number(item.sellingPrice || 0) * Number(item.quantity || 0);
        if (Number(item.quantity || 0) <= 10) {
          acc.lowStock += 1;
        }
        return acc;
      },
      {
        totalItems: 0,
        totalQuantity: 0,
        totalPurchaseValue: 0,
        totalSellingValue: 0,
        lowStock: 0,
      }
    );
  }, [items]);

  return (
    <div className="stack-lg">
      <PageHero
        title="Kho thuoc"
        stats={[
          { label: "Mat hang", value: summary.totalItems, note: "So thuoc trong danh muc" },
          { label: "Ton kho", value: summary.totalQuantity, note: "Tong so luong dang co" },
          { label: "Gia tri nhap", value: `${summary.totalPurchaseValue.toLocaleString("vi-VN")} VND`, note: "Gia tri ton theo gia nhap" },
          { label: "Sap het", value: summary.lowStock, note: "Mat hang ton <= 10" },
        ]}
      />

      <Reveal delay={80}>
        <Card title="Theo doi kho thuoc" subtitle="Admin chi doc, duoc sy quan ly thao tac CRUD">
          {!items?.length ? (
            <div className="admin-empty-state">Chua co du lieu kho thuoc.</div>
          ) : (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Ma</th>
                    <th>Ten thuoc</th>
                    <th>Nhom</th>
                    <th>Gia nhap</th>
                    <th>Gia ban</th>
                    <th>Ton</th>
                    <th>Cap nhat</th>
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
                      <td>{Number(item.purchasePrice || 0).toLocaleString("vi-VN")} VND</td>
                      <td>{Number(item.sellingPrice || 0).toLocaleString("vi-VN")} VND</td>
                      <td>{item.quantity ?? 0}</td>
                      <td>{item.updatedAtText || "-"}</td>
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
