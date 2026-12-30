"use client";

import { Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useId, useState } from "react";
import type { Dashboard } from "@/lib/domain";
import { bucketLabel, compact, money, num } from "@/lib/format";
import { cn } from "@/lib/utils";

type Metric = "sales" | "profit" | "orders";
export interface MetricTab { key: Metric; label: string; short?: string; value: string; delta: string | null; up: boolean | null }
const COLOR: Record<Metric, string> = { sales: "var(--color-violet)", profit: "var(--color-profit)", orders: "var(--color-violet)" };

export function TrendChart({ tabs, series, bucket, currency }: { tabs: MetricTab[]; series: Dashboard["series"]; bucket: "day" | "week" | "month"; currency: string }) {
  const [metric, setMetric] = useState<Metric>("sales");
  const [table, setTable] = useState(false);
  const gradient = useId();
  const fmt = (v: number, m: Metric = metric) => (m === "orders" ? num(v) : money(Math.round(v), currency, 0));
  const label = tabs.find((t) => t.key === metric)!.label;
  const axis = { tickLine: false, axisLine: false, tick: { fill: "var(--color-fg-3)", fontSize: 11 } } as const;
  const common = { data: series, margin: { top: 12, right: 4, left: 0, bottom: 0 } };
  const parts = [
    <CartesianGrid key="g" vertical={false} stroke="var(--color-line)" />,
    <XAxis key="x" dataKey="date" {...axis} minTickGap={36} dy={6} tickFormatter={(d: string) => bucketLabel(d, bucket)} />,
    <YAxis key="y" {...axis} width={52} tickCount={5} allowDecimals={false} tickFormatter={(v: number) => compact(v)} />,
    <Tooltip key="t" cursor={metric === "orders" ? { fill: "var(--color-raised)" } : { stroke: "var(--color-fg-3)", strokeWidth: 1 }} isAnimationActive={false}
      content={({ active, payload }) => {
        const p = payload?.[0]?.payload as Dashboard["series"][number] | undefined;
        if (!active || !p) return null;
        return (
          <div className="min-w-44 rounded-lg bg-raised px-3 py-2.5 text-xs shadow-pop">
            <p className="mb-1.5 text-fg-3 first-letter:uppercase">{bucketLabel(p.date, bucket, true)}</p>
            {tabs.map((t) => (
              <p key={t.key} className={cn("flex items-center justify-between gap-5 leading-5", t.key === metric ? "text-fg" : "text-fg-2")}>
                <span className="flex items-center gap-1.5"><span className="size-2 rounded-full" style={{ background: t.key === metric ? COLOR[t.key] : "var(--color-line-2)" }} />{t.label}</span>
                <span className="tnum font-medium">{fmt(Number(p[t.key] ?? 0), t.key)}</span>
              </p>
            ))}
          </div>
        );
      }} />,
  ];

  return (
    <section aria-label="Evolución de ventas">
      <div role="tablist" aria-label="Métrica" className={cn("grid border-b border-line", tabs.length === 3 ? "grid-cols-3" : "grid-cols-2")}>
        {tabs.map((t) => (
          <button key={t.key} role="tab" type="button" aria-selected={metric === t.key} onClick={() => setMetric(t.key)}
            className={cn("relative min-w-0 border-r border-line px-3.5 py-4 text-left transition-colors last:border-r-0 sm:px-6 sm:py-5", metric === t.key ? "bg-raised/45" : "hover:bg-raised/25")}>
            <span className="block truncate text-xs text-fg-2"><span className="sm:hidden">{t.short ?? t.label}</span><span className="hidden sm:inline">{t.label}</span></span>
            <span className="mt-1.5 block truncate font-display text-base leading-tight font-semibold tracking-[-0.02em] sm:text-2xl">{t.value}</span>
            <span className="mt-1 block truncate text-2xs text-fg-3 sm:text-xs">
              {t.delta ? <><span className={t.up ? "text-ok" : "text-bad"}>{t.delta}</span><span className="hidden sm:inline"> vs. período anterior</span></> : "Sin comparación"}
            </span>
            {metric === t.key && <span className="absolute inset-x-0 -bottom-px h-0.5" style={{ background: COLOR[t.key] }} />}
          </button>
        ))}
      </div>
      <div className="flex items-center justify-between px-4 pt-4 sm:px-6">
        <p className="text-xs text-fg-3">{label} por {{ day: "día", week: "semana", month: "mes" }[bucket]}</p>
        <button type="button" onClick={() => setTable(!table)} className="text-xs text-fg-3 underline-offset-2 hover:text-fg hover:underline">{table ? "Ver gráfico" : "Ver tabla"}</button>
      </div>
      {table ? (
        <div className="m-4 max-h-64 overflow-y-auto sm:mx-6">
          <table className="tnum w-full text-sm">
            <thead className="sticky top-0 bg-panel text-left text-xs text-fg-3"><tr><th className="py-2 font-normal">Fecha</th>{tabs.map((t) => <th key={t.key} className="py-2 text-right font-normal">{t.label}</th>)}</tr></thead>
            <tbody>{[...series].reverse().map((r) => <tr key={r.date} className="border-t border-line"><td className="py-1.5">{bucketLabel(r.date, bucket)}</td>{tabs.map((t) => <td key={t.key} className="py-1.5 text-right">{fmt(Number(r[t.key] ?? 0), t.key)}</td>)}</tr>)}</tbody>
          </table>
        </div>
      ) : (
        <div className="h-64 px-1 pt-1 pb-3 sm:h-72 sm:px-4" role="img" aria-label={`Gráfico de ${label.toLowerCase()}. Los mismos datos están en Ver tabla.`}>
          <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 720, height: 270 }}>
            {metric === "orders" ? (
              <BarChart {...common}>{parts}<Bar dataKey="orders" fill={COLOR.orders} radius={[4, 4, 0, 0]} maxBarSize={20} isAnimationActive={false} /></BarChart>
            ) : (
              <AreaChart {...common}>
                <defs><linearGradient id={gradient} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={COLOR[metric]} stopOpacity={0.2} /><stop offset="100%" stopColor={COLOR[metric]} stopOpacity={0} /></linearGradient></defs>
                {parts}
                <Area key={metric} dataKey={metric} type="monotone" stroke={COLOR[metric]} strokeWidth={2} strokeLinecap="round" fill={`url(#${gradient})`} dot={false} activeDot={{ r: 4.5, stroke: "var(--color-panel)", strokeWidth: 2 }} isAnimationActive={false} />
              </AreaChart>
            )}
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
}
