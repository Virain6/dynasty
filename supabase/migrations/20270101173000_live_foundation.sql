-- P5A.1: no flag rows, courts or device credentials are seeded.
-- An abandoned attempt consumes no official sequence. Rotate an independent
-- concurrency token in the same event lock used by shared and ordinary starts.
alter table public.events add column live_generation uuid;

create table dynatasy_private.live_enabled (
 group_id uuid primary key references public.groups,
 allow_starts boolean not null default false
);
create table dynatasy_private.live_devices (
 group_id uuid not null references public.groups,
 id uuid not null, actor uuid not null, session_id uuid not null,
 proof_hash bytea not null check(octet_length(proof_hash)=32),
 registered_at timestamptz not null default clock_timestamp(),
 expires_at timestamptz not null default (clock_timestamp()+interval '12 hours'),
 revoked_at timestamptz,
 primary key(group_id,id), check(expires_at>registered_at)
);
create index live_by_member on dynatasy_private.live_devices(group_id,actor);
-- Device actor IDs are historical identifiers. Membership removal must remain possible.
create table dynatasy_private.live_courts (
 group_id uuid not null, id uuid not null default gen_random_uuid(),
 event_id uuid not null, game_key uuid not null unique default gen_random_uuid(),
 device_id uuid not null, epoch bigint not null default 1 check(epoch>0),
 revision bigint not null default 0 check(revision>=0),
 base_sequence integer not null check(base_sequence>=0),
 draw_revision integer not null check(draw_revision>=0),
 source_a integer check(source_a>0), source_b integer check(source_b>0),
 check(source_a<>source_b),
 lineup_a uuid[] not null, lineup_b uuid[] not null,
 credit_a uuid[] not null, credit_b uuid[] not null,
 score_a integer, score_b integer,
 opened_at timestamptz not null default clock_timestamp(),
 status text not null default 'active' check(status in ('active','completed','abandoned')),
 finished_at timestamptz, result_id uuid,
 abandoned_at timestamptz, abandoned_by uuid, abandonment_reason text,
 check(abandonment_reason ~ '[^[:space:]]' and length(abandonment_reason)<=256),
 primary key(group_id,id), unique(group_id,result_id),
 foreign key(group_id,event_id) references public.events(group_id,id),
 foreign key(group_id,device_id) references dynatasy_private.live_devices,
 foreign key(group_id,result_id) references public.games(group_id,id),
 check((status='completed')=(finished_at is not null)),
 check((status='completed')=(result_id is not null)),
 check((status='abandoned')=(abandoned_at is not null)),
 check((status='abandoned')=(abandoned_by is not null)),
 check((status='abandoned')=(abandonment_reason is not null)),
 check((score_a is null)=(score_b is null) and score_a>=0 and score_b>=0),
 check(cardinality(lineup_a)>0 and cardinality(lineup_b)>0 and
       lineup_a <@ credit_a and lineup_b <@ credit_b and not credit_a && credit_b)
);
create unique index live_one_open on dynatasy_private.live_courts(group_id,event_id) where status='active';
create index live_by_run on dynatasy_private.live_courts(group_id,event_id);
create index live_by_device on dynatasy_private.live_courts(group_id,device_id);

create table dynatasy_private.live_transfers (
 group_id uuid not null, id uuid not null, court_id uuid not null,
 from_device uuid not null, target uuid not null, proposed_by uuid not null,
 epoch bigint not null, revision bigint not null,
 reason text, status text not null default 'pending'
   check(status in ('pending','accepted','declined','cancelled','expired','invalidated')),
 proposed_at timestamptz not null default clock_timestamp(),
 expires_at timestamptz not null default (clock_timestamp()+interval '2 minutes'),
 resolved_at timestamptz,
 primary key(group_id,id),
 foreign key(group_id,court_id) references dynatasy_private.live_courts,
 foreign key(group_id,from_device) references dynatasy_private.live_devices,
 foreign key(group_id,target) references dynatasy_private.live_devices,
 foreign key(group_id,proposed_by) references dynatasy_private.live_devices,
 check(from_device<>target and (status='pending')=(resolved_at is null))
);
create unique index live_pending on dynatasy_private.live_transfers(group_id,court_id) where status='pending';
create index transfer_court on dynatasy_private.live_transfers(group_id,court_id);
create index transfer_writer on dynatasy_private.live_transfers(group_id,from_device);
create index transfer_receiver on dynatasy_private.live_transfers(group_id,target);
create index transfer_actor on dynatasy_private.live_transfers(group_id,proposed_by);

create table dynatasy_private.live_actions (
 group_id uuid not null, request_id uuid not null, court_id uuid not null,
 actor uuid not null, device_id uuid not null, command jsonb not null,
 epoch bigint not null, revision bigint not null, receipt jsonb not null,
 accepted_at timestamptz not null default clock_timestamp(),
 primary key(group_id,request_id), unique(group_id,court_id,revision),
 foreign key(group_id,court_id) references dynatasy_private.live_courts,
 foreign key(group_id,device_id) references dynatasy_private.live_devices
);
create index action_writer on dynatasy_private.live_actions(group_id,device_id);

do $$
declare rel text;
begin
 foreach rel in array array['live_enabled','live_devices','live_courts','live_transfers','live_actions'] loop
   execute format('alter table dynatasy_private.%I enable row level security',rel);
   execute format('revoke all on dynatasy_private.%I from public, anon, authenticated',rel);
 end loop;
end $$;

-- P5A.2. The auth session is a signed JWT claim. Proof is a separate random
-- 32-byte hex string supplied in the POST body, never in an action or URL.
create function dynatasy_private.live_member(g uuid) returns text
language plpgsql set search_path='' as $$
declare member_role text;
begin
 select m.role into member_role from public.memberships m
 join dynatasy_private.live_enabled f using(group_id)
 where m.group_id=g and m.user_id=auth.uid() and m.active for share of m,f;
 if not found then raise insufficient_privilege; end if;
 return member_role;
end $$;

create function dynatasy_private.live_auth(g uuid, device uuid, proof text, registering boolean default false)
returns text language plpgsql set search_path='' as $$
declare
 member_role text:=dynatasy_private.live_member(g);
 sid uuid:=nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'session_id';
 digest bytea;
begin
 if sid is null or device is null or proof is null or proof !~ '^[a-f0-9]{64}$'
 then raise insufficient_privilege; end if;
 digest:=sha256(decode(proof,'hex'));
 if registering then
   insert into dynatasy_private.live_devices(group_id,id,actor,session_id,proof_hash)
   values(g,device,auth.uid(),sid,digest) on conflict do nothing;
 end if;
 perform from dynatasy_private.live_devices d where d.group_id=g and d.id=device
 and d.actor=auth.uid() and d.session_id=sid and d.proof_hash=digest
 and d.revoked_at is null and d.expires_at>clock_timestamp() for share;
 if not found then raise insufficient_privilege; end if;
 return member_role;
end $$;

create function public.live_register(g uuid, device uuid, proof text) returns timestamptz
language plpgsql security definer set search_path='' as $$
begin
 perform dynatasy_private.live_auth(g,device,proof,true);
 return (select expires_at from dynatasy_private.live_devices where group_id=g and id=device);
end $$;

-- Inactivation invalidates previous devices even after membership returns.
create function dynatasy_private.live_revoke() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if tg_op='DELETE' or not new.active or (old.user_id,old.group_id)<>(new.user_id,new.group_id) then
   update dynatasy_private.live_devices set revoked_at=clock_timestamp()
   where group_id=old.group_id and actor=old.user_id and revoked_at is null;
 end if;
 return null;
end $$;
create trigger live_revoke after update or delete on public.memberships
 for each row execute function dynatasy_private.live_revoke();

-- P5A.3. Only a single authorized court and its public gameplay data.
create function public.live_snapshot(g uuid, court uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
begin
 perform dynatasy_private.live_member(g);
 -- Keep the abandoned score, lineup, actor and reason in private audit data.
 return (select case when c.status='abandoned' then
   jsonb_build_object('court',c.id,'event',c.event_id,'revision',c.revision,'status',c.status)
 else jsonb_build_object('court',c.id,'event',c.event_id,'revision',c.revision,'status',c.status,
   'epoch',c.epoch,'device',c.device_id,'sequence',c.base_sequence+1,'draw',c.draw_revision,'source_a',c.source_a,'source_b',c.source_b,
   'a',c.lineup_a,'b',c.lineup_b,'credit_a',c.credit_a,'credit_b',c.credit_b,
   'score_a',c.score_a,'score_b',c.score_b,'result',c.result_id,
   'transfer',(select jsonb_build_object('id',t.id,'target',t.target,'expires',t.expires_at,
     'recovery',t.reason is not null) from dynatasy_private.live_transfers t
     where t.group_id=g and t.court_id=c.id and t.status='pending'),
   'history',coalesce((select jsonb_agg(jsonb_build_object('revision',a.revision,
     'op',a.command->>'op','a',a.receipt->'score_a','b',a.receipt->'score_b') order by a.revision)
     from dynatasy_private.live_actions a where a.group_id=g and a.court_id=c.id
     and a.command->>'op' in ('point','adjust','reset')),'[]'::jsonb)) end
   from dynatasy_private.live_courts c where c.group_id=g and c.id=court);
end $$;

-- P5A.6. Keep the existing validated atomic game writer, callable only through
-- checked entry points. Its parameter-qualified references require the same name.
alter function public.save_play_change(uuid,uuid,jsonb) set schema dynatasy_private;
revoke all on function dynatasy_private.save_play_change(uuid,uuid,jsonb) from public,anon,authenticated;

create function public.save_play_change(g uuid, request_id uuid, command jsonb)
returns uuid language plpgsql security definer set search_path='' as $$
declare e public.events%rowtype;
begin
 if command->>'op'='game' and command->>'id' is null then
   perform from public.memberships where user_id=auth.uid() and group_id=g and active for share;
   if not found then raise insufficient_privilege; end if;
   perform pg_advisory_xact_lock(hashtextextended(request_id::text,0));
   select * into e from public.events where group_id=g and id=(command->>'event_id')::uuid for no key update;
   if found and exists(select from dynatasy_private.live_courts where group_id=g and event_id=e.id)
      and not exists(select from dynatasy_private.changes j where j.group_id=g and j.request_id=save_play_change.request_id)
      and (exists(select from dynatasy_private.live_courts where group_id=g and event_id=e.id and status='active')
        or (command->>'reviewed_sequence')::int is distinct from e.game_sequence_counter
        or (command->>'reviewed_generation')::uuid is distinct from e.live_generation)
   then raise sqlstate 'PT409'; end if;
 end if;
 return dynatasy_private.save_play_change(g,request_id,command);
end $$;

create function dynatasy_private.live_status_guard() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if new.status is distinct from old.status and exists(select from dynatasy_private.live_courts
      where group_id=old.group_id and event_id=old.id and status='active')
 then raise sqlstate 'PT409'; end if;
 return new;
end $$;
create trigger live_status_guard before update of status on public.events
 for each row execute function dynatasy_private.live_status_guard();

-- P5A.4–5. All writers take membership, device, request, event and court
-- locks in that order. Transfer resolution and finalization share this path.
create function public.live_command(g uuid, device uuid, proof text, request_id uuid, command jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 member_role text:=dynatasy_private.live_auth(g,device,proof);
 op text:=command->>'op';
 prior dynatasy_private.live_actions%rowtype;
 c dynatasy_private.live_courts%rowtype;
 e public.events%rowtype;
 t dynatasy_private.live_transfers%rowtype;
 allowed text[];
 target_id uuid;
 a uuid[];
 b uuid[];
 ids uuid[];
 answer jsonb;
begin
 allowed:=case
   when op='start' then array['sequence','draw','a','b']
   when op='point' then array['side','points']
   when op in ('lineup','adjust') then array['a','b']
   when op='offer' then array['target']
   when op='recover' then array['target','reason']
   when op in ('accept','decline','cancel','expire') then array['transfer']
   when op='finish' then array['winner']
   when op='abandon' then array['reason']
   when op='reset' then array[]::text[]
 end;
 if allowed is null or request_id is null or jsonb_typeof(command)<>'object'
    or octet_length(command::text)>65536 then raise invalid_parameter_value; end if;
 allowed:=allowed||array['op','event','revision','epoch'];
 if op='finish' and command ? 'reviewed' then
   allowed:=array_append(allowed,'reviewed');
 end if;
 if op='start' and command ? 'generation' then
   allowed:=array_append(allowed,'generation');
 end if;
 if op='start' and command ?| array['source_a','source_b'] then
   allowed:=allowed||array['source_a','source_b'];
 end if;
 if op<>'start' then allowed:=array_append(allowed,'court'); end if;
 if not command ?& allowed or command-allowed<>'{}'::jsonb
    or jsonb_typeof(command->'revision')<>'number' or jsonb_typeof(command->'epoch')<>'number'
 then raise invalid_parameter_value; end if;

 perform pg_advisory_xact_lock(hashtextextended('live:'||request_id::text,0));
 select * into prior from dynatasy_private.live_actions j
 where j.group_id=g and j.request_id=live_command.request_id;
 if found then
   if prior.device_id<>device or prior.actor<>auth.uid() or prior.command<>command
   then raise sqlstate 'PT409'; end if;
   -- Never resurrect the old active state via a delayed start/point retry.
   if op<>'abandon' and exists(select from dynatasy_private.live_courts
       where group_id=g and id=prior.court_id and status='abandoned')
   then raise sqlstate 'PT409'; end if;
   return prior.receipt;
 end if;
 select * into e from public.events where group_id=g and id=(command->>'event')::uuid for no key update;
 if not found or e.status<>'in_progress' then raise sqlstate 'PT409'; end if;
 if op='start' then
   if not exists(select from dynatasy_private.live_enabled where group_id=g and allow_starts)
   then raise insufficient_privilege; end if;
   if command->'revision'<>'0'::jsonb or command->'epoch'<>'0'::jsonb
      or command->'sequence'<>to_jsonb(e.game_sequence_counter)
      or (command->>'generation')::uuid is distinct from e.live_generation
      or command->'draw'<>to_jsonb(e.soft_team_revision)
      or exists(select from dynatasy_private.live_courts where group_id=g and event_id=e.id and status='active')
   then raise sqlstate 'PT409'; end if;
 else
   select * into c from dynatasy_private.live_courts
     where group_id=g and event_id=e.id and id=(command->>'court')::uuid for update;
   if not found or c.status<>'active' or c.base_sequence<>e.game_sequence_counter
      or command->'revision'<>to_jsonb(c.revision) or command->'epoch'<>to_jsonb(c.epoch)
   then raise sqlstate 'PT409'; end if;
   select * into t from dynatasy_private.live_transfers
     where group_id=g and court_id=c.id and status='pending' for update;
   if op='abandon' then
     if device<>c.device_id and member_role<>'owner' then raise insufficient_privilege; end if;
     if jsonb_typeof(command->'reason')<>'string' or (command->>'reason') !~ '[^[:space:]]'
       or length(command->>'reason')>256 then raise invalid_parameter_value; end if;
     c.status:='abandoned';
     c.abandoned_by:=auth.uid();
     c.abandoned_at:=clock_timestamp();
     c.abandonment_reason:=command->>'reason';
     update dynatasy_private.live_transfers set status='invalidated',resolved_at=c.abandoned_at
       where group_id=g and court_id=c.id and status='pending';
     update public.events set live_generation=gen_random_uuid(),version=version+1,updated_at=c.abandoned_at where group_id=g and id=e.id;
   elsif op in ('accept','decline','cancel','expire') then
     if t.id is null or (command->>'transfer')::uuid is distinct from t.id
        or t.epoch<>c.epoch or t.revision<>c.revision
        or (op='expire')<>(t.expires_at<=clock_timestamp())
     then raise sqlstate 'PT409'; end if;
     if (op in ('accept','decline') and device<>t.target)
        or (op='cancel' and device not in (t.proposed_by,t.from_device))
        or (op='expire' and device not in (t.proposed_by,t.from_device,t.target) and member_role<>'owner')
     then raise insufficient_privilege; end if;
     -- Owner-assisted offers can survive loss of the original scoring device.
     -- The proposer must still be active and retain the required authority.
     if op='accept' then
       perform from dynatasy_private.live_devices d join public.memberships m
         on (m.group_id,m.user_id)=(d.group_id,d.actor)
         where d.group_id=g and d.id=t.proposed_by and d.revoked_at is null
           and d.expires_at>clock_timestamp() and m.active
           and (t.reason is null or m.role='owner') for share of m,d;
       if not found then raise insufficient_privilege; end if;
       if t.expires_at<=clock_timestamp() then raise sqlstate 'PT409'; end if;
       c.device_id:=device;
       c.epoch:=c.epoch+1;
     end if;
     update dynatasy_private.live_transfers set resolved_at=clock_timestamp(),
       status=case op when 'accept' then 'accepted' when 'decline' then 'declined'
                      when 'cancel' then 'cancelled' else 'expired' end
       where group_id=g and id=t.id;
   else
     if op='recover' then
       if member_role<>'owner' then raise insufficient_privilege; end if;
     elsif device<>c.device_id then raise insufficient_privilege;
     end if;
     if t.id is not null then raise sqlstate 'PT409'; end if;
   end if;
 end if;
 if op in ('start','lineup') then
   if jsonb_typeof(command->'a')<>'array' or jsonb_typeof(command->'b')<>'array'
   then raise invalid_parameter_value; end if;
   a:=array(select value::uuid from jsonb_array_elements_text(command->'a'));
   b:=array(select value::uuid from jsonb_array_elements_text(command->'b'));
   ids:=a||b;
   perform from public.players where group_id=g and id=any(ids) and archived_at is null order by id for share;
   if cardinality(a)=0 or cardinality(b)=0
      or cardinality(ids)<>(select count(*) from public.players where group_id=g and id=any(ids) and archived_at is null)
   then raise invalid_parameter_value; end if;
   if op='start' then
     if command ? 'source_a' then
       c.source_a:=(command->>'source_a')::int;
       c.source_b:=(command->>'source_b')::int;
       if c.source_a=c.source_b or (select count(distinct team_number) from public.soft_teams
         where group_id=g and event_id=e.id and team_number in (c.source_a,c.source_b))<>2
       then raise invalid_parameter_value; end if;
     end if;
     -- Create a write conflict for older repeatable-read event writers too.
     update public.events set game_sequence_counter=game_sequence_counter where id=e.id;
     insert into dynatasy_private.live_courts(group_id,event_id,device_id,base_sequence,draw_revision,
       lineup_a,lineup_b,credit_a,credit_b,source_a,source_b)
     values(g,e.id,device,e.game_sequence_counter,e.soft_team_revision,a,b,a,b,c.source_a,c.source_b) returning * into c;
   else
     if a && c.credit_b or b && c.credit_a then raise invalid_parameter_value; end if;
     c.lineup_a:=a;
     c.lineup_b:=b;
     c.credit_a:=c.credit_a||array(select x from unnest(a) x where not x=any(c.credit_a));
     c.credit_b:=c.credit_b||array(select x from unnest(b) x where not x=any(c.credit_b));
   end if;
 elsif op in ('offer','recover') then
   target_id:=(command->>'target')::uuid;
   if op='recover' and (jsonb_typeof(command->'reason')<>'string'
     or (command->>'reason') !~ '[^[:space:]]' or length(command->>'reason')>256) then raise invalid_parameter_value; end if;
   perform from dynatasy_private.live_devices d join public.memberships m
     on (m.group_id,m.user_id)=(d.group_id,d.actor)
     where d.group_id=g and d.id=target_id and d.id<>c.device_id and m.active
       and d.expires_at>clock_timestamp() and d.revoked_at is null for share of m,d;
   if not found then raise insufficient_privilege; end if;
   insert into dynatasy_private.live_transfers(group_id,id,court_id,from_device,target,proposed_by,epoch,revision,reason)
     values(g,request_id,c.id,c.device_id,target_id,device,c.epoch,c.revision+1,command->>'reason');
 elsif op='point' then
   if not (command->'side' in ('"A"'::jsonb,'"B"'::jsonb)
      and command->'points' in ('1'::jsonb,'2'::jsonb,'3'::jsonb)) then raise invalid_parameter_value; end if;
   c.score_a:=coalesce(c.score_a,0)+case when command->>'side'='A' then (command->>'points')::int else 0 end;
   c.score_b:=coalesce(c.score_b,0)+case when command->>'side'='B' then (command->>'points')::int else 0 end;
 elsif op='adjust' then
   if jsonb_typeof(command->'a')<>'number' or jsonb_typeof(command->'b')<>'number'
     or (command->>'a') !~ '^[0-9]+$' or (command->>'b') !~ '^[0-9]+$'
   then raise invalid_parameter_value; end if;
   c.score_a:=(command->>'a')::int;
   c.score_b:=(command->>'b')::int;
 elsif op='reset' then
   c.score_a:=null;
   c.score_b:=null;
 elsif op='finish' then
   if (e.soft_team_revision<>c.draw_revision or command ? 'reviewed')
     and command->'reviewed' is distinct from to_jsonb(e.soft_team_revision)
   then raise sqlstate 'PT409'; end if;
   if command->'winner' not in ('"A"'::jsonb,'"B"'::jsonb) or
     (c.score_a is not null and (c.score_a=c.score_b or (c.score_a>c.score_b)<>(command->>'winner'='A')))
   then raise invalid_parameter_value; end if;
   c.result_id:=dynatasy_private.save_play_change(g,c.game_key,jsonb_build_object(
     'op','game','version',0,'event_id',e.id,'a',c.credit_a,'b',c.credit_b,
     'source_team_a',c.source_a,'source_team_b',c.source_b,
     'source_soft_revision',case when c.source_a is not null then c.draw_revision end,
     'only',c.credit_a||c.credit_b,'reviewed',e.soft_team_revision,
     'score_a',c.score_a,'score_b',c.score_b,'winner_side',command->>'winner'));
   c.status:='completed';
   c.finished_at:=clock_timestamp();
 end if;
 -- Do not let an action outlive its device while blocked on another transaction.
 perform from dynatasy_private.live_devices d where d.group_id=g and d.id=device
   and d.expires_at>clock_timestamp() and d.revoked_at is null;
 if not found then raise insufficient_privilege; end if;
 c.revision:=c.revision+1;
 update dynatasy_private.live_courts set status=c.status,abandoned_at=c.abandoned_at,
   abandoned_by=c.abandoned_by,abandonment_reason=c.abandonment_reason,revision=c.revision,epoch=c.epoch,device_id=c.device_id,
   score_a=c.score_a,score_b=c.score_b,lineup_a=c.lineup_a,lineup_b=c.lineup_b,
   credit_a=c.credit_a,credit_b=c.credit_b,result_id=c.result_id,finished_at=c.finished_at
 where group_id=g and id=c.id;
 answer:=jsonb_build_object('court',c.id,'status',c.status,'revision',c.revision,'epoch',c.epoch,
   'result',c.result_id);
 if c.status<>'abandoned' then
   answer:=answer||jsonb_build_object('score_a',c.score_a,'score_b',c.score_b);
 end if;
 insert into dynatasy_private.live_actions(group_id,request_id,court_id,actor,device_id,command,epoch,revision,receipt)
 values(g,request_id,c.id,auth.uid(),device,command,c.epoch,c.revision,answer);
 return answer;
end $$;

revoke all on function dynatasy_private.live_member(uuid),dynatasy_private.live_auth(uuid,uuid,text,boolean),
 dynatasy_private.live_revoke(),dynatasy_private.live_status_guard() from public,anon,authenticated;
revoke all on function public.live_register(uuid,uuid,text),public.live_command(uuid,uuid,text,uuid,jsonb),
 public.live_snapshot(uuid,uuid),public.save_play_change(uuid,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.live_register(uuid,uuid,text),public.live_command(uuid,uuid,text,uuid,jsonb),
 public.live_snapshot(uuid,uuid),public.save_play_change(uuid,uuid,jsonb) to authenticated;
