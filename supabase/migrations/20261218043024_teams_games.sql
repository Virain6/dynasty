alter table public.events
 add soft_team_revision integer not null default 0 check(soft_team_revision>=0),
 add game_sequence_counter integer not null default 0 check(game_sequence_counter>=0),
 add teams_saved_at timestamptz, add teams_saved_by uuid;
alter table dynatasy_private.changes add before_state jsonb, add after_state jsonb;

create index team_audit_by_event on dynatasy_private.changes(group_id,entity_id)
 where command->>'op'='teams';

create table public.soft_teams (
 group_id uuid not null, event_id uuid not null, player_id uuid not null,
 team_number integer not null check(team_number>0), position integer not null check(position>0),
 primary key(event_id,player_id), unique(event_id,team_number,position),
 foreign key(group_id,event_id) references public.events(group_id,id),
 foreign key(group_id,player_id) references public.players(group_id,id)
);
create index soft_by_player on public.soft_teams(group_id,player_id);
create index soft_by_event on public.soft_teams(group_id,event_id);
create table public.games (
 id uuid primary key default gen_random_uuid(), group_id uuid not null, event_id uuid not null,
 sequence integer not null check(sequence>0), submission_id uuid not null,
 winner_side text not null check(winner_side in ('A','B')), score_a integer, score_b integer,
 check((score_a is null and score_b is null) or
 (score_a is not null and score_b is not null and score_a>=0 and score_b>=0 and
 case winner_side when 'A' then score_a>score_b else score_b>score_a end)),
 source_team_a integer check(source_team_a>0), source_team_b integer check(source_team_b>0),
 source_soft_revision integer check(source_soft_revision>0),
 check(source_team_a<>source_team_b),
 lineup_kind text not null check(lineup_kind in ('Custom','Modified','As drawn')),
 version integer not null default 1 check(version>0), archived_at timestamptz,
 created_at timestamptz not null default now(), created_by uuid not null default auth.uid(),
 updated_at timestamptz not null default now(), updated_by uuid not null default auth.uid(),
 unique(group_id,id), unique(event_id,sequence), unique(group_id,submission_id),
 foreign key(group_id,event_id) references public.events(group_id,id)
);
create index games_by_event on public.games(group_id,event_id);
create table public.game_players (
 group_id uuid not null, game_id uuid not null, player_id uuid not null,
 side text not null check(side in ('A','B')), position integer not null check(position>0),
 primary key(game_id,player_id), unique(game_id,side,position),
 foreign key(group_id,game_id) references public.games(group_id,id),
 foreign key(group_id,player_id) references public.players(group_id,id)
);
create index participants_by_player on public.game_players(group_id,player_id);
create index participants_by_game on public.game_players(group_id,game_id);
alter table public.soft_teams enable row level security;
alter table public.games enable row level security;
alter table public.game_players enable row level security;
revoke all on public.soft_teams,public.games,public.game_players from public,anon,authenticated;
grant select on public.soft_teams,public.games,public.game_players to authenticated;
create policy read_defaults on public.soft_teams for select to authenticated using(group_id in (select group_id from public.memberships));
create policy read_games on public.games for select to authenticated using(group_id in (select group_id from public.memberships));
create policy read_participants on public.game_players for select to authenticated using(group_id in (select group_id from public.memberships));

-- Keep the M1 client contract. Coordinate attendance changes with team replacement.
create function dynatasy_private.lock_booking() returns trigger language plpgsql set search_path='' as $$
begin
 perform 1 from public.events where group_id=new.group_id and id=new.event_id for no key update;
 return new;
end $$;
revoke all on function dynatasy_private.lock_booking() from public,anon,authenticated;
create trigger lock_pool before insert or update on public.event_attendance
 for each row execute function dynatasy_private.lock_booking();

create view public.game_lineups with (security_invoker=true) as
 select x.*, array(select p.player_id from public.game_players p where p.group_id=x.group_id and p.game_id=x.id and side='A' order by position) as a,
 array(select p.player_id from public.game_players p where p.group_id=x.group_id and p.game_id=x.id and side='B' order by position) as b
 from public.games x;
revoke all on public.game_lineups from public,anon,authenticated;
grant select on public.game_lineups to authenticated;

create function public.event_play_snapshot(booking uuid) returns jsonb language sql stable security invoker set search_path='' as $$
 select jsonb_build_object('revision',e.soft_team_revision,
 'teams',coalesce((select jsonb_agg(ids order by team_number) from
   (select team_number,jsonb_agg(player_id order by position) ids from public.soft_teams
    where event_id=e.id and group_id=e.group_id group by team_number) teams),'[]'),
 'games',coalesce((select jsonb_agg(to_jsonb(x) order by sequence desc) from public.game_lineups x where event_id=e.id),'[]'),
 'players',(select coalesce(jsonb_agg(to_jsonb(p)-'created_by' order by p.display_name,p.id),'[]') from public.players p where p.group_id=e.group_id),
 'attendance',(select coalesce(jsonb_agg(to_jsonb(a)-'updated_by'),'[]') from public.event_attendance a where a.event_id=e.id))
 from public.events e where e.id=booking
$$;
revoke all on function public.event_play_snapshot(uuid) from public,anon,authenticated;
grant execute on function public.event_play_snapshot(uuid) to authenticated;

create or replace function public.run_snapshot() returns jsonb
language sql stable security invoker set search_path='' as $$
 select jsonb_build_object(
   'group_id',m.group_id,
   'players',coalesce((select jsonb_agg(to_jsonb(p)-'created_by') from public.players p where p.group_id=m.group_id),'[]'),
   'events',coalesce((select jsonb_agg((to_jsonb(e)-'created_by') || jsonb_build_object('game_count',(select count(*) from public.games x where x.event_id=e.id and archived_at is null))) from public.events e where e.group_id=m.group_id),'[]'),
   'attendance',coalesce((select jsonb_agg(to_jsonb(a)-'updated_by') from public.event_attendance a where a.group_id=m.group_id),'[]')
 )
 from public.memberships m where (select count(*) from public.memberships)=1
$$;
revoke all on function public.run_snapshot() from public,anon,authenticated;
grant execute on function public.run_snapshot() to authenticated;

-- One transaction per command. Only the submitted actual sides become results.
create function public.save_play_change(g uuid, request_id uuid, command jsonb)
returns uuid language plpgsql security definer set search_path='' as $$
declare
 actor_id uuid := auth.uid();
 prior dynatasy_private.changes;
 e public.events;
 game public.games;
 op text := command->>'op';
 entity uuid;
 expected integer;
 old_state jsonb;
 new_state jsonb;
 sides jsonb;
 ids uuid[];
 pool uuid[];
 a_score integer;
 b_score integer;
 seq integer;
 revision integer;
 source_a integer;
 source_b integer;
 originals jsonb;
 kind text;
begin
 perform 1 from public.memberships where user_id=actor_id and group_id=g and active for share;
 if not found then raise insufficient_privilege; end if;
 if request_id is null or jsonb_typeof(command) is distinct from 'object'
    or jsonb_typeof(command->'version') is distinct from 'number'
    or command ?| array['created_by','updated_by','actor','group_id','archived_at','submission_id']
    or op is null or op not in ('teams','game','archive') then raise invalid_parameter_value; end if;
 perform pg_advisory_xact_lock(hashtextextended(request_id::text,0));
 select * into prior from dynatasy_private.changes c where c.group_id=g and c.request_id=save_play_change.request_id;
 if found then
   if prior.actor<>actor_id or prior.command<>command then raise sqlstate 'PT409'; end if;
   return prior.entity_id;
 end if;
 select * into e from public.events where group_id=g and id=(command->>'event_id')::uuid for no key update;
 if not found then raise invalid_parameter_value; end if;
 entity := (command->>'id')::uuid;
 expected := (command->>'version')::int;
 if expected is null or expected<0 then raise invalid_parameter_value; end if;
 if op='teams' then
   if expected<>e.soft_team_revision then raise sqlstate 'PT409'; end if;
   sides := command->'teams';
 else
   if entity is not null then
     select * into game from public.games where group_id=g and event_id=e.id and id=entity for update;
     if not found or game.version<>expected then raise sqlstate 'PT409'; end if;
     select to_jsonb(x) into old_state from public.game_lineups x where id=entity and group_id=g;
   elsif expected<>0 or op='archive' or e.status='cancelled' then raise invalid_parameter_value;
   end if;
   sides := jsonb_build_array(command->'a',command->'b');
 end if;
 if op<>'archive' then
   if jsonb_typeof(sides) is distinct from 'array' or jsonb_array_length(sides)<2
      or exists(select from jsonb_array_elements(sides) t where jsonb_typeof(t)<>'array' or jsonb_array_length(t)=0)
   then raise invalid_parameter_value; end if;
   select array_agg(p::uuid order by p::uuid) into ids
     from jsonb_array_elements(sides) t, jsonb_array_elements_text(t) p;
   -- Small group roster. Stable order prevents archive races, including reactivation.
   perform 1 from public.players where group_id=g order by id for share;
   if (select count(*) from public.players where group_id=g and id=any(ids))<>cardinality(ids)
   then raise invalid_parameter_value; end if;
 end if;

 if op='teams' then
   select array_agg(player_id order by player_id) into pool from public.event_attendance
    where group_id=g and event_id=e.id and status='yes';
   if ids is distinct from pool or exists(select from public.players where group_id=g and id=any(ids) and archived_at is not null)
   then raise sqlstate 'PT409'; end if;
   entity := e.id;
   select jsonb_build_object('revision',expected,'teams',coalesce(jsonb_agg(t.ids order by team_number),'[]'))
    into old_state from (select team_number,jsonb_agg(player_id order by position) ids
      from public.soft_teams where group_id=g and event_id=e.id group by team_number) t;
   delete from public.soft_teams where group_id=g and event_id=e.id;
   insert into public.soft_teams(group_id,event_id,player_id,team_number,position)
    select g,e.id,p::uuid,n,i from jsonb_array_elements(sides) with ordinality t(team,n),
    jsonb_array_elements_text(team) with ordinality u(p,i);
   update public.events set soft_team_revision=expected+1,teams_saved_at=clock_timestamp(),teams_saved_by=actor_id
    where group_id=g and id=e.id;
   new_state := jsonb_build_object('revision',expected+1,'teams',sides);
 elsif op='archive' then
   if jsonb_typeof(command->'archived') is distinct from 'boolean'
     or (game.archived_at is not null)=(command->>'archived')::boolean then raise invalid_parameter_value; end if;
   update public.games set archived_at=case when (command->>'archived')::boolean then clock_timestamp() end,
    updated_by=actor_id,updated_at=clock_timestamp(),version=expected+1 where id=entity and group_id=g;
 else
   if game.archived_at is not null then raise invalid_parameter_value; end if;
   if exists(select from public.players p where p.group_id=g and p.id=any(ids) and
     ((p.archived_at is not null and not exists(select from public.game_players gp
       where gp.group_id=g and gp.game_id=entity and gp.player_id=p.id))
     or (entity is null and not exists(select from public.event_attendance a
       where a.group_id=g and a.event_id=e.id and a.player_id=p.id and a.status='yes')
       and not coalesce((command->'only') @> jsonb_build_array(p.id),false))))
   then raise sqlstate 'PT409'; end if;
   if exists(select from jsonb_each(command) where key in ('score_a','score_b')
      and value<>'null' and (jsonb_typeof(value)<>'number' or value::text !~ '^[0-9]+$'))
   then raise invalid_parameter_value; end if;
   a_score := (command->>'score_a')::int;
   b_score := (command->>'score_b')::int;
   -- Provenance is informational. Verify it against the saved revision,
   -- never substitute defaults for the submitted participant IDs.
   if entity is null then
     revision := (command->>'source_soft_revision')::int;
     source_a := (command->>'source_team_a')::int;
     source_b := (command->>'source_team_b')::int;
   else
     revision := game.source_soft_revision;
     source_a := game.source_team_a;
     source_b := game.source_team_b;
   end if;
   kind := 'Custom';
   if revision is not null then
     select c.after_state->'teams' into originals from dynatasy_private.changes c
      where c.group_id=g and c.entity_id=e.id and c.command->>'op'='teams'
      and c.after_state->>'revision'=revision::text;
     if originals is null or source_a>jsonb_array_length(originals) or source_b>jsonb_array_length(originals)
     then raise invalid_parameter_value; end if;
     if source_a is not null and source_b is not null then
       kind := case when originals->(source_a-1)=command->'a' and originals->(source_b-1)=command->'b'
        then 'As drawn' else 'Modified' end;
     end if;
   end if;
   if entity is null then
     if (command->>'reviewed')::int is distinct from e.soft_team_revision then raise sqlstate 'PT409'; end if;
     if revision>e.soft_team_revision or (revision is null and
       (command->>'source_team_a' is not null or command->>'source_team_b' is not null)) then raise invalid_parameter_value; end if;
     update public.events set game_sequence_counter=game_sequence_counter+1 where id=e.id and group_id=g
      returning game_sequence_counter into seq;
     insert into public.games(group_id,event_id,sequence,submission_id,winner_side,score_a,score_b,
       source_soft_revision,source_team_a,source_team_b,lineup_kind)
      values(g,e.id,seq,request_id,command->>'winner_side',a_score,b_score,revision,
       source_a,source_b,kind) returning id into entity;
   else
     update public.games set lineup_kind=kind,winner_side=command->>'winner_side',score_a=a_score,score_b=b_score,
       updated_by=actor_id,updated_at=clock_timestamp(),version=expected+1 where id=entity and group_id=g;
     delete from public.game_players where group_id=g and game_id=entity;
   end if;
   insert into public.game_players(group_id,game_id,player_id,side,position)
    select g,entity,p::uuid,case n when 1 then 'A' else 'B' end,i
    from jsonb_array_elements(sides) with ordinality t(team,n),jsonb_array_elements_text(team) with ordinality u(p,i);
   if (select count(distinct side) from public.game_players where group_id=g and game_id=entity)<>2
   then raise invalid_parameter_value; end if;
 end if;
 if op<>'teams' then
   select to_jsonb(x) into new_state from public.game_lineups x where id=entity and group_id=g;
 end if;
 insert into dynatasy_private.changes(group_id,request_id,actor,command,entity_id,before_state,after_state)
 values(g,request_id,actor_id,command,entity,old_state,new_state);
 return entity;
end $$;
revoke all on function public.save_play_change(uuid,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.save_play_change(uuid,uuid,jsonb) to authenticated;
