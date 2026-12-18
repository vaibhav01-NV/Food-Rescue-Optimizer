/**
 * RFC 4180 CSV parser & exporter with formula-injection protection and
 * row-level validation reporting for donors, NGOs, and allocations.
 */

import { makeId, validateEntity } from "./validation.js";

/**
 * Protect spreadsheet apps from formula injection when users open exported CSVs.
 */
function sanitizeFormulaCell(value) {
  const s = String(value ?? "");
  if (/^[=+\-@\t\r]/.test(s)) {
    return `'${s}`;
  }
  return s;
}

/**
 * Escape a single CSV cell per RFC 4180.
 */
export function encodeCsvCell(value) {
  const safe = sanitizeFormulaCell(value);
  if (/[",\r\n]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

/**
 * Convert header array and row arrays into a CSV string.
 */
export function serializeCsv(headers, rows) {
  const lines = [headers.map(encodeCsvCell).join(",")];
  for (const row of rows) {
    lines.push(row.map(encodeCsvCell).join(","));
  }
  return lines.join("\r\n") + "\r\n";
}

/**
 * Parse an RFC 4180 CSV string into an array of row string arrays.
 * Correctly handles quoted fields, escaped quotes (""), commas inside quotes,
 * and CRLF / LF line endings.
 */
export function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = "";
  let inQuotes = false;

  // Strip optional UTF-8 BOM
  const input = String(text ?? "").replace(/^\uFEFF/, "");

  for (let i = 0; i < input.length; i += 1) {
    const ch = input[i];
    const next = input[i + 1];

    if (inQuotes) {
      if (ch === '"') {
        if (next === '"') {
          field += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(field);
      field = "";
    } else if (ch === "\r" && next === "\n") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
      i += 1;
    } else if (ch === "\n" || ch === "\r") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else {
      field += ch;
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  return rows.filter((r) => r.some((cell) => cell.trim() !== ""));
}

/**
 * Import donors or NGOs from CSV text.
 * Supports flexible header names (e.g. supply/meals/available_meals).
 * Returns { valid: object[], errors: string[], totalRows: number }.
 */
export function parseEntityCsv(csvText, kind, existingList = []) {
  const rows = parseCsv(csvText);
  if (rows.length < 2) {
    return {
      valid: [],
      errors: ["CSV must contain a header row and at least one data row."],
      totalRows: 0,
    };
  }

  const headers = rows[0].map((h) => h.trim().toLowerCase().replace(/\s+/g, "_"));
  const nameIdx = headers.findIndex((h) =>
    ["name", "donor", "donor_name", "ngo", "ngo_name"].includes(h)
  );
  const locIdx = headers.findIndex((h) =>
    ["location", "area", "zone", "address", "city"].includes(h)
  );
  const qtyAliases =
    kind === "donor"
      ? ["supply", "meals", "available_meals", "quantity", "qty"]
      : ["demand", "meals", "required_meals", "quantity", "qty"];
  const qtyIdx = headers.findIndex((h) => qtyAliases.includes(h));

  if (nameIdx === -1 || qtyIdx === -1) {
    const expected = kind === "donor" ? "name,location,supply" : "name,location,demand";
    return {
      valid: [],
      errors: [`Missing required columns. Expected header format: ${expected}`],
      totalRows: rows.length - 1,
    };
  }

  const valid = [];
  const errors = [];
  const workingList = [...existingList];

  for (let r = 1; r < rows.length; r += 1) {
    const cols = rows[r];
    const check = validateEntity({
      name: cols[nameIdx] ?? "",
      location: locIdx >= 0 ? cols[locIdx] ?? "" : "Unspecified",
      quantity: cols[qtyIdx] ?? "",
      kind,
      existingList: workingList,
    });

    if (!check.ok) {
      errors.push(`Row ${r + 1}: ${check.error}`);
      continue;
    }

    const entity = { id: makeId(kind === "donor" ? "d" : "n"), ...check.value };
    valid.push(entity);
    workingList.push(entity);
  }

  return { valid, errors, totalRows: rows.length - 1 };
}

/**
 * Build CSV content for Donors, NGOs, Allocations, and Algorithm Comparison.
 */
export function buildDonorsCsv(donors) {
  return serializeCsv(
    ["name", "location", "supply"],
    donors.map((d) => [d.name, d.location, d.supply])
  );
}

export function buildNgosCsv(ngos) {
  return serializeCsv(
    ["name", "location", "demand"],
    ngos.map((n) => [n.name, n.location, n.demand])
  );
}

export function buildAllocationsCsv(rows, algorithmLabel, costBasisLabel) {
  return serializeCsv(
    [
      "algorithm",
      "donor",
      "donor_location",
      "ngo",
      "ngo_location",
      "meals_allocated",
      "unit_cost_modeled",
      "edge_cost_modeled",
      "cost_basis",
    ],
    rows.map((r) => [
      algorithmLabel,
      r.donor,
      r.donorLocation,
      r.ngo,
      r.ngoLocation,
      r.meals,
      r.unitCost,
      r.edgeCost,
      costBasisLabel,
    ])
  );
}

export function buildComparisonCsv(comparison, costBasisLabel) {
  return serializeCsv(
    [
      "algorithm",
      "meals_delivered",
      "unmet_demand",
      "leftover_supply",
      "total_modeled_cost",
      "cost_basis",
    ],
    [
      [
        "Greedy",
        comparison.greedy.flow,
        comparison.greedy.unmet.reduce((a, b) => a + b, 0),
        comparison.greedy.leftoverSupply.reduce((a, b) => a + b, 0),
        comparison.greedy.cost,
        costBasisLabel,
      ],
      [
        "Min-Cost Max-Flow",
        comparison.mcmf.flow,
        comparison.mcmf.unmet.reduce((a, b) => a + b, 0),
        comparison.mcmf.leftoverSupply.reduce((a, b) => a + b, 0),
        comparison.mcmf.cost,
        costBasisLabel,
      ],
    ]
  );
}

export function buildCostMatrixCsv(donors, ngos, costs) {
  const headers = ["donor\\ngo", ...ngos.map((n) => n.name)];
  const rows = donors.map((d, i) => [d.name, ...ngos.map((_, j) => costs[i][j])]);
  return serializeCsv(headers, rows);
}

/**
 * Trigger a browser file download for a CSV string.
 */
export function downloadCsv(filename, csvContent) {
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
