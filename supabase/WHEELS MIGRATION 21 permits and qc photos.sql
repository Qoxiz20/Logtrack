-- =====================================================================
-- WHEELS MIGRATION 21: permits (many per shipment) + tag files by step
-- Run ONCE in Supabase SQL Editor, AFTER migration 20. Safe to run again.
-- =====================================================================
create table if not exists public.container_permits (
  id uuid primary key default gen_random_uuid(),
  shipment_id uuid not null references public.container_shipments(id) on delete cascade,
  agency text,
  permit_no text,
  expiry_date date,
  created_at timestamptz not null default now()
);
create index if not exists container_permits_shipment_idx on public.container_permits (shipment_id);

alter table public.container_permits enable row level security;
drop policy if exists container_permits_power on public.container_permits;
create policy container_permits_power on public.container_permits
  for all to authenticated
  using (public.has_power('wheels_containers')) with check (public.has_power('wheels_containers'));

-- Which step a file belongs to (3 = supplier's QC photos). Empty = general file.
alter table public.container_files add column if not exists step integer;
