import { rpc } from "@/server/db";

export const dynamic = "force-dynamic";

/** Para monitoreo: comprueba que la app llega a la base. No expone configuración. */
export async function GET() {
  try {
    await rpc("track_order", { p_token: "0" });
    return Response.json({ status: "ok" });
  } catch {
    return Response.json({ status: "error" }, { status: 503 });
  }
}
