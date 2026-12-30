import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthTitle, NewPasswordForm } from "@/components/public/auth-forms";
import { getUser } from "@/server/session";

export const metadata: Metadata = { title: "Nueva contraseña" };

export default async function NewPasswordPage() {
  const user = await getUser();
  if (!user || user.anonymous) redirect("/ingresar?error=enlace");
  return <><AuthTitle title="Elegí una contraseña nueva" /><NewPasswordForm /></>;
}
