-- NexoPanel · 4/5 · Pedidos, pagos, seguimiento, métricas y búsqueda

create function app.order_event(p_order orders, p_type text, p_from text, p_to text, p_message text) returns void
language sql security definer set search_path = public, pg_temp as $$
  insert into order_events (order_id, business_id, type, from_status, to_status, message, actor_id, actor_name)
  values (p_order.id, p_order.business_id, p_type, p_from, p_to, left(nullif(btrim(p_message), ''), 1000), auth.uid(), app.actor_name())
$$;

create function app.ts(d jsonb, k text) returns timestamptz language plpgsql stable as $$
declare v timestamptz;
begin
  if app.txt(d, k) is null then return null; end if;
  v := (d->>k)::timestamptz;
  if v < '2000-01-01' or v > now() + interval '1 day' then raise exception 'rango'; end if;
  return v;
exception when others then raise exception 'La fecha del pedido no es válida.' using errcode = 'NX400';
end $$;

-- Crea o recalcula un pedido. Los importes derivados SIEMPRE se calculan acá:
-- el navegador nunca decide totales ni ganancias.
create function app.write_order(p_business uuid, p_id uuid, d jsonb) returns uuid
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_finance boolean := app.can(p_business, 'finance.view');
  o orders; f order_financials; b businesses; p products; k product_costs; c categories; m payment_methods;
  v_customer uuid := app.uid_of(d, 'customer_id'); v_customer_name text;
  v_supplier uuid; v_supplier_name text; v_qty int; v_num int;
  v_price numeric; v_sale_cur text; v_sale_rate numeric; v_cost numeric; v_cost_cur text; v_cost_rate numeric;
  v_fee_pct numeric; v_fee_fix numeric; v_player text := app.txt(d, 'player_id'); calc record; v_changes text[] := '{}';
begin
  select * into b from businesses where id = p_business;
  if p_id is not null then
    select * into o from orders where id = p_id and business_id = p_business for update;
    if o.id is null then raise exception 'El pedido no existe.' using errcode = 'NX404'; end if;
    select * into f from order_financials where order_id = p_id;
  end if;

  -- producto y categoría
  if app.uid_of(d, 'product_id') is not null then
    select * into p from products where id = app.uid_of(d, 'product_id') and business_id = p_business;
    if p.id is null then raise exception 'El producto elegido ya no existe.' using errcode = 'NX400'; end if;
    select * into k from product_costs where product_id = p.id;
  elsif app.txt(d, 'product_name') is null then
    raise exception 'Elegí un producto o escribí qué vendés.' using errcode = 'NX400';
  end if;
  select * into c from categories where business_id = p_business and id = coalesce(p.category_id, app.uid_of(d, 'category_id'));
  if c.id is null and o.id is null then raise exception 'Elegí una categoría.' using errcode = 'NX400'; end if;
  if c.requires_player_id and v_player is null then
    raise exception 'Falta %: es obligatorio para %.', c.player_id_label, c.name using errcode = 'NX400';
  end if;

  v_qty := coalesce(app.num(d, 'quantity'), 1);
  if v_qty not between 1 and 10000 then raise exception 'La cantidad debe estar entre 1 y 10.000.' using errcode = 'NX400'; end if;

  -- cliente existente o nuevo
  if v_customer is not null then
    select name into v_customer_name from customers where id = v_customer and business_id = p_business;
    if v_customer_name is null then raise exception 'El cliente elegido ya no existe.' using errcode = 'NX400'; end if;
  else
    v_customer_name := app.txt(d, 'customer_name');
    if v_customer_name is null then raise exception 'Indicá el cliente del pedido.' using errcode = 'NX400'; end if;
    if char_length(v_customer_name) > 80 then raise exception 'El nombre del cliente es demasiado largo.' using errcode = 'NX400'; end if;
    if o.id is null or o.customer_name is distinct from v_customer_name then
      insert into customers (business_id, name, phone, player_id) values (p_business, v_customer_name, app.phone(d->>'customer_phone'), v_player)
      returning id into v_customer;
    else v_customer := o.customer_id; end if;
  end if;

  if app.uid_of(d, 'payment_method_id') is not null then
    select * into m from payment_methods where id = app.uid_of(d, 'payment_method_id') and business_id = p_business;
    if m.id is null then raise exception 'El medio de pago ya no existe.' using errcode = 'NX400'; end if;
  end if;

  -- venta
  v_price := coalesce(app.num(d, 'unit_price'), o.unit_price, p.price_amount);
  if v_price is null or v_price < 0 then raise exception 'Ingresá un precio de venta válido.' using errcode = 'NX400'; end if;
  v_sale_cur := app.currency(coalesce(app.txt(d, 'sale_currency'), o.sale_currency, p.price_currency, b.base_currency));
  v_sale_rate := case when v_sale_cur = b.base_currency then 1
    else coalesce(case when v_finance then app.num(d, 'sale_rate') end, case when o.sale_currency = v_sale_cur then o.sale_rate end, app.current_rate(p_business, v_sale_cur)) end;

  -- costo: sin permiso financiero se toma del catálogo (o se conserva el ya guardado)
  if v_finance then
    v_cost := coalesce(app.num(d, 'unit_cost'), f.unit_cost, k.cost_amount, 0);
    v_cost_cur := app.currency(coalesce(app.txt(d, 'cost_currency'), f.cost_currency, k.cost_currency, b.base_currency));
    v_supplier := app.uid_of(d, 'supplier_id');
    v_fee_pct := coalesce(app.num(d, 'fee_percent'), m.fee_percent, 0);
    v_fee_fix := coalesce(app.num(d, 'fee_fixed'), m.fee_fixed, 0);
  elsif o.id is not null and o.product_id is not distinct from p.id then
    v_cost := f.unit_cost; v_cost_cur := f.cost_currency; v_supplier := f.supplier_id;
    if o.payment_method_id is not distinct from m.id then v_fee_pct := f.fee_percent; v_fee_fix := f.fee_fixed;
    else v_fee_pct := coalesce(m.fee_percent, 0); v_fee_fix := coalesce(m.fee_fixed, 0); end if;
  else
    v_cost := coalesce(k.cost_amount, 0); v_cost_cur := coalesce(k.cost_currency, b.base_currency); v_supplier := p.supplier_id;
    v_fee_pct := coalesce(m.fee_percent, 0); v_fee_fix := coalesce(m.fee_fixed, 0);
  end if;
  v_cost_rate := case when v_cost_cur = b.base_currency then 1
    else coalesce(case when v_finance then app.num(d, 'cost_rate') end, case when f.cost_currency = v_cost_cur then f.cost_rate end, app.current_rate(p_business, v_cost_cur)) end;
  if v_cost < 0 or v_cost_rate <= 0 or v_sale_rate <= 0 or v_fee_pct not between 0 and 100 or v_fee_fix < 0 then
    raise exception 'Revisá costo, cotización y comisión: hay un valor fuera de rango.' using errcode = 'NX400';
  end if;
  if v_supplier is not null then
    select name into v_supplier_name from suppliers where id = v_supplier and business_id = p_business;
    if v_supplier_name is null then raise exception 'El proveedor elegido ya no existe.' using errcode = 'NX400'; end if;
  elsif o.id is not null and not v_finance then v_supplier_name := f.supplier_name;
  end if;

  -- mismos decimales que se guardan: el total siempre se puede reconstruir
  v_price := round(v_price, 2); v_cost := round(v_cost, 4); v_sale_rate := round(v_sale_rate, 6);
  v_cost_rate := round(v_cost_rate, 6); v_fee_pct := round(v_fee_pct, 3); v_fee_fix := round(v_fee_fix, 2);
  select * into calc from app.compute(v_qty, v_price, v_sale_rate, v_cost, v_cost_rate, v_fee_pct, v_fee_fix);

  if o.id is null then
    update businesses set next_order_number = next_order_number + 1 where id = p_business returning next_order_number - 1 into v_num;
    insert into orders (business_id, number, code, request_id, customer_id, customer_name, product_id, product_name, category_id, category_name,
      player_id, player_id_label, quantity, unit_price, sale_currency, sale_rate, sale_total, payment_method_id, payment_method_name,
      created_by, created_by_name, ordered_at)
    values (p_business, v_num, b.order_prefix || '-' || v_num, app.uid_of(d, 'request_id'), v_customer, v_customer_name, p.id,
      coalesce(p.name, app.txt(d, 'product_name')), c.id, c.name, v_player, c.player_id_label, v_qty, v_price, v_sale_cur, v_sale_rate, calc.sale_total,
      m.id, m.name, auth.uid(), app.actor_name(), coalesce(app.ts(d, 'ordered_at'), now()))
    returning * into o;
    insert into order_financials (order_id, business_id, supplier_id, supplier_name, unit_cost, cost_currency, cost_rate, cost_total, fee_percent, fee_fixed, fee_total, profit)
    values (o.id, p_business, v_supplier, v_supplier_name, v_cost, v_cost_cur, v_cost_rate, calc.cost_total, v_fee_pct, v_fee_fix, calc.fee_total, calc.profit);
    return o.id;
  end if;

  -- edición: con el pago ya verificado, sólo un administrador puede tocar el importe
  if o.payment_status <> 'pending' and not app.can(p_business, 'admin')
     and (calc.sale_total <> o.sale_total or m.id is distinct from o.payment_method_id) then
    raise exception 'El pago ya fue verificado: sólo un administrador puede cambiar importe o medio de pago.' using errcode = 'NX403';
  end if;
  if o.customer_name <> v_customer_name then v_changes := v_changes || format('cliente: %s → %s', o.customer_name, v_customer_name); end if;
  if o.product_name <> coalesce(p.name, app.txt(d, 'product_name')) then v_changes := v_changes || format('producto: %s → %s', o.product_name, coalesce(p.name, app.txt(d, 'product_name'))); end if;
  if o.player_id is distinct from v_player then v_changes := v_changes || format('ID: %s → %s', coalesce(o.player_id, '—'), coalesce(v_player, '—')); end if;
  if o.quantity <> v_qty then v_changes := v_changes || format('cantidad: %s → %s', o.quantity, v_qty); end if;
  if o.sale_total <> calc.sale_total then v_changes := v_changes || format('total: %s → %s', o.sale_total, calc.sale_total); end if;
  if o.payment_method_name is distinct from m.name then v_changes := v_changes || format('medio de pago: %s → %s', coalesce(o.payment_method_name, '—'), coalesce(m.name, '—')); end if;
  if (f.cost_total, f.fee_total, f.supplier_id) is distinct from (calc.cost_total, calc.fee_total, v_supplier) then v_changes := v_changes || 'costos o proveedor'::text; end if;

  update orders set customer_id = v_customer, customer_name = v_customer_name, product_id = p.id,
    product_name = coalesce(p.name, app.txt(d, 'product_name')), category_id = coalesce(c.id, category_id), category_name = coalesce(c.name, category_name),
    player_id = v_player, player_id_label = coalesce(c.player_id_label, player_id_label), quantity = v_qty, unit_price = v_price, sale_currency = v_sale_cur,
    sale_rate = v_sale_rate, sale_total = calc.sale_total, payment_method_id = m.id, payment_method_name = m.name,
    ordered_at = coalesce(app.ts(d, 'ordered_at'), ordered_at), updated_at = now()
  where id = o.id;
  update order_financials set supplier_id = v_supplier, supplier_name = v_supplier_name, unit_cost = v_cost, cost_currency = v_cost_cur,
    cost_rate = v_cost_rate, cost_total = calc.cost_total, fee_percent = v_fee_pct, fee_fixed = v_fee_fix, fee_total = calc.fee_total, profit = calc.profit
  where order_id = o.id;
  if array_length(v_changes, 1) > 0 then
    perform app.order_event(o, 'edited', null, null, 'Cambió ' || array_to_string(v_changes, '; '));
  end if;
  return o.id;
end $$;

create function public.create_order(p_business uuid, p_data jsonb) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare o orders; v_id uuid;
begin
  perform app.require(p_business, 'orders.create');
  -- idempotencia: un doble envío del formulario devuelve el pedido ya creado
  if app.uid_of(p_data, 'request_id') is not null then
    select * into o from orders where business_id = p_business and request_id = app.uid_of(p_data, 'request_id');
    if o.id is not null then return jsonb_build_object('id', o.id, 'code', o.code); end if;
  end if;
  -- en una variable aparte: dentro del WHERE se evaluaría una vez por fila
  v_id := app.write_order(p_business, null, p_data);
  select * into o from orders where id = v_id;
  perform app.order_event(o, 'created', null, o.status, null);
  if app.txt(p_data, 'note') is not null then perform app.order_event(o, 'note', null, null, p_data->>'note'); end if;
  perform app.log(p_business, 'create', 'order', o.id::text, format('Creó el pedido %s · %s', o.code, o.product_name));
  perform app.notify(p_business, 'order', 'orders.view', 'Nuevo pedido ' || o.code, o.product_name || ' para ' || o.customer_name, '/panel/pedidos/' || o.id);
  return jsonb_build_object('id', o.id, 'code', o.code);
end $$;

create function public.update_order(p_business uuid, p_id uuid, p_data jsonb) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare o orders; v_id uuid;
begin
  perform app.require(p_business, 'orders.edit');
  v_id := app.write_order(p_business, p_id, p_data);
  select * into o from orders where id = v_id;
  perform app.log(p_business, 'update', 'order', o.id::text, 'Editó el pedido ' || o.code);
  return jsonb_build_object('id', o.id, 'code', o.code);
end $$;

create function app.lock_order(p_business uuid, p_id uuid, p_expected text) returns orders
language plpgsql security definer set search_path = public, pg_temp as $$
declare o orders;
begin
  select * into o from orders where id = p_id and business_id = p_business for update;
  if o.id is null then raise exception 'El pedido no existe.' using errcode = 'NX404'; end if;
  if p_expected is not null and o.status <> p_expected then
    raise exception 'Otra persona ya cambió este pedido a "%". Actualizá la página.', app.status_label(o.status) using errcode = 'NX409';
  end if;
  return o;
end $$;

create function public.change_order_status(p_business uuid, p_id uuid, p_status text, p_expected text default null, p_note text default null) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare o orders;
begin
  perform app.require(p_business, 'orders.status');
  o := app.lock_order(p_business, p_id, p_expected);
  if p_status = 'paid' and o.payment_status <> 'verified' then
    raise exception 'El pago se confirma con "Verificar pago", dejando registro de quién lo comprobó.' using errcode = 'NX400';
  end if;
  if not (p_status = any (app.next_statuses(o.status, o.payment_status))) then
    raise exception 'No se puede pasar de "%" a "%".', app.status_label(o.status), app.status_label(p_status) using errcode = 'NX400';
  end if;
  update orders set status = p_status, updated_at = now(),
    delivered_at = case when p_status = 'delivered' then now() when o.status = 'delivered' then null else delivered_at end
  where id = o.id;
  perform app.order_event(o, 'status', o.status, p_status, p_note);
  perform app.log(p_business, 'status', 'order', o.id::text, format('%s: %s → %s', o.code, app.status_label(o.status), app.status_label(p_status)));
  if p_status = 'review' then
    perform app.notify(p_business, 'review', 'orders.view', o.code || ' requiere revisión', coalesce(left(nullif(btrim(p_note), ''), 140), o.product_name), '/panel/pedidos/' || o.id);
  end if;
  return jsonb_build_object('status', p_status);
end $$;

-- Confirmación humana del pago. Es la ÚNICA vía para marcarlo verificado.
create function public.verify_payment(p_business uuid, p_id uuid, p_reference text, p_confirm boolean, p_expected text default null) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare o orders; v_next text;
begin
  perform app.require(p_business, 'payments.verify');
  if p_confirm is not true then
    raise exception 'Confirmá que comprobaste la acreditación en tu cuenta.' using errcode = 'NX400';
  end if;
  o := app.lock_order(p_business, p_id, p_expected);
  if o.payment_status <> 'pending' then raise exception 'El pago de este pedido ya fue registrado.' using errcode = 'NX409'; end if;
  if o.status not in ('pending_payment','review') then raise exception 'Reabrí el pedido antes de verificar el pago.' using errcode = 'NX400'; end if;
  v_next := case when o.status = 'pending_payment' then 'paid' else o.status end;
  update orders set payment_status = 'verified', payment_verified_by = auth.uid(), payment_verified_at = now(),
    payment_reference = left(nullif(btrim(p_reference), ''), 160), status = v_next, updated_at = now() where id = o.id;
  perform app.order_event(o, 'payment', o.status, v_next, 'Pago verificado' || coalesce('. Referencia: ' || nullif(btrim(p_reference), ''), ''));
  perform app.log(p_business, 'payment', 'order', o.id::text, 'Verificó el pago de ' || o.code);
  perform app.notify(p_business, 'payment', 'orders.view', 'Pago verificado en ' || o.code, o.product_name || ' listo para procesar', '/panel/pedidos/' || o.id);
  return jsonb_build_object('status', v_next);
end $$;

-- Corrige una verificación hecha por error (sólo administradores, con motivo).
create function public.revert_payment(p_business uuid, p_id uuid, p_reason text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare o orders; v_next text;
begin
  perform app.require(p_business, 'admin');
  if nullif(btrim(p_reason), '') is null then raise exception 'Contá por qué revertís la verificación.' using errcode = 'NX400'; end if;
  o := app.lock_order(p_business, p_id, null);
  if o.payment_status <> 'verified' then raise exception 'Este pedido no tiene un pago verificado.' using errcode = 'NX400'; end if;
  v_next := case when o.status = 'paid' then 'pending_payment' when o.status = 'cancelled' then 'cancelled' else 'review' end;
  update orders set payment_status = 'pending', payment_verified_by = null, payment_verified_at = null, payment_reference = null,
    delivered_at = null, status = v_next, updated_at = now() where id = o.id;
  perform app.order_event(o, 'payment', o.status, v_next, 'Verificación revertida: ' || p_reason);
  perform app.log(p_business, 'payment', 'order', o.id::text, 'Revirtió la verificación de pago de ' || o.code);
  return jsonb_build_object('status', v_next);
end $$;

-- Registra una devolución que el vendedor YA hizo por fuera. No mueve dinero.
create function public.register_refund(p_business uuid, p_id uuid, p_note text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare o orders;
begin
  perform app.require(p_business, 'payments.verify');
  if nullif(btrim(p_note), '') is null then raise exception 'Indicá cómo devolviste el dinero.' using errcode = 'NX400'; end if;
  o := app.lock_order(p_business, p_id, null);
  if o.payment_status <> 'verified' then raise exception 'Sólo se registra la devolución de un pago verificado.' using errcode = 'NX400'; end if;
  update orders set payment_status = 'refunded', status = 'cancelled', delivered_at = null, updated_at = now() where id = o.id;
  perform app.order_event(o, 'payment', o.status, 'cancelled', 'Devolución registrada: ' || p_note);
  perform app.log(p_business, 'payment', 'order', o.id::text, 'Registró la devolución de ' || o.code);
  return jsonb_build_object('status', 'cancelled');
end $$;

create function public.add_order_note(p_business uuid, p_id uuid, p_note text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare o orders;
begin
  perform app.require(p_business, 'orders.view');
  if nullif(btrim(p_note), '') is null then raise exception 'Escribí la observación.' using errcode = 'NX400'; end if;
  if char_length(p_note) > 1000 then raise exception 'La observación no puede superar los 1000 caracteres.' using errcode = 'NX400'; end if;
  o := app.lock_order(p_business, p_id, null);
  perform app.order_event(o, 'note', null, null, p_note);
  return jsonb_build_object('ok', true);
end $$;

-- Invalida el enlace anterior (por si se compartió con quien no correspondía).
create function public.rotate_tracking(p_business uuid, p_id uuid) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare o orders; v_token text := replace(gen_random_uuid()::text, '-', '');
begin
  perform app.require(p_business, 'orders.edit');
  o := app.lock_order(p_business, p_id, null);
  update orders set tracking_token = v_token where id = o.id;
  perform app.log(p_business, 'update', 'order', o.id::text, 'Renovó el enlace de seguimiento de ' || o.code);
  return jsonb_build_object('token', v_token);
end $$;

-- ================================================================ consultas de pedidos
create function public.list_orders(p_business uuid, p_filters jsonb default '{}') returns jsonb
language plpgsql stable security invoker set search_path = public, pg_temp as $$
declare
  v_q text := app.txt(p_filters, 'q'); v_status text := app.txt(p_filters, 'status'); v_pay text := app.txt(p_filters, 'payment');
  v_cat uuid := app.uid_of(p_filters, 'category'); v_tz text;
  v_from timestamptz; v_to timestamptz; v_sort text := coalesce(app.txt(p_filters, 'sort'), 'recent');
  v_size int := least(greatest(coalesce(app.num(p_filters, 'size'), 25), 1), 5000);
  v_page int := least(greatest(coalesce(app.num(p_filters, 'page'), 1), 1), 100000);
begin
  perform app.require(p_business, 'orders.view');
  select timezone into v_tz from businesses where id = p_business;
  begin
    v_from := (app.txt(p_filters, 'from')::date)::timestamp at time zone v_tz;
    v_to := (app.txt(p_filters, 'to')::date + 1)::timestamp at time zone v_tz;
  exception when others then v_from := null; v_to := null; end;
  return (with base as (
    select o.id, o.code, o.number, o.customer_id, o.customer_name, o.product_name, o.category_name, o.player_id, o.quantity, o.status, o.payment_status,
      o.payment_method_name, o.sale_total, o.ordered_at, o.created_by_name, f.supplier_name, f.cost_total, f.fee_total, f.profit
    from orders o left join order_financials f on f.order_id = o.id
    where o.business_id = p_business
      and (v_q is null or o.code ilike '%' || v_q || '%' or o.customer_name ilike '%' || v_q || '%' or o.product_name ilike '%' || v_q || '%' or o.player_id ilike '%' || v_q || '%')
      and (v_cat is null or o.category_id = v_cat) and (v_pay is null or o.payment_status = v_pay)
      and (v_from is null or o.ordered_at >= v_from) and (v_to is null or o.ordered_at < v_to)),
  rows as (select * from base where v_status is null or status = v_status)
  select jsonb_build_object(
    'total', (select count(*) from rows),
    'counts', (select coalesce(jsonb_object_agg(status, n), '{}') from (select status, count(*) n from base group by status) s),
    'rows', coalesce((select jsonb_agg(x) from (select * from rows order by
        case when v_sort = 'total' then sale_total end desc nulls last, case when v_sort = 'profit' then profit end desc nulls last,
        case when v_sort = 'oldest' then ordered_at end, ordered_at desc, number desc limit v_size offset (v_page - 1) * v_size) x), '[]')));
end $$;

create function public.get_order(p_business uuid, p_id uuid) returns jsonb
language plpgsql stable security invoker set search_path = public, pg_temp as $$
begin
  perform app.require(p_business, 'orders.view');
  return (select to_jsonb(o) - 'business_id' - 'request_id' || jsonb_build_object(
      'financials', (select to_jsonb(f) - 'business_id' - 'order_id' from order_financials f where f.order_id = o.id),
      'customer_phone', (select c.phone from customers c where c.id = o.customer_id),
      'next', app.next_statuses(o.status, o.payment_status),
      'events', (select jsonb_agg(to_jsonb(e) - 'business_id' - 'order_id' - 'actor_id' order by e.id desc) from order_events e where e.order_id = o.id))
    from orders o where o.id = p_id and o.business_id = p_business);
end $$;

create function public.form_options(p_business uuid) returns jsonb
language plpgsql stable security invoker set search_path = public, pg_temp as $$
begin
  perform app.require(p_business);
  return public.get_settings(p_business) - 'templates' - 'rate_history' || jsonb_build_object(
    'products', (select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'name', p.name, 'category_id', p.category_id, 'supplier_id', p.supplier_id,
        'price_amount', p.price_amount, 'price_currency', p.price_currency, 'cost_amount', k.cost_amount, 'cost_currency', k.cost_currency, 'active', p.active)
        order by c.created_at, c.name, p.price_amount), '[]')
      from products p join categories c on c.id = p.category_id left join product_costs k on k.product_id = p.id where p.business_id = p_business),
    'suppliers', (select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'name', s.name, 'status', s.status) order by lower(s.name)), '[]') from suppliers s where s.business_id = p_business),
    'customers', (select coalesce(jsonb_agg(x), '[]') from (select c.id, c.name, c.phone, c.player_id from customers c where c.business_id = p_business order by c.updated_at desc, lower(c.name) limit 1000) x));
end $$;

-- ================================================================ métricas
-- Venta = pedido con pago verificado y no cancelado, por fecha del pedido en la zona horaria del negocio.
create function public.get_dashboard(p_business uuid, p_from date, p_to date, p_bucket text default 'day') returns jsonb
language plpgsql stable security invoker set search_path = public, pg_temp as $$
declare v_tz text; v_a timestamptz; v_b timestamptz; v_prev timestamptz; v_days int := p_to - p_from + 1; v_finance boolean := app.can(p_business, 'finance.view');
begin
  perform app.require(p_business, 'orders.view');
  if p_bucket not in ('day','week','month') or v_days not between 1 and 1100 then
    raise exception 'Período inválido.' using errcode = 'NX400';
  end if;
  select timezone into v_tz from businesses where id = p_business;
  v_a := p_from::timestamp at time zone v_tz; v_b := (p_to + 1)::timestamp at time zone v_tz; v_prev := (p_from - v_days)::timestamp at time zone v_tz;
  return (with x as materialized (
    select o.status, o.payment_status, o.product_name, o.category_name, o.customer_id, o.quantity, o.sale_total, o.ordered_at, f.profit, f.cost_total, f.fee_total,
      (o.payment_status = 'verified' and o.status <> 'cancelled') as sold, (o.ordered_at >= v_a) as cur,
      date_trunc(p_bucket, o.ordered_at at time zone v_tz)::date as bucket
    from orders o left join order_financials f on f.order_id = o.id
    where o.business_id = p_business and o.ordered_at >= v_prev and o.ordered_at < v_b)
  select jsonb_build_object(
    'finance', v_finance,
    'current', (select jsonb_build_object('sales', coalesce(sum(sale_total) filter (where sold), 0), 'profit', case when v_finance then coalesce(sum(profit) filter (where sold), 0) end,
        'cost', case when v_finance then coalesce(sum(cost_total) filter (where sold), 0) end, 'fees', case when v_finance then coalesce(sum(fee_total) filter (where sold), 0) end,
        'orders', count(*), 'sold', count(*) filter (where sold), 'delivered', count(*) filter (where status = 'delivered'),
        'customers', count(distinct customer_id)) from x where cur),
    'previous', (select jsonb_build_object('sales', coalesce(sum(sale_total) filter (where sold), 0), 'profit', case when v_finance then coalesce(sum(profit) filter (where sold), 0) end,
        'orders', count(*), 'sold', count(*) filter (where sold), 'delivered', count(*) filter (where status = 'delivered'), 'customers', count(distinct customer_id)) from x where not cur),
    'series', (select jsonb_agg(jsonb_build_object('date', d::date, 'sales', coalesce(s.sales, 0), 'profit', case when v_finance then coalesce(s.profit, 0) end, 'orders', coalesce(s.n, 0)) order by d)
      from generate_series(date_trunc(p_bucket, p_from::timestamp), p_to::timestamp, ('1 ' || p_bucket)::interval) d
      left join (select bucket, sum(sale_total) sales, sum(profit) profit, count(*) n from x where cur and sold group by 1) s on s.bucket = d::date),
    'top_products', (select coalesce(jsonb_agg(t), '[]') from (select product_name as name, category_name as category, sum(quantity) as units, sum(sale_total) as sales, sum(profit) as profit
      from x where cur and sold group by 1, 2 order by sales desc, units desc limit 6) t),
    'categories', (select coalesce(jsonb_agg(t), '[]') from (select category_name as name, sum(sale_total) as sales, count(*) as orders from x where cur and sold group by 1 order by 2 desc limit 6) t),
    'queue', (select jsonb_build_object('pending_payment', count(*) filter (where status = 'pending_payment'), 'paid', count(*) filter (where status = 'paid'),
        'processing', count(*) filter (where status = 'processing'), 'review', count(*) filter (where status = 'review'),
        'refund', count(*) filter (where status = 'cancelled' and payment_status = 'verified'), 'delivered', count(*) filter (where status = 'delivered'))
      from orders where business_id = p_business),
    'customers_total', (select count(*) from customers where business_id = p_business),
    'all_time', (select jsonb_build_object('sales', coalesce(sum(o.sale_total), 0), 'profit', case when v_finance then coalesce(sum(f.profit), 0) end, 'orders', count(*))
      from orders o left join order_financials f on f.order_id = o.id where o.business_id = p_business and o.payment_status = 'verified' and o.status <> 'cancelled')
  ));
end $$;

create function public.global_search(p_business uuid, p_q text) returns jsonb
language plpgsql stable security invoker set search_path = public, pg_temp as $$
declare v_q text := '%' || btrim(coalesce(p_q, '')) || '%';
begin
  perform app.require(p_business);
  if char_length(btrim(coalesce(p_q, ''))) < 2 then return '{"orders":[],"customers":[],"products":[],"suppliers":[]}'; end if;
  return jsonb_build_object(
    'orders', (select coalesce(jsonb_agg(x), '[]') from (select id, code, customer_name, product_name, status from orders
        where business_id = p_business and (code ilike v_q or customer_name ilike v_q or product_name ilike v_q or player_id ilike v_q) order by ordered_at desc limit 6) x),
    'customers', (select coalesce(jsonb_agg(x), '[]') from (select id, name, phone from customers
        where business_id = p_business and (name ilike v_q or phone like v_q or player_id ilike v_q) order by name limit 5) x),
    'products', (select coalesce(jsonb_agg(x), '[]') from (select id, name, active from products where business_id = p_business and name ilike v_q order by active desc, name limit 5) x),
    'suppliers', (select coalesce(jsonb_agg(x), '[]') from (select id, name from suppliers where business_id = p_business and name ilike v_q order by name limit 4) x));
end $$;

-- ================================================================ avisos y actividad
-- Genera recordatorios propios (una vez por pedido o por día) y devuelve los últimos avisos.
create function public.list_notifications(p_business uuid) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare v_uid uuid := auth.uid();
begin
  perform app.require(p_business);
  if app.can(p_business, 'orders.view') then
    insert into notifications (business_id, user_id, type, title, body, href, dedupe_key)
    select p_business, v_uid, 'reminder',
      case when o.status = 'pending_payment' then o.code || ' sigue sin pago' else o.code || ' pagado y sin entregar' end,
      o.product_name || ' para ' || o.customer_name, '/panel/pedidos/' || o.id, 'stale:' || o.status || ':' || o.id
    from orders o where o.business_id = p_business and (
      (o.status = 'pending_payment' and o.ordered_at < now() - interval '24 hours') or
      (o.status in ('paid','processing') and o.payment_verified_at < now() - interval '6 hours'))
    order by o.ordered_at limit 20
    on conflict (user_id, business_id, dedupe_key) do nothing;
  end if;
  if app.can(p_business, 'finance.view') then
    insert into notifications (business_id, user_id, type, title, body, href, dedupe_key)
    select p_business, v_uid, 'rate', 'Revisá la cotización de ' || r.currency, 'La última carga tiene más de 7 días.', '/panel/calculadora', 'rate:' || r.id
    from (select distinct on (currency) id, currency, created_at from exchange_rates where business_id = p_business order by currency, id desc) r
    where r.created_at < now() - interval '7 days'
    on conflict (user_id, business_id, dedupe_key) do nothing;
  end if;
  return jsonb_build_object(
    'unread', (select count(*) from notifications where user_id = v_uid and business_id = p_business and read_at is null),
    'rows', (select coalesce(jsonb_agg(x), '[]') from (select id, type, title, body, href, read_at, created_at from notifications
      where user_id = v_uid and business_id = p_business order by id desc limit 40) x));
end $$;

create function public.mark_notifications_read(p_business uuid, p_id bigint default null) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform app.require(p_business);
  update notifications set read_at = now() where user_id = auth.uid() and business_id = p_business and read_at is null and (p_id is null or id = p_id);
  return jsonb_build_object('ok', true);
end $$;

create function public.list_activity(p_business uuid, p_filters jsonb default '{}') returns jsonb
language plpgsql stable security invoker set search_path = public, pg_temp as $$
declare v_page int := least(greatest(coalesce(app.num(p_filters, 'page'), 1), 1), 100000); v_entity text := app.txt(p_filters, 'entity'); v_q text := app.txt(p_filters, 'q');
begin
  perform app.require(p_business, 'activity.view');
  return (with base as (select id, actor_name, action, entity, entity_id, summary, created_at from activity_log
      where business_id = p_business and (v_entity is null or entity = v_entity) and (v_q is null or summary ilike '%' || v_q || '%' or actor_name ilike '%' || v_q || '%'))
    select jsonb_build_object('total', (select count(*) from base), 'rows', coalesce((select jsonb_agg(x) from (select * from base order by id desc limit 40 offset (v_page - 1) * 40) x), '[]')));
end $$;

-- ================================================================ seguimiento público
-- Devuelve lo mínimo para el comprador: sin cliente, costos, proveedor, notas ni responsables.
create function public.track_order(p_token text) returns jsonb
language sql stable security definer set search_path = public, pg_temp as $$
  select jsonb_build_object(
    'business', b.name, 'is_demo', b.is_demo, 'message', b.tracking_message,
    'contact', case when b.tracking_contact then b.whatsapp_phone end,
    'timezone', b.timezone, 'code', o.code, 'product', o.product_name, 'quantity', o.quantity, 'status', o.status,
    'player_label', o.player_id_label,
    'player_id', case when o.player_id is null then null when char_length(o.player_id) <= 4 then '••••' else '••••' || right(o.player_id, 3) end,
    'ordered_at', o.ordered_at, 'updated_at', o.updated_at,
    'steps', (select coalesce(jsonb_agg(jsonb_build_object('status', e.to_status, 'at', e.created_at) order by e.id), '[]')
      from order_events e where e.order_id = o.id and e.to_status is not null and e.to_status is distinct from e.from_status))
  from orders o join businesses b on b.id = o.business_id
  where p_token ~ '^[0-9a-f]{32}$' and o.tracking_token = p_token
$$;

-- Copia completa y portable de los datos del negocio (sólo administradores).
create function public.export_business(p_business uuid) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare v jsonb;
begin
  perform app.require(p_business, 'admin');
  select jsonb_build_object('format', 'nexopanel-export', 'version', 1, 'exported_at', now(),
    'business', (select to_jsonb(b) from businesses b where id = p_business),
    'categories', (select coalesce(jsonb_agg(to_jsonb(t)), '[]') from categories t where business_id = p_business),
    'payment_methods', (select coalesce(jsonb_agg(to_jsonb(t)), '[]') from payment_methods t where business_id = p_business),
    'exchange_rates', (select coalesce(jsonb_agg(to_jsonb(t) order by id), '[]') from exchange_rates t where business_id = p_business),
    'suppliers', (select coalesce(jsonb_agg(to_jsonb(t)), '[]') from suppliers t where business_id = p_business),
    'products', (select coalesce(jsonb_agg(to_jsonb(t)), '[]') from products t where business_id = p_business),
    'product_costs', (select coalesce(jsonb_agg(to_jsonb(t)), '[]') from product_costs t where business_id = p_business),
    'supplier_offers', (select coalesce(jsonb_agg(to_jsonb(t)), '[]') from supplier_offers t where business_id = p_business),
    'customers', (select coalesce(jsonb_agg(to_jsonb(t)), '[]') from customers t where business_id = p_business),
    'orders', (select coalesce(jsonb_agg(to_jsonb(t) - 'tracking_token' order by number), '[]') from orders t where business_id = p_business),
    'order_financials', (select coalesce(jsonb_agg(to_jsonb(t)), '[]') from order_financials t where business_id = p_business),
    'order_events', (select coalesce(jsonb_agg(to_jsonb(t) order by id), '[]') from order_events t where business_id = p_business),
    'message_templates', (select coalesce(jsonb_agg(to_jsonb(t)), '[]') from message_templates t where business_id = p_business)) into v;
  perform app.log(p_business, 'export', 'business', p_business::text, 'Descargó una copia de los datos');
  return v;
end $$;
