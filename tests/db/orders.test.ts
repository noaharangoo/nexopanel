import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { as, call, type Db, hire, type Json, newShop, newUser, openDb } from "./harness";

let db: Db, ana: string, shop: Awaited<ReturnType<typeof newShop>>;
beforeAll(async () => { db = await openDb(); ana = (await newUser(db, "Ana")).id; shop = await newShop(db, ana); });
afterAll(() => db.close());

const get = (id: string): Promise<Json> => call(db, ana, "get_order", { p_business: shop.id, p_id: id });
const status = (id: string, s: string, expected: string | null = null, user = ana) =>
  call(db, user, "change_order_status", { p_business: shop.id, p_id: id, p_status: s, p_expected: expected });
const verify = (id: string, confirm = true, user = ana) =>
  call(db, user, "verify_payment", { p_business: shop.id, p_id: id, p_reference: "OP-1", p_confirm: confirm });

describe("importes", () => {
  it("calcula total, costo, comisión y ganancia en la base", async () => {
    const m = await call(db, ana, "save_payment_method", { p_business: shop.id, p_id: null, p_data: { name: `Pasarela ${randomUUID().slice(0, 4)}`, fee_percent: 5, fee_fixed: 50 } });
    const o = await get((await shop.order(ana, { quantity: 2, payment_method_id: m.id })).id);
    expect(Number(o.sale_total)).toBe(16000);
    expect(o.financials).toMatchObject({ cost_currency: "USD" });
    expect([o.financials.cost_total, o.financials.fee_total, o.financials.profit].map(Number)).toEqual([12000, 850, 3150]);
  });
  it("ignora totales y ganancias enviados por el navegador", async () => {
    const o = await get((await shop.order(ana, { sale_total: 1, profit: 999999, status: "delivered", payment_status: "verified" })).id);
    expect(o).toMatchObject({ status: "pending_payment", payment_status: "pending" });
    expect(Number(o.sale_total)).toBe(8000);
    expect(Number(o.financials.profit)).toBe(2000);
  });
  it("no altera pedidos anteriores cuando cambian costo, precio o cotización", async () => {
    const own = await newShop(db, ana, "Histórico");
    const { id } = await own.order(ana);
    const before = await call(db, ana, "get_order", { p_business: own.id, p_id: id });
    await call(db, ana, "set_exchange_rate", { p_business: own.id, p_currency: "USD", p_rate: 3000 });
    await call(db, ana, "save_product", { p_business: own.id, p_id: own.product, p_data: { name: "520 diamantes", category_id: own.category, price_amount: 9999, price_currency: "ARS", cost_amount: 5, cost_currency: "USD" } });
    const after = await call(db, ana, "get_order", { p_business: own.id, p_id: id });
    expect(after.financials).toEqual(before.financials);
    expect(after.sale_total).toEqual(before.sale_total);
    const next = await call(db, ana, "get_order", { p_business: own.id, p_id: (await own.order(ana)).id });
    expect(Number(next.financials.cost_total)).toBe(15000);
  });
  it.each([[{ quantity: 0 }], [{ quantity: "abc" }], [{ unit_price: -5 }], [{ player_id: "" }], [{ customer_name: " " }], [{ cost_rate: 0 }], [{ fee_percent: 101 }], [{ product_id: randomUUID() }], [{ ordered_at: "2999-01-01" }]])(
    "rechaza datos inválidos %j", async (bad) => { await expect(shop.order(ana, bad)).rejects.toMatchObject({ code: "NX400" }); });
  it("no duplica un pedido enviado dos veces", async () => {
    const request_id = randomUUID();
    expect((await shop.order(ana, { request_id })).id).toBe((await shop.order(ana, { request_id })).id);
  });
  it("numera los pedidos sin huecos ni repeticiones, aun en simultáneo", async () => {
    const own = await newShop(db, ana, "Numeración");
    const codes = (await Promise.all(Array.from({ length: 8 }, () => own.order(ana)))).map((o) => Number(o.code.split("-").pop())).sort((a, b) => a - b);
    expect(codes).toEqual(codes.map((_, i) => codes[0] + i));
  });
});

describe("verificación de pagos", () => {
  it("un pedido nuevo nunca nace pagado ni puede entregarse sin verificar", async () => {
    const { id } = await shop.order(ana);
    for (const s of ["paid", "processing", "delivered"]) await expect(status(id, s)).rejects.toMatchObject({ code: "NX400" });
  });
  it("exige confirmación humana explícita y registra quién y cuándo", async () => {
    const { id } = await shop.order(ana);
    await expect(verify(id, false)).rejects.toMatchObject({ code: "NX400" });
    await verify(id);
    const o = await get(id);
    expect(o).toMatchObject({ status: "paid", payment_status: "verified", payment_reference: "OP-1", payment_verified_by: ana });
    expect(o.payment_verified_at).toBeTruthy();
    await expect(verify(id)).rejects.toMatchObject({ code: "NX409" });
  });
  it("la tabla rechaza un pago verificado sin responsable, incluso como dueño de la base", async () => {
    const { id } = await shop.order(ana);
    await expect(db.admin("update public.orders set payment_status = 'verified', status = 'paid' where id = $1", [id])).rejects.toMatchObject({ code: "23514" });
  });
  it("sólo un administrador revierte una verificación, y con motivo", async () => {
    const { id } = await shop.order(ana);
    await verify(id);
    const e = await hire(db, ana, shop.id, ["orders.view", "payments.verify", "orders.status"]);
    await expect(call(db, e.id, "revert_payment", { p_business: shop.id, p_id: id, p_reason: "error" })).rejects.toMatchObject({ code: "NX403" });
    await expect(call(db, ana, "revert_payment", { p_business: shop.id, p_id: id, p_reason: " " })).rejects.toMatchObject({ code: "NX400" });
    await call(db, ana, "revert_payment", { p_business: shop.id, p_id: id, p_reason: "Era de otro cliente" });
    expect(await get(id)).toMatchObject({ status: "pending_payment", payment_status: "pending", payment_verified_by: null });
  });
  it("un empleado no cambia el importe de un pedido ya pagado", async () => {
    const { id } = await shop.order(ana);
    await verify(id);
    const e = await hire(db, ana, shop.id, ["orders.view", "orders.edit"]);
    const data = { product_id: shop.product, customer_name: "Juli", player_id: "1" };
    await expect(call(db, e.id, "update_order", { p_business: shop.id, p_id: id, p_data: { ...data, unit_price: 1 } })).rejects.toMatchObject({ code: "NX403" });
    await call(db, e.id, "update_order", { p_business: shop.id, p_id: id, p_data: data });
    expect((await get(id)).player_id).toBe("1");
  });
});

describe("estados e historial", () => {
  it("recorre el flujo completo y deja cada paso en el historial", async () => {
    const { id } = await shop.order(ana, { note: "Cliente frecuente" });
    await verify(id);
    await status(id, "processing", "paid");
    await status(id, "delivered", "processing");
    const o = await get(id);
    expect(o.status).toBe("delivered");
    expect(o.delivered_at).toBeTruthy();
    expect(o.events.map((e: Json) => e.type).reverse()).toEqual(["created", "note", "payment", "status", "status"]);
    expect(o.events[0].actor_name).toBe("Ana");
  });
  it("detecta que otra persona ya cambió el pedido", async () => {
    const { id } = await shop.order(ana);
    await verify(id);
    await expect(status(id, "review", "pending_payment")).rejects.toMatchObject({ code: "NX409" });
  });
  it("registrar una devolución cancela el pedido y lo saca de las ventas", async () => {
    const own = await newShop(db, ana, "Devoluciones");
    const day = new Date().toISOString().slice(0, 10), from = new Date(Date.now() - 2 * 864e5).toISOString().slice(0, 10);
    const sales = async () => Number((await call(db, ana, "get_dashboard", { p_business: own.id, p_from: from, p_to: day })).current.sales);
    const { id } = await own.order(ana);
    expect(await sales()).toBe(0);
    await call(db, ana, "verify_payment", { p_business: own.id, p_id: id, p_reference: null, p_confirm: true });
    expect(await sales()).toBe(8000);
    await call(db, ana, "register_refund", { p_business: own.id, p_id: id, p_note: "Transferencia de vuelta" });
    expect(await sales()).toBe(0);
  });
  it("nadie puede escribir tablas por fuera de las funciones", async () => {
    const { id } = await shop.order(ana);
    for (const sql of [`update public.orders set status = 'delivered' where id = '${id}'`, `delete from public.activity_log`, `delete from public.order_events`, `insert into public.exchange_rates (business_id, currency, rate) values ('${shop.id}', 'USD', 1)`])
      await expect(as(db, ana, sql)).rejects.toMatchObject({ code: "42501" });
  });
});
