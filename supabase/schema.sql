-- Knightly V3: run as postgres in Supabase SQL Editor. Safe to run again.
begin;
create table if not exists public.knightly_academy (
 id text primary key check (id = 'main'),
 revision bigint not null default 0 check (revision >= 0),
 state jsonb not null check (jsonb_typeof(state) = 'object')
);
create table if not exists public.knightly_rooms (
 id text primary key check (id ~ '^[A-F0-9]{10}$'),
 revision bigint not null default 0 check (revision >= 0),
 state jsonb not null check (jsonb_typeof(state) = 'object')
);
alter table public.knightly_academy enable row level security;
alter table public.knightly_rooms enable row level security;
-- The public browser key must never read player credentials or applications.
revoke all on public.knightly_academy, public.knightly_rooms from public, anon, authenticated;
grant select, insert, update, delete on public.knightly_academy, public.knightly_rooms to service_role;
-- Public Realtime broadcast contains only a change notification, not room data.
-- SECURITY DEFINER is restricted to this trigger; no browser RPC access.
create or replace function public.knightly_room_notify() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
 if new.revision is distinct from old.revision and new.state->>'realtimeTopic' ~ '^knightly:[a-f0-9]{64}$' then
  begin
   perform realtime.send(jsonb_build_object('revision',new.revision),'room_changed',new.state->>'realtimeTopic',false);
  exception when others then
   -- Notification failure must not roll back a legal move; HTTP fallback handles it.
   raise warning 'Knightly realtime notification unavailable: %', sqlstate;
  end;
 end if;
 return new;
end;
$$;
revoke all on function public.knightly_room_notify() from public, anon, authenticated;
drop trigger if exists knightly_room_notify on public.knightly_rooms;
create trigger knightly_room_notify after update on public.knightly_rooms for each row execute function public.knightly_room_notify();
commit;
