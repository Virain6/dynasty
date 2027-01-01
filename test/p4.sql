-- Exercise the upgrade after running legacy contracts on their own schema.
begin;
\i test/fixtures.sql
set local role authenticated;
set local request.jwt.claim.sub='00000000-0000-4000-8000-000000000003';
do $$
declare g uuid; e uuid; p uuid; r uuid:=gen_random_uuid(); cmd jsonb; a jsonb;
begin
 select group_id into strict g from public.memberships;
 cmd:='{"op":"event","version":0,"title":"Roster","starts_at":"2099-01-01T10:00Z","status":"scheduled","target_team_size":4}';
 e:=public.save_run_change(g,gen_random_uuid(),cmd);
 p:=public.save_run_change(g,gen_random_uuid(),jsonb_build_object('op','player','event_id',e,'version',0,'display_name','Test','roster_type','guest','response','maybe'));
 if not exists(select from public.event_attendance where player_id=p and status='maybe') then raise exception 'guest response';end if;
 perform public.save_run_change(g,gen_random_uuid(),jsonb_build_object('op','player','id',p,'version',1,'display_name','Test','roster_type','regular','archived',false));
 if not exists(select from public.players x join public.event_attendance y on x.id=y.player_id
   where x.id=p and x.roster_type='regular' and y.event_id=e and y.status='maybe') then raise exception 'promotion';end if;
 a:=jsonb_build_object('op','remove','event_id',e,'id',p,'version',1);
 perform public.save_run_change(g,r,a);
 perform public.save_run_change(g,r,a);
 if not exists(select from public.event_attendance where player_id=p and removed_at is not null and version=2 and status='pending') then raise exception 'removal';end if;
 begin perform public.save_run_change(g,gen_random_uuid(),a);raise exception 'stale';exception when sqlstate 'PT409' then null;end;
 perform public.save_run_change(g,gen_random_uuid(),a||'{"op":"rsvp","status":"pending","version":2}');
 if not exists(select from public.event_attendance where player_id=p and removed_at is null and version=3) then raise exception 'rejoin';end if;
 cmd:=cmd||jsonb_build_object('id',e,'notes','retained','version',1);
 perform public.save_run_change(g,gen_random_uuid(),cmd||'{"status":"cancelled","cancellation_note":"Weather"}');
 if not exists(select from public.events where id=e and cancellation_note='Weather' and notes='retained') then raise exception 'cancel';end if;
 perform public.save_run_change(g,gen_random_uuid(),cmd||'{"version":2}');
 perform public.save_run_change(g,gen_random_uuid(),cmd||'{"version":3,"status":"in_progress"}');
 begin perform public.save_run_change(g,gen_random_uuid(),cmd||'{"version":4,"status":"cancelled"}');raise exception 'active cancellation';exception when invalid_parameter_value then null;end;
 begin perform public.save_run_change(g,gen_random_uuid(),cmd||'{"version":4,"status":"in_progress","target_team_size":5}');raise exception 'active format';exception when invalid_parameter_value then null;end;
end $$;
rollback;
