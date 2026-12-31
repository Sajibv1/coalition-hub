import { getLeaseRemainingMs, isLeaseExpired } from "@/lib/domain/lease";
import { GAP_STATUS_LABELS, LEG_METADATA } from "@/lib/domain/state-machine";
import type { GapCategory } from "@/lib/domain/categories";
import type {
  GapPriority,
  GapStatus,
  HandoffEventType,
  LegType,
  PledgeStatus,
  Sector,
  UserRole,
} from "@/lib/domain/types";
import { formatCategory, formatSector } from "@/lib/utils";
import type { Locale } from "./types";

export function formatLocaleNumber(value: number, locale: Locale): string {
  return new Intl.NumberFormat(locale === "bn" ? "bn-BD" : "en-US").format(value);
}

export const BN_CATEGORIES: Record<GapCategory, string> = {
  water_kits: "বিশুদ্ধ পানি কিট",
  dry_ration_packs: "শুকনো খাবার প্যাকেট",
  blankets: "শীতবস্ত্র ও কম্বল",
  thermal_jackets: "থার্মাল জ্যাকেট ও শীতপোশাক",
  medical_packs: "জরুরি মেডিকেল কিট",
  shelter_tarps: "ত্রিপল ও আশ্রয় সামগ্রী",
  diagnostic_kits: "রোগ নির্ণয় কিট",
  cold_chain_boxes: "কোল্ড-চেইন বক্স",
};

export function formatLocalizedCategory(category: string, locale: Locale): string {
  if (locale === "bn" && category in BN_CATEGORIES) {
    return BN_CATEGORIES[category as GapCategory];
  }
  return formatCategory(category);
}

const BN_SECTORS: Record<Sector, string> = {
  public: "সরকারি দপ্তর",
  private: "বেসরকারি / সিএসআর",
  civil_society: "এনজিও / নাগরিক সমাজ",
};

export function formatLocalizedSector(sector: Sector, locale: Locale): string {
  if (locale === "bn") {
    return BN_SECTORS[sector] ?? sector;
  }
  return formatSector(sector);
}

const EN_ROLES: Record<UserRole, string> = {
  admin: "System Admin",
  coordinator: "Field Coordinator",
  partner: "Partner Org",
};

const BN_ROLES: Record<UserRole, string> = {
  admin: "সিস্টেম অ্যাডমিন",
  coordinator: "মাঠ সমন্বয়কারী",
  partner: "সহযোগী সংস্থা",
};

export function formatLocalizedRole(role: UserRole, locale: Locale): string {
  return locale === "bn" ? BN_ROLES[role] : EN_ROLES[role];
}

const BN_STATUS_LABELS: Record<GapStatus, string> = {
  open: "উন্মুক্ত",
  partially_committed: "আংশিক নিশ্চিত",
  coalition_ready: "জোট প্রস্তুত",
  in_transit: "পথে আছে",
  verified: "যাচাইকৃত",
};

const EN_STATUS_SHORT: Record<GapStatus, string> = {
  open: "Open",
  partially_committed: "Partial",
  coalition_ready: "Ready",
  in_transit: "Transit",
  verified: "Verified",
};

const BN_STATUS_SHORT: Record<GapStatus, string> = {
  open: "উন্মুক্ত",
  partially_committed: "আংশিক",
  coalition_ready: "প্রস্তুত",
  in_transit: "পথে",
  verified: "যাচাইকৃত",
};

export function formatLocalizedStatus(status: GapStatus, locale: Locale): string {
  return locale === "bn" ? BN_STATUS_LABELS[status] : GAP_STATUS_LABELS[status];
}

export function formatLocalizedStatusShort(status: GapStatus, locale: Locale): string {
  return locale === "bn" ? BN_STATUS_SHORT[status] : EN_STATUS_SHORT[status];
}

const EN_PRIORITY: Record<GapPriority, string> = {
  critical: "Critical",
  high: "High",
  medium: "Medium",
};

const BN_PRIORITY: Record<GapPriority, string> = {
  critical: "অতি জরুরি",
  high: "জরুরি",
  medium: "মাঝারি",
};

export function formatLocalizedPriority(priority: GapPriority, locale: Locale): string {
  return locale === "bn" ? BN_PRIORITY[priority] : EN_PRIORITY[priority];
}

const BN_PLEDGE_STATUS: Record<PledgeStatus, string> = {
  pledged: "প্রতিশ্রুত",
  dispatched: "পাঠানো হয়েছে",
  confirmed: "নিশ্চিত",
};

export function formatLocalizedPledgeStatus(
  status: PledgeStatus,
  locale: Locale
): string {
  if (locale === "bn") return BN_PLEDGE_STATUS[status] ?? status;
  return status.charAt(0).toUpperCase() + status.slice(1);
}

const BN_LEGS: Record<
  LegType,
  {
    label: string;
    shortLabel: string;
    recommendedSectorLabel: string;
    description: string;
  }
> = {
  funding_transport: {
    label: "অর্থায়ন ও পরিবহন",
    shortLabel: "পরিবহন",
    recommendedSectorLabel: "বেসরকারি / সিএসআর",
    description: "পণ্যবাহী ট্রাক, জ্বালানি সহায়তা, কোল্ড-চেইন ভ্যান বা পরিবহন ব্যয় বহন।",
  },
  supplies: {
    label: "ত্রাণ সামগ্রী ও মজুত",
    shortLabel: "সামগ্রী",
    recommendedSectorLabel: "এনজিও / নাগরিক সমাজ",
    description: "গুদামে প্রস্তুত বিশুদ্ধ পানি, শুকনো খাবার, শীতবস্ত্র বা মেডিকেল কিট।",
  },
  last_mile_delivery: {
    label: "মাঠপর্যায়ে বিতরণ",
    shortLabel: "মাঠ বিতরণ",
    recommendedSectorLabel: "সরকারি দপ্তর ও স্বেচ্ছাসেবক",
    description: "স্থানীয় তালিকা যাচাই, গ্রহণ এবং সরাসরি উপকারভোগীর হাতে পৌঁছে দেওয়া।",
  },
};

export function formatLocalizedLeg(leg: LegType, locale: Locale) {
  if (locale === "bn") return BN_LEGS[leg];
  const en = LEG_METADATA[leg];
  return {
    label: en.label,
    shortLabel: en.shortLabel,
    recommendedSectorLabel: en.recommendedSectorLabel,
    description: en.description,
  };
}

const BN_EVENT_LABELS: Record<HandoffEventType, string> = {
  gap_created: "নতুন চাহিদা নথিভুক্ত",
  lease_claimed: "দায়িত্ব লক গৃহীত",
  lease_released: "দায়িত্ব অবমুক্ত",
  pledge_added: "যৌথ অঙ্গীকার যুক্ত",
  handoff_code_issued: "হস্তান্তর কোড জারি",
  handoff_verified: "মাঠপর্যায়ে হস্তান্তর যাচাইকৃত",
};

export function formatLocalizedEventType(
  eventType: HandoffEventType,
  locale: Locale
): string {
  return locale === "bn" ? BN_EVENT_LABELS[eventType] ?? eventType : eventType;
}

export function formatLocalizedLeaseCountdown(
  leaseExpiresAt: string | null | undefined,
  locale: Locale,
  now: Date = new Date()
): string {
  if (!leaseExpiresAt) {
    return locale === "bn" ? "কোনো চলমান দায়িত্ব নেই" : "No active lease";
  }

  if (isLeaseExpired(leaseExpiresAt, now)) {
    return locale === "bn" ? "মেয়াদ শেষ (পুনরায় উন্মুক্ত)" : "Expired (re-opened)";
  }

  const remainingMs = getLeaseRemainingMs(leaseExpiresAt, now);
  const totalMinutes = Math.max(1, Math.ceil(remainingMs / 60_000));
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;

  if (locale === "bn") {
    if (hours > 0 && minutes > 0) {
      return `${formatLocaleNumber(hours, "bn")} ঘণ্টা ${formatLocaleNumber(minutes, "bn")} মি. বাকি`;
    }
    if (hours > 0) {
      return `${formatLocaleNumber(hours, "bn")} ঘণ্টা বাকি`;
    }
    return `${formatLocaleNumber(minutes, "bn")} মিনিট বাকি`;
  }

  if (hours > 0 && minutes > 0) return `${hours}h ${minutes}m left`;
  if (hours > 0) return `${hours}h left`;
  return `${minutes}m left`;
}

export function formatLocalizedTimestamp(
  value: string | null | undefined,
  locale: Locale
): string {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";
  return new Intl.DateTimeFormat(locale === "bn" ? "bn-BD" : "en-US", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

const BN_SCENARIO_BY_SLUG: Record<string, { title: string; description: string }> = {
  "monsoon-response-synthetic": {
    title: "বর্ষাকালীন জরুরি সাড়া (ডেমো জেলা)",
    description:
      "নদীতীরবর্তী ওয়ার্ডগুলোতে বিশুদ্ধ পানি, শুকনো খাবার ও মেডিকেল কিট সমন্বয়ের কৃত্রিম ডেমো দৃশ্যপট।",
  },
  "winter-blanket-northern": {
    title: "উত্তরাঞ্চল শীতবস্ত্র বিতরণ অভিযান",
    description:
      "শৈত্যপ্রবাহে দুর্গম চরাঞ্চল ও ক্লাস্টারে কম্বল সংগ্রহ, পরিবহন ও মাঠপর্যায়ে বিতরণের ডেমো।",
  },
  "rural-mobile-medical": {
    title: "গ্রামীণ ভ্রাম্যমাণ মেডিকেল ক্যাম্প",
    description:
      "প্রান্তিক স্বাস্থ্যকেন্দ্রে রোগ নির্ণয় কিট, ভ্রাম্যমাণ গাড়ি ও স্বেচ্ছাসেবক সমন্বয়ের ডেমো।",
  },
};

export function localizeScenario(
  scenario: { slug: string; title: string; description?: string },
  locale: Locale
): { title: string; description: string } {
  if (locale === "bn" && BN_SCENARIO_BY_SLUG[scenario.slug]) {
    return BN_SCENARIO_BY_SLUG[scenario.slug];
  }
  return {
    title: scenario.title.replace(/\s*\u2014\s*/g, " · "),
    description: (scenario.description ?? "").replace(/\s*\u2014\s*/g, ", "),
  };
}

const BN_ORG_NAMES: Record<string, string> = {
  "District Coordination Secretariat (Synthetic)": "জেলা সমন্বয় সচিবালয় (ডেমো)",
  "Delta Civil Relief Network (Synthetic)": "ডেল্টা নাগরিক ত্রাণ নেটওয়ার্ক (ডেমো)",
  "Apex Logistics & CSR Corp (Synthetic)": "অ্যাপেক্স লজিস্টিকস ও সিএসআর (ডেমো)",
  "Community Youth Volunteer Corps (Synthetic)": "স্থানীয় যুব স্বেচ্ছাসেবক দল (ডেমো)",
};

export function localizeOrgName(
  name: string | null | undefined,
  locale: Locale,
  stripSynthetic = false
): string {
  if (!name) return locale === "bn" ? "নির্ধারিত নয়" : "None";
  if (locale === "bn" && BN_ORG_NAMES[name]) {
    return stripSynthetic
      ? BN_ORG_NAMES[name].replace(" (ডেমো)", "")
      : BN_ORG_NAMES[name];
  }
  return stripSynthetic ? name.replace(" (Synthetic)", "") : name;
}

const BN_DEMO_BY_EMAIL: Record<
  string,
  { label: string; permissionsSummary: string }
> = {
  "admin@coalitionhub.demo": {
    label: "সিস্টেম অ্যাডমিন",
    permissionsSummary: "দৃশ্যপট · সংস্থা পরিচালনা · লক অবমুক্তি · ৪ডব্লিউ রিপোর্ট",
  },
  "coordinator@coalitionhub.demo": {
    label: "মাঠ সমন্বয়কারী",
    permissionsSummary: "নতুন চাহিদা যোগ · হস্তান্তর কোড জারি ও যাচাই · ৪ডব্লিউ রিপোর্ট",
  },
  "ngo@coalitionhub.demo": {
    label: "এনজিও সহযোগী (সামগ্রী)",
    permissionsSummary: "দায়িত্ব লক · ত্রাণ সামগ্রী অঙ্গীকার · হস্তান্তর যাচাই",
  },
  "corporate@coalitionhub.demo": {
    label: "কর্পোরেট সিএসআর (পরিবহন)",
    permissionsSummary: "দায়িত্ব লক · পরিবহন অঙ্গীকার · ৪0৯ সংঘাত পরীক্ষা",
  },
};

export function localizeDemoAccount(
  account: {
    email: string;
    label: string;
    orgName: string;
    permissionsSummary: string;
  },
  locale: Locale
) {
  if (locale === "bn" && BN_DEMO_BY_EMAIL[account.email]) {
    return {
      label: BN_DEMO_BY_EMAIL[account.email].label,
      orgName: localizeOrgName(account.orgName, "bn"),
      permissionsSummary: BN_DEMO_BY_EMAIL[account.email].permissionsSummary,
    };
  }
  return {
    label: account.label,
    orgName: account.orgName,
    permissionsSummary: account.permissionsSummary,
  };
}
