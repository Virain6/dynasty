begin;
do $$
declare t text;
begin
 if current_setting('listen_addresses')<>'' then raise exception 'socket only'; end if;
 foreach t in array array['public.soft_teams','public.games','public.game_players'] loop
   if not (select relrowsecurity from pg_class where oid=t::regclass)
    or has_table_privilege('anon',t,'select,insert,update,delete,truncate')
    or not has_table_privilege('authenticated',t,'select')
    or has_table_privilege('authenticated',t,'insert,update,delete,truncate')
   then raise exception 'table privileges'; end if;
 end loop;
 if (select count(*) from pg_proc where pronamespace='public'::regnamespace
     and proname in ('save_play_change','event_play_snapshot') and proconfig @> array['search_path=""']
     and prosecdef=(proname='save_play_change') and not has_function_privilege('anon',oid,'execute')
     and has_function_privilege('authenticated',oid,'execute'))<>2 then raise exception 'permissions'; end if;
 if exists(select from public.game_lineups x where cardinality(a)=0 or cardinality(b)=0 or not exists
   (select from dynatasy_private.changes c where c.group_id=x.group_id and c.entity_id=x.id and c.after_state=to_jsonb(x)))
 or exists(select from public.events e where game_sequence_counter<>(select count(*) from public.games where event_id=e.id))
 then raise exception 'game integrity'; end if;
end $$;
rollback;
