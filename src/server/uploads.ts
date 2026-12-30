import "server-only";
import { randomUUID } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { isEphemeral, isLocal } from "./config";
import { AppError } from "./db";
import { dataDir } from "./local/engine";
import type { PanelSession } from "./session";
import { supabase } from "./supabase";

const MAX = 1024 * 1024;
const TYPES = { webp: "image/webp", png: "image/png", jpg: "image/jpeg" } as const;
const dir = path.join(isEphemeral ? tmpdir() : dataDir, "uploads");

/** Reconoce el formato por su contenido, no por la extensión ni el tipo declarado. */
function sniff(b: Buffer): keyof typeof TYPES | null {
  if (b.subarray(0, 4).toString("latin1") === "RIFF" && b.subarray(8, 12).toString("latin1") === "WEBP") return "webp";
  if (b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "png";
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "jpg";
  return null;
}

export async function storeImage(session: PanelSession, file: FormDataEntryValue | null): Promise<string> {
  if (!session.can("products.manage")) throw new AppError("No tenés permiso para subir imágenes.", "NX403");
  if (!(file instanceof File) || file.size === 0) throw new AppError("Elegí una imagen.", "NX400");
  if (file.size > MAX) throw new AppError("La imagen supera 1 MB.", "NX400");
  const bytes = Buffer.from(await file.arrayBuffer());
  const ext = sniff(bytes);
  if (!ext) throw new AppError("Usá una imagen JPG, PNG o WebP.", "NX400");
  const name = `${randomUUID()}.${ext}`;
  if (isLocal) {
    await mkdir(dir, { recursive: true });
    await writeFile(path.join(dir, name), bytes);
    return `/api/uploads/${name}`;
  }
  const bucket = (await supabase()).storage.from("product-images");
  const key = `${session.business.id}/${name}`;
  const { error } = await bucket.upload(key, bytes, { contentType: TYPES[ext], cacheControl: "31536000" });
  if (error) {
    console.error("[storage]", error.message);
    throw new AppError("No pudimos guardar la imagen. Probá de nuevo.", "NX400");
  }
  return bucket.getPublicUrl(key).data.publicUrl;
}

export async function readLocalImage(name: string): Promise<{ body: Buffer; type: string } | null> {
  const m = /^[0-9a-f-]{36}\.(webp|png|jpg)$/.exec(name);
  if (!isLocal || !m) return null;
  try {
    return { body: await readFile(path.join(dir, name)), type: TYPES[m[1] as keyof typeof TYPES] };
  } catch {
    return null;
  }
}
