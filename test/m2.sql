begin;
\i test/fixtures.sql
insert into public.players(group_id,display_name,roster_type,created_by) values
 ('10000000-0000-4000-8000-000000000002','Foreign','guest','00000000-0000-4000-8000-000000000001') returning id as foreign_id \gset
select set_config('fixture.foreign', :'foreign_id',true) is not null;
create function pg_temp.reject_participant() returns trigger language plpgsql as $$
begin
 if current_setting('fixture.fail',true)='yes' and new.side='B' then raise exception 'participant fault' using errcode='PT500'; end if;
 return new;
end $$;
create trigger fault before insert on game_players for each row execute function pg_temp.reject_participant();
set local role authenticated;
set local request.jwt.claim.sub='00000000-0000-4000-8000-000000000003';
do $$
declare g uuid; e uuid; a uuid; b uuid; c uuid; cmd jsonb; invalid jsonb; gid uuid; key_id uuid:=gen_random_uuid();
begin
 select group_id into strict g from memberships;
 e:=save_run_change(g,gen_random_uuid(),'{"op":"event","version":0,"title":"Test","starts_at":"2030-01-01T10:00Z","status":"scheduled","target_team_size":4}');
 cmd:=jsonb_build_object('op','player','version',0,'event_id',e,'display_name','Test','roster_type','guest');
 a:=save_run_change(g,gen_random_uuid(),cmd);
 b:=save_run_change(g,gen_random_uuid(),cmd);
 c:=save_run_change(g,gen_random_uuid(),cmd-'event_id');
 cmd:=jsonb_build_object('op','game','event_id',e,'version',0,'reviewed',0,'winner_side','A','a',array[a],'b',array[b]);
 foreach invalid in array array['{"a":[]}'::jsonb,'{"winner_side":null}','{"winner_side":"C"}','{"score_a":1}',
  '{"score_b":2}','{"score_a":1,"score_b":1}','{"score_a":0,"score_b":1}','{"score_a":1.5,"score_b":0}',
  '{"score_a":1,"score_b":-1}',jsonb_build_object('b',array[a]),jsonb_build_object('b',array[b,b]),
  jsonb_build_object('b',array[c]),jsonb_build_object('b',array[current_setting('fixture.foreign')],'only',array[current_setting('fixture.foreign')]),
  jsonb_build_object('op','teams','teams',jsonb_build_array(array[a],array[c])),
  jsonb_build_object('op','teams','teams',jsonb_build_array(array[a],array[a]))] loop
   begin
    perform save_play_change(g,gen_random_uuid(),cmd||invalid);
    raise exception 'invalid accepted %',invalid;
   exception when data_exception or integrity_constraint_violation or sqlstate 'PT409' then null; end;
 end loop;
 perform set_config('fixture.fail','yes',true);
 begin
  perform save_play_change(g,key_id,cmd);
  raise exception 'fault ignored';
 exception when sqlstate 'PT500' then null; end;
 if exists(select from games) or exists(select from game_players) or exists(select from events where game_sequence_counter<>0) then raise exception 'partial game'; end if;
 perform set_config('fixture.fail','no',true);
 gid:=save_play_change(g,key_id,cmd||jsonb_build_object('b',array[b,c],'only',array[c]));
 if exists(select from event_attendance where player_id=c) or not exists(select from game_players where player_id=c and side='B')
 then raise exception 'game only'; end if;
 perform save_run_change(g,gen_random_uuid(),jsonb_build_object('op','player','version',1,'id',a,'display_name','Renamed','roster_type','guest','archived',true));
 perform save_run_change(g,gen_random_uuid(),jsonb_build_object('op','event','id',e,'version',1,'title','Cancelled','starts_at','2030-01-01T10:00Z','status','cancelled','target_team_size',4));
 begin
  perform save_play_change(g,gen_random_uuid(),cmd);
  raise exception 'cancelled game';
 exception when invalid_parameter_value then null; end;
 cmd:=cmd||jsonb_build_object('id',gid,'version',1,'score_a',11,'score_b',0);
 perform save_play_change(g,gen_random_uuid(),cmd);
 if not exists(select from game_players gp join players p on p.id=gp.player_id where p.display_name='Renamed' and p.archived_at is not null)
 then raise exception 'history lost'; end if;
 perform save_play_change(g,gen_random_uuid(),cmd||'{"op":"archive","version":2,"archived":true}');
 begin
  perform save_play_change(g,gen_random_uuid(),cmd||'{"version":3}');
  raise exception 'archived edit';
 exception when invalid_parameter_value then null; end;
 perform save_play_change(g,gen_random_uuid(),cmd||'{"op":"archive","version":3,"archived":false}');
end $$;
reset role;
do $$ begin
 if (select count(*) from dynatasy_private.changes where after_state is not null)<>4 then raise exception 'audit'; end if;
end $$;
explain select * from game_players where group_id='10000000-0000-4000-8000-000000000001' and game_id='00000000-0000-4000-8000-000000000001';
rollback;
