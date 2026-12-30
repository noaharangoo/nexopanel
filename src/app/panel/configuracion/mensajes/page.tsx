import type { Metadata } from "next";
import { NoAccess } from "@/components/panel/no-access";
import { TemplateEditor } from "@/components/panel/template-editor";
import type { Settings } from "@/lib/domain";
import { call } from "@/server/action";
import { requirePanel } from "@/server/session";

export const metadata: Metadata = { title: "Mensajes de WhatsApp" };

export default async function MessagesPage() {
  const s = await requirePanel();
  if (!s.isAdmin) return <NoAccess section="los mensajes" />;
  const { templates } = await call<Settings>(s, "get_settings");
  return <><p className="text-sm text-fg-2">Estos textos aparecen listos en cada pedido. NexoPanel abre WhatsApp con el mensaje escrito y vos lo enviás: no hay envíos automáticos.</p><TemplateEditor saved={templates} /></>;
}
