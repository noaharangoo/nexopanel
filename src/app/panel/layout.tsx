import type { Metadata } from "next";
import { cookies } from "next/headers";
import { PanelProvider } from "@/components/panel/context";
import { Shell } from "@/components/panel/shell";
import { siteUrl } from "@/server/config";
import { getUser, requirePanel } from "@/server/session";

export const metadata: Metadata = { robots: { index: false, follow: false } };

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const s = await requirePanel();
  const user = await getUser();
  return (
    <PanelProvider value={{
      business: s.business, userName: s.user.name || s.user.email || "Usuario", email: s.user.email, isAdmin: s.isAdmin,
      anonymous: Boolean(user?.anonymous), permissions: s.permissions, siteUrl,
    }}>
      <Shell key={s.business.id} businesses={s.businesses} unread={s.unread} defaultCollapsed={(await cookies()).get("nx_sidebar")?.value === "1"}>{children}</Shell>
    </PanelProvider>
  );
}
