begin;

create table if not exists public.wishes (
  id uuid primary key,
  name text not null check (char_length(name) <= 80 and name ~ '[^[:space:]]'),
  message text not null check (char_length(message) <= 500 and message ~ '[^[:space:]]'),
  created_at timestamptz not null default now()
);

create index if not exists wishes_created_at_id_idx on public.wishes (created_at desc, id desc);

alter table public.wishes enable row level security;
revoke all on table public.wishes from public, anon, authenticated;
grant select on table public.wishes to anon, authenticated;
grant insert (id, name, message) on table public.wishes to anon, authenticated;

drop policy if exists "Read public wishes" on public.wishes;
create policy "Read public wishes" on public.wishes
  for select to anon, authenticated using (true);

drop policy if exists "Send public wishes" on public.wishes;
create policy "Send public wishes" on public.wishes
  for insert to anon, authenticated with check (true);

commit;
