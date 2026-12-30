import type { Metadata } from "next";
import { CatalogSettings } from "@/components/panel/catalog-settings";
import { NoAccess } from "@/components/panel/no-access";
import type { Settings } from "@/lib/domain";
import { call } from "@/server/action";
import { requirePanel } from "@/server/session";

export const metadata: Metadata = { title: "Categorías y pagos" };

export default async function CatalogPage() {
  const s = await requirePanel();
  if (!s.can("products.manage")) return <NoAccess section="las categorías" />;
  const settings = await call<Settings>(s, "get_settings");
  return <CatalogSettings categories={settings.categories} methods={settings.payment_methods} />;
}
