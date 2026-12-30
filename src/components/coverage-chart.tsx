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
import type { GapWithRelations } from "@/lib/domain/types";

const STATUS_BARS = [
  { key: "open", label: "Open", color: "#d97706" },
  { key: "partially_committed", label: "Partial", color: "#0284c7" },
  { key: "coalition_ready", label: "Ready", color: "#4f46e5" },
  { key: "in_transit", label: "Transit", color: "#7c3aed" },
  { key: "verified", label: "Verified", color: "#059669" },
] as const;

export function CoverageChart({ gaps }: { gaps: readonly GapWithRelations[] }) {
  const data = STATUS_BARS.map((item) => ({
    name: item.label,
    count: gaps.filter((g) => g.status === item.key).length,
    color: item.color,
  }));

  return (
    <div className="h-44 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, left: -24, bottom: 0 }}>
          <XAxis
            dataKey="name"
            tick={{ fontSize: 11, fill: "currentColor" }}
            axisLine={false}
            tickLine={false}
          />
          <YAxis
            allowDecimals={false}
            tick={{ fontSize: 11, fill: "currentColor" }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip
            cursor={{ fill: "rgba(148, 163, 184, 0.12)" }}
            contentStyle={{
              borderRadius: "8px",
              border: "1px solid var(--border)",
              backgroundColor: "var(--card)",
              color: "var(--card-foreground)",
              fontSize: "12px",
            }}
          />
          <Bar dataKey="count" radius={[6, 6, 0, 0]} maxBarSize={42}>
            {data.map((entry) => (
              <Cell key={entry.name} fill={entry.color} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
