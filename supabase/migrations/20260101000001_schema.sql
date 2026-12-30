-- NexoPanel · 1/5 · Esquema
-- Los importes históricos (costo, cotización, comisión) viven en cada pedido:
-- cambiar un precio o una cotización nunca reescribe operaciones pasadas.

create schema if not exists app;

-- ---------------------------------------------------------------- identidad
create table public.profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  email       text,
  full_name   text not null default '',
  created_at  timestamptz not null default now()
);

create table public.businesses (
  id                 uuid primary key default gen_random_uuid(),
  name               text not null check (char_length(name) between 2 and 80),
  base_currency      text not null default 'ARS' check (base_currency ~ '^[A-Z]{3,5}$'),
  timezone           text not null default 'America/Argentina/Buenos_Aires',
  whatsapp_phone     text check (whatsapp_phone is null or whatsapp_phone ~ '^[0-9]{8,15}$'),
  order_prefix       text not null default 'NX' check (order_prefix ~ '^[A-Z0-9]{1,6}$'),
  next_order_number  integer not null default 1001,
  tracking_contact   boolean not null default true,
  tracking_message   text check (char_length(tracking_message) <= 280),
  plan               text not null default 'free' check (plan in ('free','pro','team')),
  is_demo            boolean not null default false,
  created_by         uuid references auth.users(id) on delete set null,
  created_at         timestamptz not null default now()
);

create table public.memberships (
  business_id  uuid not null references public.businesses(id) on delete cascade,
  user_id      uuid not null references public.profiles(id) on delete cascade,
  role         text not null default 'employee' check (role in ('admin','employee')),
  permissions  text[] not null default '{}',
  active       boolean not null default true,
  created_at   timestamptz not null default now(),
  primary key (business_id, user_id)
);
create index memberships_user_idx on public.memberships (user_id) where active;

create table public.invitations (
  id           uuid primary key default gen_random_uuid(),
  business_id  uuid not null references public.businesses(id) on delete cascade,
  email        text not null check (email = lower(email) and email like '%_@_%'),
  role         text not null default 'employee' check (role in ('admin','employee')),
  permissions  text[] not null default '{}',
  token_hash   text not null unique,
  invited_by   uuid references public.profiles(id) on delete set null,
  expires_at   timestamptz not null default now() + interval '7 days',
  accepted_at  timestamptz,
  created_at   timestamptz not null default now()
);
create index invitations_business_idx on public.invitations (business_id);

-- ------------------------------------------------------------ configuración
create table public.categories (
  id                  uuid primary key default gen_random_uuid(),
  business_id         uuid not null references public.businesses(id) on delete cascade,
  name                text not null check (char_length(name) between 1 and 60),
  kind                text not null default 'other' check (kind in ('game','credits','giftcard','service','other')),
  requires_player_id  boolean not null default false,
  player_id_label     text not null default 'ID de jugador' check (char_length(player_id_label) between 1 and 40),
  created_at          timestamptz not null default now(),
  unique (id, business_id)
);
create unique index categories_name_idx on public.categories (business_id, lower(name));

create table public.payment_methods (
  id           uuid primary key default gen_random_uuid(),
  business_id  uuid not null references public.businesses(id) on delete cascade,
  name         text not null check (char_length(name) between 1 and 60),
  fee_percent  numeric(6,3) not null default 0 check (fee_percent between 0 and 100),
  fee_fixed    numeric(16,2) not null default 0 check (fee_fixed >= 0),
  active       boolean not null default true,
  created_at   timestamptz not null default now(),
  unique (id, business_id)
);
create unique index payment_methods_name_idx on public.payment_methods (business_id, lower(name));

-- Historial inmutable: la cotización vigente es la última cargada.
create table public.exchange_rates (
  id           bigint generated always as identity primary key,
  business_id  uuid not null references public.businesses(id) on delete cascade,
  currency     text not null check (currency ~ '^[A-Z]{3,5}$'),
  rate         numeric(18,6) not null check (rate > 0),
  note         text check (char_length(note) <= 120),
  created_by   uuid references public.profiles(id) on delete set null,
  created_at   timestamptz not null default now()
);
create index exchange_rates_current_idx on public.exchange_rates (business_id, currency, id desc);

create table public.message_templates (
  business_id  uuid not null references public.businesses(id) on delete cascade,
  key          text not null check (key in ('confirmation','payment','status','delivery')),
  body         text not null check (char_length(body) between 1 and 1000),
  updated_at   timestamptz not null default now(),
  primary key (business_id, key)
);

-- ------------------------------------------------------------ proveedores
create table public.suppliers (
  id            uuid primary key default gen_random_uuid(),
  business_id   uuid not null references public.businesses(id) on delete cascade,
  name          text not null check (char_length(name) between 1 and 80),
  contact_name  text check (char_length(contact_name) <= 80),
  phone         text check (phone is null or phone ~ '^[0-9]{8,15}$'),
  email         text check (char_length(email) <= 160),
  notes         text check (char_length(notes) <= 2000),
  status        text not null default 'active' check (status in ('active','paused','blocked')),
  -- Punto de extensión: hoy sólo existe la operación manual. Ver src/server/connectors.
  connector     text not null default 'manual' check (connector ~ '^[a-z0-9_-]{2,40}$'),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (id, business_id)
);
create index suppliers_business_idx on public.suppliers (business_id);

-- ------------------------------------------------------------ catálogo
create table public.products (
  id              uuid primary key default gen_random_uuid(),
  business_id     uuid not null references public.businesses(id) on delete cascade,
  category_id     uuid not null,
  supplier_id     uuid,
  name            text not null check (char_length(name) between 1 and 120),
  description     text check (char_length(description) <= 1000),
  image_url       text check (char_length(image_url) <= 500),
  price_amount    numeric(16,2) not null check (price_amount >= 0),
  price_currency  text not null check (price_currency ~ '^[A-Z]{3,5}$'),
  active          boolean not null default true,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  unique (id, business_id),
  foreign key (category_id, business_id) references public.categories (id, business_id),
  foreign key (supplier_id, business_id) references public.suppliers (id, business_id) on delete set null (supplier_id)
);
create index products_business_idx on public.products (business_id, active);
create index products_category_idx on public.products (category_id);
create index products_supplier_idx on public.products (supplier_id);

-- Costos en tabla aparte: RLS los oculta a quien no tenga el permiso finance.view.
create table public.product_costs (
  product_id     uuid primary key,
  business_id    uuid not null,
  cost_amount    numeric(16,4) not null default 0 check (cost_amount >= 0),
  cost_currency  text not null check (cost_currency ~ '^[A-Z]{3,5}$'),
  updated_at     timestamptz not null default now(),
  foreign key (product_id, business_id) references public.products (id, business_id) on delete cascade
);
create index product_costs_business_idx on public.product_costs (business_id);

create table public.supplier_offers (
  id             uuid primary key default gen_random_uuid(),
  business_id    uuid not null,
  supplier_id    uuid not null,
  product_id     uuid not null,
  cost_amount    numeric(16,4) not null check (cost_amount >= 0),
  cost_currency  text not null check (cost_currency ~ '^[A-Z]{3,5}$'),
  available      boolean not null default true,
  updated_at     timestamptz not null default now(),
  unique (supplier_id, product_id),
  foreign key (supplier_id, business_id) references public.suppliers (id, business_id) on delete cascade,
  foreign key (product_id, business_id) references public.products (id, business_id) on delete cascade
);
create index supplier_offers_business_idx on public.supplier_offers (business_id);
create index supplier_offers_product_idx on public.supplier_offers (product_id);

-- ------------------------------------------------------------ clientes
create table public.customers (
  id           uuid primary key default gen_random_uuid(),
  business_id  uuid not null references public.businesses(id) on delete cascade,
  name         text not null check (char_length(name) between 1 and 80),
  phone        text check (phone is null or phone ~ '^[0-9]{8,15}$'),
  email        text check (char_length(email) <= 160),
  player_id    text check (char_length(player_id) <= 60),
  notes        text check (char_length(notes) <= 2000),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  unique (id, business_id)
);
create index customers_business_idx on public.customers (business_id, lower(name));

-- ------------------------------------------------------------ pedidos
create table public.orders (
  id                   uuid primary key default gen_random_uuid(),
  business_id          uuid not null references public.businesses(id) on delete cascade,
  number               integer not null,
  code                 text not null,
  request_id           uuid,
  customer_id          uuid,
  customer_name        text not null check (char_length(customer_name) between 1 and 80),
  product_id           uuid,
  product_name         text not null check (char_length(product_name) between 1 and 120),
  category_id          uuid,
  category_name        text not null,
  player_id            text check (char_length(player_id) <= 60),
  player_id_label      text not null default 'ID de jugador',
  quantity             integer not null default 1 check (quantity between 1 and 10000),
  unit_price           numeric(16,2) not null check (unit_price >= 0),
  sale_currency        text not null,
  sale_rate            numeric(18,6) not null check (sale_rate > 0),
  sale_total           numeric(18,2) not null,
  payment_method_id    uuid,
  payment_method_name  text,
  status               text not null default 'pending_payment'
                         check (status in ('pending_payment','paid','processing','delivered','cancelled','review')),
  payment_status       text not null default 'pending' check (payment_status in ('pending','verified','refunded')),
  payment_reference    text check (char_length(payment_reference) <= 160),
  payment_verified_by  uuid references public.profiles(id) on delete set null,
  payment_verified_at  timestamptz,
  delivered_at         timestamptz,
  tracking_token       text not null unique default replace(gen_random_uuid()::text, '-', ''),
  created_by           uuid references public.profiles(id) on delete set null,
  created_by_name      text,
  ordered_at           timestamptz not null default now(),
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now(),
  unique (business_id, number),
  unique (business_id, request_id),
  unique (id, business_id),
  -- Un pedido no puede figurar pago o entregado sin una verificación registrada.
  constraint paid_requires_verification check (
    (status not in ('paid','processing','delivered') or payment_status = 'verified')
    and (payment_status = 'pending' or payment_verified_at is not null)
  ),
  foreign key (customer_id, business_id) references public.customers (id, business_id) on delete set null (customer_id),
  foreign key (product_id, business_id) references public.products (id, business_id) on delete set null (product_id),
  foreign key (category_id, business_id) references public.categories (id, business_id) on delete set null (category_id),
  foreign key (payment_method_id, business_id) references public.payment_methods (id, business_id) on delete set null (payment_method_id)
);
create index orders_recent_idx on public.orders (business_id, ordered_at desc);
create index orders_status_idx on public.orders (business_id, status, ordered_at desc);
create index orders_customer_idx on public.orders (customer_id, ordered_at desc);
create index orders_product_idx on public.orders (product_id);

-- Foto financiera del pedido (moneda base del negocio salvo indicación).
create table public.order_financials (
  order_id       uuid primary key,
  business_id    uuid not null,
  supplier_id    uuid,
  supplier_name  text,
  unit_cost      numeric(16,4) not null default 0 check (unit_cost >= 0),
  cost_currency  text not null,
  cost_rate      numeric(18,6) not null check (cost_rate > 0),
  cost_total     numeric(18,2) not null,
  fee_percent    numeric(6,3) not null default 0 check (fee_percent between 0 and 100),
  fee_fixed      numeric(16,2) not null default 0 check (fee_fixed >= 0),
  fee_total      numeric(18,2) not null,
  profit         numeric(18,2) not null,
  foreign key (order_id, business_id) references public.orders (id, business_id) on delete cascade,
  foreign key (supplier_id, business_id) references public.suppliers (id, business_id) on delete set null (supplier_id)
);
create index order_financials_business_idx on public.order_financials (business_id);
create index order_financials_supplier_idx on public.order_financials (supplier_id);

create table public.order_events (
  id           bigint generated always as identity primary key,
  order_id     uuid not null,
  business_id  uuid not null,
  type         text not null check (type in ('created','status','payment','edited','note')),
  from_status  text,
  to_status    text,
  message      text check (char_length(message) <= 1000),
  actor_id     uuid references public.profiles(id) on delete set null,
  actor_name   text,
  created_at   timestamptz not null default now(),
  foreign key (order_id, business_id) references public.orders (id, business_id) on delete cascade
);
create index order_events_order_idx on public.order_events (order_id, id);

-- ------------------------------------------------------------ auditoría y avisos
create table public.activity_log (
  id           bigint generated always as identity primary key,
  business_id  uuid not null references public.businesses(id) on delete cascade,
  actor_id     uuid references public.profiles(id) on delete set null,
  actor_name   text,
  action       text not null,
  entity       text not null,
  entity_id    text,
  summary      text not null,
  created_at   timestamptz not null default now()
);
create index activity_log_business_idx on public.activity_log (business_id, id desc);

create table public.notifications (
  id           bigint generated always as identity primary key,
  business_id  uuid not null references public.businesses(id) on delete cascade,
  user_id      uuid not null references public.profiles(id) on delete cascade,
  type         text not null check (type in ('order','payment','review','reminder','rate','team')),
  title        text not null,
  body         text,
  href         text,
  dedupe_key   text,
  read_at      timestamptz,
  created_at   timestamptz not null default now(),
  unique (user_id, business_id, dedupe_key)
);
create index notifications_user_idx on public.notifications (user_id, business_id, id desc);
