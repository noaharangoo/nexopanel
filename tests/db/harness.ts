/**
 * Banco de pruebas de la base de datos. Las mismas pruebas corren sobre:
 *  - el motor embebido (por defecto), aplicando las migraciones desde cero;
 *  - un Postgres de Supabase ya migrado, si TEST_DATABASE_URL está definida.
 */
import { randomUUID } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import pg from "pg";

type Row = Record<string, unknown>;
type Query = (sql: string, params?: unknown[]) => Promise<Row[]>;
export interface Db { admin: Query; tx: <T>(fn: (q: Query) => Promise<T>) => Promise<T>; close: () => Promise<void> }
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Json = any;

export async function openDb(): Promise<Db> {
  const url = process.env.TEST_DATABASE_URL;
  if (url) {
    const pool = new pg.Pool({ connectionString: url, max: 4 });
    return {
      admin: async (s, p) => (await pool.query(s, p)).rows,
      async tx(fn) {
        const c = await pool.connect();
        try {
          await c.query("begin");
          const r = await fn(async (s, p) => (await c.query(s, p)).rows);
          await c.query("commit");
          return r;
        } catch (e) { await c.query("rollback"); throw e; } finally { c.release(); }
      },
      close: () => pool.end(),
    };
  }
  const db = new PGlite();
  await db.exec(readFileSync("db/local-bootstrap.sql", "utf8"));
  for (const f of readdirSync("supabase/migrations").sort()) await db.exec(readFileSync(`supabase/migrations/${f}`, "utf8"));
  return {
    admin: async (s, p) => (await db.query<Row>(s, p)).rows,
    tx: (fn) => db.transaction((t) => fn(async (s, p) => (await t.query<Row>(s, p)).rows)),
    close: () => db.close(),
  };
}

/** Ejecuta SQL con el rol y la identidad de un usuario, igual que lo hace la aplicación. */
export const as = (db: Db, user: string | null, sql: string, params: unknown[] = []) =>
  db.tx(async (q) => {
    await q("select set_config('request.jwt.claims', $1, true)", [JSON.stringify(user ? { sub: user, role: "authenticated" } : { role: "anon" })]);
    await q(`set local role ${user ? "authenticated" : "anon"}`);
    return q(sql, params);
  });

export async function call(db: Db, user: string | null, fn: string, args: Row = {}): Promise<Json> {
  const k = Object.keys(args);
  const [r] = await as(db, user, `select public.${fn}(${k.map((n, i) => `${n} => $${i + 1}`).join(", ")}) as r`, k.map((n) => args[n]));
  return r.r;
}

export async function newUser(db: Db, name: string): Promise<{ id: string; email: string }> {
  const id = randomUUID(), email = `${name.toLowerCase()}-${id.slice(0, 8)}@prueba.test`;
  await db.admin("insert into auth.users (id, email, raw_user_meta_data) values ($1, $2, $3)", [id, email, { full_name: name }]);
  return { id, email };
}

/** Negocio listo para vender: cotización, producto con costo en USD y sus referencias. */
export async function newShop(db: Db, owner: string, name = "Tienda") {
  const { id } = await call(db, owner, "create_business", { p_name: name });
  await call(db, owner, "set_exchange_rate", { p_business: id, p_currency: "USD", p_rate: 1500 });
  const s = await call(db, owner, "get_settings", { p_business: id });
  const category = s.categories.find((c: Json) => c.name === "Free Fire").id as string;
  const supplier = (await call(db, owner, "save_supplier", { p_business: id, p_id: null, p_data: { name: `Proveedor de ${name}` } })).id as string;
  const product = (await call(db, owner, "save_product", { p_business: id, p_id: null, p_data: {
    name: "520 diamantes", category_id: category, supplier_id: supplier, price_amount: 8000, price_currency: "ARS", cost_amount: 4, cost_currency: "USD" } })).id as string;
  const order = (user: string, extra: Row = {}) => call(db, user, "create_order", { p_business: id, p_data: { product_id: product, customer_name: "Juli", player_id: "123456789", ...extra } });
  return { id: id as string, category, supplier, product, methods: s.payment_methods as Json[], order };
}

/** Suma un empleado por el camino real: invitación y aceptación. */
export async function hire(db: Db, owner: string, business: string, permissions: string[], role = "employee") {
  const u = await newUser(db, "Empleado");
  const { token } = await call(db, owner, "create_invitation", { p_business: business, p_email: u.email, p_role: role, p_permissions: permissions });
  await call(db, u.id, "accept_invitation", { p_token: token });
  return u;
}
