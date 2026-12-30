-- NexoPanel · 2/5 · Permisos y aislamiento entre negocios (RLS)
--
-- Modelo: los usuarios autenticados sólo pueden LEER tablas, filtradas por RLS.
-- Toda escritura pasa por funciones SECURITY DEFINER que validan permiso,
-- pertenencia y transición de estado, y dejan registro de actividad.

create function app.all_permissions() returns text[]
language sql immutable as $$
  select array[
    'orders.view','orders.create','orders.edit','orders.status','payments.verify',
    'products.manage','customers.manage','suppliers.view','suppliers.manage',
    'finance.view','activity.view'
  ]
$$;

-- Negocios del usuario actual donde tiene un permiso (o cualquiera, si es null).
create function app.my_businesses(p_permission text default null) returns setof uuid
language sql stable security definer set search_path = public, pg_temp as $$
  select m.business_id from memberships m
  where m.user_id = auth.uid() and m.active
    and (p_permission is null or m.role = 'admin'
         or (p_permission <> 'admin' and p_permission = any (m.permissions)))
$$;

create function app.can(p_business uuid, p_permission text default null) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select exists (select 1 from app.my_businesses(p_permission) b where b = p_business)
$$;

create function app.require(p_business uuid, p_permission text default null) returns void
language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if auth.uid() is null then
    raise exception 'Tu sesión venció. Ingresá de nuevo.' using errcode = 'NX401';
  end if;
  if not app.can(p_business, null) then
    raise exception 'No encontramos ese negocio.' using errcode = 'NX404';
  end if;
  if p_permission is not null and not app.can(p_business, p_permission) then
    raise exception 'No tenés permiso para hacer esto. Pedíselo a un administrador.' using errcode = 'NX403';
  end if;
end $$;

-- Perfil automático al registrarse (también si cambia el correo).
create function app.handle_new_user() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  insert into profiles (id, email, full_name)
  values (new.id, lower(new.email), left(coalesce(new.raw_user_meta_data->>'full_name', ''), 80))
  on conflict (id) do update set email = excluded.email;
  return new;
end $$;
create trigger nexopanel_user_created after insert on auth.users
  for each row execute function app.handle_new_user();
create trigger nexopanel_user_email after update of email on auth.users
  for each row execute function app.handle_new_user();

-- ---------------------------------------------------------------- RLS
alter table public.profiles          enable row level security;
alter table public.businesses        enable row level security;
alter table public.memberships       enable row level security;
alter table public.invitations       enable row level security;
alter table public.categories        enable row level security;
alter table public.payment_methods   enable row level security;
alter table public.exchange_rates    enable row level security;
alter table public.message_templates enable row level security;
alter table public.suppliers         enable row level security;
alter table public.products          enable row level security;
alter table public.product_costs     enable row level security;
alter table public.supplier_offers   enable row level security;
alter table public.customers         enable row level security;
alter table public.orders            enable row level security;
alter table public.order_financials  enable row level security;
alter table public.order_events      enable row level security;
alter table public.activity_log      enable row level security;
alter table public.notifications     enable row level security;

create policy "perfil propio o del equipo (admin)" on public.profiles for select to authenticated
  using (id = (select auth.uid()) or id in (
    select m.user_id from public.memberships m where m.business_id in (select app.my_businesses('admin'))));

create policy "negocios propios" on public.businesses for select to authenticated
  using (id in (select app.my_businesses()));

create policy "membresía propia o admin" on public.memberships for select to authenticated
  using (user_id = (select auth.uid()) or business_id in (select app.my_businesses('admin')));

create policy "invitaciones: admin" on public.invitations for select to authenticated
  using (business_id in (select app.my_businesses('admin')));

create policy "categorías del negocio" on public.categories for select to authenticated
  using (business_id in (select app.my_businesses()));
create policy "medios de pago del negocio" on public.payment_methods for select to authenticated
  using (business_id in (select app.my_businesses()));
create policy "cotizaciones del negocio" on public.exchange_rates for select to authenticated
  using (business_id in (select app.my_businesses()));
create policy "plantillas del negocio" on public.message_templates for select to authenticated
  using (business_id in (select app.my_businesses()));
create policy "productos del negocio" on public.products for select to authenticated
  using (business_id in (select app.my_businesses()));
create policy "clientes del negocio" on public.customers for select to authenticated
  using (business_id in (select app.my_businesses()));

create policy "proveedores: suppliers.view" on public.suppliers for select to authenticated
  using (business_id in (select app.my_businesses('suppliers.view')));
create policy "costos: finance.view" on public.product_costs for select to authenticated
  using (business_id in (select app.my_businesses('finance.view')));
create policy "ofertas: finance.view" on public.supplier_offers for select to authenticated
  using (business_id in (select app.my_businesses('finance.view')));

create policy "pedidos: orders.view" on public.orders for select to authenticated
  using (business_id in (select app.my_businesses('orders.view')));
create policy "historial: orders.view" on public.order_events for select to authenticated
  using (business_id in (select app.my_businesses('orders.view')));
create policy "finanzas: finance.view" on public.order_financials for select to authenticated
  using (business_id in (select app.my_businesses('finance.view')));

create policy "actividad: activity.view" on public.activity_log for select to authenticated
  using (business_id in (select app.my_businesses('activity.view')));
create policy "avisos propios" on public.notifications for select to authenticated
  using (user_id = (select auth.uid()) and business_id in (select app.my_businesses()));

-- ---------------------------------------------------------------- utilidades internas
create function app.txt(d jsonb, k text) returns text language sql immutable as
$$ select nullif(btrim(d->>k), '') $$;

create function app.num(d jsonb, k text) returns numeric language plpgsql immutable as $$
declare v numeric;
begin
  if app.txt(d, k) is null then return null; end if;
  v := (d->>k)::numeric;
  if v = 'NaN'::numeric or abs(v) > 1e13 then raise exception 'fuera de rango'; end if;
  return v;
exception when others then
  raise exception 'Hay un número inválido en el formulario.' using errcode = 'NX400';
end $$;

create function app.uid_of(d jsonb, k text) returns uuid language plpgsql immutable as $$
begin
  return app.txt(d, k)::uuid;
exception when others then
  raise exception 'Referencia inválida.' using errcode = 'NX400';
end $$;

create function app.flag(d jsonb, k text, p_default boolean) returns boolean language sql immutable as
$$ select case d->>k when 'true' then true when 'false' then false else p_default end $$;

-- Normaliza un teléfono a sólo dígitos (formato que usan los enlaces wa.me).
create function app.phone(v text) returns text language plpgsql immutable as $$
declare d text := nullif(regexp_replace(coalesce(v, ''), '[^0-9]', '', 'g'), '');
begin
  if d is not null and char_length(d) not between 8 and 15 then
    raise exception 'El teléfono debe incluir código de país y área (8 a 15 dígitos).' using errcode = 'NX400';
  end if;
  return d;
end $$;

create function app.actor_name() returns text
language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce(nullif(full_name, ''), split_part(email, '@', 1), 'Usuario') from profiles where id = auth.uid()
$$;

create function app.log(p_business uuid, p_action text, p_entity text, p_entity_id text, p_summary text) returns void
language sql security definer set search_path = public, pg_temp as $$
  insert into activity_log (business_id, actor_id, actor_name, action, entity, entity_id, summary)
  values (p_business, auth.uid(), app.actor_name(), p_action, p_entity, p_entity_id, left(p_summary, 300))
$$;

-- Avisa a los miembros activos con el permiso indicado, menos a quien hizo la acción.
create function app.notify(p_business uuid, p_type text, p_permission text, p_title text, p_body text, p_href text) returns void
language sql security definer set search_path = public, pg_temp as $$
  insert into notifications (business_id, user_id, type, title, body, href)
  select m.business_id, m.user_id, p_type, p_title, p_body, p_href from memberships m
  where m.business_id = p_business and m.active and m.user_id is distinct from auth.uid()
    and (m.role = 'admin' or p_permission = any (m.permissions))
$$;

create function app.current_rate(p_business uuid, p_currency text) returns numeric
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare v numeric; v_base text;
begin
  select base_currency into v_base from businesses where id = p_business;
  if p_currency = v_base then return 1; end if;
  select rate into v from exchange_rates
    where business_id = p_business and currency = p_currency order by id desc limit 1;
  if v is null then
    raise exception 'Falta la cotización de %. Cargala en Calculadora antes de continuar.', p_currency using errcode = 'NX400';
  end if;
  return v;
end $$;

create function app.currency(v text) returns text language plpgsql immutable as $$
begin
  if v is null or upper(btrim(v)) !~ '^[A-Z]{3,5}$' then
    raise exception 'Moneda inválida.' using errcode = 'NX400';
  end if;
  return upper(btrim(v));
end $$;

-- Única fórmula financiera del sistema. src/lib/finance.ts la replica para las
-- vistas previas y un test verifica que ambas coincidan.
create function app.compute(
  p_qty integer, p_unit_price numeric, p_sale_rate numeric,
  p_unit_cost numeric, p_cost_rate numeric, p_fee_percent numeric, p_fee_fixed numeric,
  out sale_total numeric, out cost_total numeric, out fee_total numeric, out profit numeric
) language sql immutable as $$
  select s, c, f, s - c - f from (
    select s, c, round(s * p_fee_percent / 100, 2) + round(p_fee_fixed, 2) as f from (
      select round(p_unit_price * p_qty * p_sale_rate, 2) as s, round(p_unit_cost * p_qty * p_cost_rate, 2) as c
    ) a
  ) b
$$;

-- Transiciones manuales permitidas. "paid" desde "pending_payment" no figura:
-- sólo se llega con verify_payment().
create function app.next_statuses(p_status text, p_payment text) returns text[]
language sql immutable as $$
  select case
    when p_status = 'pending_payment' then array['review','cancelled']
    when p_status = 'paid'            then array['processing','delivered','review','cancelled']
    when p_status = 'processing'      then array['delivered','review','cancelled']
    when p_status = 'delivered'       then array['review']
    when p_status = 'review' and p_payment = 'pending'  then array['pending_payment','cancelled']
    when p_status = 'review' and p_payment = 'verified' then array['paid','processing','delivered','cancelled']
    when p_status = 'cancelled' and p_payment = 'pending'  then array['pending_payment']
    when p_status = 'cancelled' and p_payment = 'verified' then array['review']
    else array[]::text[]
  end
$$;

create function app.status_label(p text) returns text language sql immutable as $$
  select case p
    when 'pending_payment' then 'Pendiente de pago' when 'paid' then 'Pago verificado'
    when 'processing' then 'En proceso' when 'delivered' then 'Entregado'
    when 'cancelled' then 'Cancelado' when 'review' then 'Requiere revisión' else p end
$$;

create function app.clean_permissions(p text[]) returns text[] language sql immutable as $$
  select coalesce(array_agg(distinct x order by x), '{}') from unnest(p) x where x = any (app.all_permissions())
$$;
