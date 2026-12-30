import { localDay } from "@/lib/format";
import { call } from "@/server/action";
import { AppError } from "@/server/db";
import { requirePanel } from "@/server/session";

export async function GET() {
  const s = await requirePanel();
  try {
    const data = await call<unknown>(s, "export_business");
    return new Response(JSON.stringify(data, null, 2), {
      headers: {
        "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store",
        "Content-Disposition": `attachment; filename="nexopanel-${s.business.is_demo ? "demo-" : ""}${localDay(s.business.timezone)}.json"`,
      },
    });
  } catch (e) {
    if (e instanceof AppError) return new Response(e.message, { status: 403 });
    throw e;
  }
}
