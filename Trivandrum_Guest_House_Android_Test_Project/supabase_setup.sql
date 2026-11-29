-- Trivandrum Guest House Register: shared booking table
-- Run this entire script in Supabase SQL Editor for project ylsafzdlvsovelamrdkb.
create table if not exists public.guest_bookings (
  id text primary key,
  guest_name text not null,
  occupants integer not null check (occupants > 0),
  designation text not null,
  employee_number text not null default '',
  rooms text[] not null check (cardinality(rooms) > 0),
  checkin date not null,
  checkout date not null,
  status text not null default 'active',
  created_at timestamptz not null default now(),
  updated_at timestamptz,
  created_by uuid references auth.users(id),
  updated_by uuid references auth.users(id),
  constraint guest_bookings_dates_valid check (checkout > checkin)
);
alter table public.guest_bookings enable row level security;
grant select, insert, update, delete on public.guest_bookings to authenticated;
drop policy if exists "Authenticated members can read bookings" on public.guest_bookings;
create policy "Authenticated members can read bookings"
on public.guest_bookings for select to authenticated using (true);
drop policy if exists "Authenticated members can create bookings" on public.guest_bookings;
create policy "Authenticated members can create bookings"
on public.guest_bookings for insert to authenticated with check (auth.uid() = created_by);
drop policy if exists "Authenticated members can update bookings" on public.guest_bookings;
create policy "Authenticated members can update bookings"
on public.guest_bookings for update to authenticated using (true) with check (true);
drop policy if exists "Authenticated members can delete bookings" on public.guest_bookings;
create policy "Authenticated members can delete bookings"
on public.guest_bookings for delete to authenticated using (true);
do $$
begin
  alter publication supabase_realtime add table public.guest_bookings;
exception when duplicate_object then null;
end $$;
