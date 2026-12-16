-- Migration 0002: Harden SECURITY DEFINER grants & eliminate multiple permissive RLS policies

-- 1. Move trigger function handle_new_user out of exposed public schema or revoke public/anon/authenticated execute
revoke all on function public.handle_new_user() from public, anon, authenticated;

revoke all on function public.place_freshkart_order(uuid, text, text, text, double precision, double precision, text, text, jsonb) from public, anon;
grant execute on function public.place_freshkart_order(uuid, text, text, text, double precision, double precision, text, text, jsonb) to authenticated;

revoke all on function public.claim_delivery_jobs(uuid[]) from public, anon;
grant execute on function public.claim_delivery_jobs(uuid[]) to authenticated;

revoke all on function public.cancel_order_and_restore_stock(uuid) from public, anon;
grant execute on function public.cancel_order_and_restore_stock(uuid) to authenticated;

revoke all on function public.complete_delivery(uuid, text, boolean) from public, anon;
grant execute on function public.complete_delivery(uuid, text, boolean) to authenticated;

revoke all on function public.cancel_delivery_before_pickup(uuid) from public, anon;
grant execute on function public.cancel_delivery_before_pickup(uuid) to authenticated;

-- 2. Split admin FOR ALL policies so SELECT doesn't duplicate permissive policies
drop policy if exists collection_hubs_admin_write on public.collection_hubs;
create policy collection_hubs_admin_insert on public.collection_hubs
  for insert to authenticated
  with check ((select private.current_user_role()) = 'admin');
create policy collection_hubs_admin_update on public.collection_hubs
  for update to authenticated
  using ((select private.current_user_role()) = 'admin')
  with check ((select private.current_user_role()) = 'admin');
create policy collection_hubs_admin_delete on public.collection_hubs
  for delete to authenticated
  using ((select private.current_user_role()) = 'admin');

drop policy if exists vouchers_admin_write on public.vouchers;
create policy vouchers_admin_insert on public.vouchers
  for insert to authenticated
  with check ((select private.current_user_role()) = 'admin');
create policy vouchers_admin_update on public.vouchers
  for update to authenticated
  using ((select private.current_user_role()) = 'admin')
  with check ((select private.current_user_role()) = 'admin');
create policy vouchers_admin_delete on public.vouchers
  for delete to authenticated
  using ((select private.current_user_role()) = 'admin');

drop policy if exists payouts_admin_write on public.payouts;
create policy payouts_admin_insert on public.payouts
  for insert to authenticated
  with check ((select private.current_user_role()) = 'admin');
create policy payouts_admin_update on public.payouts
  for update to authenticated
  using ((select private.current_user_role()) = 'admin')
  with check ((select private.current_user_role()) = 'admin');
create policy payouts_admin_delete on public.payouts
  for delete to authenticated
  using ((select private.current_user_role()) = 'admin');

-- 3. Combine users UPDATE policies into a single permissive policy
drop policy if exists users_update_self on public.users;
drop policy if exists users_update_admin on public.users;
create policy users_update_self_or_admin on public.users
  for update to authenticated
  using (
    (select auth.uid()) = id
    or (select private.current_user_role()) = 'admin'
  )
  with check (
    (select private.current_user_role()) = 'admin'
    or (
      (select auth.uid()) = id
      and role = (select u.role from public.users u where u.id = (select auth.uid()))
      and verified = (select u.verified from public.users u where u.id = (select auth.uid()))
    )
  );
