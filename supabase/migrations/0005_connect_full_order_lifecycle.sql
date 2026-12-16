-- Migration 0005: Connect full Buyer -> Farmer -> Rider -> Admin order lifecycle
-- 1) Allow riders to view & claim newly placed orders (PENDING, PREPARING, READY)
-- 2) Add atomic SECURITY DEFINER rider_pickup_delivery RPC so rider PICKUP also updates orders.status

create or replace function private.is_order_ready(p_order_id uuid)
returns boolean
language sql
security definer
stable
set search_path = ''
as $$
  select exists (
    select 1 from public.orders o
    where o.id = p_order_id
      and o.status in ('PENDING', 'PREPARING', 'READY')
  );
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
          or (
            d.status = 'OPEN'
            and p_order_status in ('PENDING', 'PREPARING', 'READY')
          )
        )
    )
  );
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
      and o.status in ('PENDING', 'PREPARING', 'READY')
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

revoke all on function public.claim_delivery_jobs(uuid[]) from public, anon;
grant execute on function public.claim_delivery_jobs(uuid[]) to authenticated;

create or replace function public.rider_pickup_delivery(
  p_delivery_id uuid,
  p_pickup_photo text,
  p_rider_lat double precision default null,
  p_rider_lng double precision default null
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
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  if p_pickup_photo is null or trim(p_pickup_photo) = '' then
    raise exception 'Freshness pickup photo is required';
  end if;

  select * into v_delivery from public.deliveries where id = p_delivery_id for update;
  if not found then
    raise exception 'Delivery not found';
  end if;

  if v_role <> 'admin' and v_delivery.rider_id <> v_uid then
    raise exception 'Only the assigned rider can mark this delivery picked up';
  end if;

  if v_delivery.status <> 'ASSIGNED' then
    raise exception 'Delivery must be ASSIGNED before pickup';
  end if;

  update public.deliveries
  set status = 'PICKED_UP',
      pickup_photo = trim(p_pickup_photo),
      picked_up_at = now(),
      rider_lat = coalesce(p_rider_lat, rider_lat),
      rider_lng = coalesce(p_rider_lng, rider_lng)
  where id = p_delivery_id;

  update public.orders
  set status = 'PICKED_UP'
  where id = v_delivery.order_id;

  return jsonb_build_object(
    'delivery_id', p_delivery_id,
    'order_id', v_delivery.order_id,
    'status', 'PICKED_UP'
  );
end;
$$;

revoke all on function public.rider_pickup_delivery(uuid, text, double precision, double precision) from public, anon;
grant execute on function public.rider_pickup_delivery(uuid, text, double precision, double precision) to authenticated;
