"use client";

import { Check, Copy, ExternalLink, MessageCircle, RefreshCw } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { rotateTracking } from "@/actions/panel";
import { Button, buttonClass } from "@/components/ui/button";
import { Textarea } from "@/components/ui/form";
import { Confirm, Tooltip } from "@/components/ui/overlay";
import { STATUS_LABEL, type OrderDetail, type TemplateKey } from "@/lib/domain";
import { useAction } from "@/lib/use-form";
import { cn } from "@/lib/utils";
import { renderTemplate, TEMPLATE_INFO, TEMPLATE_KEYS, whatsappLink } from "@/lib/whatsapp";
import { usePanel } from "./context";

export function CopyButton({ text, label, className, children }: { text: string; label: string; className?: string; children?: React.ReactNode }) {
  const [done, setDone] = useState(false);
  const copy = async () => {
    try { await navigator.clipboard.writeText(text); setDone(true); setTimeout(() => setDone(false), 1600); }
    catch { toast.error("El navegador no permitió copiar. Seleccioná el texto y copialo a mano."); }
  };
  return children
    ? <Button className={className} onClick={copy}>{done ? <Check /> : <Copy />}{done ? "Copiado" : children}</Button>
    : <Tooltip label={done ? "Copiado" : label}><Button size="icon-sm" variant="ghost" aria-label={label} onClick={copy} className={className}>{done ? <Check className="text-ok" /> : <Copy />}</Button></Tooltip>;
}

export function WhatsAppPanel({ order, templates }: { order: OrderDetail; templates: Partial<Record<TemplateKey, string>> }) {
  const { business, money, siteUrl } = usePanel();
  const suggested: TemplateKey = order.status === "delivered" ? "delivery" : order.status === "pending_payment" ? "confirmation" : "status";
  const vars = {
    cliente: order.customer_name, pedido: order.code, producto: order.quantity > 1 ? `${order.quantity} × ${order.product_name}` : order.product_name, total: money(order.sale_total).replace(/\u00a0/g, " "),
    estado: STATUS_LABEL[order.status].toLowerCase(), medio: order.payment_method_name ?? "el medio que acordamos", id: order.player_id ?? "", seguimiento: `${siteUrl}/seguimiento/${order.tracking_token}`, negocio: business.name,
  };
  const build = (k: TemplateKey) => renderTemplate(templates[k] ?? TEMPLATE_INFO[k].body, vars);
  const [key, setKey] = useState<TemplateKey>(suggested);
  const [text, setText] = useState(() => build(suggested));
  return (
    <section className="surface p-5" aria-labelledby="wa">
      <h2 id="wa" className="font-display text-sm font-semibold">Mensaje de WhatsApp</h2>
      <div className="mt-3 flex flex-wrap gap-1.5" role="group" aria-label="Plantilla">
        {TEMPLATE_KEYS.map((k) => <button key={k} type="button" aria-pressed={k === key} onClick={() => { setKey(k); setText(build(k)); }} className={cn("rounded-md px-2.5 py-1 text-xs transition-colors", k === key ? "bg-violet-soft text-violet-fg" : "bg-raised text-fg-2 hover:text-fg")}>{TEMPLATE_INFO[k].title}</button>)}
      </div>
      <Textarea aria-label="Texto del mensaje" value={text} onChange={(e) => setText(e.target.value)} rows={10} className="mt-3" />
      <div className="mt-3 flex gap-2">
        <a href={whatsappLink(order.customer_phone, text)} target="_blank" rel="noopener noreferrer" className={buttonClass({ variant: "primary" }, "flex-1")}><MessageCircle /> Abrir en WhatsApp</a>
        <CopyButton text={text} label="Copiar mensaje" className="size-9 border border-line-2 bg-raised" />
      </div>
      <p className="mt-2.5 text-xs text-fg-3">{order.customer_phone ? "Se abre el chat con el texto listo. Lo enviás vos." : "Este cliente no tiene teléfono: WhatsApp te va a pedir elegir el contacto."}</p>
    </section>
  );
}

export function TrackingPanel({ order }: { order: OrderDetail }) {
  const { siteUrl, can } = usePanel();
  const { run } = useAction();
  const [confirm, setConfirm] = useState(false);
  const path = `/seguimiento/${order.tracking_token}`;
  return (
    <section className="surface p-5" aria-labelledby="tr">
      <h2 id="tr" className="font-display text-sm font-semibold">Seguimiento para el comprador</h2>
      <div className="mt-3 flex items-center gap-1 rounded-lg border border-line bg-ink py-1 pr-1 pl-3">
        <span className="min-w-0 flex-1 truncate text-xs text-fg-2">{siteUrl.replace(/^https?:\/\//, "")}{path}</span>
        <CopyButton text={siteUrl + path} label="Copiar enlace" />
        <Tooltip label="Abrir"><a href={path} target="_blank" rel="noopener noreferrer" aria-label="Abrir seguimiento" className={buttonClass({ variant: "ghost", size: "icon-sm" })}><ExternalLink /></a></Tooltip>
        {can("orders.edit") && <Tooltip label="Generar un enlace nuevo"><Button variant="ghost" size="icon-sm" aria-label="Generar un enlace nuevo" onClick={() => setConfirm(true)}><RefreshCw /></Button></Tooltip>}
      </div>
      <p className="mt-2.5 text-xs text-fg-3">Muestra producto y estado. No incluye costos, proveedor, notas ni datos del cliente.</p>
      <Confirm open={confirm} onOpenChange={setConfirm} tone="primary" title="Generar un enlace nuevo" description="El enlace anterior deja de funcionar de inmediato. Vas a tener que compartir el nuevo con el comprador." confirmLabel="Generar enlace"
        onConfirm={async () => { await run(() => rotateTracking(order.id), "Enlace renovado"); setConfirm(false); }} />
    </section>
  );
}
