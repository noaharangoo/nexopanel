import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { computeFinance, parseNumber, priceForMargin, round2 } from "@/lib/finance";
import { addDays, date, fromLocalInput, money, toLocalInput } from "@/lib/format";
import { orderSchema } from "@/lib/schemas";
import { delta, resolvePeriod } from "@/lib/period";
import { safeNext } from "@/lib/utils";
import { renderTemplate, whatsappLink } from "@/lib/whatsapp";
import { type Db, openDb } from "../db/harness";

describe("cálculo financiero", () => {
  let db: Db;
  beforeAll(async () => { db = await openDb(); });
  afterAll(() => db.close());

  it("la vista previa coincide centavo a centavo con la base en 600 casos", async () => {
    let seed = 7;
    const r = (max: number, d: number) => { seed = (seed * 48271) % 2147483647; return Number(((seed / 2147483647) * max).toFixed(d)); };
    const cases = Array.from({ length: 600 }, () => ({ quantity: 1 + Math.floor(r(30, 0)), unitPrice: r(50000, 2), saleRate: r(1, 0) ? 1 : 1 + r(2000, 6), unitCost: r(90, 4), costRate: 1 + r(2000, 6), feePercent: r(12, 3), feeFixed: r(300, 2) }));
    const rows = await db.admin(`select (c).* from (select app.compute((x->>'quantity')::int, (x->>'unitPrice')::numeric, (x->>'saleRate')::numeric, (x->>'unitCost')::numeric,
      (x->>'costRate')::numeric, (x->>'feePercent')::numeric, (x->>'feeFixed')::numeric) as c from jsonb_array_elements($1::text::jsonb) with ordinality t(x, n) order by n) q`, [JSON.stringify(cases)]);
    const bad = cases.flatMap((c, i) => {
      const t = computeFinance(c), s = rows[i];
      return [t.saleTotal - Number(s.sale_total), t.costTotal - Number(s.cost_total), t.feeTotal - Number(s.fee_total), t.profit - Number(s.profit)].some((d) => Math.abs(d) > 0.0001) ? [{ c, t, s }] : [];
    });
    expect(bad).toEqual([]);
  });
  it("redondea medio centavo hacia afuera", () => { expect([round2(1.005), round2(-1.005), round2(2.675)]).toEqual([1.01, -1.01, 2.68]); });
  it("margen nulo sin venta y pérdida en negativo", () => {
    const base = { quantity: 1, saleRate: 1, unitCost: 100, costRate: 1, feePercent: 0, feeFixed: 0 };
    expect(computeFinance({ ...base, unitPrice: 0 }).margin).toBeNull();
    expect(computeFinance({ ...base, unitPrice: 80 }).profit).toBe(-20);
  });
  it("el precio sugerido alcanza el margen pedido", () => {
    const i = { quantity: 3, saleRate: 1, unitCost: 4.35, costRate: 1480, feePercent: 6.2, feeFixed: 30 };
    const p = priceForMargin(i, 25)!;
    expect(computeFinance({ ...i, unitPrice: p }).margin!).toBeGreaterThanOrEqual(24.99);
    expect(priceForMargin(i, 95)).toBeNull();
  });
});

describe("números y fechas", () => {
  it.each([["1.250,50", 1250.5], ["1250.5", 1250.5], ["1.250", 1250], ["4,35", 4.35], ["$ 7.990", 7990], ["", null], ["abc", null], ["1,2,3", null]])("interpreta %s", (s, n) => expect(parseNumber(s)).toBe(n));
  it("nombra la moneda extranjera", () => { expect(money(-1234.5)).toBe("-$\u00a01.234,50"); expect(money(5, "USD")).toBe("USD\u00a05"); });
  it("convierte la hora del negocio ida y vuelta", () => {
    for (const tz of ["America/Argentina/Buenos_Aires", "Europe/Madrid", "America/Bogota"]) {
      const iso = "2026-07-04T02:30:00.000Z";
      expect(fromLocalInput(toLocalInput(iso, tz), tz)).toBe(iso);
    }
    expect(date("2026-12-30T17:21:00Z", "America/Argentina/Buenos_Aires")).toMatch(/^30 dic, 14:21$/);
  });
  it("arma períodos en el día del negocio y sanea rangos", () => {
    const now = new Date("2026-03-10T01:00:00Z"), tz = "America/Argentina/Buenos_Aires";
    expect(resolvePeriod({ periodo: "7d" }, tz, now)).toEqual({ key: "7d", from: "2026-03-03", to: "2026-03-09", bucket: "day" });
    expect(resolvePeriod({ periodo: "rango", desde: "2026-02-01", hasta: "2026-01-01" }, tz, now)).toMatchObject({ from: "2026-01-01", to: "2026-02-01" });
    expect(resolvePeriod({ periodo: "rango", desde: "2026-02-31", hasta: "x" }, tz, now).key).toBe("30d");
    expect(addDays("2026-02-28", 1)).toBe("2026-03-01");
    expect(delta(10, 0)).toBeNull();
  });
});

describe("WhatsApp", () => {
  const vars = { cliente: "Juli", pedido: "NX-1", producto: "x", total: "$ 1", estado: "", medio: "", id: "", seguimiento: "", negocio: "" };
  it("reemplaza variables conocidas y deja visibles las desconocidas", () => expect(renderTemplate("{cliente} {pedido} {nada} {constructor}", vars)).toBe("Juli NX-1 {nada} {constructor}"));
  it("usa el enlace oficial y codifica el texto", () => expect(whatsappLink("+54 9 11 1234-5678", "Hola & chau\n#1")).toBe("https://wa.me/5491112345678?text=Hola%20%26%20chau%0A%231"));
});

it("sólo redirige dentro del sitio", () => {
  expect(safeNext("/panel/pedidos?estado=paid")).toBe("/panel/pedidos?estado=paid");
  for (const bad of ["//evil.test", "/\\evil.test", "/\t/evil.test", "https://evil.test", "javascript:alert(1)", null]) expect(safeNext(bad)).toBe("/panel");
});

it("acepta la fecha tal como la devuelve Postgres al editar un pedido", () => {
  const order = { customer_name: "Juli", customer_phone: "", product_name: "Pase", category_id: "11111111-1111-4111-8111-111111111111", player_id: "", quantity: 1, unit_price: 100, sale_currency: "ARS", note: "" };
  for (const ordered_at of ["2026-12-30T17:21:00.123456+00:00", "2026-12-30T17:21:00.000Z", null]) expect(orderSchema.safeParse({ ...order, ordered_at }).error?.issues).toBeUndefined();
  expect(orderSchema.safeParse({ ...order, ordered_at: "ayer" }).success).toBe(false);
});
