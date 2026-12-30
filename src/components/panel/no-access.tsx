import { Lock } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { Empty } from "@/components/ui/misc";

export const NoAccess = ({ section }: { section: string }) => (
  <div className="surface mt-2"><Empty icon={Lock} title={`Tu acceso no incluye ${section}`} action={<ButtonLink href="/panel">Ir al inicio</ButtonLink>}>Un administrador del negocio puede habilitarlo desde Configuración, en Equipo.</Empty></div>
);
