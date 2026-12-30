-- NexoPanel · 3/5 · Negocio, equipo, catálogo, clientes y proveedores

-- ================================================================ sesión y negocio
create function public.get_session_context(p_business uuid default null) returns jsonb
language plpgsql stable security invoker set search_path = public, pg_temp as $$
declare v_uid uuid := auth.uid(); v_id uuid;
begin
  if v_uid is null then return null; end if;
  select m.business_id into v_id from memberships m
    where m.user_id = v_uid and m.active
    order by (m.business_id = p_business) desc nulls last, m.created_at limit 1;
  return jsonb_build_object(
    'user', (select jsonb_build_object('id', p.id, 'email', p.email, 'name', p.full_name) from profiles p where p.id = v_uid),
    'business', (select to_jsonb(b) - 'created_by' from businesses b where b.id = v_id),
    'role', (select m.role from memberships m where m.business_id = v_id and m.user_id = v_uid),
    'permissions', (select case when m.role = 'admin' then app.all_permissions() else m.permissions end
                    from memberships m where m.business_id = v_id and m.user_id = v_uid),
    'businesses', coalesce((select jsonb_agg(jsonb_build_object('id', b.id, 'name', b.name, 'role', m.role, 'is_demo', b.is_demo) order by m.created_at)
                    from memberships m join businesses b on b.id = m.business_id where m.user_id = v_uid and m.active), '[]'),
    'unread', (select count(*) from notifications n where n.user_id = v_uid and n.business_id = v_id and n.read_at is null)
  );
end $$;

create function app.new_business(p_name text, p_currency text, p_phone text, p_demo boolean) returns uuid
language plpgsql security definer set search_path = public, pg_temp as $$
declare v_id uuid;
begin
  insert into businesses (name, base_currency, whatsapp_phone, is_demo, created_by)
  values (btrim(p_name), app.currency(p_currency), app.phone(p_phone), p_demo, auth.uid()) returning id into v_id;
  insert into memberships (business_id, user_id, role) values (v_id, auth.uid(), 'admin');
  insert into categories (business_id, name, kind, requires_player_id, player_id_label) values
    (v_id, 'Free Fire', 'game', true, 'ID de jugador'),
    (v_id, 'Robux', 'credits', true, 'Usuario de Roblox'),
    (v_id, 'Gift cards', 'giftcard', false, 'ID de jugador'),
    (v_id, 'Servicios digitales', 'service', false, 'Usuario');
  insert into payment_methods (business_id, name) values
    (v_id, 'Transferencia'), (v_id, 'Billetera virtual'), (v_id, 'Efectivo');
  return v_id;
end $$;

create function public.create_business(p_name text, p_currency text default 'ARS', p_phone text default null) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare v_id uuid;
begin
  if auth.uid() is null then raise exception 'Tu sesión venció. Ingresá de nuevo.' using errcode = 'NX401'; end if;
  if char_length(btrim(coalesce(p_name, ''))) not between 2 and 80 then
    raise exception 'El nombre del negocio debe tener entre 2 y 80 caracteres.' using errcode = 'NX400';
  end if;
  if (select count(*) from businesses where created_by = auth.uid()) >= 10 then
    raise exception 'Llegaste al máximo de 10 negocios por cuenta.' using errcode = 'NX400';
  end if;
  v_id := app.new_business(p_name, p_currency, p_phone, false);
  perform app.log(v_id, 'create', 'business', v_id::text, 'Creó el negocio ' || btrim(p_name));
  return jsonb_build_object('id', v_id);
end $$;

create function public.update_business(p_business uuid, p_data jsonb) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare v businesses; v_currency text;
begin
  perform app.require(p_business, 'admin');
  select * into v from businesses where id = p_business for update;
  v_currency := app.currency(coalesce(app.txt(p_data, 'base_currency'), v.base_currency));
  if v_currency <> v.base_currency and (exists (select 1 from orders where business_id = p_business)
      or exists (select 1 from exchange_rates where business_id = p_business)) then
    raise exception 'La moneda base no se puede cambiar cuando ya hay pedidos o cotizaciones registradas.' using errcode = 'NX400';
  end if;
  if app.txt(p_data, 'timezone') is not null and not exists (select 1 from pg_timezone_names where name = p_data->>'timezone') then
    raise exception 'Zona horaria inválida.' using errcode = 'NX400';
  end if;
  update businesses set
    name = coalesce(app.txt(p_data, 'name'), name),
    base_currency = v_currency,
    timezone = coalesce(app.txt(p_data, 'timezone'), timezone),
    whatsapp_phone = app.phone(p_data->>'whatsapp_phone'),
    order_prefix = upper(coalesce(app.txt(p_data, 'order_prefix'), order_prefix)),
    tracking_contact = app.flag(p_data, 'tracking_contact', tracking_contact),
    tracking_message = app.txt(p_data, 'tracking_message')
  where id = p_business;
  perform app.log(p_business, 'update', 'business', p_business::text, 'Actualizó la configuración del negocio');
  return jsonb_build_object('id', p_business);
end $$;

create function public.update_profile(p_name text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if auth.uid() is null then raise exception 'Tu sesión venció. Ingresá de nuevo.' using errcode = 'NX401'; end if;
  if char_length(btrim(coalesce(p_name, ''))) not between 1 and 80 then
    raise exception 'Escribí tu nombre (hasta 80 caracteres).' using errcode = 'NX400';
  end if;
  update profiles set full_name = btrim(p_name) where id = auth.uid();
  return jsonb_build_object('ok', true);
end $$;

-- ================================================================ equipo
create function public.list_team(p_business uuid) returns jsonb
language plpgsql stable security invoker set search_path = public, pg_temp as $$
begin
  perform app.require(p_business, 'admin');
  return jsonb_build_object(
    'members', (select coalesce(jsonb_agg(jsonb_build_object('user_id', m.user_id, 'name', p.full_name, 'email', p.email,
        'role', m.role, 'permissions', m.permissions, 'active', m.active, 'created_at', m.created_at) order by m.created_at), '[]')
      from memberships m join profiles p on p.id = m.user_id where m.business_id = p_business),
    'invitations', (select coalesce(jsonb_agg(jsonb_build_object('id', i.id, 'email', i.email, 'role', i.role,
        'permissions', i.permissions, 'expires_at', i.expires_at, 'expired', i.expires_at < now()) order by i.created_at desc), '[]')
      from invitations i where i.business_id = p_business and i.accepted_at is null));
end $$;

-- El token se devuelve una sola vez; en la base queda únicamente su hash.
create function public.create_invitation(p_business uuid, p_email text, p_role text, p_permissions text[]) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare v_email text := lower(btrim(coalesce(p_email, ''))); v_token text;
begin
  perform app.require(p_business, 'admin');
  if v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'Correo inválido.' using errcode = 'NX400'; end if;
  if p_role not in ('admin','employee') then raise exception 'Rol inválido.' using errcode = 'NX400'; end if;
  if exists (select 1 from memberships m join profiles p on p.id = m.user_id where m.business_id = p_business and p.email = v_email) then
    raise exception 'Esa persona ya forma parte del equipo.' using errcode = 'NX409';
  end if;
  delete from invitations where business_id = p_business and email = v_email and accepted_at is null;
  v_token := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
  insert into invitations (business_id, email, role, permissions, token_hash, invited_by)
  values (p_business, v_email, p_role, app.clean_permissions(p_permissions), encode(sha256(convert_to(v_token, 'UTF8')), 'hex'), auth.uid());
  perform app.log(p_business, 'create', 'invitation', null, 'Invitó a ' || v_email);
  return jsonb_build_object('token', v_token);
end $$;

create function public.revoke_invitation(p_business uuid, p_id uuid) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare v_email text;
begin
  perform app.require(p_business, 'admin');
  delete from invitations where id = p_id and business_id = p_business and accepted_at is null returning email into v_email;
  if v_email is null then raise exception 'La invitación ya no existe.' using errcode = 'NX404'; end if;
  perform app.log(p_business, 'delete', 'invitation', null, 'Anuló la invitación de ' || v_email);
  return jsonb_build_object('ok', true);
end $$;

create function public.get_invitation(p_token text) returns jsonb
language sql stable security definer set search_path = public, pg_temp as $$
  select jsonb_build_object('business', b.name, 'email', i.email, 'role', i.role)
  from invitations i join businesses b on b.id = i.business_id
  where i.token_hash = encode(sha256(convert_to(p_token, 'UTF8')), 'hex') and i.accepted_at is null and i.expires_at > now()
$$;

create function public.accept_invitation(p_token text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare v invitations; v_email text;
begin
  if auth.uid() is null then raise exception 'Ingresá para aceptar la invitación.' using errcode = 'NX401'; end if;
  select * into v from invitations where token_hash = encode(sha256(convert_to(p_token, 'UTF8')), 'hex')
    and accepted_at is null and expires_at > now() for update;
  if v.id is null then raise exception 'La invitación venció o ya fue usada.' using errcode = 'NX404'; end if;
  select email into v_email from profiles where id = auth.uid();
  if v_email is distinct from v.email then
    raise exception 'Esta invitación es para %. Ingresá con ese correo.', v.email using errcode = 'NX403';
  end if;
  insert into memberships (business_id, user_id, role, permissions) values (v.business_id, auth.uid(), v.role, v.permissions)
  on conflict (business_id, user_id) do nothing;
  update invitations set accepted_at = now() where id = v.id;
  perform app.log(v.business_id, 'create', 'member', auth.uid()::text, 'Se sumó al equipo');
  perform app.notify(v.business_id, 'team', 'admin', app.actor_name() || ' se sumó al equipo', null, '/panel/configuracion/equipo');
  return jsonb_build_object('business_id', v.business_id);
end $$;

create function app.assert_admin_left(p_business uuid) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if not exists (select 1 from memberships where business_id = p_business and role = 'admin' and active) then
    raise exception 'El negocio necesita al menos un administrador activo.' using errcode = 'NX400';
  end if;
end $$;

create function public.update_member(p_business uuid, p_user uuid, p_role text, p_permissions text[], p_active boolean) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare v_name text;
begin
  perform app.require(p_business, 'admin');
  if p_role not in ('admin','employee') then raise exception 'Rol inválido.' using errcode = 'NX400'; end if;
  perform 1 from businesses where id = p_business for update; -- serializa cambios de administradores
  update memberships set role = p_role, permissions = app.clean_permissions(p_permissions), active = p_active
    where business_id = p_business and user_id = p_user;
  if not found then raise exception 'Esa persona ya no está en el equipo.' using errcode = 'NX404'; end if;
  perform app.assert_admin_left(p_business);
  select coalesce(nullif(full_name, ''), email) into v_name from profiles where id = p_user;
  perform app.log(p_business, 'update', 'member', p_user::text, 'Cambió los permisos de ' || v_name);
  return jsonb_build_object('ok', true);
end $$;

create function public.remove_member(p_business uuid, p_user uuid) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare v_name text;
begin
  perform app.require(p_business, 'admin');
  perform 1 from businesses where id = p_business for update;
  select coalesce(nullif(full_name, ''), email) into v_name from profiles where id = p_user;
  delete from memberships where business_id = p_business and user_id = p_user;
  if not found then raise exception 'Esa persona ya no está en el equipo.' using errcode = 'NX404'; end if;
  perform app.assert_admin_left(p_business);
  perform app.log(p_business, 'delete', 'member', p_user::text, 'Quitó a ' || v_name || ' del equipo');
  return jsonb_build_object('ok', true);
end $$;

-- ================================================================ configuración operativa
create function public.save_category(p_business uuid, p_id uuid, p_data jsonb) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare v_id uuid := p_id; v_name text := app.txt(p_data, 'name');
begin
  perform app.require(p_business, 'products.manage');
  if v_name is null then raise exception 'La categoría necesita un nombre.' using errcode = 'NX400'; end if;
  if v_id is null then
    insert into categories (business_id, name, kind, requires_player_id, player_id_label)
    values (p_business, v_name, coalesce(app.txt(p_data, 'kind'), 'other'), app.flag(p_data, 'requires_player_id', false),
            coalesce(app.txt(p_data, 'player_id_label'), 'ID de jugador')) returning id into v_id;
  else
    update categories set name = v_name, kind = coalesce(app.txt(p_data, 'kind'), kind),
      requires_player_id = app.flag(p_data, 'requires_player_id', requires_player_id),
      player_id_label = coalesce(app.txt(p_data, 'player_id_label'), player_id_label)
    where id = v_id and business_id = p_business;
    if not found then raise exception 'La categoría ya no existe.' using errcode = 'NX404'; end if;
  end if;
  perform app.log(p_business, case when p_id is null then 'create' else 'update' end, 'category', v_id::text, 'Guardó la categoría ' || v_name);
  return jsonb_build_object('id', v_id);
exception when unique_violation then
  raise exception 'Ya existe una categoría con ese nombre.' using errcode = 'NX409';
end $$;

create function public.delete_category(p_business uuid, p_id uuid) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare v_name text;
begin
  perform app.require(p_business, 'products.manage');
  if exists (select 1 from products where category_id = p_id and business_id = p_business) then
    raise exception 'Hay productos en esta categoría. Movelos a otra antes de eliminarla.' using errcode = 'NX409';
  end if;
  delete from categories where id = p_id and business_id = p_business returning name into v_name;
  if v_name is null then raise exception 'La categoría ya no existe.' using errcode = 'NX404'; end if;
  perform app.log(p_business, 'delete', 'category', p_id::text, 'Eliminó la categoría ' || v_name);
  return jsonb_build_object('ok', true);
end $$;

create function public.save_payment_method(p_business uuid, p_id uuid, p_data jsonb) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare v_id uuid := p_id; v_name text := app.txt(p_data, 'name');
begin
  perform app.require(p_business, 'admin');
  if v_name is null then raise exception 'El medio de pago necesita un nombre.' using errcode = 'NX400'; end if;
  if v_id is null then
    insert into payment_methods (business_id, name, fee_percent, fee_fixed, active)
    values (p_business, v_name, coalesce(app.num(p_data, 'fee_percent'), 0), coalesce(app.num(p_data, 'fee_fixed'), 0), app.flag(p_data, 'active', true))
    returning id into v_id;
  else
    update payment_methods set name = v_name, fee_percent = coalesce(app.num(p_data, 'fee_percent'), 0),
      fee_fixed = coalesce(app.num(p_data, 'fee_fixed'), 0), active = app.flag(p_data, 'active', active)
    where id = v_id and business_id = p_business;
    if not found then raise exception 'El medio de pago ya no existe.' using errcode = 'NX404'; end if;
  end if;
  perform app.log(p_business, case when p_id is null then 'create' else 'update' end, 'payment_method', v_id::text, 'Guardó el medio de pago ' || v_name);
  return jsonb_build_object('id', v_id);
exception
  when unique_violation then raise exception 'Ya existe un medio de pago con ese nombre.' using errcode = 'NX409';
  when check_violation then raise exception 'La comisión debe estar entre 0 y 100 %%.' using errcode = 'NX400';
end $$;

create function public.delete_payment_method(p_business uuid, p_id uuid) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare v_name text;
begin
  perform app.require(p_business, 'admin');
  delete from payment_methods where id = p_id and business_id = p_business returning name into v_name;
  if v_name is null then raise exception 'El medio de pago ya no existe.' using errcode = 'NX404'; end if;
  perform app.log(p_business, 'delete', 'payment_method', p_id::text, 'Eliminó el medio de pago ' || v_name);
  return jsonb_build_object('ok', true);
end $$;

create function public.set_exchange_rate(p_business uuid, p_currency text, p_rate numeric, p_note text default null) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare v_cur text := app.currency(p_currency); v_base text;
begin
  perform app.require(p_business, 'finance.view');
  select base_currency into v_base from businesses where id = p_business;
  if v_cur = v_base then raise exception 'Esa es tu moneda base: siempre vale 1.' using errcode = 'NX400'; end if;
  if p_rate is null or p_rate <= 0 or p_rate > 1e9 then raise exception 'La cotización debe ser mayor que cero.' using errcode = 'NX400'; end if;
  insert into exchange_rates (business_id, currency, rate, note, created_by)
  values (p_business, v_cur, p_rate, left(nullif(btrim(p_note), ''), 120), auth.uid());
  perform app.log(p_business, 'create', 'exchange_rate', v_cur, format('Cargó cotización 1 %s = %s %s', v_cur, trim_scale(p_rate), v_base));
  return jsonb_build_object('ok', true);
end $$;

create function public.save_template(p_business uuid, p_key text, p_body text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform app.require(p_business, 'admin');
  if p_key not in ('confirmation','payment','status','delivery') then raise exception 'Plantilla inválida.' using errcode = 'NX400'; end if;
  if nullif(btrim(p_body), '') is null then
    delete from message_templates where business_id = p_business and key = p_key; -- vuelve al texto original
  elsif char_length(p_body) > 1000 then
    raise exception 'El mensaje no puede superar los 1000 caracteres.' using errcode = 'NX400';
  else
    insert into message_templates (business_id, key, body) values (p_business, p_key, btrim(p_body))
    on conflict (business_id, key) do update set body = excluded.body, updated_at = now();
  end if;
  perform app.log(p_business, 'update', 'template', p_key, 'Actualizó una plantilla de WhatsApp');
  return jsonb_build_object('ok', true);
end $$;

create function public.get_settings(p_business uuid) returns jsonb
language plpgsql stable security invoker set search_path = public, pg_temp as $$
begin
  perform app.require(p_business);
  return jsonb_build_object(
    'categories', (select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name, 'kind', c.kind,
        'requires_player_id', c.requires_player_id, 'player_id_label', c.player_id_label,
        'products', (select count(*) from products p where p.category_id = c.id)) order by c.created_at, c.name), '[]') from categories c where c.business_id = p_business),
    'payment_methods', (select coalesce(jsonb_agg(jsonb_build_object('id', m.id, 'name', m.name, 'fee_percent', m.fee_percent,
        'fee_fixed', m.fee_fixed, 'active', m.active) order by m.created_at, m.name), '[]') from payment_methods m where m.business_id = p_business),
    'templates', (select coalesce(jsonb_object_agg(t.key, t.body), '{}') from message_templates t where t.business_id = p_business),
    'rates', (select coalesce(jsonb_object_agg(r.currency, r.rate), '{}') from (
        select distinct on (currency) currency, rate from exchange_rates where business_id = p_business order by currency, id desc) r),
    'rate_history', (select coalesce(jsonb_agg(x), '[]') from (
        select r.id, r.currency, r.rate, r.note, r.created_at from exchange_rates r where r.business_id = p_business order by r.id desc limit 30) x)
  );
end $$;

-- ================================================================ productos
create function public.list_products(p_business uuid, p_filters jsonb default '{}') returns jsonb
language plpgsql stable security invoker set search_path = public, pg_temp as $$
declare v_q text := app.txt(p_filters, 'q'); v_cat uuid := app.uid_of(p_filters, 'category'); v_sup uuid := app.uid_of(p_filters, 'supplier');
begin
  perform app.require(p_business);
  return (select coalesce(jsonb_agg(x order by x.active desc, x.category_name, x.price_amount), '[]') from (
    select p.id, p.name, p.description, p.image_url, p.category_id, c.name as category_name, c.kind as category_kind,
      p.supplier_id, s.name as supplier_name, p.price_amount, p.price_currency, p.active, p.updated_at,
      k.cost_amount, k.cost_currency,
      (select count(*) from orders o where o.product_id = p.id and o.payment_status = 'verified' and o.status <> 'cancelled') as sold
    from products p join categories c on c.id = p.category_id
      left join suppliers s on s.id = p.supplier_id
      left join product_costs k on k.product_id = p.id
    where p.business_id = p_business
      and (v_q is null or p.name ilike '%' || v_q || '%' or p.description ilike '%' || v_q || '%')
      and (v_cat is null or p.category_id = v_cat) and (v_sup is null or p.supplier_id = v_sup)
      and (p_filters->>'state' is null or p_filters->>'state' = '' or p.active = (p_filters->>'state' = 'active'))
  ) x);
end $$;

create function public.save_product(p_business uuid, p_id uuid, p_data jsonb) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_id uuid := p_id; v_name text := app.txt(p_data, 'name'); v_cat uuid := app.uid_of(p_data, 'category_id');
  v_sup uuid := app.uid_of(p_data, 'supplier_id'); v_price numeric := app.num(p_data, 'price_amount');
  v_cost numeric := coalesce(app.num(p_data, 'cost_amount'), 0); v_base text; v_price_cur text; v_cost_cur text;
  v_finance boolean := app.can(p_business, 'finance.view'); v_img text := app.txt(p_data, 'image_url');
begin
  perform app.require(p_business, 'products.manage');
  select base_currency into v_base from businesses where id = p_business;
  v_price_cur := app.currency(coalesce(app.txt(p_data, 'price_currency'), v_base));
  v_cost_cur := app.currency(coalesce(app.txt(p_data, 'cost_currency'), v_base));
  if v_name is null then raise exception 'El producto necesita un nombre.' using errcode = 'NX400'; end if;
  if v_price is null or v_price < 0 then raise exception 'Ingresá un precio de venta válido.' using errcode = 'NX400'; end if;
  if v_cost < 0 then raise exception 'El costo no puede ser negativo.' using errcode = 'NX400'; end if;
  if v_img is not null and v_img !~ '^(https://|/api/uploads/|http://(127\.0\.0\.1|localhost)[:/])' then
    raise exception 'La imagen no es válida.' using errcode = 'NX400';
  end if;
  if not exists (select 1 from categories where id = v_cat and business_id = p_business) then
    raise exception 'Elegí una categoría.' using errcode = 'NX400';
  end if;
  if v_sup is not null and not exists (select 1 from suppliers where id = v_sup and business_id = p_business) then
    raise exception 'El proveedor elegido ya no existe.' using errcode = 'NX400';
  end if;
  if v_id is null then
    insert into products (business_id, category_id, supplier_id, name, description, image_url, price_amount, price_currency, active)
    values (p_business, v_cat, v_sup, v_name, app.txt(p_data, 'description'), v_img, v_price, v_price_cur, app.flag(p_data, 'active', true))
    returning id into v_id;
    insert into product_costs (product_id, business_id, cost_amount, cost_currency)
    values (v_id, p_business, case when v_finance then v_cost else 0 end, v_cost_cur);
  else
    update products set category_id = v_cat, name = v_name, description = app.txt(p_data, 'description'), image_url = v_img,
      supplier_id = case when v_finance then v_sup else supplier_id end,
      price_amount = v_price, price_currency = v_price_cur, active = app.flag(p_data, 'active', active), updated_at = now()
    where id = v_id and business_id = p_business;
    if not found then raise exception 'El producto ya no existe.' using errcode = 'NX404'; end if;
    if v_finance then
      insert into product_costs (product_id, business_id, cost_amount, cost_currency) values (v_id, p_business, v_cost, v_cost_cur)
      on conflict (product_id) do update set cost_amount = excluded.cost_amount, cost_currency = excluded.cost_currency, updated_at = now();
    end if;
  end if;
  if v_finance and v_sup is not null then
    insert into supplier_offers (business_id, supplier_id, product_id, cost_amount, cost_currency)
    values (p_business, v_sup, v_id, v_cost, v_cost_cur)
    on conflict (supplier_id, product_id) do update set cost_amount = excluded.cost_amount, cost_currency = excluded.cost_currency, updated_at = now();
  end if;
  perform app.log(p_business, case when p_id is null then 'create' else 'update' end, 'product', v_id::text,
    case when p_id is null then 'Creó el producto ' else 'Modificó el producto ' end || v_name);
  return jsonb_build_object('id', v_id);
end $$;

create function public.duplicate_product(p_business uuid, p_id uuid) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare v_id uuid; v_name text;
begin
  perform app.require(p_business, 'products.manage');
  insert into products (business_id, category_id, supplier_id, name, description, image_url, price_amount, price_currency, active)
  select business_id, category_id, supplier_id, left(name, 111) || ' (copia)', description, image_url, price_amount, price_currency, false
  from products where id = p_id and business_id = p_business returning id, name into v_id, v_name;
  if v_id is null then raise exception 'El producto ya no existe.' using errcode = 'NX404'; end if;
  insert into product_costs (product_id, business_id, cost_amount, cost_currency)
  select v_id, business_id, cost_amount, cost_currency from product_costs where product_id = p_id;
  insert into supplier_offers (business_id, supplier_id, product_id, cost_amount, cost_currency, available)
  select business_id, supplier_id, v_id, cost_amount, cost_currency, available from supplier_offers where product_id = p_id;
  perform app.log(p_business, 'create', 'product', v_id::text, 'Duplicó un producto: ' || v_name);
  return jsonb_build_object('id', v_id);
end $$;

create function public.set_product_active(p_business uuid, p_id uuid, p_active boolean) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare v_name text;
begin
  perform app.require(p_business, 'products.manage');
  update products set active = p_active, updated_at = now() where id = p_id and business_id = p_business returning name into v_name;
  if v_name is null then raise exception 'El producto ya no existe.' using errcode = 'NX404'; end if;
  perform app.log(p_business, 'update', 'product', p_id::text, case when p_active then 'Activó ' else 'Desactivó ' end || v_name);
  return jsonb_build_object('ok', true);
end $$;

create function public.delete_product(p_business uuid, p_id uuid) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare v_name text;
begin
  perform app.require(p_business, 'products.manage');
  delete from products where id = p_id and business_id = p_business returning name into v_name;
  if v_name is null then raise exception 'El producto ya no existe.' using errcode = 'NX404'; end if;
  perform app.log(p_business, 'delete', 'product', p_id::text, 'Eliminó el producto ' || v_name);
  return jsonb_build_object('ok', true);
end $$;

-- ================================================================ clientes
create function public.list_customers(p_business uuid, p_filters jsonb default '{}') returns jsonb
language plpgsql stable security invoker set search_path = public, pg_temp as $$
declare v_q text := app.txt(p_filters, 'q'); v_size int := least(greatest(coalesce(app.num(p_filters, 'size'), 25), 1), 200);
  v_page int := least(greatest(coalesce(app.num(p_filters, 'page'), 1), 1), 100000); v_sort text := coalesce(app.txt(p_filters, 'sort'), 'recent');
begin
  perform app.require(p_business);
  return (with base as (
    select c.id, c.name, c.phone, c.email, c.player_id, c.notes, c.created_at,
      count(o.id) as orders,
      coalesce(sum(o.sale_total) filter (where o.payment_status = 'verified' and o.status <> 'cancelled'), 0) as total,
      max(o.ordered_at) as last_order
    from customers c left join orders o on o.customer_id = c.id
    where c.business_id = p_business and (v_q is null or c.name ilike '%' || v_q || '%' or c.player_id ilike '%' || v_q || '%'
      or c.email ilike '%' || v_q || '%' or (regexp_replace(v_q, '[^0-9]', '', 'g') <> '' and c.phone like '%' || regexp_replace(v_q, '[^0-9]', '', 'g') || '%'))
    group by c.id)
  select jsonb_build_object('total', (select count(*) from base), 'rows', coalesce((select jsonb_agg(x) from (
    select * from base order by
      case when v_sort = 'total' then total end desc nulls last, case when v_sort = 'orders' then orders end desc nulls last,
      case when v_sort = 'name' then lower(name) end, case when v_sort = 'recent' then coalesce(last_order, created_at) end desc nulls last, id
    limit v_size offset (v_page - 1) * v_size) x), '[]')));
end $$;

create function public.get_customer(p_business uuid, p_id uuid) returns jsonb
language plpgsql stable security invoker set search_path = public, pg_temp as $$
declare v jsonb;
begin
  perform app.require(p_business);
  select to_jsonb(c) - 'business_id' || jsonb_build_object(
    'stats', (select jsonb_build_object('orders', count(*),
        'paid_orders', count(*) filter (where o.payment_status = 'verified' and o.status <> 'cancelled'),
        'total', coalesce(sum(o.sale_total) filter (where o.payment_status = 'verified' and o.status <> 'cancelled'), 0),
        'first_order', min(o.ordered_at), 'last_order', max(o.ordered_at)) from orders o where o.customer_id = c.id),
    'favorites', (select coalesce(jsonb_agg(f), '[]') from (select o.product_name as name, count(*) as orders from orders o
        where o.customer_id = c.id and o.status <> 'cancelled' group by 1 order by 2 desc, 1 limit 3) f),
    'orders', (select coalesce(jsonb_agg(x), '[]') from (select o.id, o.code, o.product_name, o.quantity, o.status, o.payment_status, o.sale_total, o.ordered_at
        from orders o where o.customer_id = c.id order by o.ordered_at desc limit 50) x))
  into v from customers c where c.id = p_id and c.business_id = p_business;
  return v;
end $$;

create function public.save_customer(p_business uuid, p_id uuid, p_data jsonb) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare v_id uuid := p_id; v_name text := app.txt(p_data, 'name');
begin
  perform app.require(p_business, 'customers.manage');
  if v_name is null then raise exception 'El cliente necesita un nombre o alias.' using errcode = 'NX400'; end if;
  if v_id is null then
    insert into customers (business_id, name, phone, email, player_id, notes)
    values (p_business, v_name, app.phone(p_data->>'phone'), app.txt(p_data, 'email'), app.txt(p_data, 'player_id'), app.txt(p_data, 'notes'))
    returning id into v_id;
  else
    update customers set name = v_name, phone = app.phone(p_data->>'phone'), email = app.txt(p_data, 'email'),
      player_id = app.txt(p_data, 'player_id'), notes = app.txt(p_data, 'notes'), updated_at = now()
    where id = v_id and business_id = p_business;
    if not found then raise exception 'El cliente ya no existe.' using errcode = 'NX404'; end if;
  end if;
  perform app.log(p_business, case when p_id is null then 'create' else 'update' end, 'customer', v_id::text, 'Guardó al cliente ' || v_name);
  return jsonb_build_object('id', v_id);
end $$;

create function public.delete_customer(p_business uuid, p_id uuid) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare v_name text;
begin
  perform app.require(p_business, 'customers.manage');
  delete from customers where id = p_id and business_id = p_business returning name into v_name;
  if v_name is null then raise exception 'El cliente ya no existe.' using errcode = 'NX404'; end if;
  perform app.log(p_business, 'delete', 'customer', p_id::text, 'Eliminó al cliente ' || v_name);
  return jsonb_build_object('ok', true);
end $$;

-- ================================================================ proveedores
create function public.list_suppliers(p_business uuid, p_filters jsonb default '{}') returns jsonb
language plpgsql stable security invoker set search_path = public, pg_temp as $$
declare v_q text := app.txt(p_filters, 'q'); v_status text := app.txt(p_filters, 'status');
begin
  perform app.require(p_business, 'suppliers.view');
  return (select coalesce(jsonb_agg(x order by x.status, lower(x.name)), '[]') from (
    select s.id, s.name, s.contact_name, s.phone, s.email, s.notes, s.status, s.connector,
      (select count(*) from products p where p.supplier_id = s.id) as main_products,
      (select count(*) from supplier_offers f where f.supplier_id = s.id and f.available) as offers,
      (select count(*) from order_financials f where f.supplier_id = s.id) as orders
    from suppliers s where s.business_id = p_business
      and (v_q is null or s.name ilike '%' || v_q || '%' or s.contact_name ilike '%' || v_q || '%')
      and (v_status is null or s.status = v_status)) x);
end $$;

create function public.get_supplier(p_business uuid, p_id uuid) returns jsonb
language plpgsql stable security invoker set search_path = public, pg_temp as $$
declare v jsonb;
begin
  perform app.require(p_business, 'suppliers.view');
  select to_jsonb(s) - 'business_id' || jsonb_build_object(
    'offers', (select coalesce(jsonb_agg(x order by x.product_name), '[]') from (
        select f.id, f.product_id, p.name as product_name, c.name as category_name, f.cost_amount, f.cost_currency, f.available, f.updated_at,
          p.price_amount, p.price_currency, (p.supplier_id = s.id) as is_main
        from supplier_offers f join products p on p.id = f.product_id join categories c on c.id = p.category_id where f.supplier_id = s.id) x),
    'stats', (select jsonb_build_object('orders', count(*), 'cost_total', coalesce(sum(f.cost_total), 0), 'last_order', max(o.ordered_at))
        from order_financials f join orders o on o.id = f.order_id
        where f.supplier_id = s.id and o.payment_status = 'verified' and o.status <> 'cancelled'))
  into v from suppliers s where s.id = p_id and s.business_id = p_business;
  return v;
end $$;

create function public.save_supplier(p_business uuid, p_id uuid, p_data jsonb) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare v_id uuid := p_id; v_name text := app.txt(p_data, 'name'); v_status text := coalesce(app.txt(p_data, 'status'), 'active');
begin
  perform app.require(p_business, 'suppliers.manage');
  if v_name is null then raise exception 'El proveedor necesita un nombre.' using errcode = 'NX400'; end if;
  if v_status not in ('active','paused','blocked') then raise exception 'Estado inválido.' using errcode = 'NX400'; end if;
  if v_id is null then
    insert into suppliers (business_id, name, contact_name, phone, email, notes, status)
    values (p_business, v_name, app.txt(p_data, 'contact_name'), app.phone(p_data->>'phone'), app.txt(p_data, 'email'), app.txt(p_data, 'notes'), v_status)
    returning id into v_id;
  else
    update suppliers set name = v_name, contact_name = app.txt(p_data, 'contact_name'), phone = app.phone(p_data->>'phone'),
      email = app.txt(p_data, 'email'), notes = app.txt(p_data, 'notes'), status = v_status, updated_at = now()
    where id = v_id and business_id = p_business;
    if not found then raise exception 'El proveedor ya no existe.' using errcode = 'NX404'; end if;
  end if;
  perform app.log(p_business, case when p_id is null then 'create' else 'update' end, 'supplier', v_id::text, 'Guardó al proveedor ' || v_name);
  return jsonb_build_object('id', v_id);
end $$;

create function public.delete_supplier(p_business uuid, p_id uuid) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare v_name text;
begin
  perform app.require(p_business, 'suppliers.manage');
  delete from suppliers where id = p_id and business_id = p_business returning name into v_name;
  if v_name is null then raise exception 'El proveedor ya no existe.' using errcode = 'NX404'; end if;
  perform app.log(p_business, 'delete', 'supplier', p_id::text, 'Eliminó al proveedor ' || v_name);
  return jsonb_build_object('ok', true);
end $$;

-- Costo de un producto en un proveedor. Si es (o pasa a ser) el principal,
-- también actualiza el costo vigente del producto. No toca pedidos anteriores.
create function public.save_offer(p_business uuid, p_supplier uuid, p_product uuid, p_cost numeric, p_currency text,
  p_available boolean default true, p_main boolean default false) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare v_cur text := app.currency(p_currency); v_product text; v_supplier text;
begin
  perform app.require(p_business, 'suppliers.manage');
  perform app.require(p_business, 'finance.view');
  if p_cost is null or p_cost < 0 or p_cost > 1e11 then raise exception 'Ingresá un costo válido.' using errcode = 'NX400'; end if;
  select name into v_product from products where id = p_product and business_id = p_business;
  select name into v_supplier from suppliers where id = p_supplier and business_id = p_business;
  if v_product is null or v_supplier is null then raise exception 'El producto o el proveedor ya no existe.' using errcode = 'NX404'; end if;
  insert into supplier_offers (business_id, supplier_id, product_id, cost_amount, cost_currency, available)
  values (p_business, p_supplier, p_product, p_cost, v_cur, p_available)
  on conflict (supplier_id, product_id) do update set cost_amount = excluded.cost_amount, cost_currency = excluded.cost_currency,
    available = excluded.available, updated_at = now();
  if p_main then
    update products set supplier_id = p_supplier, updated_at = now() where id = p_product and business_id = p_business;
  end if;
  if exists (select 1 from products where id = p_product and supplier_id = p_supplier) then
    update product_costs set cost_amount = p_cost, cost_currency = v_cur, updated_at = now() where product_id = p_product;
  end if;
  perform app.log(p_business, 'update', 'supplier', p_supplier::text, format('Actualizó el costo de %s en %s', v_product, v_supplier));
  return jsonb_build_object('ok', true);
end $$;

create function public.delete_offer(p_business uuid, p_id uuid) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare v supplier_offers;
begin
  perform app.require(p_business, 'suppliers.manage');
  select * into v from supplier_offers where id = p_id and business_id = p_business;
  if v.id is null then raise exception 'Ese costo ya no existe.' using errcode = 'NX404'; end if;
  if exists (select 1 from products where id = v.product_id and supplier_id = v.supplier_id) then
    raise exception 'Es el proveedor principal del producto. Asigná otro antes de quitarlo.' using errcode = 'NX409';
  end if;
  delete from supplier_offers where id = p_id;
  perform app.log(p_business, 'delete', 'supplier', v.supplier_id::text, 'Quitó un producto del proveedor');
  return jsonb_build_object('ok', true);
end $$;
