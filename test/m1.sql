begin;
\i test/fixtures.sql
insert into public.events(group_id,id,title,starts_at,status,created_by) values
('10000000-0000-4000-8000-000000000002','20000000-0000-4000-8000-000000000002','Other',now(),'scheduled',gen_random_uuid());
set local role authenticated;
do $$
declare
 g uuid := '10000000-0000-4000-8000-000000000001';
 other_group uuid := '10000000-0000-4000-8000-000000000002';
 other_event uuid := '20000000-0000-4000-8000-000000000002';
 actor uuid := '00000000-0000-4000-8000-000000000003';
 rid uuid := gen_random_uuid();
 player uuid;
 event uuid;
 p jsonb := '{"op":"player","version":0,"display_name":"Test","roster_type":"guest"}';
 e jsonb := '{"op":"event","version":0,"title":"Test","target_team_size":4,"starts_at":"2026-03-08T10:00Z","status":"scheduled"}';
 a jsonb;
 t text;
begin
 foreach t in array array['players','events','event_attendance'] loop
  if has_table_privilege(t,'insert,update,delete,truncate') or has_table_privilege('anon',t,'select,insert,update,delete,truncate') then raise exception 'grants'; end if;
 end loop;
 for i in 1..2 loop
  perform set_config('request.jwt.claim.sub','00000000-0000-4000-8000-00000000000'||i,true);
  if public.run_snapshot() is not null then raise exception 'unauthorized'; end if;
  begin perform public.save_run_change(g,rid,p); raise exception 'unauthorized write';
  exception when insufficient_privilege then null; end;
 end loop;
 perform set_config('request.jwt.claim.sub',actor::text,true);
 if exists(select from public.events) then raise exception 'cross group'; end if;
 begin perform public.save_run_change(other_group,rid,p); raise exception 'wrong group';
 exception when insufficient_privilege then null; end;
 begin perform public.save_run_change(g,rid,p||jsonb_build_object('event_id',other_event)); raise exception 'bad fk';
 exception when foreign_key_violation then null; end;
 if exists(select from public.players) then raise exception 'partial guest'; end if;
 begin perform public.save_run_change(g,rid,p||'{"display_name":" "}'); raise exception 'empty';
 exception when check_violation then null; end;
 begin perform public.save_run_change(g,rid,e||'{"target_team_size":0}'); raise exception 'team size';
 exception when check_violation then null; end;
 begin perform public.save_run_change(g,rid,e||'{"ends_at":"2026-03-08T09:00Z"}'); raise exception 'end';
 exception when check_violation then null; end;
 event:=public.save_run_change(g,gen_random_uuid(),e);
 e:=e||jsonb_build_object('id',event,'version',1,'status','cancelled');
 perform public.save_run_change(g,gen_random_uuid(),e);
 begin perform public.save_run_change(g,gen_random_uuid(),e); raise exception 'stale event';
 exception when sqlstate 'PT409' then null; end;
 p:=p||jsonb_build_object('event_id',event);
 player:=public.save_run_change(g,rid,p);
 if public.save_run_change(g,rid,p)<>player or (select count(*) from public.players)<>1 then raise exception 'retry'; end if;
 begin perform public.save_run_change(g,rid,e); raise exception 'request reused';
 exception when sqlstate 'PT409' then null; end;
 if public.run_snapshot()#>>'{attendance,0,status}' is distinct from 'yes' then raise exception 'guest'; end if;
 perform set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000004',true);
 a:=jsonb_build_object('op','rsvp','id',player,'event_id',event,'status','pending','version',1);
 perform public.save_run_change(g,gen_random_uuid(),a);
 begin perform public.save_run_change(g,gen_random_uuid(),a); raise exception 'stale';
 exception when sqlstate 'PT409' then null; end;
 begin perform public.save_run_change(g,gen_random_uuid(),a||'{"version":0}'); raise exception 'stale insert';
 exception when sqlstate 'PT409' then null; end;
 p:=(p-'event_id')||jsonb_build_object('id',player,'display_name','Renamed','archived',true,'version',1);
 perform public.save_run_change(g,gen_random_uuid(),p);
 begin perform public.save_run_change(g,gen_random_uuid(),p); raise exception 'stale player';
 exception when sqlstate 'PT409' then null; end;
 begin perform public.save_run_change(g,gen_random_uuid(),a||'{"status":"yes","version":2}'); raise exception 'archived';
 exception when invalid_parameter_value then null; end;
 perform public.save_run_change(g,gen_random_uuid(),p||'{"version":2,"archived":false}');
 perform public.save_run_change(g,gen_random_uuid(),a||'{"version":2,"status":"yes"}');
 if not exists(select from public.players where id=player and display_name='Renamed' and archived_at is null) then raise exception 'restore'; end if;
end $$;
reset role;
do $$ begin
 if (select count(*) from dynatasy_private.changes)<>7 then raise exception 'audit'; end if;
end $$;
rollback;

-- Check the reverse lookup independently of the tiny permission fixtures.
begin;
insert into public.groups(name) select 'test' from generate_series(1,2000);
insert into auth.users(id) select id from public.groups where name='test';
insert into public.memberships(group_id,user_id) select id,id from public.groups where name='test';
analyze public.memberships;
explain select user_id from public.memberships where group_id='10000000-0000-4000-8000-000000000001';
rollback;
