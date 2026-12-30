import "server-only";
import { createHash, randomBytes, randomUUID, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { cookies } from "next/headers";
import { secureCookies } from "../config";
import { engine } from "./engine";

const COOKIE = "nx_session";
const scryptAsync = promisify(scrypt) as (p: string, s: Buffer, len: number) => Promise<Buffer>;
const sha = (t: string) => createHash("sha256").update(t).digest("hex");

async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  return `scrypt$${salt.toString("hex")}$${(await scryptAsync(password, salt, 64)).toString("hex")}`;
}
async function checkPassword(password: string, stored: string | null): Promise<boolean> {
  // Aun sin usuario se calcula un hash: el tiempo de respuesta no revela si el correo existe.
  const [, salt, hash] = (stored ?? `scrypt$${"0".repeat(32)}$${"0".repeat(128)}`).split("$");
  const candidate = await scryptAsync(password, Buffer.from(salt, "hex"), 64);
  return timingSafeEqual(candidate, Buffer.from(hash, "hex")) && stored !== null;
}

async function startSession(userId: string, hours: number) {
  const token = randomBytes(32).toString("base64url");
  const pg = await engine();
  await pg.query("delete from local_auth.sessions where expires_at < now()");
  await pg.query("insert into local_auth.sessions (token_hash, user_id, expires_at) values ($1, $2, now() + make_interval(hours => $3))", [sha(token), userId, hours]);
  (await cookies()).set(COOKIE, token, { httpOnly: true, sameSite: "lax", secure: secureCookies, path: "/", maxAge: hours * 3600 });
}

export async function localUser(): Promise<{ id: string; anonymous: boolean } | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const { rows } = await (await engine()).query<{ id: string; anonymous: boolean }>(
    "select u.id, u.is_anonymous as anonymous from local_auth.sessions s join auth.users u on u.id = s.user_id where s.token_hash = $1 and s.expires_at > now()", [sha(token)]);
  return rows[0] ?? null;
}

export async function localSignUp(name: string, email: string, password: string): Promise<string | null> {
  const pg = await engine();
  const { rows } = await pg.query<{ id: string }>(
    "insert into auth.users (email, encrypted_password, raw_user_meta_data) values ($1, $2, $3) on conflict (email) do nothing returning id",
    [email, await hashPassword(password), { full_name: name }]);
  if (!rows[0]) return "Ya existe una cuenta con ese correo. Probá ingresar.";
  await startSession(rows[0].id, 24 * 30);
  return null;
}

export async function localSignIn(email: string, password: string): Promise<string | null> {
  const { rows } = await (await engine()).query<{ id: string; encrypted_password: string }>("select id, encrypted_password from auth.users where email = $1", [email]);
  if (!(await checkPassword(password, rows[0]?.encrypted_password ?? null))) return "El correo o la contraseña no coinciden.";
  await startSession(rows[0].id, 24 * 30);
  return null;
}

/** Usuario temporal para la demo. Borra de paso las demos con más de un día. */
export async function localSignInDemo() {
  const pg = await engine();
  await pg.exec(`
    delete from public.businesses where is_demo and created_at < now() - interval '1 day';
    delete from auth.users where is_anonymous and created_at < now() - interval '1 day';`);
  const id = randomUUID();
  await pg.query("insert into auth.users (id, raw_user_meta_data, is_anonymous) values ($1, $2, true)", [id, { full_name: "Invitado demo" }]);
  await startSession(id, 24);
}

export async function localSignOut() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) await (await engine()).query("delete from local_auth.sessions where token_hash = $1", [sha(token)]);
  jar.delete(COOKIE);
}

export async function localChangePassword(userId: string, current: string, next: string): Promise<string | null> {
  const pg = await engine();
  const { rows } = await pg.query<{ encrypted_password: string | null }>("select encrypted_password from auth.users where id = $1", [userId]);
  if (!(await checkPassword(current, rows[0]?.encrypted_password ?? null))) return "La contraseña actual no es correcta.";
  await pg.query("update auth.users set encrypted_password = $1 where id = $2", [await hashPassword(next), userId]);
  await pg.query("delete from local_auth.sessions where user_id = $1", [userId]); // cierra las demás sesiones
  await startSession(userId, 24 * 30);
  return null;
}
