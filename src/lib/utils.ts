import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

export type ActionResult<T = unknown> =
  | { ok: true; data: T }
  | { ok: false; error: string; fields?: Record<string, string> };

/** Arma una URL conservando filtros y omitiendo los vacíos. */
export function withParams(path: string, params: Record<string, string | number | null | undefined>) {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== null && v !== undefined && v !== "") q.set(k, String(v));
  const s = q.toString();
  return s ? `${path}?${s}` : path;
}

export type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/** Lee parámetros de URL quedándose con el primer valor de cada uno. */
export async function readParams(sp: SearchParams): Promise<Record<string, string>> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(await sp)) {
    const value = Array.isArray(v) ? v[0] : v;
    if (value) out[k] = value;
  }
  return out;
}

export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Sólo rutas internas: evita redirecciones hacia otros sitios. */
export const safeNext = (next: unknown) => (typeof next === "string" && /^\/(?![/\\])[\w\-/?=&.%]*$/.test(next) ? next : "/panel");
