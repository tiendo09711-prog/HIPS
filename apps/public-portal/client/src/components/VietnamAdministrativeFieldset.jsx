import React, { useMemo } from "react";
import administrativeUnits from "../data/vnAdministrativeUnits2025.json";

export function getProvinceOptions() {
  return administrativeUnits;
}

export function getWardOptions(provinceCode) {
  const province = administrativeUnits.find((item) => item.Code === String(provinceCode || ""));
  return province?.Wards || [];
}

export function buildInitialRegistrationPlace({ provinceCode, wardCode }) {
  const province = administrativeUnits.find((item) => item.Code === String(provinceCode || ""));
  const ward = (province?.Wards || []).find((item) => item.Code === String(wardCode || ""));

  return {
    provinceCode: province?.Code || "",
    provinceName: province?.FullName || "",
    wardCode: ward?.Code || "",
    wardName: ward?.FullName || "",
    fullText: province && ward ? `${ward.FullName}, ${province.FullName}` : "",
  };
}

export default function VietnamAdministrativeFieldset({
  provinceCode,
  wardCode,
  onProvinceChange,
  onWardChange,
  disabled = false,
}) {
  const provinces = useMemo(() => getProvinceOptions(), []);
  const wards = useMemo(() => getWardOptions(provinceCode), [provinceCode]);

  return (
    <div className="grid two-grid">
      <div>
        <label>Tỉnh / thành đăng ký ban đầu*</label>
        <select
          value={provinceCode}
          onChange={(event) => onProvinceChange?.(event.target.value)}
          disabled={disabled}
        >
          <option value="">Chọn tỉnh / thành</option>
          {provinces.map((province) => (
            <option key={province.Code} value={province.Code}>
              {province.FullName}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label>Xã / phường / đặc khu*</label>
        <select
          value={wardCode}
          onChange={(event) => onWardChange?.(event.target.value)}
          disabled={disabled || !provinceCode}
        >
          <option value="">{provinceCode ? "Chọn xã / phường / đặc khu" : "Chọn tỉnh / thành trước"}</option>
          {wards.map((ward) => (
            <option key={ward.Code} value={ward.Code}>
              {ward.FullName}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}
