import { Card, CardContent, CardHeader } from "@/components/ui/card";

export default function AdminLoading() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading admin console"
      className="mx-auto max-w-7xl space-y-5 px-4 py-6 sm:px-6 lg:px-8"
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-2">
          <div className="flex gap-2">
            <div className="h-5 w-24 animate-pulse rounded bg-muted" />
            <div className="h-5 w-28 animate-pulse rounded bg-muted" />
          </div>
          <div className="h-8 w-52 animate-pulse rounded-md bg-muted" />
        </div>
        <div className="grid grid-cols-2 gap-2 sm:flex">
          <div className="h-9 w-full animate-pulse rounded-md bg-muted sm:w-24" />
          <div className="h-9 w-full animate-pulse rounded-md bg-muted sm:w-24" />
        </div>
      </div>

      <Card className="overflow-hidden">
        <div className="grid grid-cols-2 gap-px bg-border sm:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="space-y-2.5 bg-card p-4 sm:p-5">
              <div className="h-3.5 w-24 animate-pulse rounded bg-muted" />
              <div className="h-8 w-12 animate-pulse rounded bg-muted" />
            </div>
          ))}
        </div>
      </Card>

      <Card>
        <CardHeader className="border-b border-border">
          <div className="h-5 w-44 animate-pulse rounded bg-muted" />
          <div className="h-3.5 w-64 animate-pulse rounded bg-muted/70" />
        </CardHeader>
        <CardContent className="space-y-3 pt-4">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-14 w-full animate-pulse rounded-md bg-muted/65" />
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
