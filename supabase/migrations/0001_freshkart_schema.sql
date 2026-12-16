-- FreshKart Dedicated Supabase Backend Schema
-- Phase 1-4: Core Marketplace, Same-Day vs By-Batch Dispatch, COD & Settlements, AI Sessions

create extension if not exists pgcrypto;

-- 1. Unexposed private schema for safe role lookup without JWT user_metadata spoofing
create schema if not exists private;
revoke all on schema private from public;

-- 2. Core Tables
create table public.users (
  id uuid primary key references auth.users(id) on delete cascade,
  role text not null default 'buyer' check (role in ('buyer', 'farmer', 'rider', 'admin')),
  full_name text not null,
  phone text,
  email text not null,
  address_pin text,
  address_lat double precision,
  address_lng double precision,
  verified boolean not null default false,
  is_online boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.collection_hubs (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  address text not null,
  lat double precision not null,
  lng double precision not null,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.farms (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.users(id) on delete cascade,
  farm_name text not null,
  description text,
  address text not null,
  lat double precision not null,
  lng double precision not null,
  hub_id uuid references public.collection_hubs(id) on delete set null,
  batch_cutoff time not null default '15:00',
  is_open boolean not null default true,
  banner_url text,
  rating_avg numeric(3,2) not null default 5.00,
  rating_count integer not null default 0,
  created_at timestamptz not null default now()
);

create table public.produce_items (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms(id) on delete cascade,
  name text not null,
  category text not null default 'Vegetables',
  unit_type text not null check (unit_type in ('250g', '500g', '1 kg', 'piece', 'bundle')),
  weight_kg numeric(6,3) not null default 0.500 check (weight_kg > 0),
  price numeric(10,2) not null check (price >= 0),
  stock_qty integer not null default 0 check (stock_qty >= 0),
  daily_cap_qty integer check (daily_cap_qty is null or daily_cap_qty >= 0),
  is_sold_out boolean not null default false,
  image_url text,
  description text,
  updated_at timestamptz not null default now()
);

create table public.pricing_config (
  id integer primary key default 1 check (id = 1),
  base_fare numeric(10,2) not null default 45.00,
  included_km numeric(6,2) not null default 3.00,
  per_km_rate numeric(10,2) not null default 10.00,
  heavy_basket_kg numeric(6,2) not null default 5.00,
  heavy_basket_surcharge numeric(10,2) not null default 25.00,
  same_day_priority_surcharge numeric(10,2) not null default 60.00,
  by_batch_route_discount numeric(10,2) not null default 25.00,
  commission_rate_pct numeric(5,2) not null default 10.00,
  service_fee numeric(10,2) not null default 10.00,
  updated_at timestamptz not null default now()
);

create table public.vouchers (
  code text primary key,
  description text not null,
  discount_type text not null check (discount_type in ('flat', 'percent')),
  discount_value numeric(10,2) not null check (discount_value > 0),
  min_order_amt numeric(10,2) not null default 0,
  active boolean not null default true,
  expires_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  order_number text unique not null,
  buyer_id uuid not null references public.users(id),
  farm_id uuid not null references public.farms(id),
  status text not null default 'PENDING' check (status in ('PENDING', 'PREPARING', 'SWAP_REQUESTED', 'READY', 'PICKED_UP', 'DELIVERED', 'CANCELLED')),
  delivery_tier text not null check (delivery_tier in ('SAME_DAY', 'BY_BATCH')),
  batch_window text,
  payment_method text not null default 'COD' check (payment_method in ('COD', 'GCASH', 'MAYA', 'CARD')),
  payment_status text not null default 'PENDING' check (payment_status in ('PENDING', 'PAID', 'REFUNDED')),
  subtotal numeric(10,2) not null check (subtotal >= 0),
  distance_km numeric(6,2) not null check (distance_km >= 0),
  total_weight_kg numeric(8,3) not null check (total_weight_kg >= 0),
  priority_surcharge numeric(10,2) not null default 0,
  batch_discount numeric(10,2) not null default 0,
  heavy_surcharge numeric(10,2) not null default 0,
  voucher_code text references public.vouchers(code) on delete set null,
  voucher_discount numeric(10,2) not null default 0,
  delivery_fee numeric(10,2) not null check (delivery_fee >= 0),
  service_fee numeric(10,2) not null default 0,
  commission_amt numeric(10,2) not null default 0,
  total numeric(10,2) not null check (total >= 0),
  delivery_address text not null,
  delivery_lat double precision not null,
  delivery_lng double precision not null,
  delivery_notes text,
  swap_proposal jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  item_id uuid references public.produce_items(id) on delete set null,
  item_name text not null,
  unit_type text not null,
  weight_kg numeric(6,3) not null,
  qty integer not null check (qty > 0),
  unit_price numeric(10,2) not null check (unit_price >= 0),
  substitution_note text,
  status text not null default 'CONFIRMED' check (status in ('CONFIRMED', 'OUT_OF_STOCK', 'SWAPPED', 'REFUNDED'))
);

create table public.deliveries (
  id uuid primary key default gen_random_uuid(),
  order_id uuid unique not null references public.orders(id) on delete cascade,
  batch_id text,
  rider_id uuid references public.users(id) on delete set null,
  status text not null default 'OPEN' check (status in ('OPEN', 'ASSIGNED', 'PICKED_UP', 'DELIVERED', 'CANCELLED')),
  pickup_photo text,
  dropoff_photo text,
  rider_lat double precision,
  rider_lng double precision,
  rider_payout numeric(10,2) not null default 0,
  cod_amount numeric(10,2) not null default 0,
  cod_collected boolean not null default false,
  claimed_at timestamptz,
  picked_up_at timestamptz,
  delivered_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.order_messages (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  sender_id uuid not null references public.users(id) on delete cascade,
  sender_role text not null check (sender_role in ('buyer', 'farmer', 'rider', 'admin')),
  body text not null,
  created_at timestamptz not null default now()
);

create table public.payouts (
  id uuid primary key default gen_random_uuid(),
  recipient_id uuid not null references public.users(id),
  role text not null check (role in ('farmer', 'rider')),
  amount numeric(10,2) not null check (amount > 0),
  status text not null default 'PENDING' check (status in ('PENDING', 'PAID')),
  reference_no text not null,
  notes text,
  paid_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.reviews_vouchers (
  id uuid primary key default gen_random_uuid(),
  order_id uuid unique not null references public.orders(id) on delete cascade,
  buyer_id uuid not null references public.users(id),
  farm_id uuid not null references public.farms(id),
  rider_id uuid references public.users(id),
  farm_rating integer check (farm_rating between 1 and 5),
  rider_rating integer check (rider_rating between 1 and 5),
  comment text,
  voucher_code text,
  discount_amt numeric(10,2) not null default 0,
  created_at timestamptz not null default now()
);

create table public.disputes (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  buyer_id uuid not null references public.users(id),
  reason text not null,
  description text not null,
  status text not null default 'OPEN' check (status in ('OPEN', 'AI_TRIAGED', 'RESOLVED_REFUND', 'RESOLVED_REJECTED')),
  ai_triage_summary text,
  ai_recommendation text,
  refund_amount numeric(10,2) not null default 0,
  resolution_note text,
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);

create table public.ai_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  role text not null,
  intent_type text not null,
  prompt text not null,
  draft_payload jsonb not null,
  confirmed_at timestamptz,
  created_at timestamptz not null default now()
);

-- 3. Indexes on all foreign keys and hot filter columns
create index users_role_idx on public.users (role);
create index farms_owner_id_idx on public.farms (owner_id);
create index farms_hub_id_idx on public.farms (hub_id);
create index produce_items_farm_id_idx on public.produce_items (farm_id);
create index produce_items_category_idx on public.produce_items (category);
create index orders_buyer_id_idx on public.orders (buyer_id);
create index orders_farm_id_idx on public.orders (farm_id);
create index orders_status_idx on public.orders (status);
create index orders_voucher_code_idx on public.orders (voucher_code);
create index orders_created_at_idx on public.orders (created_at desc);
create index order_items_order_id_idx on public.order_items (order_id);
create index order_items_item_id_idx on public.order_items (item_id);
create index deliveries_rider_id_idx on public.deliveries (rider_id);
create index deliveries_status_idx on public.deliveries (status);
create index deliveries_batch_id_idx on public.deliveries (batch_id);
create index order_messages_order_id_idx on public.order_messages (order_id, created_at);
create index order_messages_sender_id_idx on public.order_messages (sender_id);
create index payouts_recipient_id_idx on public.payouts (recipient_id);
create index reviews_vouchers_buyer_id_idx on public.reviews_vouchers (buyer_id);
create index reviews_vouchers_farm_id_idx on public.reviews_vouchers (farm_id);
create index reviews_vouchers_rider_id_idx on public.reviews_vouchers (rider_id);
create index disputes_order_id_idx on public.disputes (order_id);
create index disputes_buyer_id_idx on public.disputes (buyer_id);
create index ai_sessions_user_id_idx on public.ai_sessions (user_id, created_at desc);

-- 4. Helper Functions (Private schema + Triggers)
create or replace function private.current_user_role()
returns text
language sql
security definer
stable
set search_path = ''
as $$
  select role from public.users where id = (select auth.uid());
$$;

create or replace function private.can_rider_view_order(p_order_id uuid, p_order_status text)
returns boolean
language sql
security definer
stable
set search_path = ''
as $$
  select (
    (select private.current_user_role()) = 'rider'
    and exists (
      select 1 from public.deliveries d
      where d.order_id = p_order_id
        and (
          d.rider_id = (select auth.uid())
          or (d.status = 'OPEN' and p_order_status = 'READY')
        )
    )
  );
$$;

create or replace function private.is_order_participant(p_order_id uuid)
returns boolean
language sql
security definer
stable
set search_path = ''
as $$
  select exists (
    select 1 from public.orders o
    left join public.farms f on f.id = o.farm_id
    left join public.deliveries d on d.order_id = o.id
    where o.id = p_order_id
      and (
        o.buyer_id = (select auth.uid())
        or f.owner_id = (select auth.uid())
        or d.rider_id = (select auth.uid())
      )
  );
$$;

create or replace function private.is_order_ready(p_order_id uuid)
returns boolean
language sql
security definer
stable
set search_path = ''
as $$
  select exists (
    select 1 from public.orders o
    where o.id = p_order_id and o.status = 'READY'
  );
$$;

create or replace function private.is_buyer_or_farmer_for_order(p_order_id uuid)
returns boolean
language sql
security definer
stable
set search_path = ''
as $$
  select exists (
    select 1 from public.orders o
    left join public.farms f on f.id = o.farm_id
    where o.id = p_order_id
      and (o.buyer_id = (select auth.uid()) or f.owner_id = (select auth.uid()))
  );
$$;

revoke all on function private.current_user_role() from public;
revoke all on function private.can_rider_view_order(uuid, text) from public;
revoke all on function private.is_order_participant(uuid) from public;
revoke all on function private.is_order_ready(uuid) from public;
revoke all on function private.is_buyer_or_farmer_for_order(uuid) from public;
grant usage on schema private to authenticated;
grant execute on function private.current_user_role() to authenticated;
grant execute on function private.can_rider_view_order(uuid, text) to authenticated;
grant execute on function private.is_order_participant(uuid) to authenticated;
grant execute on function private.is_order_ready(uuid) to authenticated;
grant execute on function private.is_buyer_or_farmer_for_order(uuid) to authenticated;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger produce_items_updated_at
before update on public.produce_items
for each row execute function public.set_updated_at();

create trigger pricing_config_updated_at
before update on public.pricing_config
for each row execute function public.set_updated_at();

create trigger orders_updated_at
before update on public.orders
for each row execute function public.set_updated_at();

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_requested_role text;
  v_role text;
  v_full_name text;
begin
  v_requested_role := coalesce(new.raw_user_meta_data ->> 'role', 'buyer');
  if v_requested_role in ('buyer', 'farmer', 'rider') then
    v_role := v_requested_role;
  else
    v_role := 'buyer';
  end if;

  v_full_name := coalesce(nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''), split_part(new.email, '@', 1));

  insert into public.users (id, role, full_name, phone, email, verified)
  values (
    new.id,
    v_role,
    v_full_name,
    new.raw_user_meta_data ->> 'phone',
    coalesce(new.email, ''),
    case when v_role = 'buyer' then true else false end
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

-- 5. Haversine distance & Atomic Operational RPCs
create or replace function public.haversine_km(
  lat1 double precision,
  lng1 double precision,
  lat2 double precision,
  lng2 double precision
)
returns numeric
language sql
immutable
set search_path = ''
as $$
  select round((
    6371.0 * 2.0 * asin(
      sqrt(
        power(sin(radians((lat2 - lat1) / 2.0)), 2) +
        cos(radians(lat1)) * cos(radians(lat2)) *
        power(sin(radians((lng2 - lng1) / 2.0)), 2)
      )
    )
  )::numeric, 2);
$$;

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

  select * into v_farm from public.farms where id = p_farm_id;
  if not found then
    raise exception 'Farm not found';
  end if;
  if not v_farm.is_open then
    raise exception 'This farm is currently closed for new orders';
  end if;

  if v_farm.hub_id is not null then
    select * into v_hub from public.collection_hubs where id = v_farm.hub_id and active = true;
  end if;

  v_origin_lat := coalesce(v_hub.lat, v_farm.lat);
  v_origin_lng := coalesce(v_hub.lng, v_farm.lng);
  v_distance_km := greatest(0.50, public.haversine_km(v_origin_lat, v_origin_lng, p_delivery_lat, p_delivery_lng));

  select * into v_pricing from public.pricing_config where id = 1;
  if not found then
    raise exception 'Pricing configuration missing';
  end if;

  -- First pass: lock and validate items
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
    case when v_voucher.code is not null then v_voucher.code else null end,
    v_voucher_discount, v_delivery_fee, v_service_fee, v_commission_amt, v_total,
    p_delivery_address, p_delivery_lat, p_delivery_lng, p_delivery_notes
  )
  returning id into v_order_id;

  -- Second pass: decrement stock and insert order_items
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

create or replace function public.claim_delivery_jobs(p_delivery_ids uuid[])
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_user record;
  v_claimed_ids uuid[] := '{}';
  v_delivery record;
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  select * into v_user from public.users where id = v_uid;
  if not found or v_user.role not in ('rider', 'admin') then
    raise exception 'Only riders can claim delivery jobs';
  end if;
  if v_user.role = 'rider' and not v_user.verified then
    raise exception 'Rider account must be verified before claiming jobs';
  end if;

  if p_delivery_ids is null or array_length(p_delivery_ids, 1) is null then
    raise exception 'No delivery IDs provided';
  end if;

  for v_delivery in
    select d.id
    from public.deliveries d
    join public.orders o on o.id = d.order_id
    where d.id = any(p_delivery_ids)
      and d.status = 'OPEN'
      and d.rider_id is null
      and o.status = 'READY'
    for update of d skip locked
  loop
    update public.deliveries
    set rider_id = v_uid,
        status = 'ASSIGNED',
        claimed_at = now()
    where id = v_delivery.id;

    v_claimed_ids := array_append(v_claimed_ids, v_delivery.id);
  end loop;

  if array_length(v_claimed_ids, 1) is null then
    raise exception 'Selected delivery jobs are no longer available';
  end if;

  return jsonb_build_object('claimed_ids', v_claimed_ids);
end;
$$;

create or replace function public.cancel_order_and_restore_stock(p_order_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_role text;
  v_order record;
  v_farm_owner uuid;
  v_oi record;
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  v_role := private.current_user_role();
  select * into v_order from public.orders where id = p_order_id for update;
  if not found then
    raise exception 'Order not found';
  end if;

  select owner_id into v_farm_owner from public.farms where id = v_order.farm_id;

  if not (
    v_role = 'admin'
    or (v_order.buyer_id = v_uid and v_order.status in ('PENDING', 'SWAP_REQUESTED'))
    or (v_farm_owner = v_uid and v_order.status in ('PENDING', 'PREPARING', 'SWAP_REQUESTED'))
  ) then
    raise exception 'Not permitted to cancel this order in status %', v_order.status;
  end if;

  if v_order.status in ('PICKED_UP', 'DELIVERED', 'CANCELLED') then
    raise exception 'Cannot cancel order in status %', v_order.status;
  end if;

  update public.orders
  set status = 'CANCELLED',
      payment_status = case when payment_status = 'PAID' then 'REFUNDED' else payment_status end
  where id = p_order_id;

  update public.deliveries
  set status = 'CANCELLED'
  where order_id = p_order_id;

  for v_oi in
    select item_id, qty from public.order_items
    where order_id = p_order_id and item_id is not null and status <> 'REFUNDED'
  loop
    update public.produce_items
    set stock_qty = stock_qty + v_oi.qty,
        is_sold_out = false
    where id = v_oi.item_id;
  end loop;

  return jsonb_build_object('order_id', p_order_id, 'status', 'CANCELLED');
end;
$$;

create or replace function public.complete_delivery(
  p_delivery_id uuid,
  p_dropoff_photo text,
  p_cod_collected boolean
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_role text := private.current_user_role();
  v_delivery record;
  v_order record;
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  if p_dropoff_photo is null or trim(p_dropoff_photo) = '' then
    raise exception 'Drop-off freshness photo is required';
  end if;

  select * into v_delivery from public.deliveries where id = p_delivery_id for update;
  if not found then
    raise exception 'Delivery not found';
  end if;

  if v_role <> 'admin' and v_delivery.rider_id <> v_uid then
    raise exception 'Only the assigned rider can complete this delivery';
  end if;

  if v_delivery.status <> 'PICKED_UP' then
    raise exception 'Delivery must be PICKED_UP before completing';
  end if;

  select * into v_order from public.orders where id = v_delivery.order_id for update;

  update public.deliveries
  set status = 'DELIVERED',
      dropoff_photo = p_dropoff_photo,
      cod_collected = case when v_order.payment_method = 'COD' then coalesce(p_cod_collected, true) else false end,
      delivered_at = now()
  where id = p_delivery_id;

  update public.orders
  set status = 'DELIVERED',
      payment_status = case
        when payment_method = 'COD' and coalesce(p_cod_collected, true) then 'PAID'
        else payment_status
      end
  where id = v_delivery.order_id;

  return jsonb_build_object('delivery_id', p_delivery_id, 'order_id', v_delivery.order_id, 'status', 'DELIVERED');
end;
$$;

create or replace function public.cancel_delivery_before_pickup(p_delivery_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_role text := private.current_user_role();
  v_delivery record;
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  select * into v_delivery from public.deliveries where id = p_delivery_id for update;
  if not found then
    raise exception 'Delivery not found';
  end if;

  if v_role <> 'admin' and v_delivery.rider_id <> v_uid then
    raise exception 'Not authorized for this delivery';
  end if;

  if v_delivery.status <> 'ASSIGNED' then
    raise exception 'Can only release a delivery before pickup';
  end if;

  update public.deliveries
  set rider_id = null,
      status = 'OPEN',
      claimed_at = null
  where id = p_delivery_id;

  return jsonb_build_object('delivery_id', p_delivery_id, 'status', 'OPEN');
end;
$$;

-- 6. Enable RLS on ALL public tables
alter table public.users enable row level security;
alter table public.collection_hubs enable row level security;
alter table public.farms enable row level security;
alter table public.produce_items enable row level security;
alter table public.pricing_config enable row level security;
alter table public.vouchers enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.deliveries enable row level security;
alter table public.order_messages enable row level security;
alter table public.payouts enable row level security;
alter table public.reviews_vouchers enable row level security;
alter table public.disputes enable row level security;
alter table public.ai_sessions enable row level security;

-- 7. Strict RLS Policies
-- users
create policy users_select_self_or_admin on public.users
  for select to authenticated
  using (
    (select auth.uid()) = id
    or (select private.current_user_role()) = 'admin'
    or role in ('farmer', 'rider')
  );

create policy users_update_self on public.users
  for update to authenticated
  using ((select auth.uid()) = id)
  with check (
    (select auth.uid()) = id
    and role = (select u.role from public.users u where u.id = (select auth.uid()))
    and verified = (select u.verified from public.users u where u.id = (select auth.uid()))
  );

create policy users_update_admin on public.users
  for update to authenticated
  using ((select private.current_user_role()) = 'admin')
  with check ((select private.current_user_role()) = 'admin');

-- collection_hubs
create policy collection_hubs_read_all on public.collection_hubs
  for select to anon, authenticated
  using (true);

create policy collection_hubs_admin_write on public.collection_hubs
  for all to authenticated
  using ((select private.current_user_role()) = 'admin')
  with check ((select private.current_user_role()) = 'admin');

-- farms
create policy farms_read_all on public.farms
  for select to anon, authenticated
  using (true);

create policy farms_insert_owner on public.farms
  for insert to authenticated
  with check (
    owner_id = (select auth.uid())
    and (select private.current_user_role()) in ('farmer', 'admin')
  );

create policy farms_update_owner_or_admin on public.farms
  for update to authenticated
  using (
    owner_id = (select auth.uid())
    or (select private.current_user_role()) = 'admin'
  )
  with check (
    owner_id = (select auth.uid())
    or (select private.current_user_role()) = 'admin'
  );

-- produce_items
create policy produce_items_read_all on public.produce_items
  for select to anon, authenticated
  using (true);

create policy produce_items_farmer_insert on public.produce_items
  for insert to authenticated
  with check (
    exists (
      select 1 from public.farms f
      where f.id = farm_id and (f.owner_id = (select auth.uid()) or (select private.current_user_role()) = 'admin')
    )
  );

create policy produce_items_farmer_update on public.produce_items
  for update to authenticated
  using (
    exists (
      select 1 from public.farms f
      where f.id = farm_id and (f.owner_id = (select auth.uid()) or (select private.current_user_role()) = 'admin')
    )
  )
  with check (
    exists (
      select 1 from public.farms f
      where f.id = farm_id and (f.owner_id = (select auth.uid()) or (select private.current_user_role()) = 'admin')
    )
  );

create policy produce_items_farmer_delete on public.produce_items
  for delete to authenticated
  using (
    exists (
      select 1 from public.farms f
      where f.id = farm_id and (f.owner_id = (select auth.uid()) or (select private.current_user_role()) = 'admin')
    )
  );

-- pricing_config
create policy pricing_config_read_all on public.pricing_config
  for select to anon, authenticated
  using (true);

create policy pricing_config_admin_update on public.pricing_config
  for update to authenticated
  using ((select private.current_user_role()) = 'admin')
  with check ((select private.current_user_role()) = 'admin');

-- vouchers
create policy vouchers_read_active on public.vouchers
  for select to anon, authenticated
  using (active = true or (select private.current_user_role()) = 'admin');

create policy vouchers_admin_write on public.vouchers
  for all to authenticated
  using ((select private.current_user_role()) = 'admin')
  with check ((select private.current_user_role()) = 'admin');

-- orders
create policy orders_select_scoped on public.orders
  for select to authenticated
  using (
    buyer_id = (select auth.uid())
    or (select private.current_user_role()) = 'admin'
    or exists (select 1 from public.farms f where f.id = farm_id and f.owner_id = (select auth.uid()))
    or (select private.can_rider_view_order(id, status))
  );

create policy orders_insert_buyer on public.orders
  for insert to authenticated
  with check (buyer_id = (select auth.uid()));

create policy orders_update_scoped on public.orders
  for update to authenticated
  using (
    buyer_id = (select auth.uid())
    or (select private.current_user_role()) = 'admin'
    or exists (select 1 from public.farms f where f.id = farm_id and f.owner_id = (select auth.uid()))
  )
  with check (
    buyer_id = (select auth.uid())
    or (select private.current_user_role()) = 'admin'
    or exists (select 1 from public.farms f where f.id = farm_id and f.owner_id = (select auth.uid()))
  );

-- order_items
create policy order_items_select_scoped on public.order_items
  for select to authenticated
  using (
    (select private.current_user_role()) = 'admin'
    or (select private.is_order_participant(order_id))
    or (
      (select private.current_user_role()) = 'rider'
      and (select private.is_order_ready(order_id))
    )
  );

create policy order_items_update_farmer_or_admin on public.order_items
  for update to authenticated
  using (
    (select private.current_user_role()) = 'admin'
    or (select private.is_buyer_or_farmer_for_order(order_id))
  )
  with check (
    (select private.current_user_role()) = 'admin'
    or (select private.is_buyer_or_farmer_for_order(order_id))
  );

-- deliveries
create policy deliveries_select_scoped on public.deliveries
  for select to authenticated
  using (
    rider_id = (select auth.uid())
    or (select private.current_user_role()) = 'admin'
    or (
      status = 'OPEN'
      and (select private.current_user_role()) = 'rider'
      and (select private.is_order_ready(order_id))
    )
    or (select private.is_buyer_or_farmer_for_order(order_id))
  );

create policy deliveries_update_rider_or_admin on public.deliveries
  for update to authenticated
  using (
    rider_id = (select auth.uid())
    or (select private.current_user_role()) = 'admin'
  )
  with check (
    rider_id = (select auth.uid())
    or (select private.current_user_role()) = 'admin'
  );

-- order_messages
create policy order_messages_select_participants on public.order_messages
  for select to authenticated
  using (
    (select private.current_user_role()) = 'admin'
    or (select private.is_order_participant(order_id))
  );

create policy order_messages_insert_participants on public.order_messages
  for insert to authenticated
  with check (
    sender_id = (select auth.uid())
    and (
      (select private.current_user_role()) = 'admin'
      or (select private.is_order_participant(order_id))
    )
  );

-- payouts
create policy payouts_select_recipient_or_admin on public.payouts
  for select to authenticated
  using (
    recipient_id = (select auth.uid())
    or (select private.current_user_role()) = 'admin'
  );

create policy payouts_admin_write on public.payouts
  for all to authenticated
  using ((select private.current_user_role()) = 'admin')
  with check ((select private.current_user_role()) = 'admin');

-- reviews_vouchers
create policy reviews_read_all on public.reviews_vouchers
  for select to anon, authenticated
  using (true);

create policy reviews_insert_buyer on public.reviews_vouchers
  for insert to authenticated
  with check (
    buyer_id = (select auth.uid())
    and exists (
      select 1 from public.orders o
      where o.id = order_id and o.buyer_id = (select auth.uid()) and o.status = 'DELIVERED'
    )
  );

-- disputes
create policy disputes_select_scoped on public.disputes
  for select to authenticated
  using (
    buyer_id = (select auth.uid())
    or (select private.current_user_role()) = 'admin'
    or exists (
      select 1 from public.orders o
      join public.farms f on f.id = o.farm_id
      where o.id = order_id and f.owner_id = (select auth.uid())
    )
  );

create policy disputes_insert_buyer on public.disputes
  for insert to authenticated
  with check (
    buyer_id = (select auth.uid())
    and exists (select 1 from public.orders o where o.id = order_id and o.buyer_id = (select auth.uid()))
  );

create policy disputes_update_admin on public.disputes
  for update to authenticated
  using ((select private.current_user_role()) = 'admin')
  with check ((select private.current_user_role()) = 'admin');

-- ai_sessions
create policy ai_sessions_select_owner_or_admin on public.ai_sessions
  for select to authenticated
  using (
    user_id = (select auth.uid())
    or (select private.current_user_role()) = 'admin'
  );

create policy ai_sessions_insert_owner on public.ai_sessions
  for insert to authenticated
  with check (user_id = (select auth.uid()));

create policy ai_sessions_update_owner on public.ai_sessions
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- 8. Storage Buckets & Policies (SELECT + INSERT + UPDATE for upsert support)
insert into storage.buckets (id, name, public)
values
  ('produce-images', 'produce-images', true),
  ('delivery-proofs', 'delivery-proofs', true)
on conflict (id) do nothing;

create policy produce_images_select on storage.objects
  for select to anon, authenticated
  using (bucket_id = 'produce-images');

create policy produce_images_insert on storage.objects
  for insert to authenticated
  with check (bucket_id = 'produce-images');

create policy produce_images_update on storage.objects
  for update to authenticated
  using (bucket_id = 'produce-images')
  with check (bucket_id = 'produce-images');

create policy delivery_proofs_select on storage.objects
  for select to anon, authenticated
  using (bucket_id = 'delivery-proofs');

create policy delivery_proofs_insert on storage.objects
  for insert to authenticated
  with check (bucket_id = 'delivery-proofs');

create policy delivery_proofs_update on storage.objects
  for update to authenticated
  using (bucket_id = 'delivery-proofs')
  with check (bucket_id = 'delivery-proofs');

-- 9. Realtime Publication
alter publication supabase_realtime add table public.orders;
alter publication supabase_realtime add table public.deliveries;
alter publication supabase_realtime add table public.order_messages;
alter publication supabase_realtime add table public.produce_items;
alter publication supabase_realtime add table public.disputes;

-- 10. Default Pricing Config row
insert into public.pricing_config (id) values (1) on conflict (id) do nothing;
