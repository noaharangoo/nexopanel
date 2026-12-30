import "server-only";
import { mkdirSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import type { PGlite } from "@electric-sql/pglite";
import { isEphemeral } from "../config";

/**
 * Motor local: Postgres embebido que ejecuta LAS MISMAS migraciones, funciones y
 * políticas RLS que Supabase. Cada consulta corre con el rol y la identidad del
 * usuario, así que el aislamiento se comporta igual en ambos entornos.
 */
const root = process.cwd();
export const dataDir = path.resolve(/* turbopackIgnore: true */ root, process.env.NEXOPANEL_DATA_DIR || ".data");

async function open(): Promise<PGlite> {
  const { PGlite } = await import("@electric-sql/pglite");
  let location: string | undefined;
  if (!isEphemeral) {
    mkdirSync(dataDir, { recursive: true });
    location = path.join(dataDir, "pg");
  }
  const pg = new PGlite(location);
  await pg.waitReady;
  const { rows } = await pg.query<{ ready: boolean }>("select to_regclass('local_auth.migrations') is not null as ready");
  if (!rows[0].ready) {
    await pg.exec(readFileSync(path.join(root, "db/local-bootstrap.sql"), "utf8"));
    await pg.exec("create table local_auth.migrations (name text primary key, applied_at timestamptz not null default now())");
  }
  const done = new Set((await pg.query<{ name: string }>("select name from local_auth.migrations")).rows.map((r) => r.name));
  const dir = path.join(root, "supabase/migrations");
  for (const file of readdirSync(dir).filter((f) => f.endsWith(".sql")).sort()) {
    if (done.has(file)) continue;
    const sql = readFileSync(path.join(dir, file), "utf8");
    await pg.transaction(async (tx) => {
      await tx.exec(sql);
      await tx.query("insert into local_auth.migrations (name) values ($1)", [file]);
    });
  }
  return pg;
}

const store = globalThis as unknown as { __nexopanelPg?: Promise<PGlite> };
export function engine(): Promise<PGlite> {
  store.__nexopanelPg ??= open().catch((e) => {
    store.__nexopanelPg = undefined;
    throw e;
  });
  return store.__nexopanelPg;
}

export async function localRpc(userId: string | null, fn: string, args: Record<string, unknown>): Promise<unknown> {
  const names = Object.keys(args);
  if (![fn, ...names].every((n) => /^[a-z_]+$/.test(n))) throw new Error("Nombre de función inválido");
  const pg = await engine();
  return pg.transaction(async (tx) => {
    await tx.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify(userId ? { sub: userId, role: "authenticated" } : { role: "anon" })]);
    await tx.exec(`set local role ${userId ? "authenticated" : "anon"}`);
    const { rows } = await tx.query<{ r: unknown }>(
      `select public.${fn}(${names.map((n, i) => `${n} => $${i + 1}`).join(", ")}) as r`,
      names.map((n) => args[n]),
    );
    return rows[0]?.r ?? null;
  });
}
