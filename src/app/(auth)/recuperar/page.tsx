import type { Metadata } from "next";
import Link from "next/link";
import { AuthTitle, RecoverForm } from "@/components/public/auth-forms";
import { isLocal } from "@/server/config";

export const metadata: Metadata = { title: "Recuperar contraseña" };

export default function RecoverPage() {
  return (
    <>
      <AuthTitle title="Recuperá tu contraseña">{isLocal ? "Esta instalación no envía correos. Pedile ayuda a quien administra el servidor." : "Te enviamos un enlace para elegir otra."}</AuthTitle>
      {!isLocal && <RecoverForm />}
      <p className="mt-6 text-center text-sm"><Link href="/ingresar" className="text-fg-2 underline underline-offset-4 hover:text-fg">Volver a ingresar</Link></p>
    </>
  );
}
