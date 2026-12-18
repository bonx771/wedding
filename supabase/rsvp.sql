begin;

create table if not exists public.rsvps (
  id uuid primary key default gen_random_uuid(),
  guest_name text not null check (char_length(btrim(guest_name)) between 1 and 80),
  attendance text not null check (attendance in ('attending', 'declined')),
  created_at timestamptz not null default now()
);

alter table public.rsvps enable row level security;
revoke all on table public.rsvps from public, anon, authenticated;
grant insert (guest_name, attendance) on table public.rsvps to anon, authenticated;

drop policy if exists "Submit invitation RSVP" on public.rsvps;
create policy "Submit invitation RSVP" on public.rsvps
  for insert to anon, authenticated with check (true);

commit;
