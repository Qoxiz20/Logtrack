-- =====================================================================
-- WHEELS MIGRATION 20: Container Tracker
-- Run ONCE in Supabase: SQL Editor > New query > paste all > Run.
-- Safe to run again (it skips anything that already exists).
--
-- What it adds:
--   * container_suppliers  - the saved supplier names (pick-from-list)
--   * container_shipments  - one row per shipment, with the 11 steps as columns
--   * container_files      - the PDFs / photos / zips attached to a shipment
--   * a private file storage bucket called "containers"
--   * wheels_container_summary() - 3 counts only, so people WITHOUT the container
--     power can still see the numbers on the Home page (but cannot open anything)
--
-- Who can read / change containers: only people with the Wheels power
-- "wheels_containers" (the admin always has every power). This power is
-- switched on in LHG Journey (that part comes in the Journey package).
-- It uses Journey's existing has_power() function and does NOT change it.
-- =====================================================================

-- ---------- suppliers ----------
create table if not exists public.container_suppliers (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  created_at timestamptz not null default now()
);
create unique index if not exists container_suppliers_name_uq on public.container_suppliers (lower(name));

-- ---------- shipments ----------
create table if not exists public.container_shipments (
  id uuid primary key default gen_random_uuid(),

  -- invoice details (all optional: you can save with only a PDF)
  supplier_name  text,
  invoice_number text,
  invoice_date   date,
  invoice_items  text,
  notes          text,

  -- step 1: initial deposit
  s1_done     boolean not null default false,
  s1_amount   numeric,
  s1_currency text not null default 'USD' check (s1_currency in ('USD','MYR')),
  s1_date     date,

  -- step 2: B/L number
  s2_done        boolean not null default false,
  bl_number      text,
  shipping_line  text,
  eta_checked_on date,            -- last day you looked the ETA up on the shipping line site

  -- step 3: QC
  s3_done         boolean not null default false,
  container_no    text,
  seal_no         text,
  s3_container_ok boolean not null default false,
  s3_seal_ok      boolean not null default false,

  -- step 4: ETA and permit
  s4_done           boolean not null default false,
  eta               date,
  free_days_port    integer check (free_days_port is null or free_days_port >= 0),
  free_days_outside integer check (free_days_outside is null or free_days_outside >= 0),
  permit_needed     boolean not null default false,

  -- step 5: final payment
  s5_done     boolean not null default false,
  s5_amount   numeric,
  s5_currency text not null default 'USD' check (s5_currency in ('USD','MYR')),
  s5_date     date,

  -- step 6: receive documents
  s6_done boolean not null default false,
  s6_type text check (s6_type is null or s6_type in ('physical','surrendered')),
  s6_date date,

  -- step 7: documents to Freight Forwarder + port charges
  s7_done           boolean not null default false,
  s7_docs_date      date,
  s7_port_amount    numeric,
  s7_port_currency  text not null default 'MYR' check (s7_port_currency in ('USD','MYR')),
  s7_port_paid_date date,

  -- step 8: customs tax
  s8_done boolean not null default false,
  s8_date date,

  -- step 9: inbound + labour fee (labour fee is in MYR)
  s9_done         boolean not null default false,
  s9_inbound_date date,
  s9_labour_fee   numeric,

  -- step 10: file
  s10_done     boolean not null default false,
  s10_physical boolean not null default false,
  s10_drive    boolean not null default false,

  -- step 11: payment to Freight Forwarder
  s11_done     boolean not null default false,
  s11_amount   numeric,
  s11_currency text not null default 'MYR' check (s11_currency in ('USD','MYR')),
  s11_date     date,

  created_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create or replace function public.container_touch_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

drop trigger if exists trg_container_touch on public.container_shipments;
create trigger trg_container_touch before update on public.container_shipments
  for each row execute function public.container_touch_updated_at();

-- ---------- files ----------
create table if not exists public.container_files (
  id uuid primary key default gen_random_uuid(),
  shipment_id uuid not null references public.container_shipments(id) on delete cascade,
  path text not null,          -- where the file sits in the "containers" storage bucket
  name text not null,
  size_bytes bigint,
  mime text,
  uploaded_by uuid default auth.uid(),
  created_at timestamptz not null default now()
);
create index if not exists container_files_shipment_idx on public.container_files (shipment_id);

-- ---------- who may use it: the "wheels_containers" power ----------
alter table public.container_suppliers enable row level security;
alter table public.container_shipments enable row level security;
alter table public.container_files     enable row level security;

drop policy if exists container_suppliers_power on public.container_suppliers;
create policy container_suppliers_power on public.container_suppliers
  for all to authenticated
  using (public.has_power('wheels_containers')) with check (public.has_power('wheels_containers'));

drop policy if exists container_shipments_power on public.container_shipments;
create policy container_shipments_power on public.container_shipments
  for all to authenticated
  using (public.has_power('wheels_containers')) with check (public.has_power('wheels_containers'));

drop policy if exists container_files_power on public.container_files;
create policy container_files_power on public.container_files
  for all to authenticated
  using (public.has_power('wheels_containers')) with check (public.has_power('wheels_containers'));

-- ---------- private file storage ----------
insert into storage.buckets (id, name, public, file_size_limit)
values ('containers', 'containers', false, 26214400)     -- 25 MB per file
on conflict (id) do update set file_size_limit = excluded.file_size_limit, public = false;

drop policy if exists containers_bucket_power on storage.objects;
create policy containers_bucket_power on storage.objects
  for all to authenticated
  using (bucket_id = 'containers' and public.has_power('wheels_containers'))
  with check (bucket_id = 'containers' and public.has_power('wheels_containers'));

-- ---------- Home page numbers for people WITHOUT the power ----------
-- Counts only (no names, no numbers). Same three rules as the app:
--   needs attention = final payment (step 5) not done and ETA within 14 days
--                   OR free days at port running out (3 days or less, counted from the ETA)
--                   OR B/L known and ETA not checked for 14 days (until documents are received)
create or replace function public.wheels_container_summary() returns json
language plpgsql security definer set search_path = public stable as $$
declare
  today date := (now() at time zone 'Asia/Kuching')::date;
  r_open int;
  r_arr  int;
  r_need int;
begin
  if auth.uid() is null then
    raise exception 'Not logged in';
  end if;
  select count(*) into r_open from public.container_shipments where not s11_done;
  select count(*) into r_arr from public.container_shipments
    where not s11_done and not s9_done and eta is not null and eta between today and today + 14;
  select count(*) into r_need from public.container_shipments
    where not s11_done and (
      (not s5_done and eta is not null and eta - today <= 14)
      or (eta is not null and free_days_port is not null and not s9_done and (eta - today) + free_days_port <= 3)
      or (coalesce(bl_number, '') <> '' and not s6_done
          and today - coalesce(eta_checked_on, (created_at at time zone 'Asia/Kuching')::date) >= 14)
    );
  return json_build_object('open', r_open, 'arriving', r_arr, 'needs', r_need);
end $$;

revoke all on function public.wheels_container_summary() from public;
grant execute on function public.wheels_container_summary() to authenticated;
