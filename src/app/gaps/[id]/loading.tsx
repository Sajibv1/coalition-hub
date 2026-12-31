import { Card, CardContent, CardHeader } from "@/components/ui/card";

export default function GapDetailLoading() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading gap workspace"
      className="mx-auto max-w-7xl space-y-5 px-4 py-6 sm:px-6 lg:px-8"
    >
      {/* Header skeleton */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-2.5">
          <div className="h-4 w-28 animate-pulse rounded bg-muted" />
          <div className="flex gap-2">
            <div className="h-5 w-24 animate-pulse rounded bg-muted" />
            <div className="h-5 w-20 animate-pulse rounded bg-muted" />
            <div className="h-5 w-28 animate-pulse rounded bg-muted" />
          </div>
          <div className="h-8 w-80 max-w-full animate-pulse rounded-md bg-muted" />
          <div className="h-4 w-56 animate-pulse rounded bg-muted/80" />
        </div>
        <div className="h-9 w-full animate-pulse rounded-md bg-muted sm:w-32" />
      </div>

      {/* Stepper skeleton */}
      <Card className="overflow-hidden">
        <div className="grid grid-cols-2 gap-px bg-border sm:grid-cols-5">
          {[0, 1, 2, 3, 4].map((step) => (
            <div
              key={step}
              className={`bg-card px-4 py-3 ${step === 4 ? "col-span-2 sm:col-span-1" : ""}`}
            >
              <div className="h-1 w-full rounded-full bg-muted" />
              <div className="mt-2.5 flex items-center gap-2">
                <div className="h-5 w-5 animate-pulse rounded-full bg-muted" />
                <div className="h-3.5 w-20 animate-pulse rounded bg-muted" />
              </div>
            </div>
          ))}
        </div>
      </Card>

      {/* 2-Column Workspace skeleton */}
      <div className="grid gap-5 lg:grid-cols-12">
        <div className="space-y-5 lg:col-span-5">
          <Card>
            <CardHeader>
              <div className="h-5 w-40 animate-pulse rounded bg-muted" />
              <div className="h-3.5 w-60 animate-pulse rounded bg-muted/70" />
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="h-24 w-full animate-pulse rounded-lg bg-muted/70" />
              <div className="h-9 w-full animate-pulse rounded-md bg-muted" />
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <div className="h-5 w-36 animate-pulse rounded bg-muted" />
              <div className="h-3.5 w-52 animate-pulse rounded bg-muted/70" />
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="h-9 w-full animate-pulse rounded-md bg-muted" />
              <div className="h-9 w-full animate-pulse rounded-md bg-muted" />
            </CardContent>
          </Card>
        </div>

        <div className="space-y-5 lg:col-span-7">
          <Card>
            <CardHeader>
              <div className="h-5 w-48 animate-pulse rounded bg-muted" />
              <div className="h-3.5 w-64 animate-pulse rounded bg-muted/70" />
            </CardHeader>
            <CardContent className="space-y-3">
              {[0, 1, 2].map((leg) => (
                <div
                  key={leg}
                  className="h-24 w-full animate-pulse rounded-lg bg-muted/65"
                />
              ))}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
