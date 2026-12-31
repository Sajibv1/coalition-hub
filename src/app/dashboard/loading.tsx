import { Card } from "@/components/ui/card";

export default function DashboardLoading() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading live board"
      className="mx-auto max-w-7xl space-y-5 px-4 py-6 sm:px-6 lg:px-8"
    >
      {/* Header skeleton */}
      <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
        <div className="space-y-2.5">
          <div className="flex items-center gap-2">
            <div className="h-4 w-20 animate-pulse rounded bg-muted" />
            <div className="h-5 w-28 animate-pulse rounded bg-muted" />
          </div>
          <div className="h-8 w-72 max-w-full animate-pulse rounded-md bg-muted" />
          <div className="h-4 w-96 max-w-full animate-pulse rounded bg-muted/80" />
        </div>
        <div className="grid grid-cols-2 gap-2 sm:flex">
          <div className="h-9 w-full animate-pulse rounded-md bg-muted sm:w-28" />
          <div className="h-9 w-full animate-pulse rounded-md bg-muted sm:w-28" />
          <div className="h-9 w-full animate-pulse rounded-md bg-muted sm:w-24" />
          <div className="h-9 w-full animate-pulse rounded-md bg-muted sm:w-24" />
        </div>
      </div>

      {/* Scenario tabs skeleton */}
      <div className="flex gap-3 border-b border-border pb-3">
        <div className="h-5 w-44 animate-pulse rounded bg-muted" />
        <div className="h-5 w-40 animate-pulse rounded bg-muted/70" />
        <div className="hidden h-5 w-36 animate-pulse rounded bg-muted/60 sm:block" />
      </div>

      {/* KPI rail + chart skeleton */}
      <Card className="overflow-hidden">
        <div className="grid lg:grid-cols-12">
          <div className="grid grid-cols-2 divide-x divide-y divide-border sm:grid-cols-4 sm:divide-y-0 lg:col-span-7">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="space-y-3 p-4 sm:p-5">
                <div className="h-3.5 w-24 animate-pulse rounded bg-muted" />
                <div className="h-8 w-12 animate-pulse rounded bg-muted" />
              </div>
            ))}
          </div>
          <div className="border-t border-border p-4 sm:p-5 lg:col-span-5 lg:border-l lg:border-t-0">
            <div className="h-4 w-32 animate-pulse rounded bg-muted" />
            <div className="mt-4 flex h-32 items-end gap-4 px-2">
              <div className="h-16 flex-1 animate-pulse rounded-t bg-muted" />
              <div className="h-24 flex-1 animate-pulse rounded-t bg-muted" />
              <div className="h-12 flex-1 animate-pulse rounded-t bg-muted" />
              <div className="h-20 flex-1 animate-pulse rounded-t bg-muted" />
              <div className="h-28 flex-1 animate-pulse rounded-t bg-muted" />
            </div>
          </div>
        </div>
      </Card>

      {/* Matrix card skeleton */}
      <Card className="overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-border p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
          <div className="space-y-2">
            <div className="h-5 w-44 animate-pulse rounded bg-muted" />
            <div className="h-3.5 w-64 max-w-full animate-pulse rounded bg-muted/70" />
          </div>
          <div className="flex gap-2">
            <div className="h-9 w-36 animate-pulse rounded-md bg-muted" />
            <div className="h-9 w-40 animate-pulse rounded-md bg-muted" />
          </div>
        </div>
        <div className="divide-y divide-border">
          {[0, 1, 2, 3, 4].map((row) => (
            <div
              key={row}
              className="flex items-center justify-between gap-4 px-4 py-4"
            >
              <div className="space-y-1.5">
                <div className="h-3 w-20 animate-pulse rounded bg-muted" />
                <div className="h-4 w-44 animate-pulse rounded bg-muted" />
              </div>
              <div className="hidden h-5 w-24 animate-pulse rounded bg-muted sm:block" />
              <div className="hidden h-5 w-28 animate-pulse rounded bg-muted md:block" />
              <div className="h-8 w-16 animate-pulse rounded-md bg-muted" />
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
