-- Only on the isolated restore, after the Foundation checks.
begin;
do $$
declare t text; f regprocedure;
begin
 if current_setting('listen_addresses') <> '' then raise exception 'socket only'; end if;
 foreach t in array array['public.players','public.events','public.event_attendance'] loop
   if not (select relrowsecurity from pg_class where oid=t::regclass)
      or has_table_privilege('anon',t,'select,insert,update,delete,truncate')
      or not has_table_privilege('authenticated',t,'select')
      or has_table_privilege('authenticated',t,'insert,update,delete,truncate')
   then raise exception 'unexpected table privileges'; end if;
 end loop;
 if has_table_privilege('authenticated','dynatasy_private.changes','select,insert,update,delete')
 or not (select relrowsecurity from pg_class where oid='dynatasy_private.changes'::regclass)
 then raise exception 'audit exposure'; end if;
 foreach f in array array['public.run_snapshot()'::regprocedure,'public.save_run_change(uuid,uuid,jsonb)'::regprocedure] loop
   if has_function_privilege('anon',f,'execute') or not has_function_privilege('authenticated',f,'execute')
   or not exists(select from pg_proc where oid=f and proconfig @> array['search_path=""']
                 and prosecdef=(proname='save_run_change'))
   then raise exception 'unexpected RPC security'; end if;
 end loop;
 if exists(select from public.event_attendance a
   left join public.players p on (p.group_id,p.id)=(a.group_id,a.player_id)
   left join public.events e on (e.group_id,e.id)=(a.group_id,a.event_id)
   where p.id is null or e.id is null)
 or exists(select from dynatasy_private.changes c left join public.groups g on c.group_id=g.id
   where g.id is null or c.actor is null)
 then raise exception 'broken link'; end if;
end $$;
select set_config('request.jwt.claim.sub',(select user_id::text from public.memberships where active and role='owner' limit 1),true) is not null;
set local role authenticated;
do $$
declare g uuid; e uuid; p uuid; r uuid:=gen_random_uuid(); cmd jsonb;
begin
 -- Identical membership projection to the deployed Foundation frontend.
 select group_id into strict g from public.memberships where user_id=auth.uid();
 if public.run_snapshot()->>'group_id' is distinct from g::text then raise exception 'snapshot'; end if;
 e:=public.save_run_change(g,gen_random_uuid(),'{"op":"event","version":0,"title":"Restore check","starts_at":"2030-01-01T10:00Z","status":"scheduled","target_team_size":4}');
 cmd:=jsonb_build_object('op','player','version',0,'event_id',e,'display_name','Restore check','roster_type','guest');
 p:=public.save_run_change(g,r,cmd);
 if public.save_run_change(g,r,cmd)<>p or not exists(select from public.event_attendance where event_id=e and player_id=p and status='yes')
 then raise exception 'guest retry'; end if;
 perform set_config('request.jwt.claim.sub',gen_random_uuid()::text,true);
 if public.run_snapshot() is not null or exists(select from public.players) or exists(select from public.events) or exists(select from public.event_attendance)
 then raise exception 'unapproved read'; end if;
 begin perform public.save_run_change(g,r,cmd); raise exception 'unapproved retry';
 exception when insufficient_privilege then null; end;
end $$;
rollback;
