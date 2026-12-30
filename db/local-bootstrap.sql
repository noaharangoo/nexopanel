-- Sólo para el motor local (PGlite). Reproduce lo mínimo de Supabase que usan las
-- migraciones: roles, auth.users y auth.uid(). Nunca se ejecuta contra Supabase.
create role anon nologin;
create role authenticated nologin;
create role service_role nologin bypassrls;
grant usage on schema public to anon, authenticated, service_role;

create schema auth;
grant usage on schema auth to anon, authenticated, service_role;
create table auth.users (
  id                  uuid primary key default gen_random_uuid(),
  email               text unique,
  encrypted_password  text,
  raw_user_meta_data  jsonb not null default '{}',
  is_anonymous        boolean not null default false,
  created_at          timestamptz not null default now()
);
create function auth.jwt() returns jsonb language sql stable as
$$ select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb $$;
create function auth.uid() returns uuid language sql stable as
$$ select nullif(auth.jwt()->>'sub', '')::uuid $$;

-- Sesiones locales: en la base sólo vive el hash del token de la cookie.
create schema local_auth;
create table local_auth.sessions (
  token_hash  text primary key,
  user_id     uuid not null references auth.users(id) on delete cascade,
  expires_at  timestamptz not null,
  created_at  timestamptz not null default now()
);
