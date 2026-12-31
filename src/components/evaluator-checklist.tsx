"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  ClipboardCheck,
  RotateCcw,
  X,
} from "lucide-react";
import { useLocale } from "@/components/locale-provider";
import { Badge } from "@/components/ui/badge";
import {
  CHECKLIST_EVENT_NAME,
  EVALUATOR_CHECKLIST_STEPS,
  isChecklistDismissed,
  readCompletedChecklistSteps,
  resetChecklistSteps,
  setChecklistDismissed,
  type ChecklistStepId,
} from "@/lib/demo-checklist";
import { formatLocaleNumber } from "@/lib/i18n/formatters";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";

interface EvaluatorChecklistProps {
  isAuthenticated: boolean;
}

function subscribeChecklistStore(onStoreChange: () => void): () => void {
  window.addEventListener(CHECKLIST_EVENT_NAME, onStoreChange);
  window.addEventListener("storage", onStoreChange);
  return () => {
    window.removeEventListener(CHECKLIST_EVENT_NAME, onStoreChange);
    window.removeEventListener("storage", onStoreChange);
  };
}

function getChecklistSnapshot(): string {
  const dismissed = isChecklistDismissed() ? "1" : "0";
  const completed = readCompletedChecklistSteps().join(",");
  return `${dismissed}|${completed}`;
}

function getChecklistServerSnapshot(): string {
  return "ssr";
}

export function EvaluatorChecklist({
  isAuthenticated: initialAuthenticated,
}: EvaluatorChecklistProps) {
  const [open, setOpen] = React.useState(false);
  const [clientAuthOverride, setClientAuthOverride] = React.useState<
    boolean | undefined
  >(undefined);
  const { locale, messages: t } = useLocale();

  React.useEffect(() => {
    let active = true;
    const supabase = createClient();

    supabase.auth
      .getUser()
      .then(({ data }) => {
        if (active) setClientAuthOverride(Boolean(data.user));
      })
      .catch(() => {});

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (active) setClientAuthOverride(Boolean(session?.user));
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  const isAuthenticated =
    clientAuthOverride !== undefined ? clientAuthOverride : initialAuthenticated;

  const snapshot = React.useSyncExternalStore(
    subscribeChecklistStore,
    getChecklistSnapshot,
    getChecklistServerSnapshot
  );

  if (!isAuthenticated || snapshot === "ssr") {
    return null;
  }

  const [dismissedFlag, completedCsv = ""] = snapshot.split("|");
  if (dismissedFlag === "1") {
    return null;
  }

  const completedSet = new Set<ChecklistStepId>(
    completedCsv
      ? (completedCsv.split(",").filter(Boolean) as ChecklistStepId[])
      : []
  );
  const completedCount = EVALUATOR_CHECKLIST_STEPS.filter((s) =>
    completedSet.has(s.id)
  ).length;
  const totalCount = EVALUATOR_CHECKLIST_STEPS.length;
  const allDone = completedCount === totalCount;
  const progressPct = Math.round((completedCount / totalCount) * 100);

  function handleDismiss() {
    setChecklistDismissed(true);
    setOpen(false);
  }

  function handleReset() {
    resetChecklistSteps();
  }

  return (
    <aside
      aria-label={t.checklist.title}
      className="fixed bottom-3 right-3 z-40 sm:bottom-4 sm:right-4 print:hidden"
    >
      {open ? (
        <div className="w-[340px] max-w-[calc(100vw-1.5rem)] overflow-hidden rounded-xl border border-border bg-card shadow-xl">
          <div className="border-b border-border bg-ink px-4 py-3 text-ink-foreground">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ClipboardCheck className="h-4 w-4 text-on-ink-accent" />
                <span className="text-xs font-bold tracking-tight">
                  {t.checklist.title}
                </span>
                <span className="rounded-sm bg-ink-raised px-1.5 py-0.5 font-mono text-[10px] font-semibold text-on-ink-accent">
                  {formatLocaleNumber(completedCount, locale)}/
                  {formatLocaleNumber(totalCount, locale)}
                </span>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  aria-label="Collapse checklist"
                  onClick={() => setOpen(false)}
                  className="rounded-sm p-1 text-ink-muted hover:bg-ink-raised hover:text-ink-foreground"
                >
                  <ChevronDown className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  aria-label="Dismiss checklist permanently"
                  onClick={handleDismiss}
                  className="rounded-sm p-1 text-ink-muted hover:bg-ink-raised hover:text-ink-foreground"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-ink-raised">
              <div
                className="h-full rounded-full bg-on-ink-accent transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>

          <div className="max-h-[340px] divide-y divide-border overflow-y-auto">
            {EVALUATOR_CHECKLIST_STEPS.map((step, idx) => {
              const done = completedSet.has(step.id);
              const localizedStep = t.checklist.steps.find((s) => s.id === step.id);
              return (
                <div
                  key={step.id}
                  className={cn(
                    "flex items-start gap-2.5 px-3.5 py-2.5 text-xs transition-colors",
                    done && "bg-ok-bg/35"
                  )}
                >
                  <span
                    className={cn(
                      "mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full font-mono text-[10px] font-semibold",
                      done
                        ? "bg-ok text-background"
                        : "border border-border bg-muted text-muted-foreground"
                    )}
                  >
                    {done ? (
                      <Check className="h-2.5 w-2.5" strokeWidth={2.5} />
                    ) : (
                      formatLocaleNumber(idx + 1, locale)
                    )}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div
                      className={cn(
                        "font-semibold",
                        done
                          ? "text-muted-foreground line-through"
                          : "text-foreground"
                      )}
                    >
                      {localizedStep?.title ?? step.title}
                    </div>
                    <p className="mt-0.5 text-[11px] leading-snug text-muted-foreground">
                      {localizedStep?.detail ?? step.detail}
                    </p>
                    {!done && (
                      <Link
                        href={step.href}
                        onClick={() => setOpen(false)}
                        className="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-primary hover:underline"
                      >
                        {localizedStep?.actionLabel ?? step.actionLabel}
                        <ArrowRight className="h-3 w-3" />
                      </Link>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex items-center justify-between border-t border-border bg-muted/40 px-3.5 py-2 text-[11px]">
            {allDone ? (
              <span className="inline-flex items-center gap-1 font-semibold text-ok">
                <CheckCircle2 className="h-3.5 w-3.5" />
                {t.checklist.allDone}
              </span>
            ) : (
              <Badge variant="warning">{t.checklist.autoTracks}</Badge>
            )}
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex cursor-pointer items-center gap-1 font-medium text-muted-foreground hover:text-foreground"
            >
              <RotateCcw className="h-3 w-3" />
              {t.checklist.reset}
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-ink-border bg-ink px-3.5 py-2 text-xs font-semibold text-ink-foreground shadow-lg transition-transform hover:scale-[1.02] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {allDone ? (
            <CheckCircle2 className="h-4 w-4 text-ok" />
          ) : (
            <ClipboardCheck className="h-4 w-4 text-on-ink-accent" />
          )}
          <span>{t.checklist.pillLabel}</span>
          <span className="rounded-full bg-ink-raised px-1.5 py-0.5 font-mono text-[10px] text-on-ink-accent">
            {formatLocaleNumber(completedCount, locale)}/
            {formatLocaleNumber(totalCount, locale)}
          </span>
        </button>
      )}
    </aside>
  );
}
