import { SettingsNav } from "@/components/panel/settings-nav";
import { PageHeader } from "@/components/ui/misc";
import { requirePanel } from "@/server/session";

export default async function SettingsLayout({ children }: { children: React.ReactNode }) {
  const s = await requirePanel();
  return (
    <>
      <PageHeader title="Configuración" />
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-[12rem_minmax(0,1fr)] lg:gap-10">
        <SettingsNav items={[
          ...(s.isAdmin ? [{ href: "/panel/configuracion", label: "Negocio" }, { href: "/panel/configuracion/equipo", label: "Equipo" }] : []),
          ...(s.isAdmin || s.can("products.manage") ? [{ href: "/panel/configuracion/catalogo", label: s.isAdmin ? "Categorías y pagos" : "Categorías" }] : []),
          ...(s.isAdmin ? [{ href: "/panel/configuracion/mensajes", label: "Mensajes" }] : []),
          { href: "/panel/configuracion/cuenta", label: "Tu cuenta" },
        ]} />
        <div className="min-w-0 max-w-3xl space-y-6">{children}</div>
      </div>
    </>
  );
}
