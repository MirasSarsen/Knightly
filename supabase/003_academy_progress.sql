-- Private academy learning records; accessed only through the Next.js server.
create table if not exists public.knightly_progress (
  id text primary key,
  revision integer not null default 0 check (revision >= 0),
  state jsonb not null check (jsonb_typeof(state) = 'object')
);
alter table public.knightly_progress enable row level security;
revoke all on public.knightly_progress from anon, authenticated;
grant select, insert, update, delete on public.knightly_progress to service_role;
