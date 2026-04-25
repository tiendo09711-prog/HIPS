const { Prescription } = require("../models/Prescription");
const { DrugInventory } = require("../models/DrugInventory");
const { PHARMACY_FULFILLMENT_STATUS } = require("./prescriptionWorkflow");

const DAY_IN_MS = 24 * 60 * 60 * 1000;
const ALLOWED_RANGE_DAYS = [1, 7, 30, 90, 180, 365, 1825];
const DEFAULT_RANGE_DAYS = 30;
const DEFAULT_TOP_LIMIT = 10;
const DEFAULT_ORDERS_PAGE_SIZE = 10;
const MAX_TOP_LIMIT = 50;

function normalizeRangeDays(value, defaultValue = DEFAULT_RANGE_DAYS) {
  const normalized = Number(value || defaultValue);
  if (!ALLOWED_RANGE_DAYS.includes(normalized)) {
    return defaultValue;
  }
  return normalized;
}

function normalizePositiveInt(value, defaultValue, { min = 1, max = Number.MAX_SAFE_INTEGER } = {}) {
  const normalized = Number(value || defaultValue);
  if (!Number.isFinite(normalized)) return defaultValue;
  return Math.min(max, Math.max(min, Math.floor(normalized)));
}

function startOfDay(value) {
  const date = new Date(value);
  date.setHours(0, 0, 0, 0);
  return date;
}

function endOfDay(value) {
  const date = new Date(value);
  date.setHours(23, 59, 59, 999);
  return date;
}

function shiftDays(value, days) {
  return new Date(new Date(value).getTime() + days * DAY_IN_MS);
}

function shiftMs(value, delta) {
  return new Date(new Date(value).getTime() + delta);
}

function clampDate(value, minDate, maxDate) {
  const date = new Date(value);
  if (date < minDate) return new Date(minDate);
  if (date > maxDate) return new Date(maxDate);
  return date;
}

function formatDateLabel(value, options = {}) {
  const date = new Date(value);
  const formatter = new Intl.DateTimeFormat("vi-VN", options);
  return formatter.format(date);
}

function formatBucketLabel(start, end, mode) {
  if (mode === "hour") {
    return `${String(new Date(start).getHours()).padStart(2, "0")}:00`;
  }
  if (mode === "month") {
    return formatDateLabel(start, { month: "2-digit", year: "2-digit" });
  }
  if (mode === "year") {
    return formatDateLabel(start, { year: "numeric" });
  }
  if (mode === "week") {
    return `${formatDateLabel(start, { day: "2-digit", month: "2-digit" })}-${formatDateLabel(end, {
      day: "2-digit",
      month: "2-digit",
    })}`;
  }
  return formatDateLabel(start, { day: "2-digit", month: "2-digit" });
}

function buildTrendBuckets(rangeDays, now = new Date()) {
  const currentEnd = endOfDay(now);
  const currentStart = startOfDay(shiftDays(currentEnd, -(rangeDays - 1)));
  const previousStart = startOfDay(shiftDays(currentStart, -rangeDays));
  const bucketMode =
    rangeDays === 1 ? "hour" : rangeDays <= 31 ? "day" : rangeDays <= 180 ? "week" : rangeDays <= 365 ? "month" : "year";
  const buckets = [];

  if (bucketMode === "hour") {
    const dayStart = startOfDay(now);
    for (let hour = 0; hour < 24; hour += 1) {
      const bucketStart = new Date(dayStart.getTime() + hour * 60 * 60 * 1000);
      const bucketEnd = new Date(bucketStart.getTime() + 60 * 60 * 1000 - 1);
      buckets.push({
        key: `${hour}`,
        label: formatBucketLabel(bucketStart, bucketEnd, "hour"),
        currentStart: bucketStart,
        currentEnd: bucketEnd,
        previousStart: shiftDays(bucketStart, -1),
        previousEnd: shiftDays(bucketEnd, -1),
      });
    }
    return { currentStart, currentEnd, previousStart, buckets, mode: bucketMode };
  }

  if (bucketMode === "day") {
    for (let dayIndex = 0; dayIndex < rangeDays; dayIndex += 1) {
      const bucketStart = startOfDay(shiftDays(currentStart, dayIndex));
      const bucketEnd = endOfDay(bucketStart);
      buckets.push({
        key: bucketStart.toISOString(),
        label: formatBucketLabel(bucketStart, bucketEnd, "day"),
        currentStart: bucketStart,
        currentEnd: bucketEnd,
        previousStart: shiftDays(bucketStart, -rangeDays),
        previousEnd: shiftDays(bucketEnd, -rangeDays),
      });
    }
    return { currentStart, currentEnd, previousStart, buckets, mode: bucketMode };
  }

  if (bucketMode === "week") {
    let pointer = new Date(currentStart);
    while (pointer <= currentEnd) {
      const bucketStart = startOfDay(pointer);
      const bucketEnd = endOfDay(clampDate(shiftDays(bucketStart, 6), currentStart, currentEnd));
      buckets.push({
        key: bucketStart.toISOString(),
        label: formatBucketLabel(bucketStart, bucketEnd, "week"),
        currentStart: bucketStart,
        currentEnd: bucketEnd,
        previousStart: shiftDays(bucketStart, -rangeDays),
        previousEnd: shiftDays(bucketEnd, -rangeDays),
      });
      pointer = shiftDays(bucketEnd, 1);
    }
    return { currentStart, currentEnd, previousStart, buckets, mode: bucketMode };
  }

  if (bucketMode === "month") {
    let pointer = new Date(currentStart.getFullYear(), currentStart.getMonth(), 1);
    while (pointer <= currentEnd) {
      const rawBucketStart = new Date(pointer.getFullYear(), pointer.getMonth(), 1);
      const rawBucketEnd = new Date(pointer.getFullYear(), pointer.getMonth() + 1, 0, 23, 59, 59, 999);
      const bucketStart = clampDate(rawBucketStart, currentStart, currentEnd);
      const bucketEnd = clampDate(rawBucketEnd, currentStart, currentEnd);
      buckets.push({
        key: rawBucketStart.toISOString(),
        label: formatBucketLabel(rawBucketStart, rawBucketEnd, "month"),
        currentStart: bucketStart,
        currentEnd: bucketEnd,
        previousStart: shiftDays(bucketStart, -rangeDays),
        previousEnd: shiftDays(bucketEnd, -rangeDays),
      });
      pointer = new Date(pointer.getFullYear(), pointer.getMonth() + 1, 1);
    }
    return { currentStart, currentEnd, previousStart, buckets, mode: bucketMode };
  }

  let pointer = new Date(currentStart.getFullYear(), 0, 1);
  while (pointer <= currentEnd) {
    const rawBucketStart = new Date(pointer.getFullYear(), 0, 1);
    const rawBucketEnd = new Date(pointer.getFullYear(), 11, 31, 23, 59, 59, 999);
    const bucketStart = clampDate(rawBucketStart, currentStart, currentEnd);
    const bucketEnd = clampDate(rawBucketEnd, currentStart, currentEnd);
    buckets.push({
      key: rawBucketStart.toISOString(),
      label: formatBucketLabel(rawBucketStart, rawBucketEnd, "year"),
      currentStart: bucketStart,
      currentEnd: bucketEnd,
      previousStart: shiftDays(bucketStart, -rangeDays),
      previousEnd: shiftDays(bucketEnd, -rangeDays),
    });
    pointer = new Date(pointer.getFullYear() + 1, 0, 1);
  }

  return { currentStart, currentEnd, previousStart, buckets, mode: bucketMode };
}

function sumBy(items = [], getter) {
  return items.reduce((total, item) => total + Number(getter(item) || 0), 0);
}

function buildInventoryIndexes(items = []) {
  const byId = new Map();
  const byCode = new Map();
  const byName = new Map();

  items.forEach((item) => {
    if (!item) return;
    if (item._id) byId.set(String(item._id), item);
    if (item.drugCode) byCode.set(String(item.drugCode).trim().toUpperCase(), item);
    if (item.drugName) byName.set(String(item.drugName).trim().toUpperCase(), item);
  });

  return { byId, byCode, byName };
}

function resolveInventoryItem(indexes, medication = {}) {
  const inventoryId = String(medication.inventoryDrugId || "").trim();
  const drugCode = String(medication.drugCode || "").trim().toUpperCase();
  const drugName = String(medication.drugName || "").trim().toUpperCase();

  return (
    (inventoryId ? indexes.byId.get(inventoryId) : null) ||
    (drugCode ? indexes.byCode.get(drugCode) : null) ||
    (drugName ? indexes.byName.get(drugName) : null) ||
    null
  );
}

function buildMedicationMeta(indexes, medications = []) {
  const meta = new Map();

  medications.forEach((medication, index) => {
    const inventoryItem = resolveInventoryItem(indexes, medication);
    const keyCode = String(medication.drugCode || inventoryItem?.drugCode || "").trim().toUpperCase();
    const keyName = String(medication.drugName || inventoryItem?.drugName || "").trim().toUpperCase();
    const key = keyCode || keyName || `INDEX:${index}`;

    meta.set(key, {
      key,
      drugCode: medication.drugCode || inventoryItem?.drugCode || "",
      drugName: medication.drugName || inventoryItem?.drugName || "",
      category: medication.category || inventoryItem?.category || "Chua phan loai",
      purchasePrice: Number(inventoryItem?.purchasePrice || 0),
      sellingPrice: Number(inventoryItem?.sellingPrice || 0),
      remainingStock: Number(inventoryItem?.quantity || 0),
    });
  });

  return meta;
}

function resolveMedicationMeta(metaMap, item = {}, fallbackIndex = 0) {
  const keyCode = String(item.drugCode || "").trim().toUpperCase();
  const keyName = String(item.drugName || "").trim().toUpperCase();
  return metaMap.get(keyCode) || metaMap.get(keyName) || metaMap.get(`INDEX:${fallbackIndex}`) || null;
}

function createFallbackDispenseEvent(prescription, medicationMetaMap) {
  const items = (prescription.medications || [])
    .map((medication, index) => {
      const quantity = Number(medication.dispensedQty || 0);
      if (!quantity) return null;

      const meta = resolveMedicationMeta(medicationMetaMap, medication, index);
      const unitPrice = Number(
        medication.dispensedUnitPriceSnapshot ?? medication.quotedUnitPrice ?? meta?.sellingPrice ?? 0
      );

      return {
        drugCode: medication.drugCode || meta?.drugCode || "",
        drugName: medication.drugName || meta?.drugName || "",
        quantity,
        unitPrice,
        lineTotal: Number(medication.dispensedLineTotal ?? quantity * unitPrice),
      };
    })
    .filter(Boolean);

  if (!items.length) return [];

  return [
    {
      dispensedAt: prescription.dispensedAt || prescription.createdAt,
      items,
    },
  ];
}

function buildPrescriptionLines(prescription, medicationMetaMap) {
  const events =
    Array.isArray(prescription.dispenseEvents) && prescription.dispenseEvents.length
      ? prescription.dispenseEvents
      : createFallbackDispenseEvent(prescription, medicationMetaMap);

  return events.flatMap((event) => {
    const eventAt = event?.dispensedAt ? new Date(event.dispensedAt) : null;
    if (!eventAt || Number.isNaN(eventAt.getTime())) return [];

    return (event.items || [])
      .map((item, index) => {
        const meta = resolveMedicationMeta(medicationMetaMap, item, index);
        const quantity = Number(item.quantity || 0);
        if (!quantity) return null;

        const salesUnitPrice = Number(item.unitPrice ?? meta?.sellingPrice ?? 0);
        const salesValue = Number(item.lineTotal ?? quantity * salesUnitPrice);
        const purchaseUnitPrice = Number(meta?.purchasePrice || 0);

        return {
          prescriptionId: String(prescription._id),
          eventAt,
          patientName: prescription.patientId?.fullName || "Benh nhan",
          patientCode: prescription.patientId?.patientCode || "",
          status: prescription.pharmacyFulfillmentStatus || "",
          drugCode: item.drugCode || meta?.drugCode || "",
          drugName: item.drugName || meta?.drugName || "",
          category: meta?.category || "Chua phan loai",
          quantity,
          salesUnitPrice,
          salesValue,
          purchaseUnitPrice,
          purchaseValue: quantity * purchaseUnitPrice,
          remainingStock: Number(meta?.remainingStock || 0),
        };
      })
      .filter(Boolean);
  });
}

function filterLinesByRange(lines = [], startDate, endDate, category = "") {
  return lines.filter((line) => {
    if (line.eventAt < startDate || line.eventAt > endDate) return false;
    if (category && line.category !== category) return false;
    return true;
  });
}

function aggregateOrders(lines = []) {
  const orders = new Map();

  lines.forEach((line) => {
    if (!orders.has(line.prescriptionId)) {
      orders.set(line.prescriptionId, {
        id: line.prescriptionId,
        patientName: line.patientName,
        patientCode: line.patientCode,
        status: line.status,
        orderDate: line.eventAt,
        totalSalesValue: 0,
        totalPurchaseValue: 0,
        soldUnits: 0,
        productKeys: new Set(),
        categories: new Set(),
      });
    }

    const item = orders.get(line.prescriptionId);
    if (line.eventAt > item.orderDate) {
      item.orderDate = line.eventAt;
    }
    item.totalSalesValue += Number(line.salesValue || 0);
    item.totalPurchaseValue += Number(line.purchaseValue || 0);
    item.soldUnits += Number(line.quantity || 0);
    item.productKeys.add(line.drugCode || line.drugName);
    item.categories.add(line.category || "Chua phan loai");
  });

  return [...orders.values()]
    .map((item) => ({
      id: item.id,
      orderCode: `RX-${String(item.id).slice(-6).toUpperCase()}`,
      patientName: item.patientName,
      patientCode: item.patientCode,
      status: item.status,
      orderDate: item.orderDate,
      orderDateText: item.orderDate ? item.orderDate.toLocaleString("vi-VN") : "-",
      totalSalesValue: item.totalSalesValue,
      totalPurchaseValue: item.totalPurchaseValue,
      soldUnits: item.soldUnits,
      productCount: item.productKeys.size,
      categories: [...item.categories],
    }))
    .sort((left, right) => new Date(right.orderDate).getTime() - new Date(left.orderDate).getTime());
}

function aggregateTopProducts(lines = []) {
  const products = new Map();

  lines.forEach((line) => {
    const key = String(line.drugCode || line.drugName || "").trim() || "UNKNOWN";
    if (!products.has(key)) {
      products.set(key, {
        key,
        drugCode: line.drugCode || "",
        drugName: line.drugName || line.drugCode || "Thuoc",
        category: line.category || "Chua phan loai",
        soldUnits: 0,
        salesValue: 0,
        purchaseValue: 0,
        orderIds: new Set(),
        remainingStock: line.remainingStock || 0,
      });
    }

    const item = products.get(key);
    item.soldUnits += Number(line.quantity || 0);
    item.salesValue += Number(line.salesValue || 0);
    item.purchaseValue += Number(line.purchaseValue || 0);
    item.orderIds.add(line.prescriptionId);
    item.remainingStock = Number(line.remainingStock || item.remainingStock || 0);
  });

  return [...products.values()]
    .map((item) => ({
      drugCode: item.drugCode,
      drugName: item.drugName,
      category: item.category,
      soldUnits: item.soldUnits,
      orderCount: item.orderIds.size,
      salesValue: item.salesValue,
      purchaseValue: item.purchaseValue,
      remainingStock: item.remainingStock,
    }))
    .sort((left, right) => {
      if (right.salesValue !== left.salesValue) return right.salesValue - left.salesValue;
      return right.soldUnits - left.soldUnits;
    });
}

function summarizeInventory(items = [], category = "") {
  const filteredItems = category ? items.filter((item) => item.category === category) : items;

  return {
    totalProductKinds: items.length,
    totalUnitsInStock: sumBy(items, (item) => item.quantity),
    totalPurchaseValue: sumBy(items, (item) => Number(item.purchasePrice || 0) * Number(item.quantity || 0)),
    totalSellingValue: sumBy(items, (item) => Number(item.sellingPrice || 0) * Number(item.quantity || 0)),
    filteredProductKinds: filteredItems.length,
    filteredUnitsInStock: sumBy(filteredItems, (item) => item.quantity),
    filteredPurchaseValue: sumBy(filteredItems, (item) => Number(item.purchasePrice || 0) * Number(item.quantity || 0)),
    filteredSellingValue: sumBy(filteredItems, (item) => Number(item.sellingPrice || 0) * Number(item.quantity || 0)),
    lowStockCount: filteredItems.filter((item) => Number(item.quantity || 0) <= 10).length,
    activeProductKinds: filteredItems.filter((item) => item.isActive !== false).length,
    categoryCount: new Set(filteredItems.map((item) => item.category).filter(Boolean)).size,
  };
}

async function getPharmacyRevenueAnalytics({
  tenantId,
  category = "",
  overviewRangeDays = DEFAULT_RANGE_DAYS,
  ordersRangeDays = DEFAULT_RANGE_DAYS,
  topRangeDays = 7,
  topLimit = DEFAULT_TOP_LIMIT,
  ordersPage = 1,
  ordersPageSize = DEFAULT_ORDERS_PAGE_SIZE,
}) {
  const selectedCategory = String(category || "").trim();
  const normalizedOverviewRange = normalizeRangeDays(overviewRangeDays, DEFAULT_RANGE_DAYS);
  const normalizedOrdersRange = normalizeRangeDays(ordersRangeDays, DEFAULT_RANGE_DAYS);
  const normalizedTopRange = normalizeRangeDays(topRangeDays, 7);
  const normalizedTopLimit = normalizePositiveInt(topLimit, DEFAULT_TOP_LIMIT, { min: 5, max: MAX_TOP_LIMIT });
  const normalizedOrdersPage = normalizePositiveInt(ordersPage, 1);
  const normalizedOrdersPageSize = normalizePositiveInt(ordersPageSize, DEFAULT_ORDERS_PAGE_SIZE, {
    min: 5,
    max: 20,
  });

  const now = new Date();
  const overviewTrend = buildTrendBuckets(normalizedOverviewRange, now);
  const ordersStart = startOfDay(shiftDays(now, -(normalizedOrdersRange - 1)));
  const topStart = startOfDay(shiftDays(now, -(normalizedTopRange - 1)));
  const queryStart = [overviewTrend.previousStart, ordersStart, topStart].sort((left, right) => left - right)[0];

  const [inventoryItems, prescriptions] = await Promise.all([
    DrugInventory.find({ tenantId, deletedAt: null }).lean(),
    Prescription.find({
      tenantId,
      pharmacyFulfillmentStatus: {
        $in: [PHARMACY_FULFILLMENT_STATUS.PARTIALLY_DISPENSED, PHARMACY_FULFILLMENT_STATUS.DISPENSED],
      },
      $or: [
        { dispensedAt: { $gte: queryStart } },
        { "dispenseEvents.dispensedAt": { $gte: queryStart } },
        { createdAt: { $gte: queryStart } },
      ],
    })
      .populate("patientId", "fullName patientCode")
      .sort({ dispensedAt: -1, createdAt: -1, _id: -1 })
      .lean(),
  ]);

  const inventoryIndexes = buildInventoryIndexes(inventoryItems);
  const allLines = prescriptions.flatMap((prescription) => {
    const medicationMetaMap = buildMedicationMeta(inventoryIndexes, prescription.medications || []);
    return buildPrescriptionLines(prescription, medicationMetaMap);
  });

  const overviewLines = filterLinesByRange(
    allLines,
    overviewTrend.currentStart,
    overviewTrend.currentEnd,
    selectedCategory
  );
  const orderLines = filterLinesByRange(allLines, ordersStart, endOfDay(now), selectedCategory);
  const topLines = filterLinesByRange(allLines, topStart, endOfDay(now), selectedCategory);

  const overviewProductKeys = new Set(
    overviewLines.map((line) => String(line.drugCode || line.drugName || "").trim()).filter(Boolean)
  );

  const recentOrdersAll = aggregateOrders(orderLines);
  const totalOrderPages = Math.max(1, Math.ceil(recentOrdersAll.length / normalizedOrdersPageSize));
  const safeOrdersPage = Math.min(normalizedOrdersPage, totalOrderPages);
  const ordersStartIndex = (safeOrdersPage - 1) * normalizedOrdersPageSize;
  const paginatedOrders = recentOrdersAll.slice(ordersStartIndex, ordersStartIndex + normalizedOrdersPageSize);

  const topProducts = aggregateTopProducts(topLines)
    .slice(0, normalizedTopLimit)
    .map((item, index) => ({ rank: index + 1, ...item }));

  const trendBuckets = overviewTrend.buckets.map((bucket) => {
    const currentLines = filterLinesByRange(allLines, bucket.currentStart, bucket.currentEnd, selectedCategory);
    const previousLines = filterLinesByRange(allLines, bucket.previousStart, bucket.previousEnd, selectedCategory);

    return {
      key: bucket.key,
      label: bucket.label,
      currentPeriodLabel: `${formatDateLabel(bucket.currentStart, {
        day: "2-digit",
        month: "2-digit",
        year: "2-digit",
      })} - ${formatDateLabel(bucket.currentEnd, {
        day: "2-digit",
        month: "2-digit",
        year: "2-digit",
      })}`,
      previousPeriodLabel: `${formatDateLabel(bucket.previousStart, {
        day: "2-digit",
        month: "2-digit",
        year: "2-digit",
      })} - ${formatDateLabel(bucket.previousEnd, {
        day: "2-digit",
        month: "2-digit",
        year: "2-digit",
      })}`,
      currentSalesValue: sumBy(currentLines, (line) => line.salesValue),
      currentPurchaseValue: sumBy(currentLines, (line) => line.purchaseValue),
      currentOrders: new Set(currentLines.map((line) => line.prescriptionId)).size,
      previousSalesValue: sumBy(previousLines, (line) => line.salesValue),
      previousPurchaseValue: sumBy(previousLines, (line) => line.purchaseValue),
      previousOrders: new Set(previousLines.map((line) => line.prescriptionId)).size,
    };
  });

  const inventorySummary = summarizeInventory(inventoryItems, selectedCategory);

  return {
    filters: {
      category: selectedCategory,
      overviewRangeDays: normalizedOverviewRange,
      ordersRangeDays: normalizedOrdersRange,
      topRangeDays: normalizedTopRange,
      topLimit: normalizedTopLimit,
      ordersPage: safeOrdersPage,
      ordersPageSize: normalizedOrdersPageSize,
      rangeOptions: ALLOWED_RANGE_DAYS,
      categoryOptions: Array.from(
        new Set(inventoryItems.map((item) => String(item.category || "").trim()).filter(Boolean))
      ).sort((left, right) => left.localeCompare(right, "vi")),
    },
    overview: {
      totalPurchaseValue: inventorySummary.filteredPurchaseValue,
      totalSalesValue: sumBy(overviewLines, (line) => line.salesValue),
      soldProductKinds: overviewProductKeys.size,
      soldUnits: sumBy(overviewLines, (line) => line.quantity),
      orderCount: new Set(overviewLines.map((line) => line.prescriptionId)).size,
      categoryLabel: selectedCategory || "Tat ca danh muc",
      lowStockCount: inventorySummary.lowStockCount,
    },
    trend: {
      mode: overviewTrend.mode,
      items: trendBuckets,
    },
    orders: {
      items: paginatedOrders,
      pagination: {
        page: safeOrdersPage,
        pageSize: normalizedOrdersPageSize,
        totalItems: recentOrdersAll.length,
        totalPages: totalOrderPages,
      },
    },
    topProducts: {
      items: topProducts,
    },
    stock: inventorySummary,
  };
}

module.exports = {
  ALLOWED_RANGE_DAYS,
  normalizeRangeDays,
  getPharmacyRevenueAnalytics,
};
