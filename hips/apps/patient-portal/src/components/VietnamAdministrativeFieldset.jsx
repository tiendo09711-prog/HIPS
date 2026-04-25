import React, { useEffect, useMemo, useRef, useState } from "react";
import administrativeUnits from "../../../public-portal/client/src/data/vnAdministrativeUnits2025.json";

export function getProvinceOptions() {
  return administrativeUnits;
}

export function getWardOptions(provinceCode) {
  const province = administrativeUnits.find((item) => item.Code === String(provinceCode || ""));
  return province?.Wards || [];
}

function SearchableSelect({
  value,
  options,
  onChange,
  placeholder,
  disabled = false,
  searchPlaceholder = "Tìm kiếm...",
  emptyMessage = "Không tìm thấy dữ liệu phù hợp.",
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const rootRef = useRef(null);

  const selectedOption = useMemo(
    () => options.find((item) => item.Code === String(value || "")) || null,
    [options, value]
  );

  const filteredOptions = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    if (!normalizedQuery) return options;

    return options.filter((item) => String(item.FullName || "").toLowerCase().includes(normalizedQuery));
  }, [options, query]);

  useEffect(() => {
    if (!open) {
      setQuery("");
      return undefined;
    }

    function handleOutsideClick(event) {
      if (!rootRef.current?.contains(event.target)) {
        setOpen(false);
      }
    }

    document.addEventListener("mousedown", handleOutsideClick);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
    };
  }, [open]);

  return (
    <div className={`search-select${open ? " open" : ""}${disabled ? " is-disabled" : ""}`} ref={rootRef}>
      <button
        type="button"
        className="search-select-trigger"
        onClick={() => {
          if (!disabled) {
            setOpen((prev) => !prev);
          }
        }}
        disabled={disabled}
      >
        <span className={`search-select-trigger-text${selectedOption ? "" : " placeholder"}`}>
          {selectedOption?.FullName || placeholder}
        </span>
        <span className="search-select-trigger-icon" aria-hidden="true">
          {open ? "\u25b2" : "\u25bc"}
        </span>
      </button>

      {open ? (
        <div className="search-select-panel">
          <input
            className="search-select-input"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={searchPlaceholder}
            autoFocus
          />

          <div className="search-select-options">
            {filteredOptions.length ? (
              filteredOptions.map((item) => (
                <button
                  key={item.Code}
                  type="button"
                  className={`search-select-option${item.Code === String(value || "") ? " active" : ""}`}
                  onClick={() => {
                    onChange?.(item.Code);
                    setOpen(false);
                  }}
                >
                  {item.FullName}
                </button>
              ))
            ) : (
              <div className="search-select-empty">{emptyMessage}</div>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}

export default function VietnamAdministrativeFieldset({
  provinceCode,
  wardCode,
  onProvinceChange,
  onWardChange,
  disabled = false,
  searchable = false,
  provinceLabel = "Tinh / thanh pho hien tai",
  wardLabel = "Xa / phuong hien tai",
  provincePlaceholder = "Chọn tỉnh / thành phố",
  wardPlaceholder = "Chọn xã / phường",
  provinceSearchPlaceholder = "Tìm nhanh tỉnh / thành phố...",
  wardSearchPlaceholder = "Tìm nhanh xã / phường...",
}) {
  const provinces = useMemo(() => getProvinceOptions(), []);
  const wards = useMemo(() => getWardOptions(provinceCode), [provinceCode]);
  const wardEmptyPlaceholder = provinceCode ? wardPlaceholder : "Chọn tỉnh / thành phố trước";

  return (
    <div className="grid two-grid">
      <div>
        <label>{provinceLabel}</label>
        {searchable ? (
          <SearchableSelect
            value={provinceCode}
            options={provinces}
            onChange={onProvinceChange}
            disabled={disabled}
            placeholder={provincePlaceholder}
            searchPlaceholder={provinceSearchPlaceholder}
            emptyMessage="Không tìm thấy tỉnh / thành phố phù hợp."
          />
        ) : (
          <select
            value={provinceCode}
            onChange={(event) => onProvinceChange?.(event.target.value)}
            disabled={disabled}
          >
            <option value="">{provincePlaceholder}</option>
            {provinces.map((province) => (
              <option key={province.Code} value={province.Code}>
                {province.FullName}
              </option>
            ))}
          </select>
        )}
      </div>

      <div>
        <label>{wardLabel}</label>
        {searchable ? (
          <SearchableSelect
            value={wardCode}
            options={wards}
            onChange={onWardChange}
            disabled={disabled || !provinceCode}
            placeholder={wardEmptyPlaceholder}
            searchPlaceholder={wardSearchPlaceholder}
            emptyMessage="Không tìm thấy xã / phường phù hợp."
          />
        ) : (
          <select
            value={wardCode}
            onChange={(event) => onWardChange?.(event.target.value)}
            disabled={disabled || !provinceCode}
          >
            <option value="">{wardEmptyPlaceholder}</option>
            {wards.map((ward) => (
              <option key={ward.Code} value={ward.Code}>
                {ward.FullName}
              </option>
            ))}
          </select>
        )}
      </div>
    </div>
  );
}
