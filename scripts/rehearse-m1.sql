-- Ephemeral local cluster only. Populate the three tables through the RPC.
begin;
do $$ begin
 if current_setting('listen_addresses') <> '' then raise exception 'socket only'; end if;
end $$;
insert into supabase_migrations.schema_migrations(version,name)
values ('20261217222624','players_events_attendance');
select set_config('request.jwt.claim.sub',(select user_id::text from public.memberships where active and role='owner' limit 1),true) is not null;
set local role authenticated;
do $$
declare g uuid; e uuid; p uuid;
begin
 select group_id into strict g from public.memberships where user_id=auth.uid();
 e:=public.save_run_change(g,gen_random_uuid(),'{"op":"event","version":0,"title":"Synthetic booking","starts_at":"2030-01-01T10:00Z","status":"scheduled","target_team_size":4}');
 p:=public.save_run_change(g,gen_random_uuid(),jsonb_build_object('op','player','version',0,'event_id',e,'display_name','Synthetic guest','roster_type','guest'));
 perform public.save_run_change(g,gen_random_uuid(),jsonb_build_object('op','rsvp','version',1,'event_id',e,'id',p,'status','maybe'));
end $$;
reset role;
do $$ begin
 if (select count(*) from dynatasy_private.changes)<>3 or not exists(select from public.event_attendance where version=2 and status='maybe')
 then raise exception 'fixture audit'; end if;
end $$;
commit;
