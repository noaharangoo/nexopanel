const cache = new Map<string, Intl.NumberFormat | Intl.DateTimeFormat>();
function memo<T extends Intl.NumberFormat | Intl.DateTimeFormat>(key: string, make: () => T): T {
  let f = cache.get(key) as T | undefined;
  if (!f) cache.set(key, (f = make()));
  return f;
}

/** El peso argentino usa "$"; cualquier otra moneda se nombra por su código para no confundirlas. */
export function money(value: number | string | null | undefined, currency = "ARS", digits?: number): string {
  if (value === null || value === undefined) return "—";
  const n = Number(value);
  const d = digits ?? (Number.isInteger(n) ? 0 : 2);
  const abs = memo(`m${d}`, () => new Intl.NumberFormat("es-AR", { minimumFractionDigits: d, maximumFractionDigits: d })).format(Math.abs(n));
  return `${n < 0 ? "-" : ""}${currency === "ARS" ? "$" : currency}\u00a0${abs}`;
}

/** Importe sin centavos para titulares y ejes. */
export const moneyRound = (v: number | null | undefined, c = "ARS") => money(v == null ? v : Math.round(Number(v)), c, 0);

export function compact(value: number): string {
  const abs = Math.abs(value);
  if (abs >= 1e6) return `${num(value / 1e6, abs >= 1e7 ? 0 : 1)} M`;
  if (abs >= 1e4) return `${num(value / 1e3, 0)} mil`;
  return num(value, 0);
}

export const num = (v: number | string, digits = 0) =>
  memo(`n${digits}`, () => new Intl.NumberFormat("es-AR", { maximumFractionDigits: digits })).format(Number(v));

export const percent = (v: number | null | undefined, digits = 1) => (v == null ? "—" : `${num(v, digits)} %`);

export function date(value: string | Date, tz: string, style: "short" | "full" | "day" | "time" = "short"): string {
  const o: Record<string, Intl.DateTimeFormatOptions> = {
    short: { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" },
    full: { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23" },
    day: { day: "numeric", month: "short", year: "numeric" },
    time: { hour: "2-digit", minute: "2-digit", hourCycle: "h23" },
  };
  return memo(`d${tz}${style}`, () => new Intl.DateTimeFormat("es-AR", { timeZone: tz, ...o[style] })).format(new Date(value)).replace(/^(\d+)-(\p{L}+)/u, "$1 $2").replace(/ de /g, style === "day" ? " " : " de ");
}

export function ago(value: string | Date, now = Date.now()): string {
  const s = Math.max(0, Math.round((now - new Date(value).getTime()) / 1000));
  if (s < 60) return "recién";
  if (s < 3600) return `hace ${Math.floor(s / 60)} min`;
  if (s < 86400) return `hace ${Math.floor(s / 3600)} h`;
  const d = Math.floor(s / 86400);
  if (d < 30) return d === 1 ? "ayer" : `hace ${d} días`;
  if (d < 365) return d < 60 ? "hace 1 mes" : `hace ${Math.floor(d / 30)} meses`;
  return "hace más de un año";
}

/** Fecha local del negocio en formato AAAA-MM-DD. */
export const localDay = (tz: string, d = new Date()) => new Intl.DateTimeFormat("en-CA", { timeZone: tz }).format(d);

export function addDays(day: string, n: number): string {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** Etiqueta de un punto de gráfico; la fecha ya viene en la zona del negocio. */
export function bucketLabel(day: string, bucket: "day" | "week" | "month", long = false): string {
  const d = new Date(`${day}T12:00:00Z`);
  const o: Intl.DateTimeFormatOptions = bucket === "month"
    ? { month: long ? "long" : "short", year: long ? "numeric" : "2-digit" }
    : long ? { weekday: "long", day: "numeric", month: "long" } : { day: "numeric", month: "short" };
  const s = new Intl.DateTimeFormat("es-AR", { timeZone: "UTC", ...o }).format(d);
  return bucket === "week" && long ? `Semana del ${new Intl.DateTimeFormat("es-AR", { timeZone: "UTC", day: "numeric", month: "long" }).format(d)}` : s;
}

/** Valor para <input type="datetime-local"> en la zona del negocio. */
export function toLocalInput(value: string | Date, tz: string): string {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-CA", {
    timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).formatToParts(new Date(value)).map((x) => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
}

/** Inversa de toLocalInput: interpreta la hora escrita en la zona del negocio. */
export function fromLocalInput(value: string, tz: string): string | null {
  const guess = new Date(`${value}:00Z`);
  if (Number.isNaN(guess.getTime())) return null;
  const offset = new Date(`${toLocalInput(guess, tz)}:00Z`).getTime() - guess.getTime();
  return new Date(guess.getTime() - offset).toISOString();
}

export const initials = (name: string) =>
  name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase() ?? "").join("") || "?";
