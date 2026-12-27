begin;
\i test/fixtures.sql
set local request.jwt.claim.sub='00000000-0000-4000-8000-000000000003';
set local role anon;
do $$ begin
 begin perform public.stats_snapshot(); raise exception 'anonymous access';
 exception when insufficient_privilege then null; end;
end $$;
reset role;
insert into public.events(group_id,title,starts_at,status)
 values ('10000000-0000-4000-8000-000000000001','Archive only','2030-02-01 04:59:59Z','scheduled'),
 ('10000000-0000-4000-8000-000000000002','Foreign','2030-02-01 05:00Z','completed');
insert into public.players(group_id,display_name,roster_type)
 select '10000000-0000-4000-8000-000000000001','Fixture '||i,'regular' from generate_series(1,8) i;
set local role authenticated;
do $$
declare g uuid; e uuid; p uuid[]; id uuid; cmd jsonb; snap jsonb;
begin
 select x.id,x.group_id into strict e,g from public.events x;
 select array_agg(x.id order by display_name) into p from public.players x;
 for i in 1..3 loop
   cmd:=jsonb_build_object('op','game','version',0,'reviewed',0,'event_id',e,'a',p[1:4],'b',p[5:8],'only',p,'winner_side','B');
   id:=public.save_play_change(g,gen_random_uuid(),cmd);
   perform public.save_play_change(g,gen_random_uuid(),jsonb_build_object('op','archive','id',id,'event_id',e,'version',1,'archived',true));
 end loop;
 snap:=public.stats_snapshot();
 if snap->'games'<>'[]' or jsonb_array_length(snap->'events')<>1 or (select count(*) from public.game_players)<>24 then raise exception 'archive exclusion'; end if;
 perform public.save_play_change(g,gen_random_uuid(),jsonb_build_object('op','archive','id',id,'event_id',e,'version',2,'archived',false));
 if jsonb_array_length(public.stats_snapshot()->'games')<>1 then raise exception 'restore'; end if;
 perform public.save_play_change(g,gen_random_uuid(),cmd||jsonb_build_object('id',id,'version',3,'winner_side','A','a',p[1:3]));
 snap:=public.stats_snapshot(null,'2030-02-01 05:00Z');
 if snap#>>'{games,0,winner_side}'<>'A' or jsonb_array_length(snap#>'{games,0,a}')<>3
  or snap#>'{games,0}' ?| array['submission_id','created_by','updated_by']
  or public.stats_snapshot('2030-02-01 05:00Z',null)->'games'<>'[]'
  or public.stats_snapshot(null,'2030-02-01 04:59:59Z')->'games'<>'[]'
 then raise exception 'projection'; end if;
 begin perform public.stats_snapshot('infinity',null); raise exception 'infinite bound';
 exception when invalid_parameter_value then null; end;
end $$;
reset role;
-- Bulk fixture exercises the result envelope above the usual REST row limit.
insert into public.games(event_id,group_id,sequence,submission_id,winner_side,lineup_kind)
 select e.id,e.group_id,i,gen_random_uuid(),'A','Custom' from public.events e cross join generate_series(4,1102) i where title='Archive only';
insert into public.game_players(group_id,game_id,player_id,side,position)
 select g.group_id,g.id,p.id,case when p.n<5 then 'A' else 'B' end,(p.n-1)%4+1
 from public.games g cross join (select id,row_number() over(order by display_name) n from public.players) p where g.sequence>3;
analyze public.games;
analyze public.game_players;
set local role authenticated;
explain (analyze,buffers, costs off)
select g.id,g.a,g.b from public.game_lineups g join public.events e
 on e.id=g.event_id and e.group_id=g.group_id where g.archived_at is null;
do $$
declare start_time timestamptz:=clock_timestamp(); snap jsonb:=public.stats_snapshot();
begin
 if jsonb_array_length(snap->'games')<>1100 then raise exception 'incomplete history'; end if;
 raise notice '1100 games, query %, JSON bytes %',clock_timestamp()-start_time,octet_length(snap::text);
end $$;
reset role;
insert into public.memberships(group_id,user_id,role,active) values('10000000-0000-4000-8000-000000000002',auth.uid(),'member',true);
set local role authenticated;
do $$ begin if public.stats_snapshot() is not null then raise exception 'ambiguous group';end if;end $$;
rollback;
