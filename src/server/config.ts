import "server-only";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
const key = (process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY)?.trim();

/** Con credenciales usa Supabase; sin ellas, el motor local (Postgres embebido). */
export const supabaseConfig = url && key ? { url, key } : null;
export const isLocal = !supabaseConfig;

/** En plataformas serverless el disco no persiste: no se ofrecen cuentas reales ahí sin Supabase. */
export const isEphemeral = isLocal && Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME || process.env.NEXOPANEL_DATA_DIR === "memory");

export const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : `http://localhost:${process.env.PORT || 3000}`)).replace(/\/$/, "");
export const secureCookies = siteUrl.startsWith("https://");
