"use client";

import { TriangleAlert } from "lucide-react";
import { Button, ButtonLink } from "@/components/ui/button";
import { Empty } from "@/components/ui/misc";

export default function PanelError({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="surface mt-6">
      <Empty icon={TriangleAlert} title="No pudimos cargar esta sección" action={<div className="flex gap-2"><Button variant="primary" onClick={reset}>Reintentar</Button><ButtonLink href="/panel">Ir al inicio</ButtonLink></div>}>
        Tus datos están a salvo. Suele ser un corte momentáneo de conexión con la base.
      </Empty>
    </div>
  );
}
