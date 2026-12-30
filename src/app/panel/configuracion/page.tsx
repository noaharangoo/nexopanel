import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { BusinessForm } from "@/components/panel/business-form";
import { buttonClass } from "@/components/ui/button";
import type { OrderList } from "@/lib/domain";
import { call } from "@/server/action";
import { requirePanel } from "@/server/session";
import { Download } from "lucide-react";

export const metadata: Metadata = { title: "Configuración" };

export default async function SettingsPage() {
  const s = await requirePanel();
  if (!s.isAdmin) redirect("/panel/configuracion/cuenta");
  const { total } = await call<OrderList>(s, "list_orders", { p_filters: { size: 1 } });
  return (
    <>
      <BusinessForm business={s.business} currencyLocked={total > 0} />
      <section className="surface p-5 sm:p-6">
        <h2 className="font-display font-semibold">Copia de tus datos</h2>
        <p className="mt-1 text-sm text-fg-2">Descargá todo en un archivo JSON: pedidos con su historial, clientes, productos, proveedores y cotizaciones. Contiene datos personales, guardalo en un lugar seguro.</p>
        <a href="/api/export/negocio" download className={buttonClass({}, "mt-4")}><Download /> Descargar copia</a>
      </section>
    </>
  );
}
