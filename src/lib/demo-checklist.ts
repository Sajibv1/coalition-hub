export type ChecklistStepId =
  | "expired_lease_inspected"
  | "race_tested"
  | "coalition_pledged"
  | "handoff_verified"
  | "exported_4w";

export interface ChecklistStepDef {
  id: ChecklistStepId;
  title: string;
  detail: string;
  actionLabel: string;
  href: string;
}

export const EVALUATOR_CHECKLIST_STEPS: readonly ChecklistStepDef[] = [
  {
    id: "expired_lease_inspected",
    title: "Inspect auto-reopened expired lease",
    detail: "Open Embankment Sector 04 (UPZ-02-W04) or switch scenarios on the live board.",
    actionLabel: "Open board",
    href: "/dashboard?scenario=monsoon-response-synthetic",
  },
  {
    id: "race_tested",
    title: "Verify atomic 409 concurrency lock",
    detail: "Run the Live 409 Race Simulator (or claim a locked gap as another org).",
    actionLabel: "Run race test",
    href: "/dashboard?race=1#race-simulator",
  },
  {
    id: "coalition_pledged",
    title: "Contribute to a 3-leg coalition",
    detail: "Switch demo roles in the navbar and pledge a missing sector leg on any open gap.",
    actionLabel: "View gaps",
    href: "/dashboard",
  },
  {
    id: "handoff_verified",
    title: "Verify SHA-256 chain-of-custody",
    detail: "Issue a handoff code or verify demo code CH-7492 on Bridge Point Relief Hub.",
    actionLabel: "Open in-transit gap",
    href: "/dashboard?status=in_transit",
  },
  {
    id: "exported_4w",
    title: "Download sanitized 4W report",
    detail: "Export live Who / What / Where / When coordination data as CSV or JSON.",
    actionLabel: "Go to export",
    href: "/dashboard",
  },
] as const;

const STORAGE_KEY = "coalitionhub.evaluator_checklist.v1";
const DISMISSED_KEY = "coalitionhub.evaluator_checklist.dismissed.v1";
export const CHECKLIST_EVENT_NAME = "coalitionhub:checklist-updated";

export function readCompletedChecklistSteps(): ChecklistStepId[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as ChecklistStepId[]) : [];
  } catch {
    return [];
  }
}

export function markChecklistStep(step: ChecklistStepId): void {
  if (typeof window === "undefined") return;
  try {
    const current = new Set<ChecklistStepId>(readCompletedChecklistSteps());
    if (current.has(step)) return;
    current.add(step);
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify([...current]));
    window.dispatchEvent(
      new CustomEvent(CHECKLIST_EVENT_NAME, { detail: { step, completed: [...current] } })
    );
  } catch {
    // Ignore storage errors in private browsing
  }
}

export function resetChecklistSteps(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(STORAGE_KEY);
    window.dispatchEvent(
      new CustomEvent(CHECKLIST_EVENT_NAME, { detail: { completed: [] } })
    );
  } catch {
    // Ignore storage errors
  }
}

export function isChecklistDismissed(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(DISMISSED_KEY) === "1";
  } catch {
    return false;
  }
}

export function setChecklistDismissed(dismissed: boolean): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(DISMISSED_KEY, dismissed ? "1" : "0");
    window.dispatchEvent(new CustomEvent(CHECKLIST_EVENT_NAME));
  } catch {
    // Ignore storage errors
  }
}
