import type { Metadata } from "next";
import { Calculator } from "@/components/panel/calculator";
import { Rates } from "@/components/panel/rates";
import { PageHeader } from "@/components/ui/misc";
import type { Dashboard, FormOptions, Settings } from "@/lib/domain";
import { localDay, money, num } from "@/lib/format";
import { call } from "@/server/action";
import { requirePanel } from "@/server/session";

export const metadata: Metadata = { title: "Calculadora" };

export default async function CalculatorPage() {
  const s = await requirePanel();
  const today = localDay(s.business.timezone);
  const finance = s.can("finance.view");
  const [options, settings, d] = await Promise.all([
    call<FormOptions>(s, "form_options"), call<Settings>(s, "get_settings"),
    finance && s.can("orders.view") ? call<Dashboard>(s, "get_dashboard", { p_from: `${today.slice(0, 8)}01`, p_to: today, p_bucket: "month" }) : null,
  ]);
  const c = s.business.base_currency;
  return (
    <>
      <PageHeader title="Calculadora" description={d && <>Ganancia real acumulada: <span className="tnum font-medium text-fg">{money(Math.round(d.current.profit ?? 0), c, 0)}</span> este mes, <span className="tnum font-medium text-fg">{money(Math.round(d.all_time.profit ?? 0), c, 0)}</span> en total ({num(d.all_time.orders)} pedidos).</>} />
      <div className="space-y-6"><Calculator options={options} />{finance && <Rates history={settings.rate_history} rates={settings.rates} />}</div>
    </>
  );
}
