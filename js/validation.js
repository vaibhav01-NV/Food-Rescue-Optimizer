/**
 * Input validation and safe text helpers for Food Rescue Optimizer.
 */

export const LIMITS = {
  MAX_NAME_LENGTH: 80,
  MAX_LOCATION_LENGTH: 100,
  MAX_QUANTITY: 1_000_000,
  MAX_COST: 1_000_000,
};

/**
 * Validate a donor or NGO entry before adding or updating.
 * Returns { ok: boolean, error?: string, value?: object }.
 */
export function validateEntity({
  name,
  location,
  quantity,
  kind, // "donor" | "ngo"
  existingList,
  ignoreId = null,
}) {
  const label = kind === "donor" ? "Donor" : "NGO";
  const qtyLabel = kind === "donor" ? "Supply" : "Demand";
  const cleanName = String(name ?? "").trim();
  const cleanLocation = String(location ?? "").trim();

  if (!cleanName) {
    return { ok: false, error: `${label} name is required.` };
  }
  if (cleanName.length > LIMITS.MAX_NAME_LENGTH) {
    return {
      ok: false,
      error: `${label} name must be ${LIMITS.MAX_NAME_LENGTH} characters or fewer.`,
    };
  }
  const normalizedTarget = cleanName.toLowerCase();
  const duplicate = existingList.some(
    (item) => item.id !== ignoreId && item.name.trim().toLowerCase() === normalizedTarget
  );
  if (duplicate) {
    return {
      ok: false,
      error: `A ${label.toLowerCase()} named "${cleanName}" already exists. Please choose a unique name.`,
    };
  }

  if (cleanLocation.length > LIMITS.MAX_LOCATION_LENGTH) {
    return {
      ok: false,
      error: `Location must be ${LIMITS.MAX_LOCATION_LENGTH} characters or fewer.`,
    };
  }

  const rawQty = String(quantity ?? "").trim();
  if (!rawQty) {
    return { ok: false, error: `${qtyLabel} meal count is required.` };
  }
  const parsedQty = Number(rawQty);
  if (!Number.isFinite(parsedQty) || !Number.isInteger(parsedQty)) {
    return { ok: false, error: `${qtyLabel} must be a whole number (integer).` };
  }
  if (parsedQty <= 0) {
    return { ok: false, error: `${qtyLabel} must be greater than 0.` };
  }
  if (parsedQty > LIMITS.MAX_QUANTITY) {
    return {
      ok: false,
      error: `${qtyLabel} must not exceed ${LIMITS.MAX_QUANTITY.toLocaleString()} meals.`,
    };
  }

  const fieldName = kind === "donor" ? "supply" : "demand";
  return {
    ok: true,
    value: {
      name: cleanName,
      location: cleanLocation || "Unspecified",
      [fieldName]: parsedQty,
    },
  };
}

/**
 * Validate a single editable cost matrix value.
 */
export function validateCostValue(rawValue) {
  const str = String(rawValue ?? "").trim();
  if (str === "") {
    return { ok: false, error: "Cost cannot be empty." };
  }
  const num = Number(str);
  if (!Number.isFinite(num)) {
    return { ok: false, error: "Cost must be a valid number." };
  }
  if (num < 0) {
    return { ok: false, error: "Cost cannot be negative." };
  }
  if (num > LIMITS.MAX_COST) {
    return { ok: false, error: `Cost cannot exceed ${LIMITS.MAX_COST.toLocaleString()}.` };
  }
  return { ok: true, value: Math.round(num * 100) / 100 };
}

/**
 * Escape HTML special characters when building safe template strings.
 */
export function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Generate a collision-free client-side ID.
 */
export function makeId(prefix = "item") {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now().toString(36)}-${rand}`;
}

/**
 * Validate the role-selection onboarding / edit-profile form.
 * role: "donor" | "ngo"
 */
export function validateProfileForm({
  role,
  contactName,
  orgName,
  location,
  quantity,
}) {
  if (role !== "donor" && role !== "ngo") {
    return {
      ok: false,
      errors: { role: "Please choose a role: Food donor or NGO representative." },
    };
  }

  const errors = {};
  const cleanContact = String(contactName ?? "").trim();
  const cleanOrg = String(orgName ?? "").trim();
  const cleanLocation = String(location ?? "").trim();
  const rawQty = String(quantity ?? "").trim();

  const orgLabel = role === "donor" ? "Donor organization or business name" : "NGO name";
  const qtyLabel = role === "donor" ? "Available meal quantity" : "Meal quantity needed";

  if (!cleanContact) {
    errors.contactName = "Please enter your contact name.";
  } else if (cleanContact.length > LIMITS.MAX_NAME_LENGTH) {
    errors.contactName = `Contact name must be ${LIMITS.MAX_NAME_LENGTH} characters or fewer.`;
  }

  if (!cleanOrg) {
    errors.orgName = `Please enter the ${orgLabel.toLowerCase()}.`;
  } else if (cleanOrg.length > LIMITS.MAX_NAME_LENGTH) {
    errors.orgName = `${orgLabel} must be ${LIMITS.MAX_NAME_LENGTH} characters or fewer.`;
  }

  if (!cleanLocation) {
    errors.location = "Please enter a location or neighborhood.";
  } else if (cleanLocation.length > LIMITS.MAX_LOCATION_LENGTH) {
    errors.location = `Location must be ${LIMITS.MAX_LOCATION_LENGTH} characters or fewer.`;
  }

  let parsedQty = NaN;
  if (!rawQty) {
    errors.quantity = `Please enter the ${qtyLabel.toLowerCase()}.`;
  } else {
    parsedQty = Number(rawQty);
    if (!Number.isFinite(parsedQty) || !Number.isInteger(parsedQty)) {
      errors.quantity = `${qtyLabel} must be a whole number (no decimals).`;
    } else if (parsedQty <= 0) {
      errors.quantity = `${qtyLabel} must be at least 1 meal.`;
    } else if (parsedQty > LIMITS.MAX_QUANTITY) {
      errors.quantity = `${qtyLabel} must not exceed ${LIMITS.MAX_QUANTITY.toLocaleString()} meals.`;
    }
  }

  if (Object.keys(errors).length > 0) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    value: {
      role,
      contactName: cleanContact,
      orgName: cleanOrg,
      location: cleanLocation,
      quantity: parsedQty,
    },
  };
}

