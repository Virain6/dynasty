begin;
select set_config('request.jwt.claim.sub',(select user_id::text from public.memberships where active and role='owner' limit 1),true) is not null;
do $$
declare x public.game_lineups; cmd jsonb; next_game uuid;
begin
 select l.* into strict x from public.game_lineups l join public.events e on e.id=l.event_id where e.title='Synthetic M2 drill' and l.sequence=1;
 select command into strict cmd from dynatasy_private.changes where request_id=x.submission_id and group_id=x.group_id;
 if x.archived_at is null or x.version<>3 or x.score_b<>9 or cardinality(x.b)<>4 or not exists(
  select from dynatasy_private.changes where entity_id=x.id and before_state->'b'=cmd->'b'
   and after_state->'b'=to_jsonb(x.b) and before_state->'b'<>after_state->'b' and before_state->>'winner_side'='B')
 then raise exception 'correction history'; end if;
 set local role authenticated;
 if public.save_play_change(x.group_id,x.submission_id,cmd)<>x.id then raise exception 'retry'; end if;
 perform public.save_play_change(x.group_id,gen_random_uuid(),jsonb_build_object('op','archive','version',3,'id',x.id,'event_id',x.event_id,'archived',false));
 if not exists(select from public.game_lineups where id=x.id and b=x.b and sequence=1 and archived_at is null) then raise exception 'restore'; end if;
 next_game:=public.save_play_change(x.group_id,gen_random_uuid(),cmd||'{"reviewed":2}');
 if not exists(select from public.games where id=next_game and sequence=3) then raise exception 'sequence'; end if;
 perform set_config('request.jwt.claim.sub',gen_random_uuid()::text,true);
 if public.event_play_snapshot(x.event_id) is not null then raise exception 'leak'; end if;
 begin
   perform public.save_play_change(x.group_id,x.submission_id,cmd);
   raise exception 'replay after revocation';
 exception when insufficient_privilege then null; end;
end $$;
rollback;
