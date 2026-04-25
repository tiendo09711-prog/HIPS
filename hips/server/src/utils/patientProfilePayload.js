function trimText(value) {
  return String(value || "").trim();
}

function buildInitialRegistrationPlace(input = {}) {
  const wardName = trimText(input.initialRegistrationWardName);
  const provinceName = trimText(input.initialRegistrationProvinceName);
  const place = trimText(input.initialRegistrationPlace);

  if (wardName && provinceName) {
    return `${wardName}, ${provinceName}`;
  }

  return place;
}

function normalizeProfileFields(input = {}) {
  return {
    address: trimText(input.address),
    identityNo: trimText(input.identityNo),
    identityDocument: trimText(input.identityDocument) || (trimText(input.identityNo) ? "Căn cước công dân" : ""),
    healthInsurance: {
      insuranceObject: trimText(input.healthInsurance?.insuranceObject),
      cardNumber: trimText(input.healthInsurance?.cardNumber),
      initialRegistrationPlace: buildInitialRegistrationPlace({
        initialRegistrationPlace: input.healthInsurance?.initialRegistrationPlace,
        initialRegistrationProvinceName: input.healthInsurance?.initialRegistrationProvinceName,
        initialRegistrationWardName: input.healthInsurance?.initialRegistrationWardName,
      }),
      benefitLevel: trimText(input.healthInsurance?.benefitLevel),
      referralPaper: trimText(input.healthInsurance?.referralPaper),
    },
  };
}

function hasMeaningfulValue(value) {
  if (typeof value === "string") return Boolean(trimText(value));
  if (Array.isArray(value)) return value.length > 0;
  if (value && typeof value === "object") {
    return Object.values(value).some((item) => hasMeaningfulValue(item));
  }
  return Boolean(value);
}

function mergeProfileFields(target, source = {}, overwrite = false) {
  if (!target || !source) return false;

  const nextHealthInsurance = {
    ...(target.healthInsurance?.toObject?.() || target.healthInsurance || {}),
  };

  let changed = false;
  const scalarFields = ["address", "identityNo", "identityDocument"];

  scalarFields.forEach((field) => {
    const incoming = trimText(source[field]);
    if (!hasMeaningfulValue(incoming)) return;
    if (overwrite || !hasMeaningfulValue(target[field])) {
      if (target[field] !== incoming) {
        target[field] = incoming;
        changed = true;
      }
    }
  });

  const healthInsuranceFields = [
    "insuranceObject",
    "cardNumber",
    "initialRegistrationPlace",
    "benefitLevel",
    "referralPaper",
  ];

  healthInsuranceFields.forEach((field) => {
    const incoming = trimText(source.healthInsurance?.[field]);
    if (!hasMeaningfulValue(incoming)) return;
    if (overwrite || !hasMeaningfulValue(nextHealthInsurance[field])) {
      if (nextHealthInsurance[field] !== incoming) {
        nextHealthInsurance[field] = incoming;
        changed = true;
      }
    }
  });

  if (changed) {
    target.healthInsurance = nextHealthInsurance;
  }

  return changed;
}

module.exports = {
  trimText,
  normalizeProfileFields,
  mergeProfileFields,
  buildInitialRegistrationPlace,
};
