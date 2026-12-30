import { MessageCircle } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { AutoRefresh } from "@/components/public/auto-refresh";
import { buttonClass } from "@/components/ui/button";
import { LogoMark } from "@/components/ui/logo";
import { Fact } from "@/components/ui/misc";
import { OrderTrack, StatusBadge } from "@/components/ui/status";
import type { OrderStatus, Tracking } from "@/lib/domain";
import { date } from "@/lib/format";
import { whatsappLink } from "@/lib/whatsapp";
import { rpc } from "@/server/db";

export const metadata: Metadata = { title: "Seguimiento de pedido", robots: { index: false, follow: false } };

const MESSAGE: Record<OrderStatus, [string, string]> = {
  pending_payment: ["Esperamos tu pago", "Cuando el vendedor compruebe la acreditación, tu pedido avanza."],
  paid: ["Tu pago está verificado", "El vendedor ya puede preparar tu pedido."],
  processing: ["Estamos con tu pedido", "La entrega está en curso."],
  delivered: ["Tu pedido fue entregado", "Si algo no está bien, escribile al vendedor."],
  cancelled: ["Este pedido fue cancelado", "Si tenés dudas o habías pagado, escribile al vendedor."],
  review: ["Hay un detalle por revisar", "El vendedor lo está mirando. Puede que te escriba para confirmar un dato."],
};
const PATH: OrderStatus[] = ["pending_payment", "paid", "processing", "delivered"];

export default async function TrackingPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const t = /^[0-9a-f]{32}$/.test(token) ? await rpc<Tracking | null>("track_order", { p_token: token }) : null;
  if (!t) return (
    <main className="grid min-h-dvh place-items-center bg-chrome px-6 text-center"><div><LogoMark className="mx-auto" /><h1 className="mt-6 font-display text-xl font-semibold">No encontramos este pedido</h1><p className="mt-2 max-w-sm text-sm text-fg-2">El enlace puede estar incompleto o haber sido reemplazado. Pedile al vendedor el enlace actual.</p></div></main>
  );
  const [title, text] = MESSAGE[t.status];
  const times: Partial<Record<OrderStatus, string>> = {};
  let reached = 0;
  for (const s of t.steps) if (PATH.includes(s.status)) { times[s.status] = date(s.at, t.timezone); reached = PATH.indexOf(s.status); }
  if (PATH.includes(t.status)) reached = PATH.indexOf(t.status);
  const active = !["delivered", "cancelled"].includes(t.status);
  return (
    <main className="min-h-dvh bg-chrome px-4 py-8 sm:py-16">
      {active && <AutoRefresh seconds={45} />}
      <div className="mx-auto max-w-lg">
        {t.is_demo && <p className="mb-4 rounded-lg bg-violet-soft px-4 py-2.5 text-center text-xs text-violet-fg">Pedido de demostración. No corresponde a una compra real.</p>}
        <p className="mb-4 text-center font-display font-semibold">{t.business}</p>
        <article className="surface overflow-hidden">
          <div className="p-6 sm:p-8">
            <div className="flex items-center justify-between gap-3"><span className="tnum text-sm text-fg-3">Pedido {t.code}</span><StatusBadge status={t.status} /></div>
            <h1 className="mt-5 font-display text-2xl leading-tight font-semibold tracking-[-0.02em]">{title}</h1><p className="mt-1.5 text-sm text-fg-2">{text}</p>
            <OrderTrack status={t.status} reached={reached} times={times} className="mt-8" />
          </div>
          <dl className="grid grid-cols-2 gap-5 border-t border-line p-6 sm:px-8">
            <Fact label="Producto" className="col-span-2">{t.quantity > 1 && `${t.quantity} × `}{t.product}</Fact>
            {t.player_id && <Fact label={t.player_label}><span className="tnum">{t.player_id}</span></Fact>}
            <Fact label="Fecha">{date(t.ordered_at, t.timezone)}</Fact><Fact label="Última novedad">{date(t.updated_at, t.timezone)}</Fact>
          </dl>
          {(t.message || t.contact) && <div className="border-t border-line p-6 sm:px-8">{t.message && <p className="text-sm whitespace-pre-wrap text-fg-2">{t.message}</p>}
            {t.contact && <a href={whatsappLink(t.contact, `Hola, consulto por mi pedido ${t.code}.`)} target="_blank" rel="noopener noreferrer" className={buttonClass({ size: "lg" }, t.message ? "mt-4 w-full" : "w-full")}><MessageCircle /> Escribirle al vendedor</a>}</div>}
        </article>
        <p className="mx-auto mt-5 max-w-sm text-center text-xs text-fg-3">El vendedor nunca necesita la contraseña de tu cuenta de juego. No la compartas.</p>
        <p className="mt-6 flex items-center justify-center gap-2 text-xs text-fg-3">Seguimiento con <Link href="/" className="inline-flex items-center gap-1.5 text-fg-2 hover:text-fg"><LogoMark className="size-4" /> NexoPanel</Link></p>
      </div>
    </main>
  );
}
