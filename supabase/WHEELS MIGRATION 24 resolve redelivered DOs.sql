-- =====================================================================
-- WHEELS MIGRATION 24: re-delivered DOs are resolved automatically
-- Run ONCE in Supabase SQL Editor. Safe to run again.
--
-- THE BUG: when a new log re-delivers an old Undelivered DO (picked from the "Unresolved DO"
-- dropdown), the old DO was never marked resolved when the new log was completed. That step was lost when
-- completing became manual-only (Migration 18). So the old log stayed "pending" forever.
--
-- THE FIX (all inside the database, so no page can skip it):
--   1. The moment a log becomes COMPLETE, every old Undelivered DO and Status error that its To Delivery
--      rows were re-delivering is marked resolved, and the RM50 bonus of the ORIGINAL log is rechecked.
--   2. A one-off cleanup does the same for every log that is already complete (fixes Nov 19 etc.).
-- The RM50 rule matches lib/reward.js: total over 15000, no unresolved error, no Operation/Logistics error.
-- =====================================================================
begin;

create or replace function public.wheels_resolve_redelivered() returns trigger
  language plpgsql security definer set search_path = public as $$
begin
  update undelivered_items set resolved = true
   where resolved = false
     and id in (select resolves_undelivered_id from to_delivery_items
                 where dispatch_log_id = new.id and resolves_undelivered_id is not null);

  update status_errors set resolved = true
   where resolved = false
     and id in (select resolves_error_id from to_delivery_items
                 where dispatch_log_id = new.id and resolves_error_id is not null);

  -- recheck the RM50 bonus on the logs whose errors were just resolved
  update dispatch_logs d set reward_earned = (
      coalesce(d.to_delivery_total, 0) > 15000
      and not exists (select 1 from status_errors e where e.dispatch_log_id = d.id and e.resolved = false)
      and not exists (select 1 from status_errors e where e.dispatch_log_id = d.id and e.department in ('Operation', 'Logistics')))
   where d.id in (select e.dispatch_log_id from status_errors e
                   where e.id in (select resolves_error_id from to_delivery_items
                                   where dispatch_log_id = new.id and resolves_error_id is not null));
  return new;
end $$;

drop trigger if exists trg_resolve_redelivered on dispatch_logs;
create trigger trg_resolve_redelivered
  after update on dispatch_logs
  for each row
  when (old.completed = false and new.completed = true)
  execute function public.wheels_resolve_redelivered();

-- One-off cleanup for logs that are already complete
update undelivered_items u set resolved = true
 where u.resolved = false
   and exists (select 1 from to_delivery_items t join dispatch_logs d on d.id = t.dispatch_log_id
                where t.resolves_undelivered_id = u.id and d.completed = true);

update status_errors e set resolved = true
 where e.resolved = false
   and exists (select 1 from to_delivery_items t join dispatch_logs d on d.id = t.dispatch_log_id
                where t.resolves_error_id = e.id and d.completed = true);

update dispatch_logs d set reward_earned = (
    coalesce(d.to_delivery_total, 0) > 15000
    and not exists (select 1 from status_errors e where e.dispatch_log_id = d.id and e.resolved = false)
    and not exists (select 1 from status_errors e where e.dispatch_log_id = d.id and e.department in ('Operation', 'Logistics')))
 where d.id in (select e.dispatch_log_id from status_errors e
                 where e.id in (select t.resolves_error_id from to_delivery_items t join dispatch_logs x on x.id = t.dispatch_log_id
                                 where t.resolves_error_id is not null and x.completed = true));

commit;
