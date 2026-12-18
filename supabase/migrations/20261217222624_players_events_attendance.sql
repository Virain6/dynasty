-- The existing user-leading PK supports own-membership lookups. This index
-- covers the reverse FK and group-scoped membership maintenance.
create index memberships_by_group on public.memberships(group_id);

create table public.players (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups,
  display_name text not null check (display_name ~ '[^[:space:]]' and display_name = btrim(display_name)),
  roster_type text not null check (roster_type in ('regular','guest')),
  archived_at timestamptz,
  version integer not null default 1 check (version > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid not null default auth.uid(),
  unique(group_id,id)
);
create index roster on public.players(group_id,lower(display_name)) where archived_at is null;

create table public.events (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups,
  title text not null check (title ~ '[^[:space:]]' and title = btrim(title)),
  starts_at timestamptz not null check(isfinite(starts_at)),
  ends_at timestamptz check(isfinite(ends_at) and ends_at > starts_at),
  timezone text not null default 'America/Toronto' check(timezone='America/Toronto'),
  location text,
  notes text,
  status text not null check(status in ('scheduled','in_progress','completed','cancelled')),
  target_team_size integer not null default 4 check(target_team_size > 0),
  version integer not null default 1 check (version > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid not null default auth.uid(),
  unique(group_id,id)
);
create index bookings on public.events(group_id,starts_at);

create table public.event_attendance (
  group_id uuid not null,
  event_id uuid not null,
  player_id uuid not null,
  status text not null check(status in ('yes','no','maybe','pending')),
  version integer not null default 1 check(version > 0),
  updated_at timestamptz not null default now(),
  updated_by uuid not null default auth.uid(),
  primary key(event_id,player_id),
  foreign key(group_id,event_id) references public.events(group_id,id),
  foreign key(group_id,player_id) references public.players(group_id,id)
);
create index attendance_by_player on public.event_attendance(player_id,event_id);

alter table public.players enable row level security;
alter table public.events enable row level security;
alter table public.event_attendance enable row level security;
revoke all on public.players,public.events,public.event_attendance from public,anon,authenticated;
grant select on public.players,public.events,public.event_attendance to authenticated;
-- memberships RLS filters to the caller's own active rows.
create policy read_players on public.players for select to authenticated
 using (group_id in (select group_id from public.memberships));
create policy read_events on public.events for select to authenticated
 using (group_id in (select group_id from public.memberships));
create policy read_attendance on public.event_attendance for select to authenticated
 using (group_id in (select group_id from public.memberships));

-- A single statement avoids torn reads and the Data API row limit.
create function public.run_snapshot() returns jsonb
language sql stable security invoker set search_path='' as $$
 select jsonb_build_object(
   'group_id',m.group_id,
   'players',coalesce((select jsonb_agg(to_jsonb(p)-'created_by') from public.players p where p.group_id=m.group_id),'[]'),
   'events',coalesce((select jsonb_agg(to_jsonb(e)-'created_by') from public.events e where e.group_id=m.group_id),'[]'),
   'attendance',coalesce((select jsonb_agg(to_jsonb(a)-'updated_by') from public.event_attendance a where a.group_id=m.group_id),'[]')
 )
 from public.memberships m where (select count(*) from public.memberships)=1
$$;
revoke all on function public.run_snapshot() from public,anon,authenticated;
grant execute on function public.run_snapshot() to authenticated;

-- One accepted request = one audit entry, including atomic create-and-confirm.
create table dynatasy_private.changes (
 group_id uuid not null references public.groups,
 request_id uuid not null,
 actor uuid not null,
 changed_at timestamptz not null default now(),
 command jsonb not null,
 entity_id uuid not null,
 primary key(group_id,request_id)
);
alter table dynatasy_private.changes enable row level security;
revoke all on dynatasy_private.changes from public,anon,authenticated;

-- Clients have no raw writes. Lock the active membership through commit,
-- scope every lookup explicitly, and derive actors and timestamps on server.
create function public.save_run_change(g uuid, request_id uuid, command jsonb)
returns uuid language plpgsql security definer set search_path='' as $$
declare
 actor_id uuid := auth.uid();
 previous dynatasy_private.changes%rowtype;
 op text := command->>'op';
 entity uuid;
 booking uuid;
 expected int;
 archived boolean;
 start_time timestamptz;
 end_time timestamptz;
 team_size int;
begin
 perform 1 from public.memberships m where m.group_id=g and m.user_id=actor_id and m.active for share;
 if not found then raise insufficient_privilege; end if;
 if request_id is null or jsonb_typeof(command) is distinct from 'object' then
   raise exception 'Invalid request' using errcode='22023';
 end if;
 perform pg_advisory_xact_lock(hashtextextended(request_id::text,0));
 select * into previous from dynatasy_private.changes c
 where c.group_id=g and c.request_id=save_run_change.request_id;
 if found then
   if previous.actor<>actor_id or previous.command<>command then
     raise exception 'Request already used' using errcode='PT409';
   end if;
   return previous.entity_id;
 end if;

 expected := (command->>'version')::int;
 entity := (command->>'id')::uuid;
 booking := (command->>'event_id')::uuid;
 if expected is null or expected < 0 or (op in ('player','event') and (expected=0)<>(entity is null)) then
   raise exception 'Invalid version' using errcode='22023';
 end if;
 if jsonb_typeof(command->'version') is distinct from 'number'
    or command ?| array['created_by','updated_by','actor','group_id','archived_at'] then
   raise exception 'Invalid fields' using errcode='22023';
 end if;
 if op='player' then
   if jsonb_typeof(command->'display_name') is distinct from 'string' then
     raise exception 'Invalid player name' using errcode='22023';
   end if;
   if expected=0 then
     insert into public.players(group_id,display_name,roster_type)
     values(g,btrim(command->>'display_name'),command->>'roster_type') returning id into entity;
     if booking is not null then
       insert into public.event_attendance(group_id,event_id,player_id,status)
       values(g,booking,entity,'yes');
     end if;
   else
     if booking is not null or jsonb_typeof(command->'archived') is distinct from 'boolean' then
       raise exception 'Invalid player edit' using errcode='22023';
     end if;
     update public.players set display_name=btrim(command->>'display_name'),
       roster_type=command->>'roster_type',version=version+1,updated_at=now(),
       archived_at=case when (command->>'archived')::boolean then coalesce(archived_at,now()) end
     where group_id=g and id=entity and version=expected;
     if not found then raise exception 'Player changed' using errcode='PT409'; end if;
   end if;
 elsif op='event' then
   if jsonb_typeof(command->'title') is distinct from 'string'
      or jsonb_typeof(command->'location') not in ('string','null')
      or jsonb_typeof(command->'notes') not in ('string','null')
      or jsonb_typeof(command->'target_team_size') is distinct from 'number'
      or (command->>'starts_at') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}(:[0-9]{2})?Z$'
      or (command->>'ends_at') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}(:[0-9]{2})?Z$' then
     raise exception 'Invalid booking fields' using errcode='22023';
   end if;
   start_time := (command->>'starts_at')::timestamptz;
   end_time := (command->>'ends_at')::timestamptz;
   team_size := (command->>'target_team_size')::int;
   if expected=0 then
     insert into public.events(group_id,title,starts_at,ends_at,target_team_size,location,notes,status)
     values(g,btrim(command->>'title'),start_time,end_time,team_size,command->>'location',command->>'notes',command->>'status')
     returning id into entity;
   else
     update public.events set title=btrim(command->>'title'),starts_at=start_time,ends_at=end_time,
       target_team_size=team_size,location=command->>'location',notes=command->>'notes',
       status=command->>'status',updated_at=now(),version=version+1
     where group_id=g and id=entity and version=expected;
     if not found then raise exception 'Event changed' using errcode='PT409'; end if;
   end if;
 elsif op='rsvp' then
   select archived_at is not null into archived from public.players where id=entity and group_id=g for share;
   if not found or (archived and command->>'status'='yes') then
     raise exception 'Player unavailable' using errcode='22023';
   end if;
   if expected=0 then
     insert into public.event_attendance(group_id,event_id,player_id,status)
     values(g,booking,entity,command->>'status') on conflict do nothing;
   else
     update public.event_attendance set status=command->>'status',updated_at=now(),
       updated_by=actor_id,version=version+1
     where group_id=g and event_id=booking and player_id=entity and version=expected;
   end if;
   if not found then raise exception 'Attendance changed' using errcode='PT409'; end if;
 else
   raise exception 'Unknown operation' using errcode='22023';
 end if;
 insert into dynatasy_private.changes(group_id,request_id,actor,command,entity_id)
 values(g,request_id,actor_id,command,entity);
 return entity;
end $$;
revoke all on function public.save_run_change(uuid,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.save_run_change(uuid,uuid,jsonb) to authenticated;
