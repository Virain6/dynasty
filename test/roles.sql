begin;
insert into auth.users(id) select ('00000000-0000-4000-8000-00000000000'||i)::uuid from generate_series(1,4) i;
insert into public.groups(id,name) values
('10000000-0000-4000-8000-000000000001','Test'),
('10000000-0000-4000-8000-000000000002','Other');
insert into public.memberships(user_id,group_id,role,active)
select ('00000000-0000-4000-8000-00000000000'||i)::uuid,'10000000-0000-4000-8000-000000000001',
case when i=4 then 'owner' else 'member' end,i>=3 from generate_series(2,4) i;
do $$
begin
 if (select count(*) from dynatasy_private.membership_log) <> 3 then raise exception 'audit'; end if;
end $$;
set local role anon;
do $$
begin
 begin perform * from public.groups; raise exception 'anonymous read';
 exception when insufficient_privilege then null; end;
 if has_table_privilege('public.memberships','select,insert,update,delete') or
 has_table_privilege('public.groups','insert,update,delete') then raise exception 'anon grants'; end if;
end $$;
set local role authenticated;
do $$
declare expected int;
begin
 for i in 1..4 loop
  perform set_config('request.jwt.claim.sub','00000000-0000-4000-8000-00000000000'||i,true);
  expected := (i>=3)::int;
  if (select count(*) from public.groups) <> expected or
     exists(select from public.groups where name='Other') or
     (select count(*) from public.memberships) <> expected or
     exists(select from public.memberships where user_id <> auth.uid())
     then raise exception 'visibility %',i; end if;
  if has_table_privilege('public.memberships','insert,update,delete,truncate') or
     has_table_privilege('public.groups','insert,update,delete,truncate') then raise exception 'write grants'; end if;
 end loop;
end $$;
rollback;
