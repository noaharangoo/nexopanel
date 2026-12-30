import { addDays, localDay } from "./format";

export const PERIODS = [
  { value: "7d", label: "7 días", days: 7 },
  { value: "30d", label: "30 días", days: 30 },
  { value: "90d", label: "90 días", days: 90 },
  { value: "12m", label: "12 meses", days: 365 },
] as const;
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const valid = (d?: string): d is string => !!d && DAY.test(d) && !Number.isNaN(Date.parse(d)) && new Date(d).toISOString().startsWith(d);

export interface Period { key: string; from: string; to: string; bucket: "day" | "week" | "month" }

export function resolvePeriod(p: { periodo?: string; desde?: string; hasta?: string }, tz: string, now = new Date()): Period {
  const today = localDay(tz, now);
  let from: string, to = today, key: string;
  if (p.periodo === "rango" && valid(p.desde) && valid(p.hasta)) {
    [from, to] = p.desde <= p.hasta ? [p.desde, p.hasta] : [p.hasta, p.desde];
    if (from < addDays(to, -1095)) from = addDays(to, -1095);
    key = "rango";
  } else {
    const preset = PERIODS.find((x) => x.value === p.periodo) ?? PERIODS[1];
    key = preset.value;
    from = addDays(today, 1 - preset.days);
  }
  const days = (Date.parse(to) - Date.parse(from)) / 864e5 + 1;
  return { key, from, to, bucket: days <= 45 ? "day" : days <= 190 ? "week" : "month" };
}

/** Variación contra el período anterior; null cuando no hay base de comparación. */
export const delta = (current: number | null | undefined, previous: number | null | undefined) =>
  current == null || !previous || previous < 0 ? null : ((current - previous) / previous) * 100;
