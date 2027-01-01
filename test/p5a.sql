begin;
\i test/fixtures.sql
\i scripts/verify-p5a.sql
do $$
begin
 if exists(select from dynatasy_private.live_enabled) then raise exception 'unexpected opt-in'; end if;
end $$;
insert into dynatasy_private.live_enabled select id,true from public.groups;
create function pg_temp.interrupt_final() returns trigger language plpgsql as $$
begin
 if new.command->>'op' in ('finish','abandon') then raise exception 'test interrupt' using errcode='P5599'; end if;
 return new;
end $$;
-- Force failure AFTER the ordinary game write, before the journal commits.
create trigger interrupt_final before insert on dynatasy_private.live_actions
 for each row execute function pg_temp.interrupt_final();
set local role authenticated;
set local request.jwt.claim.sub='00000000-0000-4000-8000-000000000003';
do $$
declare
 g uuid; e uuid; a uuid; b uuid; d uuid:=gen_random_uuid();
 proof text:=replace(gen_random_uuid()::text||gen_random_uuid()::text,'-','');
 receipt jsonb; payload jsonb;
begin
 select group_id into strict g from public.memberships;
 begin
   perform public.live_register(g,d,proof);
   raise exception 'missing signed session';
 exception when insufficient_privilege then null; end;
 perform set_config('request.jwt.claims',jsonb_build_object('session_id',gen_random_uuid())::text,true);
 perform public.live_register(g,d,proof);
 e:=public.save_run_change(g,gen_random_uuid(),'{"op":"event","version":0,"title":"Test","status":"in_progress","starts_at":"2030-02-01T18:00Z","target_team_size":4}');
 a:=public.save_run_change(g,gen_random_uuid(),'{"op":"player","version":0,"display_name":"A","roster_type":"guest"}');
 b:=public.save_run_change(g,gen_random_uuid(),'{"op":"player","version":0,"display_name":"B","roster_type":"guest"}');
 receipt:=public.live_command(g,d,proof,gen_random_uuid(),jsonb_build_object('op','start','event',e,
   'epoch',0,'revision',0,'draw',0,'sequence',0,'a',array[a],'b',array[b]));
 payload:=jsonb_build_object('op','finish','event',e,'court',receipt->'court','epoch',1,'revision',1,'winner','B');
 begin
   perform public.live_command(g,d,proof,gen_random_uuid(),payload);
   raise exception 'unexpected success';
 exception when sqlstate 'P5599' then null; end;
 begin
   perform public.live_command(g,d,proof,gen_random_uuid(),
     (payload-'winner')||'{"op":"abandon","reason":"Simulated interruption"}');
   raise exception 'unexpected abandonment';
 exception when sqlstate 'P5599' then null; end;
 if exists(select from public.events where live_generation is not null)
   or public.live_snapshot(g,(receipt->>'court')::uuid)->>'status'<>'active'
   or exists(select from public.games) or exists(select from public.game_players)
   or (select game_sequence_counter from public.events where id=e)<>0
   or public.live_snapshot(g,(receipt->>'court')::uuid)->>'revision'<>'1'
 then raise exception 'partial live result'; end if;
end $$;
reset role;
\i scripts/verify-p5a.sql
rollback;
