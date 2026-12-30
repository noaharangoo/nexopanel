import { ButtonLink } from "@/components/ui/button";
import { Empty } from "@/components/ui/misc";

export default function PanelNotFound() {
  return <div className="surface"><Empty title="No lo encontramos" action={<ButtonLink href="/panel">Ir al inicio</ButtonLink>}>Puede haberse eliminado o pertenecer a otro negocio.</Empty></div>;
}
