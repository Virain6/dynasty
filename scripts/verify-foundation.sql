-- Local scratch database only. All simulated changes roll back.
begin;
do $$
begin
 if current_setting('listen_addresses') <> '' then raise exception 'socket only'; end if;
 if not exists(select from public.memberships where active and role='owner')
 or exists(select from public.memberships m left join public.groups g on g.id=m.group_id
   left join auth.users u on u.id=m.user_id where g.id is null or u.id is null)
 or exists(select from auth.identities i left join auth.users u on i.user_id=u.id where u.id is null)
 or exists(select from public.groups g where not exists(select from public.memberships m where m.group_id=g.id and active and role='owner'))
 then raise exception 'invalid relationships'; end if;
 if exists(select from pg_class where oid in ('public.groups'::regclass,'public.memberships'::regclass) and not relrowsecurity)
 then raise exception 'RLS disabled'; end if;
 if has_schema_privilege('authenticated','dynatasy_private','usage') or has_schema_privilege('anon','dynatasy_private','usage')
 then raise exception 'audit exposed'; end if;
end $$;
select set_config('request.jwt.claim.sub',(select user_id::text from public.memberships where role='owner' and active limit 1),true) is not null;
set local role anon;
do $$
begin
 if has_table_privilege('public.groups','select,insert,update,delete,truncate')
 or has_table_privilege('public.memberships','select,insert,update,delete,truncate')
 then raise exception 'anonymous grants'; end if;
 begin perform from public.groups; raise exception 'anonymous read';
 exception when insufficient_privilege then null; end;
end $$;
set local role authenticated;
do $$
begin
 if has_table_privilege('public.groups','insert,update,delete,truncate')
 or has_table_privilege('public.memberships','insert,update,delete,truncate')
 or not exists(select from public.groups)
 or not exists(select from public.memberships where role='owner' and active)
 or exists(select from public.memberships where user_id <> auth.uid() or not active)
 or exists(select from public.groups g where not exists(select from public.memberships m where m.group_id=g.id))
 then raise exception 'owner policy'; end if;
end $$;
reset role;
do $$
declare before_count bigint;
begin
 select count(*) into before_count from dynatasy_private.membership_log;
 update public.memberships set active=false where user_id=auth.uid() and active;
 if (select count(*) from dynatasy_private.membership_log)<=before_count then raise exception 'audit missing'; end if;
end $$;
set local role authenticated;
do $$
begin
 if exists(select from public.groups) or exists(select from public.memberships) then raise exception 'inactive'; end if;
 perform set_config('request.jwt.claim.sub',gen_random_uuid()::text,true);
 if exists(select from public.groups) or exists(select from public.memberships) then raise exception 'unknown'; end if;
end $$;
rollback;
