-- =====================================================================
-- WHEELS MIGRATION 22: step locks, "Container complete", customs paid-by, admin-only delete
-- Run ONCE in Supabase SQL Editor, AFTER migrations 20 and 21. Safe to run again.
-- =====================================================================
alter table public.container_shipments add column if not exists s8_paid_by text
  check (s8_paid_by is null or s8_paid_by in ('us','forwarder'));            -- who paid the K1 customs tax
alter table public.container_shipments add column if not exists locked_steps integer[] not null default '{}';  -- 0 = invoice details, 1-11 = steps
alter table public.container_shipments add column if not exists completed boolean not null default false;
alter table public.container_shipments add column if not exists completed_at timestamptz;

-- Everyone with the container power can read / add / change. ONLY the admin can delete a shipment.
drop policy if exists container_shipments_power on public.container_shipments;
drop policy if exists container_shipments_select on public.container_shipments;
drop policy if exists container_shipments_insert on public.container_shipments;
drop policy if exists container_shipments_update on public.container_shipments;
drop policy if exists container_shipments_delete on public.container_shipments;
create policy container_shipments_select on public.container_shipments for select to authenticated using (public.has_power('wheels_containers'));
create policy container_shipments_insert on public.container_shipments for insert to authenticated with check (public.has_power('wheels_containers'));
create policy container_shipments_update on public.container_shipments for update to authenticated using (public.has_power('wheels_containers')) with check (public.has_power('wheels_containers'));
create policy container_shipments_delete on public.container_shipments for delete to authenticated using (public.is_admin());

-- Home counts (for people without the power): completed shipments no longer count.
create or replace function public.wheels_container_summary() returns json
language plpgsql security definer set search_path = public stable as $$
declare
  today date := (now() at time zone 'Asia/Kuching')::date;
  r_open int; r_arr int; r_need int;
begin
  if auth.uid() is null then raise exception 'Not logged in'; end if;
  select count(*) into r_open from public.container_shipments where not completed;
  select count(*) into r_arr from public.container_shipments
    where not completed and not s9_done and eta is not null and eta between today and today + 14;
  select count(*) into r_need from public.container_shipments
    where not completed and not s11_done and (
      (not s5_done and eta is not null and eta - today <= 14)
      or (eta is not null and free_days_port is not null and not s9_done and (eta - today) + free_days_port <= 3)
      or (coalesce(bl_number, '') <> '' and not s6_done
          and today - coalesce(eta_checked_on, (created_at at time zone 'Asia/Kuching')::date) >= 14)
    );
  return json_build_object('open', r_open, 'arriving', r_arr, 'needs', r_need);
end $$;
revoke all on function public.wheels_container_summary() from public;
grant execute on function public.wheels_container_summary() to authenticated;
