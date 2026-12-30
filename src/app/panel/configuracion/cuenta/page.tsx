import type { Metadata } from "next";
import { Account } from "@/components/panel/account";
import { requirePanel } from "@/server/session";

export const metadata: Metadata = { title: "Tu cuenta" };

export default async function AccountPage() {
  const s = await requirePanel();
  return <Account key={s.user.name} name={s.user.name} />;
}
