-- =====================================================================
-- WHEELS MIGRATION 23: Permit as its own step, trusted-supplier QC
-- Run ONCE in Supabase SQL Editor, AFTER migrations 20, 21 and 22. Safe to run again.
-- Nothing is deleted. Existing permit data stays exactly as it is.
-- =====================================================================
alter table public.container_shipments add column if not exists s12_done boolean not null default false;   -- the new Permit step
alter table public.container_shipments add column if not exists s3_no_photo boolean not null default false; -- QC: trusted supplier, no photo needed

-- Containers that already finished the old "ETA & permit" step: mark the new Permit step done too.
-- Only runs while no container has used the new Permit step yet, so running this file again changes nothing.
update public.container_shipments set s12_done = s4_done
  where not exists (select 1 from public.container_shipments where s12_done);
