import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { as, call, type Db, hire, type Json, newShop, newUser, openDb } from "./harness";

let db: Db, ana: string, beto: string, a: Awaited<ReturnType<typeof newShop>>, b: Awaited<ReturnType<typeof newShop>>, orderA: Json;
beforeAll(async () => {
  db = await openDb();
  ana = (await newUser(db, "Ana")).id; beto = (await newUser(db, "Beto")).id;
  a = await newShop(db, ana, "Ana Store"); b = await newShop(db, beto, "Beto Store");
  orderA = await a.order(ana);
});
afterAll(() => db.close());

const tables = async () => (await db.admin("select c.relname as t from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind = 'r' order by 1")).map((r) => r.t as string);

describe("aislamiento entre negocios", () => {
  it("todas las tablas públicas tienen RLS activado", async () => {
    const off = await db.admin("select relname from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r' and not relrowsecurity");
    expect(off).toEqual([]);
  });
  it("un usuario no ve filas de otro negocio en ninguna tabla", async () => {
    let checked = 0;
    for (const t of await tables()) {
      const cols = await db.admin("select 1 from information_schema.columns where table_schema = 'public' and table_name = $1 and column_name = 'business_id'", [t]);
      if (!cols.length) continue;
      const rows = await as(db, beto, `select count(*)::int as n from public.${t} where business_id = '${a.id}'`);
      expect(rows[0].n, t).toBe(0);
      checked++;
    }
    expect(checked).toBeGreaterThan(12);
    expect(await as(db, beto, `select id from public.businesses where id = '${a.id}'`)).toEqual([]);
    expect(await as(db, beto, `select id from public.profiles where id = '${ana}'`)).toEqual([]);
  });
  it.each([
    ["get_order", () => ({ p_id: orderA.id })], ["list_orders", () => ({})], ["get_dashboard", () => ({ p_from: "2026-01-01", p_to: "2026-01-02" })],
    ["export_business", () => ({})], ["list_team", () => ({})], ["verify_payment", () => ({ p_id: orderA.id, p_reference: "x", p_confirm: true })],
    ["change_order_status", () => ({ p_id: orderA.id, p_status: "cancelled" })], ["delete_product", () => ({ p_id: a.product })],
    ["update_business", () => ({ p_data: { name: "Tomado" } })], ["create_invitation", () => ({ p_email: "x@x.com", p_role: "admin", p_permissions: [] })],
  ])("%s responde como si el negocio ajeno no existiera", async (fn, args) => {
    await expect(call(db, beto, fn, { p_business: a.id, ...args() })).rejects.toMatchObject({ code: "NX404" });
  });
  it("no permite mezclar referencias de otro negocio en un pedido propio", async () => {
    await expect(b.order(beto, { product_id: a.product })).rejects.toMatchObject({ code: "NX400" });
    await expect(b.order(beto, { supplier_id: a.supplier })).rejects.toMatchObject({ code: "NX400" });
    await expect(call(db, beto, "get_order", { p_business: b.id, p_id: orderA.id })).resolves.toBeNull();
    await expect(call(db, beto, "verify_payment", { p_business: b.id, p_id: orderA.id, p_reference: "", p_confirm: true })).rejects.toMatchObject({ code: "NX404" });
  });
  it("sin sesión no se lee nada ni se ejecuta ninguna función privada", async () => {
    for (const t of await tables()) await expect(as(db, null, `select * from public.${t}`), t).rejects.toMatchObject({ code: "42501" });
    await expect(call(db, null, "list_orders", { p_business: a.id })).rejects.toMatchObject({ code: "42501" });
    await expect(call(db, null, "create_business", { p_name: "Anónimo" })).rejects.toMatchObject({ code: "42501" });
    await expect(as(db, ana, "select public.purge_demo_businesses()")).rejects.toMatchObject({ code: "42501" });
  });
  it("las funciones internas no son accesibles para los usuarios", async () => {
    await expect(as(db, beto, "select app.write_order($1, null, '{}')", [a.id])).rejects.toMatchObject({ code: "42501" });
  });
});

describe("permisos del equipo", () => {
  it("un empleado sin permiso financiero no puede obtener costos por ningún camino", async () => {
    const e = await hire(db, ana, a.id, ["orders.view", "orders.create", "orders.edit", "products.manage", "activity.view", "suppliers.view"]);
    const o = await call(db, e.id, "get_order", { p_business: a.id, p_id: orderA.id });
    expect(o.financials).toBeNull();
    const views = [await call(db, e.id, "list_orders", { p_business: a.id }), await call(db, e.id, "list_products", { p_business: a.id }), await call(db, e.id, "form_options", { p_business: a.id }),
      await call(db, e.id, "get_dashboard", { p_business: a.id, p_from: "2026-01-01", p_to: "2026-12-31" }), await call(db, e.id, "list_suppliers", { p_business: a.id })];
    const secrets: string[] = [];
    JSON.stringify(views, (k, v) => { if (/cost|profit|margin|fee_total/.test(k) && v !== null && typeof v !== "object") secrets.push(`${k}=${v}`); return v; });
    expect(secrets).toEqual([]);
    for (const t of ["order_financials", "product_costs", "supplier_offers"]) expect(await as(db, e.id, `select * from public.${t}`), t).toEqual([]);
  });
  it("si un empleado carga el pedido, el costo sale del catálogo y no de lo que envíe", async () => {
    const e = await hire(db, ana, a.id, ["orders.view", "orders.create"]);
    const { id } = await a.order(e.id, { unit_cost: 0, cost_rate: 1, fee_percent: 0 });
    expect(Number((await call(db, ana, "get_order", { p_business: a.id, p_id: id })).financials.cost_total)).toBe(6000);
  });
  it("cada acción respeta su permiso", async () => {
    const e = await hire(db, ana, a.id, ["orders.view"]);
    const denied: [string, Json][] = [["create_order", { p_data: {} }], ["update_order", { p_id: orderA.id, p_data: {} }], ["verify_payment", { p_id: orderA.id, p_reference: "", p_confirm: true }],
      ["change_order_status", { p_id: orderA.id, p_status: "cancelled" }], ["save_product", { p_id: null, p_data: {} }], ["save_customer", { p_id: null, p_data: {} }], ["list_suppliers", {}],
      ["save_supplier", { p_id: null, p_data: {} }], ["set_exchange_rate", { p_currency: "USD", p_rate: 1 }], ["list_activity", {}], ["list_team", {}], ["export_business", {}], ["update_business", { p_data: {} }]];
    for (const [fn, args] of denied) await expect(call(db, e.id, fn, { p_business: a.id, ...args }), fn).rejects.toMatchObject({ code: "NX403" });
  });
  it("desactivar a alguien le corta el acceso en el acto", async () => {
    const e = await hire(db, ana, a.id, ["orders.view"]);
    await call(db, ana, "update_member", { p_business: a.id, p_user: e.id, p_role: "employee", p_permissions: ["orders.view"], p_active: false });
    await expect(call(db, e.id, "list_orders", { p_business: a.id })).rejects.toMatchObject({ code: "NX404" });
    expect(await as(db, e.id, "select id from public.orders")).toEqual([]);
  });
  it("un empleado no puede ascenderse y el último administrador no puede irse", async () => {
    const e = await hire(db, ana, a.id, ["orders.view"]);
    await expect(call(db, e.id, "update_member", { p_business: a.id, p_user: e.id, p_role: "admin", p_permissions: [], p_active: true })).rejects.toMatchObject({ code: "NX403" });
    await expect(call(db, ana, "update_member", { p_business: a.id, p_user: ana, p_role: "employee", p_permissions: [], p_active: true })).rejects.toMatchObject({ code: "NX400" });
    await expect(call(db, ana, "remove_member", { p_business: a.id, p_user: ana })).rejects.toMatchObject({ code: "NX400" });
  });
  it("los permisos inventados o con el nombre 'admin' se descartan", async () => {
    const e = await hire(db, ana, a.id, ["orders.view", "admin", "todo"]);
    const [m] = await db.admin("select permissions from public.memberships where user_id = $1", [e.id]);
    expect(m.permissions).toEqual(["orders.view"]);
    await expect(call(db, e.id, "list_team", { p_business: a.id })).rejects.toMatchObject({ code: "NX403" });
  });
});

describe("invitaciones", () => {
  it("sólo sirve para el correo invitado, una vez, y se guarda como hash", async () => {
    const guest = await newUser(db, "Caro");
    const { token } = await call(db, ana, "create_invitation", { p_business: a.id, p_email: guest.email.toUpperCase(), p_role: "employee", p_permissions: ["orders.view"] });
    const [row] = await db.admin("select row_to_json(i)::text as j from public.invitations i where email = $1", [guest.email]);
    expect(row.j).not.toContain(token);
    await expect(call(db, beto, "accept_invitation", { p_token: token })).rejects.toMatchObject({ code: "NX403" });
    await call(db, guest.id, "accept_invitation", { p_token: token });
    await expect(call(db, guest.id, "accept_invitation", { p_token: token })).rejects.toMatchObject({ code: "NX404" });
  });
  it("vence a los 7 días", async () => {
    const guest = await newUser(db, "Dani");
    const { token } = await call(db, ana, "create_invitation", { p_business: a.id, p_email: guest.email, p_role: "employee", p_permissions: [] });
    await db.admin("update public.invitations set expires_at = now() - interval '1 minute' where email = $1", [guest.email]);
    await expect(call(db, guest.id, "accept_invitation", { p_token: token })).rejects.toMatchObject({ code: "NX404" });
  });
});

describe("seguimiento público", () => {
  it("muestra el pedido sin datos privados del vendedor, del cliente ni de terceros", async () => {
    const o = await a.order(ana, { customer_name: "Mariana Secreta", customer_phone: "5491155556666", player_id: "987654321", note: "nota interna" });
    const full = await call(db, ana, "get_order", { p_business: a.id, p_id: o.id });
    const t = await call(db, null, "track_order", { p_token: full.tracking_token });
    expect(t).toMatchObject({ code: o.code, status: "pending_payment" });
    const text = JSON.stringify(t);
    for (const secret of ["Mariana Secreta", "5491155556666", "987654321", "nota interna", "Proveedor de", a.id, ana, o.id]) expect(text, secret).not.toContain(secret);
    expect(Object.keys(t).filter((k) => /cost|profit|supplier|fee|customer|note|sale|verified_by/.test(k))).toEqual([]);
  });
  it("un enlace inválido o renovado no muestra nada", async () => {
    const full = await call(db, ana, "get_order", { p_business: a.id, p_id: orderA.id });
    await call(db, ana, "rotate_tracking", { p_business: a.id, p_id: orderA.id });
    expect(await call(db, null, "track_order", { p_token: full.tracking_token })).toBeNull();
    expect(await call(db, null, "track_order", { p_token: orderA.code })).toBeNull();
  });
});

describe("demo", () => {
  it("queda marcada, es privada de quien la abre y se puede purgar", async () => {
    const v = await newUser(db, "Visita");
    const { id } = await call(db, v.id, "create_demo_business");
    const ctx = await call(db, v.id, "get_session_context");
    expect(ctx.business).toMatchObject({ id, is_demo: true });
    await expect(call(db, beto, "list_orders", { p_business: id })).rejects.toMatchObject({ code: "NX404" });
    const [bad] = await db.admin("select count(*)::int as n from public.orders o join public.order_financials f on f.order_id = o.id where o.business_id = $1 and f.profit <> o.sale_total - f.cost_total - f.fee_total", [id]);
    expect(bad.n).toBe(0);
  });
});
