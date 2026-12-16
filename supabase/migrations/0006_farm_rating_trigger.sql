-- Migration 0006: Automatically refresh farm rating_avg and rating_count on review changes
-- Replaces server-side service/API aggregation so direct client inserts into reviews_vouchers
-- safely update farms without relaxing farms UPDATE RLS policies.

create or replace function private.refresh_farm_rating()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_farm_id uuid := coalesce(new.farm_id, old.farm_id);
  v_avg numeric(3,2);
  v_count integer;
begin
  if v_farm_id is null then
    return coalesce(new, old);
  end if;

  select
    coalesce(round(avg(coalesce(farm_rating, 5))::numeric, 2), 5.00),
    count(*)::integer
  into v_avg, v_count
  from public.reviews_vouchers
  where farm_id = v_farm_id;

  update public.farms
  set rating_avg = v_avg,
      rating_count = v_count
  where id = v_farm_id;

  return coalesce(new, old);
end;
$$;

revoke all on function private.refresh_farm_rating() from public, anon, authenticated;

drop trigger if exists reviews_vouchers_refresh_farm_rating on public.reviews_vouchers;
create trigger reviews_vouchers_refresh_farm_rating
after insert or update or delete on public.reviews_vouchers
for each row execute function private.refresh_farm_rating();
