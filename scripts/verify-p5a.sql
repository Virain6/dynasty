-- Read-only assertions shared by isolated migration and restore checks.
do $$
declare t text;
begin
 foreach t in array array['live_devices','live_enabled','live_courts','live_actions','live_transfers'] loop
   if not (select relrowsecurity from pg_class where oid=('dynatasy_private.'||t)::regclass)
     or has_table_privilege('anon','dynatasy_private.'||t,'select,insert,update,delete,truncate')
     or has_table_privilege('authenticated','dynatasy_private.'||t,'select,insert,update,delete,truncate')
   then raise exception 'Live table permissions'; end if;
 end loop;
 if exists(select from pg_proc where pronamespace='dynatasy_private'::regnamespace
   and (proname like 'live_%' or proname='save_play_change')
   and (has_function_privilege('authenticated',oid,'execute') or has_function_privilege('anon',oid,'execute')))
   or (select count(*) from pg_proc where pronamespace='public'::regnamespace
       and proname in ('live_register','live_snapshot','live_command','save_play_change')
       and prosecdef and proconfig @> array['search_path=""']
       and not has_function_privilege('anon',oid,'execute')
       and has_function_privilege('authenticated',oid,'execute'))<>4
 then raise exception 'Live executable permissions'; end if;
 if exists(select from dynatasy_private.live_courts c
   left join public.games g on (g.group_id,g.id)=(c.group_id,c.result_id)
   join public.events e on (e.group_id,e.id)=(c.group_id,c.event_id)
   where (c.status='completed' and (g.event_id is distinct from c.event_id
     or g.submission_id<>c.game_key or g.sequence<>c.base_sequence+1))
     or (c.status='active' and (e.status<>'in_progress' or e.game_sequence_counter<>c.base_sequence))
     or (c.status<>'active' and exists(select from dynatasy_private.live_transfers t
       where t.group_id=c.group_id and t.court_id=c.id and t.status='pending'))
     or (c.status='abandoned' and (e.live_generation is null or exists(
       select from public.games x where x.group_id=c.group_id and x.submission_id=c.game_key)))
     or (c.status='abandoned' and (
       not exists(select from lateral (
         select j.command from dynatasy_private.live_actions j
         where j.group_id=c.group_id and j.court_id=c.id and j.command->>'op' in ('start','lineup')
         order by j.revision desc limit 1
       ) last_lineup where array(select value::uuid from jsonb_array_elements_text(last_lineup.command->'a'))=c.lineup_a
                      and array(select value::uuid from jsonb_array_elements_text(last_lineup.command->'b'))=c.lineup_b)
       or exists(select from (values ('a',c.credit_a),('b',c.credit_b)) side(k,credit)
         where array(select distinct value::uuid from dynatasy_private.live_actions j
           cross join lateral jsonb_array_elements_text(j.command->side.k) v
           where j.group_id=c.group_id and j.court_id=c.id and j.command->>'op' in ('start','lineup')
           order by 1) <> array(select id from unnest(side.credit) id order by 1))
       or (select jsonb_build_array(j.receipt->'score_a',j.receipt->'score_b')
           from dynatasy_private.live_actions j where j.group_id=c.group_id and j.court_id=c.id
           and j.revision=c.revision-1) is distinct from jsonb_build_array(c.score_a,c.score_b)
     ))
     or c.revision<>(select count(*) from dynatasy_private.live_actions j
       where j.group_id=c.group_id and j.court_id=c.id)
     or not exists(select from dynatasy_private.live_actions j where j.group_id=c.group_id
       and j.court_id=c.id and j.revision=c.revision and j.epoch=c.epoch and j.receipt->>'status'=c.status
       and case c.status
         when 'abandoned' then j.command->>'op'='abandon' and j.actor=c.abandoned_by
           and j.command->>'reason'=c.abandonment_reason and c.abandoned_at<=j.accepted_at
         when 'completed' then j.command->>'op'='finish' and j.receipt->>'result'=c.result_id::text
         else j.command->>'op' not in ('abandon','finish')
       end))
 then raise exception 'Court result or journal mismatch'; end if;
end $$;
