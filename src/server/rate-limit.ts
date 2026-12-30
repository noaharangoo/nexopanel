import "server-only";
import { headers } from "next/headers";

const hits = new Map<string, number[]>();

/**
 * Freno por IP para ingreso, registro y demo. Vive en memoria del proceso: es una
 * primera barrera; en producción Supabase Auth aplica además sus propios límites.
 */
export async function throttled(scope: string, max: number, windowMinutes: number): Promise<boolean> {
  const h = await headers();
  const ip = (h.get("x-forwarded-for")?.split(",")[0] ?? h.get("x-real-ip") ?? "local").trim();
  const key = `${scope}:${ip}`;
  const since = Date.now() - windowMinutes * 60_000;
  const recent = (hits.get(key) ?? []).filter((t) => t > since);
  recent.push(Date.now());
  hits.set(key, recent);
  if (hits.size > 5000) for (const [k, v] of hits) if (v[v.length - 1] < since) hits.delete(k);
  return recent.length > max;
}
