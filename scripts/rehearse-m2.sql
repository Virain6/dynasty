-- Synthetic data only on an isolated restore or test cluster.
begin;
do $$ begin
 if current_setting('listen_addresses')<>'' then raise exception 'socket only'; end if;
end $$;
select set_config('request.jwt.claim.sub',(select user_id::text from public.memberships where active and role='owner' limit 1),true) is not null;
set local role authenticated;
do $$
declare g uuid; e uuid; p uuid[]; t jsonb; cmd jsonb; first_game uuid; second_game uuid;
begin
 select group_id into strict g from public.memberships;
 e:=public.save_run_change(g,gen_random_uuid(),'{"op":"event","version":0,"title":"Synthetic M2 drill","starts_at":"2030-01-01T10:00Z","status":"completed","target_team_size":4}');
 for i in 1..11 loop
   p[i]:=public.save_run_change(g,gen_random_uuid(),jsonb_build_object('op','player','version',0,'event_id',e,'display_name','Synthetic '||i,'roster_type','guest'));
 end loop;
 t:=jsonb_build_object('op','teams','version',0,'event_id',e,'teams',jsonb_build_array(p[1:4],p[5:8],p[9:11]));
 perform public.save_play_change(g,gen_random_uuid(),t);
 cmd:=jsonb_build_object('op','game','version',0,'event_id',e,'a',p[1:4],'b',p[9:11]||p[5],
  'winner_side','B','reviewed',1,'source_soft_revision',1,'source_team_a',1,'source_team_b',3);
 first_game:=public.save_play_change(g,gen_random_uuid(),cmd);
 if public.event_play_snapshot(e)->'teams'<>t->'teams' then raise exception 'defaults changed'; end if;
 second_game:=public.save_play_change(g,gen_random_uuid(),cmd||jsonb_build_object('b',p[9:11],'winner_side','A','score_a',11,'score_b',7));
 perform public.save_play_change(g,gen_random_uuid(),t||jsonb_build_object('version',1,'teams',jsonb_build_array(p[9:11],p[1:4],p[5:8])));
 if not exists(select from public.game_lineups where id=first_game and b=p[9:11]||p[5] and score_a is null)
 or not exists(select from public.game_lineups where id=second_game and b=p[9:11]) then raise exception 'history'; end if;
 perform public.save_play_change(g,gen_random_uuid(),cmd||jsonb_build_object('id',first_game,'version',1,'b',p[9:11]||p[6],'winner_side','A','score_a',11,'score_b',9));
 perform public.save_play_change(g,gen_random_uuid(),jsonb_build_object('op','archive','version',2,'event_id',e,'id',first_game,'archived',true));
end $$;
commit;
