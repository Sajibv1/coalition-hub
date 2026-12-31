export interface GeoPoint {
  lat: number;
  lng: number;
  regionLabel: string;
}

/**
 * Representative synthetic coordinates inside Bangladesh for the 13 pre-seeded demo zones.
 * Explicitly synthetic demonstration coordinates (not tied to real emergency incidents).
 */
const SYNTHETIC_ZONE_COORDS: Record<string, GeoPoint> = {
  // Scenario 1: Monsoon Response (Sunamganj / Sylhet haor river belt)
  "UPZ-01-W03": { lat: 25.072, lng: 91.395, regionLabel: "Haor Basin (Synthetic)" },
  "UPZ-01-W05": { lat: 25.041, lng: 91.472, regionLabel: "Haor Basin (Synthetic)" },
  "UPZ-02-W01": { lat: 24.968, lng: 91.318, regionLabel: "Haor Basin (Synthetic)" },
  "UPZ-02-W04": { lat: 24.922, lng: 91.448, regionLabel: "Haor Basin (Synthetic)" },
  "UPZ-03-W02": { lat: 24.889, lng: 91.575, regionLabel: "Haor Basin (Synthetic)" },
  "UPZ-03-W06": { lat: 24.948, lng: 91.662, regionLabel: "Haor Basin (Synthetic)" },
  "UPZ-04-W01": { lat: 24.828, lng: 91.392, regionLabel: "Haor Basin (Synthetic)" },

  // Scenario 2: Winter Blanket Drive (Rangpur / Kurigram northern belt)
  "NB-01-S02": { lat: 25.812, lng: 89.648, regionLabel: "Northern Belt (Synthetic)" },
  "NB-02-S04": { lat: 25.925, lng: 89.442, regionLabel: "Northern Belt (Synthetic)" },
  "NB-03-S01": { lat: 25.744, lng: 89.265, regionLabel: "Northern Belt (Synthetic)" },

  // Scenario 3: Rural Mobile Medical Camp (Netrokona / Mymensingh belt)
  "RM-01-C01": { lat: 24.882, lng: 90.728, regionLabel: "Rural Belt (Synthetic)" },
  "RM-02-C03": { lat: 24.756, lng: 90.895, regionLabel: "Rural Belt (Synthetic)" },
  "RM-03-C02": { lat: 24.645, lng: 90.642, regionLabel: "Rural Belt (Synthetic)" },
};

const SCENARIO_CENTERS: Record<
  string,
  { lat: number; lng: number; regionLabel: string }
> = {
  "monsoon-response-synthetic": {
    lat: 24.95,
    lng: 91.46,
    regionLabel: "Haor Basin (Synthetic)",
  },
  "winter-blanket-northern": {
    lat: 25.82,
    lng: 89.45,
    regionLabel: "Northern Belt (Synthetic)",
  },
  "rural-mobile-medical": {
    lat: 24.76,
    lng: 90.76,
    regionLabel: "Rural Belt (Synthetic)",
  },
};

function hashString(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

/**
 * Resolves a deterministic synthetic Bangladesh coordinate for any zone_code and scenario slug.
 * Known demo zones map to curated cluster points; coordinator-added zones jitter cleanly
 * around their scenario's regional center.
 */
export function getSyntheticZoneCoordinates(
  zoneCode: string,
  scenarioSlug?: string | null
): GeoPoint {
  const normalized = zoneCode.trim().toUpperCase();
  if (SYNTHETIC_ZONE_COORDS[normalized]) {
    return SYNTHETIC_ZONE_COORDS[normalized];
  }

  const base = (scenarioSlug && SCENARIO_CENTERS[scenarioSlug]) || {
    lat: 23.81,
    lng: 90.41,
    regionLabel: "Synthetic District",
  };

  const h1 = hashString(normalized);
  const h2 = hashString(`${normalized}:lng`);
  const dLat = ((h1 % 1000) / 1000 - 0.5) * 0.24;
  const dLng = ((h2 % 1000) / 1000 - 0.5) * 0.32;

  return {
    lat: Number((base.lat + dLat).toFixed(4)),
    lng: Number((base.lng + dLng).toFixed(4)),
    regionLabel: base.regionLabel,
  };
}
