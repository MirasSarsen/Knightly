-- Run after 001/003 (existing academy and progress tables). Service-role only.
begin;
create table if not exists public.knightly_profile_photos (
 student_id text primary key,
 jpeg text not null check (length(jpeg) between 4 and 120000),
 updated_at timestamptz not null default now()
);
alter table public.knightly_profile_photos enable row level security;
revoke all on public.knightly_profile_photos from public, anon, authenticated;
grant select, insert, update, delete on public.knightly_profile_photos to service_role;
create or replace function public.knightly_register_atomic(
 a_revision integer, p_revision integer, a_state jsonb, p_state jsonb,
 photo_id text, photo_jpeg text
) returns boolean language plpgsql security invoker set search_path = '' as $$
declare ar integer; pr integer;
begin
 select revision into ar from public.knightly_academy where id='main' for update;
 select revision into pr from public.knightly_progress where id='main' for update;
 if ar is distinct from a_revision or pr is distinct from p_revision then return false; end if;
 update public.knightly_academy set revision=revision+1,state=a_state where id='main';
 update public.knightly_progress set revision=revision+1,state=p_state where id='main';
 if photo_jpeg is not null then
  insert into public.knightly_profile_photos(student_id,jpeg) values(photo_id,photo_jpeg);
 end if;
 return true;
end;
$$;
revoke all on function public.knightly_register_atomic(integer,integer,jsonb,jsonb,text,text) from public, anon, authenticated;
grant execute on function public.knightly_register_atomic(integer,integer,jsonb,jsonb,text,text) to service_role;
-- Delete private photo when its directory profile is removed.
create or replace function public.knightly_cleanup_profile_photos() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
 if old.state->'students' is distinct from new.state->'students' then
  delete from public.knightly_profile_photos ph
   where not exists(select 1 from jsonb_array_elements(coalesce(new.state->'students','[]'::jsonb)) s where s->>'id'=ph.student_id);
 end if;
 return new;
end;
$$;
revoke all on function public.knightly_cleanup_profile_photos() from public, anon, authenticated;
grant execute on function public.knightly_cleanup_profile_photos() to service_role;
drop trigger if exists knightly_cleanup_photos on public.knightly_academy;
create trigger knightly_cleanup_photos after update of state on public.knightly_academy
 for each row execute function public.knightly_cleanup_profile_photos();
commit;
