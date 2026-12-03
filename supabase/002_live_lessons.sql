-- Apply after the V3 schema. Safe to rerun.
begin;
create table if not exists public.knightly_lessons (
 id text primary key check (id ~ '^[0-9]{6}$'),
 revision bigint not null default 0 check (revision >= 0),
 state jsonb not null check (jsonb_typeof(state) = 'object'),
 created_at timestamptz not null default now()
);
alter table public.knightly_lessons enable row level security;
revoke all on public.knightly_lessons from public, anon, authenticated;
grant select, insert, update, delete on public.knightly_lessons to service_role;
commit;
