-- NexoPanel · 5/5 · Negocio de demostración y privilegios

-- Crea un negocio marcado is_demo con operaciones FICTICIAS para quien lo pide.
-- La interfaz lo identifica siempre como demostración. Cada visitante tiene el suyo.
create function public.create_demo_business() returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_uid uuid := auth.uid(); b uuid; v_id uuid; i int; r record; pr record; o orders; calc record;
  v_ff uuid; v_rbx uuid; v_gc uuid; v_srv uuid; s1 uuid; s2 uuid; s3 uuid;
  v_customers uuid[]; v_names text[]; v_methods uuid[]; v_products uuid[]; v_cust int; v_at timestamptz; v_status text; v_usd numeric; v_qty int; v_actor text; v_pick uuid; v_method uuid;
begin
  if v_uid is null then raise exception 'Tu sesión venció. Ingresá de nuevo.' using errcode = 'NX401'; end if;
  delete from businesses where is_demo and created_by = v_uid;
  perform setseed(0.42);
  v_actor := app.actor_name();
  b := app.new_business('Kiosco Digital (demo)', 'ARS', '5491100000000', true);
  update businesses set tracking_message = 'Entregamos todos los días de 9 a 23 h. Este es un negocio de demostración.' where id = b;

  select id into v_ff from categories where business_id = b and name = 'Free Fire';
  select id into v_rbx from categories where business_id = b and name = 'Robux';
  select id into v_gc from categories where business_id = b and name = 'Gift cards';
  select id into v_srv from categories where business_id = b and name = 'Servicios digitales';
  update payment_methods set fee_percent = 1.8 where business_id = b and name = 'Billetera virtual';
  select array_agg(id order by name desc) into v_methods from payment_methods where business_id = b and name <> 'Efectivo';

  -- cotizaciones de ejemplo, una cada 15 días
  for i in reverse 8..0 loop
    insert into exchange_rates (business_id, currency, rate, note, created_by, created_at)
    values (b, 'USD', 1480 - i * 12, 'Valor de ejemplo', v_uid, now() - (i * 15) * interval '1 day');
  end loop;

  insert into suppliers (business_id, name, contact_name, phone, email, notes, status) values
    (b, 'Mayorista Norte (ejemplo)', 'Contacto ficticio', '5491100000021', 'ventas@norte.example', 'Entrega en 10 a 30 minutos. Pide el ID por mensaje.', 'active') returning id into s1;
  insert into suppliers (business_id, name, contact_name, phone, email, notes, status) values
    (b, 'Códigos del Sur (ejemplo)', 'Contacto ficticio', '5491100000022', 'hola@sur.example', 'Lista en dólares. Actualiza precios los lunes.', 'active') returning id into s2;
  insert into suppliers (business_id, name, contact_name, phone, notes, status) values
    (b, 'Digital Express (ejemplo)', 'Contacto ficticio', '5491100000023', 'En pausa por demoras de entrega.', 'paused') returning id into s3;

  for pr in select * from (values
    (v_ff,  s1, '100 diamantes',        'Recarga directa por ID de jugador.',     1690,  1.02, 'USD', true),
    (v_ff,  s1, '310 diamantes',        'Recarga directa por ID de jugador.',     4990,  2.72, 'USD', true),
    (v_ff,  s1, '520 diamantes',        'Recarga directa por ID de jugador.',     7990,  4.35, 'USD', true),
    (v_ff,  s1, '1060 diamantes',       'Recarga directa por ID de jugador.',     15490, 8.60, 'USD', true),
    (v_ff,  s1, 'Pase semanal',         'Membresía de siete días.',               3490,  1.75, 'USD', true),
    (v_rbx, s2, '400 Robux',            'Entrega por usuario de Roblox.',         8900,  4.60, 'USD', true),
    (v_rbx, s2, '800 Robux',            'Entrega por usuario de Roblox.',         16900, 9.10, 'USD', true),
    (v_rbx, s2, '1700 Robux',           'Entrega por usuario de Roblox.',         32900, 18.20,'USD', true),
    (v_gc,  s2, 'Gift card consola USD 10', 'Código digital para cuenta de EE. UU.', 18900, 10.30,'USD', true),
    (v_gc,  s2, 'Gift card tienda USD 25',  'Código digital.',                    44900, 25.20,'USD', true),
    (v_srv, null, 'Asesoría de catálogo', 'Una hora de ayuda por videollamada.',  12000, 7500, 'ARS', true),
    (v_gc,  s3, 'Gift card música 3 meses', 'Código digital. Sin stock por ahora.', 21500, 17200,'ARS', false)
  ) as t(cat, sup, name, descr, price, cost, cur, active) loop
    insert into products (business_id, category_id, supplier_id, name, description, price_amount, price_currency, active)
    values (b, pr.cat, pr.sup, pr.name, pr.descr, pr.price, 'ARS', pr.active) returning id into v_id;
    insert into product_costs (product_id, business_id, cost_amount, cost_currency) values (v_id, b, pr.cost, pr.cur);
    if pr.sup is not null then
      insert into supplier_offers (business_id, supplier_id, product_id, cost_amount, cost_currency) values (b, pr.sup, v_id, pr.cost, pr.cur);
      if pr.sup = s1 then
        insert into supplier_offers (business_id, supplier_id, product_id, cost_amount, cost_currency) values (b, s2, v_id, round(pr.cost * 1.06, 2), pr.cur);
      end if;
    end if;
    if pr.active then v_products := v_products || v_id; end if;
  end loop;

  v_names := array['Lucho FF','Mica R.','Tomi Gamer','Sofi','Nacho 07','Valen M.','El Rulo','Cami P.','Juampi','Agus T.','Brisa','Fede Clan Sur','Maru','Santi R.','Guada','Teo','Rama K.','Juli','Bauti','Lola G.','Dante','Mora','Ciro V.','Renata'];
  for i in 1..array_length(v_names, 1) loop
    insert into customers (business_id, name, phone, player_id, created_at, updated_at)
    values (b, v_names[i], '54911000001' || lpad(i::text, 2, '0'), (100000000 + floor(random() * 899999999))::bigint::text, now() - interval '120 days', now() - interval '120 days' + i * interval '1 hour')
    returning id into v_id;
    v_customers := v_customers || v_id;
  end loop;

  -- 260 pedidos ficticios en ~120 días, con más ritmo hacia el presente
  for i in 1..260 loop
    v_at := now() - (power(1 - i / 260.0, 1.25) * 118) * interval '1 day' - random() * interval '9 hours';
    if i > 252 then v_at := now() - ((261 - i) * 47) * interval '1 minute'; end if;
    -- random() se evalúa fuera del WHERE: adentro cambiaría en cada fila
    v_pick := v_products[1 + floor(power(random(), 1.35) * array_length(v_products, 1))::int];
    v_method := v_methods[case when random() < 0.62 then 1 else 2 end];
    select p.id, p.name, p.category_id, p.price_amount, c.name as cat, c.requires_player_id, c.player_id_label, k.cost_amount, k.cost_currency, p.supplier_id, s.name as supplier
      into pr from products p join categories c on c.id = p.category_id join product_costs k on k.product_id = p.id left join suppliers s on s.id = p.supplier_id
      where p.id = v_pick;
    v_cust := 1 + floor(power(random(), 1.7) * array_length(v_customers, 1))::int;
    v_qty := case when random() < 0.12 then 2 else 1 end;
    v_status := case when i in (253, 256, 259, 260) then 'pending_payment' when i in (254, 257) then 'paid' when i in (255, 258) then 'processing'
      when i = 249 then 'review' when random() < 0.05 then 'cancelled' else 'delivered' end;
    v_usd := case when pr.cost_currency = 'ARS' then 1 else (select rate from exchange_rates where business_id = b and currency = 'USD' and created_at <= greatest(v_at, now() - interval '119 days') order by created_at desc limit 1) end;
    select m.id, m.name, m.fee_percent into r from payment_methods m where m.id = v_method;
    select * into calc from app.compute(v_qty, round(pr.price_amount * (1 - (now()::date - v_at::date) * 0.0008), -1), 1, pr.cost_amount, v_usd, r.fee_percent, 0);
    insert into orders (business_id, number, code, customer_id, customer_name, product_id, product_name, category_id, category_name, player_id, player_id_label, quantity,
      unit_price, sale_currency, sale_rate, sale_total, payment_method_id, payment_method_name, status, payment_status, payment_verified_by, payment_verified_at, payment_reference,
      delivered_at, created_by, created_by_name, ordered_at, created_at, updated_at)
    values (b, 1000 + i, 'NX-' || (1000 + i), v_customers[v_cust], v_names[v_cust], pr.id, pr.name, pr.category_id, pr.cat,
      case when pr.requires_player_id then (select player_id from customers where id = v_customers[v_cust]) end, pr.player_id_label, v_qty,
      calc.sale_total / v_qty, 'ARS', 1, calc.sale_total, r.id, r.name, v_status,
      case when v_status in ('pending_payment','cancelled') then 'pending' else 'verified' end,
      case when v_status not in ('pending_payment','cancelled') then v_uid end,
      case when v_status not in ('pending_payment','cancelled') then v_at + interval '8 minutes' end,
      case when v_status not in ('pending_payment','cancelled') then 'Comprobante ficticio ' || (4000 + i) end,
      case when v_status = 'delivered' then v_at + interval '26 minutes' end, v_uid, v_actor, v_at, v_at, v_at + interval '26 minutes') returning * into o;
    insert into order_financials (order_id, business_id, supplier_id, supplier_name, unit_cost, cost_currency, cost_rate, cost_total, fee_percent, fee_fixed, fee_total, profit)
    values (o.id, b, pr.supplier_id, pr.supplier, pr.cost_amount, pr.cost_currency, v_usd, calc.cost_total, r.fee_percent, 0, calc.fee_total, calc.profit);

    insert into order_events (order_id, business_id, type, to_status, actor_id, actor_name, created_at) values (o.id, b, 'created', 'pending_payment', v_uid, v_actor, v_at);
    if v_status = 'cancelled' then
      insert into order_events (order_id, business_id, type, from_status, to_status, message, actor_id, actor_name, created_at)
      values (o.id, b, 'status', 'pending_payment', 'cancelled', 'El cliente no envió el pago.', v_uid, v_actor, v_at + interval '3 hours');
    elsif v_status <> 'pending_payment' then
      insert into order_events (order_id, business_id, type, from_status, to_status, message, actor_id, actor_name, created_at)
      values (o.id, b, 'payment', 'pending_payment', 'paid', 'Pago verificado. Referencia: ' || o.payment_reference, v_uid, v_actor, v_at + interval '8 minutes');
      if v_status <> 'paid' then
        insert into order_events (order_id, business_id, type, from_status, to_status, actor_id, actor_name, created_at)
        values (o.id, b, 'status', 'paid', 'processing', v_uid, v_actor, v_at + interval '11 minutes');
      end if;
      if v_status = 'delivered' then
        insert into order_events (order_id, business_id, type, from_status, to_status, actor_id, actor_name, created_at)
        values (o.id, b, 'status', 'processing', 'delivered', v_uid, v_actor, v_at + interval '26 minutes');
      elsif v_status = 'review' then
        insert into order_events (order_id, business_id, type, from_status, to_status, message, actor_id, actor_name, created_at)
        values (o.id, b, 'status', 'processing', 'review', 'El ID no coincide con el nombre que pasó el cliente.', v_uid, v_actor, v_at + interval '20 minutes');
      end if;
    end if;
  end loop;
  update businesses set next_order_number = 1261 where id = b;

  insert into activity_log (business_id, actor_id, actor_name, action, entity, entity_id, summary, created_at)
  select b, v_uid, v_actor, 'create', 'order', x.id::text, format('Creó el pedido %s · %s', x.code, x.product_name), x.ordered_at
  from (select * from orders where business_id = b order by ordered_at desc limit 25) x order by x.ordered_at;
  perform app.log(b, 'create', 'business', b::text, 'Se generaron los datos de demostración');
  select id, code, product_name into r from orders where business_id = b and status = 'review' limit 1;
  insert into notifications (business_id, user_id, type, title, body, href) values
    (b, v_uid, 'review', r.code || ' requiere revisión', 'El ID no coincide con el nombre que pasó el cliente.', '/panel/pedidos/' || r.id);
  return jsonb_build_object('id', b);
end $$;

-- Limpieza de demos viejas. Sólo para tareas de mantenimiento (service_role / pg_cron).
create function public.purge_demo_businesses(p_older_than interval default interval '3 days') returns integer
language plpgsql security definer set search_path = public, pg_temp as $$
declare n integer;
begin
  delete from businesses where is_demo and created_at < now() - p_older_than;
  get diagnostics n = row_count;
  return n;
end $$;

-- ---------------------------------------------------------------- privilegios
-- Supabase concede permisos amplios por defecto en "public": se quitan todos y
-- se otorga sólo lo necesario.
revoke all on all tables in schema public from public, anon, authenticated;
revoke all on all sequences in schema public from public, anon, authenticated;
revoke execute on all functions in schema public from public, anon, authenticated;
revoke all on schema app from public;
revoke execute on all functions in schema app from public;
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke all on sequences from anon, authenticated;
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;
alter default privileges in schema app revoke execute on functions from public;

grant usage on schema app to authenticated;
grant execute on function app.all_permissions(), app.my_businesses(text), app.can(uuid, text), app.require(uuid, text),
  app.txt(jsonb, text), app.num(jsonb, text), app.uid_of(jsonb, text), app.next_statuses(text, text) to authenticated;

grant select on public.profiles, public.businesses, public.memberships, public.categories, public.payment_methods, public.exchange_rates,
  public.message_templates, public.suppliers, public.products, public.product_costs, public.supplier_offers, public.customers,
  public.orders, public.order_financials, public.order_events, public.activity_log, public.notifications to authenticated;
grant select (id, business_id, email, role, permissions, expires_at, accepted_at, created_at) on public.invitations to authenticated;

grant execute on all functions in schema public to authenticated;
revoke execute on function public.purge_demo_businesses(interval) from authenticated;
grant execute on function public.purge_demo_businesses(interval) to service_role;
grant execute on function public.track_order(text), public.get_invitation(text) to anon;
