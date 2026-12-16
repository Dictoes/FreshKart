-- Migration 0004: Fix unassigned record variables (v_hub, v_voucher) in place_freshkart_order
-- Prevents PL/pgSQL runtime error `record "v_hub" is not assigned yet` (and same for v_voucher)
-- when ordering from a farm with hub_id IS NULL or checking out without a voucher code.

create or replace function public.place_freshkart_order(
  p_farm_id uuid,
  p_delivery_tier text,
  p_payment_method text,
  p_delivery_address text,
  p_delivery_lat double precision,
  p_delivery_lng double precision,
  p_delivery_notes text,
  p_voucher_code text,
  p_items jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_farm record;
  v_hub record;
  v_pricing record;
  v_voucher record;
  v_origin_lat double precision;
  v_origin_lng double precision;
  v_distance_km numeric(6,2);
  v_citu_distance_km numeric(6,2);
  v_subtotal numeric(10,2) := 0;
  v_total_weight numeric(8,3) := 0;
  v_item jsonb;
  v_produce record;
  v_qty integer;
  v_heavy_surcharge numeric(10,2) := 0;
  v_priority_surcharge numeric(10,2) := 0;
  v_batch_discount numeric(10,2) := 0;
  v_extra_km numeric(6,2) := 0;
  v_delivery_fee numeric(10,2) := 0;
  v_voucher_discount numeric(10,2) := 0;
  v_applied_voucher_code text := null;
  v_service_fee numeric(10,2) := 0;
  v_commission_amt numeric(10,2) := 0;
  v_total numeric(10,2) := 0;
  v_order_id uuid;
  v_order_number text;
  v_batch_window text := null;
  v_batch_id text := null;
  v_rider_payout numeric(10,2) := 0;
  v_now_manila timestamp;
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  if p_delivery_tier not in ('SAME_DAY', 'BY_BATCH') then
    raise exception 'Invalid delivery tier';
  end if;

  if p_payment_method not in ('COD', 'GCASH', 'MAYA', 'CARD') then
    raise exception 'Invalid payment method';
  end if;

  if p_items is null or jsonb_array_length(p_items) = 0 then
    raise exception 'Cart cannot be empty';
  end if;

  -- Enforce 3.0 km CIT-U delivery boundary (10.2945, 123.8811)
  v_citu_distance_km := public.haversine_km(10.2945, 123.8811, p_delivery_lat, p_delivery_lng);
  if v_citu_distance_km > 3.00 then
    raise exception 'Delivery is currently limited to within 3.0 km of CIT-U (N. Bacalso Ave, Cebu City).';
  end if;

  select * into v_farm from public.farms where id = p_farm_id;
  if not found then
    raise exception 'Farm not found';
  end if;
  if not v_farm.is_open then
    raise exception 'This farm is currently closed for new orders';
  end if;

  v_origin_lat := v_farm.lat;
  v_origin_lng := v_farm.lng;
  if v_farm.hub_id is not null then
    select * into v_hub from public.collection_hubs where id = v_farm.hub_id and active = true;
    if found then
      v_origin_lat := v_hub.lat;
      v_origin_lng := v_hub.lng;
    end if;
  end if;

  v_distance_km := greatest(0.50, public.haversine_km(v_origin_lat, v_origin_lng, p_delivery_lat, p_delivery_lng));

  select * into v_pricing from public.pricing_config where id = 1;
  if not found then
    raise exception 'Pricing configuration missing';
  end if;

  for v_item in select * from jsonb_array_elements(p_items)
  loop
    v_qty := (v_item ->> 'qty')::integer;
    if v_qty is null or v_qty <= 0 then
      raise exception 'Invalid item quantity';
    end if;

    select * into v_produce
    from public.produce_items
    where id = (v_item ->> 'item_id')::uuid and farm_id = p_farm_id
    for update;

    if not found then
      raise exception 'Produce item not found on selected farm';
    end if;

    if v_produce.is_sold_out or v_produce.stock_qty < v_qty then
      raise exception 'Insufficient stock for % (remaining: %)', v_produce.name, v_produce.stock_qty;
    end if;

    v_subtotal := v_subtotal + round((v_produce.price * v_qty)::numeric, 2);
    v_total_weight := v_total_weight + (v_produce.weight_kg * v_qty);
  end loop;

  v_extra_km := greatest(0, v_distance_km - v_pricing.included_km);
  if v_total_weight > v_pricing.heavy_basket_kg then
    v_heavy_surcharge := v_pricing.heavy_basket_surcharge;
  end if;

  if p_delivery_tier = 'SAME_DAY' then
    v_priority_surcharge := v_pricing.same_day_priority_surcharge;
    v_delivery_fee := round((v_pricing.base_fare + (v_extra_km * v_pricing.per_km_rate) + v_heavy_surcharge + v_priority_surcharge)::numeric, 2);
  else
    v_batch_discount := v_pricing.by_batch_route_discount;
    v_delivery_fee := greatest(20.00, round((v_pricing.base_fare + (v_extra_km * v_pricing.per_km_rate) + v_heavy_surcharge - v_batch_discount)::numeric, 2));
    v_now_manila := timezone('Asia/Manila', now());
    if v_now_manila::time <= v_farm.batch_cutoff then
      v_batch_window := to_char(v_now_manila, 'YYYY-MM-DD') || ' @ ' || to_char(v_farm.batch_cutoff, 'HH12:MI AM');
    else
      v_batch_window := to_char(v_now_manila + interval '1 day', 'YYYY-MM-DD') || ' @ ' || to_char(v_farm.batch_cutoff, 'HH12:MI AM');
    end if;
    v_batch_id := p_farm_id::text || ':' || v_batch_window;
  end if;

  if p_voucher_code is not null and trim(p_voucher_code) <> '' then
    select * into v_voucher
    from public.vouchers
    where upper(code) = upper(trim(p_voucher_code))
      and active = true
      and (expires_at is null or expires_at > now());

    if not found then
      raise exception 'Invalid or expired voucher code';
    end if;
    if v_subtotal < v_voucher.min_order_amt then
      raise exception 'Minimum order of ₱% required for voucher %', v_voucher.min_order_amt, v_voucher.code;
    end if;
    v_applied_voucher_code := v_voucher.code;
    if v_voucher.discount_type = 'flat' then
      v_voucher_discount := least(v_subtotal, v_voucher.discount_value);
    else
      v_voucher_discount := least(v_subtotal, round((v_subtotal * (v_voucher.discount_value / 100.0))::numeric, 2));
    end if;
  end if;

  v_service_fee := v_pricing.service_fee;
  v_commission_amt := round((v_subtotal * (v_pricing.commission_rate_pct / 100.0))::numeric, 2);
  v_total := greatest(0, round((v_subtotal - v_voucher_discount + v_delivery_fee + v_service_fee)::numeric, 2));
  v_order_number := 'FK-' || upper(substring(replace(gen_random_uuid()::text, '-', '') from 1 for 6));

  insert into public.orders (
    order_number, buyer_id, farm_id, status, delivery_tier, batch_window,
    payment_method, payment_status, subtotal, distance_km, total_weight_kg,
    priority_surcharge, batch_discount, heavy_surcharge, voucher_code, voucher_discount,
    delivery_fee, service_fee, commission_amt, total,
    delivery_address, delivery_lat, delivery_lng, delivery_notes
  ) values (
    v_order_number, v_uid, p_farm_id, 'PENDING', p_delivery_tier, v_batch_window,
    p_payment_method, case when p_payment_method = 'COD' then 'PENDING' else 'PAID' end,
    v_subtotal, v_distance_km, v_total_weight,
    v_priority_surcharge, v_batch_discount, v_heavy_surcharge,
    v_applied_voucher_code,
    v_voucher_discount, v_delivery_fee, v_service_fee, v_commission_amt, v_total,
    p_delivery_address, p_delivery_lat, p_delivery_lng, p_delivery_notes
  )
  returning id into v_order_id;

  for v_item in select * from jsonb_array_elements(p_items)
  loop
    v_qty := (v_item ->> 'qty')::integer;
    select * into v_produce from public.produce_items where id = (v_item ->> 'item_id')::uuid;

    update public.produce_items
    set stock_qty = stock_qty - v_qty,
        is_sold_out = case when (stock_qty - v_qty) <= 0 then true else is_sold_out end
    where id = v_produce.id;

    insert into public.order_items (
      order_id, item_id, item_name, unit_type, weight_kg, qty, unit_price, substitution_note
    ) values (
      v_order_id, v_produce.id, v_produce.name, v_produce.unit_type, v_produce.weight_kg,
      v_qty, v_produce.price, v_item ->> 'substitution_note'
    );
  end loop;

  v_rider_payout := greatest(35.00, round((v_delivery_fee * 0.85)::numeric, 2));

  insert into public.deliveries (
    order_id, batch_id, status, rider_payout, cod_amount
  ) values (
    v_order_id,
    v_batch_id,
    'OPEN',
    v_rider_payout,
    case when p_payment_method = 'COD' then v_total else 0 end
  );

  return jsonb_build_object(
    'order_id', v_order_id,
    'order_number', v_order_number,
    'total', v_total,
    'delivery_fee', v_delivery_fee
  );
end;
$$;

revoke all on function public.place_freshkart_order(uuid, text, text, text, double precision, double precision, text, text, jsonb) from public, anon;
grant execute on function public.place_freshkart_order(uuid, text, text, text, double precision, double precision, text, text, jsonb) to authenticated;
