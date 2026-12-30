import type { Metadata } from "next";
import { Filters } from "@/components/panel/filters";
import { ProductList } from "@/components/panel/product-list";
import type { Product, Settings, SupplierRow } from "@/lib/domain";
import { readParams, UUID, type SearchParams } from "@/lib/utils";
import { call } from "@/server/action";
import { requirePanel } from "@/server/session";

export const metadata: Metadata = { title: "Productos" };

export default async function ProductsPage({ searchParams }: { searchParams: SearchParams }) {
  const s = await requirePanel();
  const p = await readParams(searchParams);
  const id = (v?: string) => (v && UUID.test(v) ? v : null);
  const [products, settings, suppliers] = await Promise.all([
    call<Product[]>(s, "list_products", { p_filters: { q: p.q, category: id(p.categoria), supplier: id(p.proveedor), state: p.situacion } }),
    call<Settings>(s, "get_settings"),
    s.can("suppliers.view") ? call<SupplierRow[]>(s, "list_suppliers") : [],
  ]);
  return (
    <ProductList key={p.nuevo ? "n" : "l"} products={products} categories={settings.categories} suppliers={suppliers} rates={settings.rates} openNew={p.nuevo === "1"} filtered={Boolean(p.q || p.categoria || p.proveedor || p.situacion)}
      filters={<Filters key={p.q ? undefined : "vacio"} params={p} placeholder="Buscar producto" defs={[
        { key: "categoria", label: "Categoría", options: settings.categories.map((c) => ({ value: c.id, label: c.name })) },
        ...(suppliers.length ? [{ key: "proveedor", label: "Proveedor", options: suppliers.map((x) => ({ value: x.id, label: x.name })) }] : []),
        { key: "situacion", label: "Estado", options: [{ value: "active", label: "Activos" }, { value: "inactive", label: "Inactivos" }] },
      ]} />} />
  );
}
