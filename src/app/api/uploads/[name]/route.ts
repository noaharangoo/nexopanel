import { readLocalImage } from "@/server/uploads";

export async function GET(_: Request, { params }: { params: Promise<{ name: string }> }) {
  const image = await readLocalImage((await params).name);
  if (!image) return new Response("No encontrada", { status: 404 });
  return new Response(new Uint8Array(image.body), {
    headers: { "Content-Type": image.type, "Cache-Control": "public, max-age=31536000, immutable" },
  });
}
