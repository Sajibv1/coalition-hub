/**
 * Single source of truth for regional gap categories.
 *
 * Mirrored by the `gaps_category_allowed` CHECK constraint in
 * supabase/migrations/202612310003_handoff_secret_isolation.sql.
 * tests/domain.test.ts asserts that the SQL list, this list, and the Bangla
 * label map stay identical.
 */
export const GAP_CATEGORIES = [
  "water_kits",
  "dry_ration_packs",
  "blankets",
  "thermal_jackets",
  "medical_packs",
  "shelter_tarps",
  "diagnostic_kits",
  "cold_chain_boxes",
] as const;

export type GapCategory = (typeof GAP_CATEGORIES)[number];

export function isGapCategory(value: string): value is GapCategory {
  return (GAP_CATEGORIES as readonly string[]).includes(value);
}
