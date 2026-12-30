import type { Metadata } from "next";
import { NoAccess } from "@/components/panel/no-access";
import { Team } from "@/components/panel/team";
import type { Invitation, TeamMember } from "@/lib/domain";
import { call } from "@/server/action";
import { requirePanel } from "@/server/session";

export const metadata: Metadata = { title: "Equipo" };

export default async function TeamPage() {
  const s = await requirePanel();
  if (!s.isAdmin) return <NoAccess section="la administración del equipo" />;
  return <Team {...await call<{ members: TeamMember[]; invitations: Invitation[] }>(s, "list_team")} me={s.user.id} />;
}
