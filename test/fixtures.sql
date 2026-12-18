insert into auth.users(id) select ('00000000-0000-4000-8000-00000000000'||i)::uuid from generate_series(1,4) i;
insert into public.groups(id,name) values
('10000000-0000-4000-8000-000000000001','Test'),
('10000000-0000-4000-8000-000000000002','Other');
insert into public.memberships(user_id,group_id,role,active)
select ('00000000-0000-4000-8000-00000000000'||i)::uuid,'10000000-0000-4000-8000-000000000001',
case when i=4 then 'owner' else 'member' end,i>=3 from generate_series(2,4) i;
