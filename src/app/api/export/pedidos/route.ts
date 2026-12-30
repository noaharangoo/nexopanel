import { PAYMENT_LABEL, STATUS_LABEL, type OrderList } from "@/lib/domain";
import { localDay, toLocalInput } from "@/lib/format";
import { call } from "@/server/action";
import { AppError } from "@/server/db";
import { requirePanel } from "@/server/session";

/** Neutraliza fórmulas: una celda que empieza con = + - @ se ejecutaría en Excel. */
function cell(v: string | number | null | undefined): string {
  if (v === null || v === undefined) return "";
  if (typeof v === "number") return String(v).replace(".", ",");
  const s = /^[=+\-@\t\r]/.test(v) ? `'${v}` : v;
  return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export async function GET(request: Request) {
  const s = await requirePanel();
  const f = Object.fromEntries(new URL(request.url).searchParams);
  try {
    const { rows } = await call<OrderList>(s, "list_orders", {
      p_filters: { q: f.q, status: f.estado, payment: f.pago, category: f.categoria, from: f.desde, to: f.hasta, size: 5000 },
    });
    const finance = s.can("finance.view");
    const head = ["Pedido", "Fecha", "Cliente", "Producto", "Categoría", "ID de jugador", "Cantidad", "Estado", "Pago", "Medio de pago", `Total (${s.business.base_currency})`,
      ...(finance ? ["Proveedor", "Costo", "Comisión", "Ganancia"] : [])];
    const lines = rows.map((o) => [o.code, toLocalInput(o.ordered_at, s.business.timezone).replace("T", " "), o.customer_name, o.product_name, o.category_name, o.player_id, o.quantity,
      STATUS_LABEL[o.status], PAYMENT_LABEL[o.payment_status], o.payment_method_name, o.sale_total, ...(finance ? [o.supplier_name, o.cost_total, o.fee_total, o.profit] : [])]);
    const csv = "\uFEFF" + [head, ...lines].map((l) => l.map(cell).join(";")).join("\r\n");
    return new Response(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8", "Cache-Control": "no-store",
        "Content-Disposition": `attachment; filename="pedidos-${s.business.is_demo ? "demo-" : ""}${localDay(s.business.timezone)}.csv"`,
      },
    });
  } catch (e) {
    if (e instanceof AppError) return new Response(e.message, { status: e.code === "NX403" ? 403 : 400 });
    throw e;
  }
}
