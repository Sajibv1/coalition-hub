import { z } from "zod";
import { GAP_CATEGORIES } from "./categories";
import type { GapPriority } from "./types";

export const VALID_IMPORT_CATEGORIES = GAP_CATEGORIES;

export const bulkGapRowSchema = z.object({
  zone_code: z.string().trim().min(2).max(32),
  zone_name: z.string().trim().min(2).max(120),
  category: z.enum(VALID_IMPORT_CATEGORIES),
  quantity_needed: z.coerce.number().int().min(1).max(100_000),
  priority: z.enum(["critical", "high", "medium"]).default("high"),
});

export type BulkGapRow = z.infer<typeof bulkGapRowSchema>;

export interface CsvImportPreviewRow {
  lineNumber: number;
  raw: Record<string, string>;
  parsed: BulkGapRow | null;
  errors: string[];
  duplicateWarning: boolean;
}

export const SAMPLE_IMPORT_CSV = [
  "zone_code,zone_name,category,quantity_needed,priority",
  "UPZ-05-W01,East Char Relief Point,water_kits,320,critical",
  "UPZ-05-W02,South Embankment Camp,dry_ration_packs,240,high",
  "UPZ-05-W03,West Ferry Health Post,medical_packs,150,high",
].join("\n");

function parseCsvLine(line: string): string[] {
  const cells: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === "," && !inQuotes) {
      cells.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  cells.push(current.trim());
  return cells;
}

function normalizeCategory(raw: string): string {
  const clean = raw.trim().toLowerCase().replace(/[\s-]+/g, "_");
  if ((VALID_IMPORT_CATEGORIES as readonly string[]).includes(clean)) {
    return clean;
  }
  if (clean.includes("water")) return "water_kits";
  if (clean.includes("ration") || clean.includes("food")) return "dry_ration_packs";
  if (clean.includes("jacket") || clean.includes("thermal")) return "thermal_jackets";
  if (clean.includes("blanket") || clean.includes("winter")) return "blankets";
  if (clean.includes("med")) return "medical_packs";
  if (clean.includes("tarp") || clean.includes("shelter")) return "shelter_tarps";
  if (clean.includes("diag")) return "diagnostic_kits";
  if (clean.includes("cold") || clean.includes("vaccine")) return "cold_chain_boxes";
  return clean;
}

function normalizePriority(raw: string): GapPriority | string {
  const clean = raw.trim().toLowerCase();
  if (clean === "critical" || clean === "urgent") return "critical";
  if (clean === "high") return "high";
  if (clean === "medium" || clean === "normal" || clean === "low") return "medium";
  return clean || "high";
}

/**
 * Parses a coordinator CSV file into validated preview rows with duplicate zone_code detection.
 * Supports flexible header names (e.g. `zone_code`/`code`, `quantity_needed`/`quantity`/`qty`).
 */
export function parseBulkGapCsv(
  csvText: string,
  existingZoneCodes: readonly string[] = []
): CsvImportPreviewRow[] {
  const lines = csvText
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (lines.length < 2) {
    return [];
  }

  const headers = parseCsvLine(lines[0]).map((h) =>
    h.toLowerCase().replace(/[\s-]+/g, "_")
  );

  const existingSet = new Set(existingZoneCodes.map((c) => c.trim().toUpperCase()));
  const seenInFile = new Set<string>();
  const rows: CsvImportPreviewRow[] = [];

  for (let i = 1; i < lines.length && rows.length < 50; i += 1) {
    const cells = parseCsvLine(lines[i]);
    const rawMap: Record<string, string> = {};
    headers.forEach((h, idx) => {
      rawMap[h] = cells[idx] ?? "";
    });

    const candidate = {
      zone_code: (rawMap.zone_code || rawMap.code || rawMap.ward_code || "").toUpperCase(),
      zone_name: rawMap.zone_name || rawMap.zone || rawMap.ward || rawMap.location || "",
      category: normalizeCategory(rawMap.category || rawMap.item || rawMap.resource || ""),
      quantity_needed: rawMap.quantity_needed || rawMap.quantity || rawMap.qty || rawMap.units || "",
      priority: normalizePriority(rawMap.priority || "high"),
    };

    const result = bulkGapRowSchema.safeParse(candidate);
    const errors: string[] = [];

    if (!result.success) {
      for (const issue of result.error.issues) {
        const field = issue.path.join(".") || "row";
        errors.push(`${field}: ${issue.message}`);
      }
    }

    const codeKey = candidate.zone_code.trim().toUpperCase();
    const duplicateWarning =
      Boolean(codeKey) && (existingSet.has(codeKey) || seenInFile.has(codeKey));
    if (codeKey) {
      seenInFile.add(codeKey);
    }

    rows.push({
      lineNumber: i + 1,
      raw: rawMap,
      parsed: result.success ? result.data : null,
      errors,
      duplicateWarning,
    });
  }

  return rows;
}
