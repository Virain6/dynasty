create table public.groups (
  id uuid primary key default gen_random_uuid(),
  name text not null check (btrim(name) <> ''),
  created_at timestamptz not null default now()
);
create table public.memberships (
  user_id uuid references auth.users(id),
  group_id uuid references public.groups(id),
  role text not null default 'member' check (role in ('member','owner')),
  active boolean not null default false,
  created_at timestamptz not null default now(),
  primary key (user_id, group_id)
);
alter table public.groups enable row level security;
alter table public.memberships enable row level security;
revoke all on public.groups, public.memberships from public, anon, authenticated;
grant select on public.groups, public.memberships to authenticated;
create policy own_active on public.memberships for select to authenticated
  using (user_id = (select auth.uid()) and active);
create policy approved on public.groups for select to authenticated
  using (exists (select from public.memberships m where m.group_id = groups.id));

create schema dynatasy_private;
revoke all on schema dynatasy_private from public, anon, authenticated;
create table dynatasy_private.membership_log (
  actor text not null default session_user,
  changed_at timestamptz not null default now(),
  operation text not null, previous jsonb, replacement jsonb
);
create function dynatasy_private.record_change() returns trigger
language plpgsql set search_path = '' as $$
begin
  insert into dynatasy_private.membership_log(operation, previous, replacement)
    values (TG_OP, to_jsonb(old), to_jsonb(new));
  return null;
end $$;
create trigger membership_change after insert or update or delete on public.memberships
  for each row execute function dynatasy_private.record_change();
