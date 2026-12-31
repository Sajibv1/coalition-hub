"use client";

import {
  Bar,
  BarChart,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useLocale } from "@/components/locale-provider";
import type { GapStatus, GapWithRelations } from "@/lib/domain/types";
import { formatLocalizedStatusShort } from "@/lib/i18n/formatters";

const STATUS_BARS: readonly { key: GapStatus; color: string }[] = [
  { key: "open", color: "var(--warn)" },
  { key: "partially_committed", color: "var(--info)" },
  { key: "coalition_ready", color: "var(--coal)" },
  { key: "in_transit", color: "var(--transit)" },
  { key: "verified", color: "var(--ok)" },
] as const;

export function CoverageChart({ gaps }: { gaps: readonly GapWithRelations[] }) {
  const { locale } = useLocale();

  const data = STATUS_BARS.map((item) => ({
    name: formatLocalizedStatusShort(item.key, locale),
    count: gaps.filter((g) => g.status === item.key).length,
    color: item.color,
  }));

  return (
    <div className="h-40 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 4, left: -28, bottom: 0 }}>
          <XAxis
            dataKey="name"
            tick={{ fontSize: 10, fill: "var(--muted-foreground)" }}
            axisLine={{ stroke: "var(--border)" }}
            tickLine={false}
          />
          <YAxis
            allowDecimals={false}
            tick={{ fontSize: 10, fill: "var(--muted-foreground)" }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip
            cursor={{ fill: "var(--muted)", opacity: 0.5 }}
            contentStyle={{
              borderRadius: "6px",
              border: "1px solid var(--border)",
              backgroundColor: "var(--card)",
              color: "var(--card-foreground)",
              fontSize: "12px",
              boxShadow: "none",
            }}
          />
          <Bar dataKey="count" radius={[2, 2, 0, 0]} maxBarSize={38}>
            {data.map((entry) => (
              <Cell key={entry.name} fill={entry.color} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
