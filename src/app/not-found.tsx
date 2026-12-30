import { ButtonLink } from "@/components/ui/button";
import { Logo } from "@/components/ui/logo";

export default function NotFound() {
  return (
    <main className="grid min-h-dvh place-items-center px-6 text-center">
      <div><Logo /><h1 className="mt-8 font-display text-2xl font-semibold">Esta página no existe</h1><p className="mt-2 text-fg-2">El enlace puede estar incompleto o haber cambiado.</p><div className="mt-6 flex justify-center gap-2"><ButtonLink href="/panel" variant="primary">Ir al panel</ButtonLink><ButtonLink href="/">Ir a la portada</ButtonLink></div></div>
    </main>
  );
}
