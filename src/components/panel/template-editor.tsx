"use client";

import { useRef } from "react";
import { toast } from "sonner";
import { saveTemplate } from "@/actions/panel";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/form";
import type { TemplateKey } from "@/lib/domain";
import { useForm } from "@/lib/use-form";
import { renderTemplate, TEMPLATE_INFO, TEMPLATE_KEYS, TEMPLATE_VARS, type TemplateVars } from "@/lib/whatsapp";
import { usePanel } from "./context";

export function TemplateEditor({ saved }: { saved: Partial<Record<TemplateKey, string>> }) {
  return <>{TEMPLATE_KEYS.map((k) => <Editor key={k} k={k} saved={saved[k]} />)}</>;
}

function Editor({ k, saved }: { k: TemplateKey; saved?: string }) {
  const { business, siteUrl } = usePanel();
  const info = TEMPLATE_INFO[k];
  const area = useRef<HTMLTextAreaElement>(null);
  const f = useForm({ initial: { body: saved ?? info.body }, action: (v) => saveTemplate(k, v.body.trim() === info.body ? "" : v.body), onSuccess: () => { toast.success("Mensaje guardado"); if (!f.values.body.trim()) f.set({ body: info.body }); } });
  const sample: TemplateVars = { cliente: "Sofi", pedido: `${business.order_prefix}-1042`, producto: "520 diamantes", total: "$ 7.990", estado: "en proceso", medio: "transferencia", id: "123456789", seguimiento: `${siteUrl}/seguimiento/…`, negocio: business.name };
  const insert = (name: string) => {
    const el = area.current, token = `{${name}}`, at = el?.selectionStart ?? f.values.body.length;
    f.set({ body: f.values.body.slice(0, at) + token + f.values.body.slice(el?.selectionEnd ?? at) });
    requestAnimationFrame(() => { el?.focus(); el?.setSelectionRange(at + token.length, at + token.length); });
  };
  return (
    <form onSubmit={f.submit} className="surface">
      <div className="grid gap-5 p-5 sm:p-6 md:grid-cols-2">
        <div>
          <h2 className="font-display font-semibold">{info.title}</h2><p className="mb-3 text-sm text-fg-2">{info.hint}</p>
          <Textarea ref={area} aria-label={`Mensaje: ${info.title}`} rows={8} maxLength={1000} value={f.values.body} onChange={(e) => f.set({ body: e.target.value })} />
          <div className="mt-2 flex flex-wrap gap-1.5">{Object.entries(TEMPLATE_VARS).map(([v, label]) => <button key={v} type="button" title={label} onClick={() => insert(v)} className="rounded-md bg-raised px-2 py-0.5 text-xs text-fg-2 hover:text-fg">{`{${v}}`}</button>)}</div>
        </div>
        <div className="flex flex-col"><p className="mb-3 text-sm text-fg-3 md:mt-[1.625rem]">Así lo recibe el cliente</p><p className="flex-1 rounded-xl rounded-tl-sm bg-[#12382f] px-4 py-3 text-sm break-words whitespace-pre-wrap text-[#e4f3ee]">{renderTemplate(f.values.body, sample)}</p></div>
      </div>
      <div className="flex items-center justify-end gap-2 border-t border-line px-5 py-3 sm:px-6">{f.formError && <p role="alert" className="mr-auto text-sm text-bad">{f.formError}</p>}{f.values.body !== info.body && <Button variant="ghost" onClick={() => f.set({ body: info.body })}>Volver al original</Button>}<Button type="submit" loading={f.pending} disabled={f.values.body === (saved ?? info.body)}>Guardar mensaje</Button></div>
    </form>
  );
}
