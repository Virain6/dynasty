-- P4 booking and roster only. Keep the optimistic version after roster removal.
alter table public.event_attendance add column removed_at timestamptz,
  add constraint removed_response check (removed_at is null or status='pending');
alter table public.events add column cancellation_note text,
  add constraint note_only_when_cancelled check(cancellation_note is null or status='cancelled');

create or replace function public.save_run_change(g uuid, request_id uuid, command jsonb)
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
 original public.events%rowtype;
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
       values(g,booking,entity,coalesce(command->>'response','yes'));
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
     select * into original from public.events where group_id=g and id=entity for no key update;
     if not found or original.version<>expected then raise sqlstate 'PT409'; end if;
     if original.status='in_progress' and
       (command->>'status' not in ('in_progress','completed') or start_time is distinct from original.starts_at
        or end_time is distinct from original.ends_at or team_size is distinct from original.target_team_size)
     then raise invalid_parameter_value; end if;
     if command->>'status'='cancelled' then
       if original.status<>'scheduled' or exists(select from public.games where group_id=g and event_id=entity)
          or (command ? 'cancellation_note' and jsonb_typeof(command->'cancellation_note') not in ('string','null'))
       then raise invalid_parameter_value; end if;
     elsif original.status='cancelled' and
       (command->>'status'<>'scheduled' or original.starts_at<=now() or start_time<>original.starts_at)
     then raise invalid_parameter_value;
     end if;
     update public.events set cancellation_note=case when command->>'status'='cancelled'
       then nullif(btrim(command->>'cancellation_note'),'') end, title=btrim(command->>'title'),starts_at=start_time,ends_at=end_time,
       target_team_size=team_size,location=command->>'location',notes=command->>'notes',
       status=command->>'status',updated_at=now(),version=version+1
     where group_id=g and id=entity and version=expected;
     if not found then raise exception 'Event changed' using errcode='PT409'; end if;
   end if;
 elsif op='remove' then
   perform 1 from public.events where id=booking and group_id=g for no key update;
   if not found then raise invalid_parameter_value; end if;
   update public.event_attendance set status='pending', removed_at=now(),
     updated_at=now(),updated_by=actor_id,version=version+1
   where group_id=g and event_id=booking and player_id=entity and version=expected and removed_at is null;
   if not found then raise sqlstate 'PT409'; end if;
 elsif op='rsvp' then
   select archived_at is not null into archived from public.players where id=entity and group_id=g for share;
   if not found or (archived and command->>'status'='yes') then
     raise exception 'Player unavailable' using errcode='22023';
   end if;
   if expected=0 then
     insert into public.event_attendance(group_id,event_id,player_id,status)
     values(g,booking,entity,command->>'status') on conflict do nothing;
   else
     update public.event_attendance set removed_at=null,status=command->>'status',updated_at=now(),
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
