begin;
do $$
declare f regprocedure:='public.stats_snapshot(timestamptz,timestamptz)'::regprocedure;
begin
 if current_setting('listen_addresses')<>'' or has_function_privilege('anon',f,'execute')
 or not has_function_privilege('authenticated',f,'execute')
 or not exists(select from pg_proc where oid=f and not prosecdef and provolatile='s' and proconfig @> array['search_path=""'])
 then raise exception 'statistics permissions'; end if;
end $$;
select set_config('request.jwt.claim.sub',(select user_id::text from public.memberships where active and role='owner' limit 1),true) is not null;
set local role authenticated;
do $$
declare snap jsonb:=public.stats_snapshot();
begin
 if snap is null or (snap->>'group_id')::uuid is distinct from (select group_id from public.memberships)
 or jsonb_array_length(snap->'games')<>(select count(*) from public.games where archived_at is null)
 or exists(select from jsonb_array_elements(snap->'games') x where not exists(
   select from public.game_lineups l where l.archived_at is null and l.id=(x->>'id')::uuid
   and x->'a'=to_jsonb(l.a) and x->'b'=to_jsonb(l.b)))
 then raise exception 'statistics mismatch'; end if;
 perform set_config('request.jwt.claim.sub',gen_random_uuid()::text,true);
 if public.stats_snapshot() is not null then raise exception 'unexpected statistics access'; end if;
end $$;
rollback;
