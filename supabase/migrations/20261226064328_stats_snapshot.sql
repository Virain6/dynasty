-- Only the caller's RLS-visible league. Read each selected game once.
create function public.stats_snapshot(
  from_time timestamptz default null,
  until_time timestamptz default null
) returns jsonb language plpgsql stable security invoker set search_path='' as $$
begin
  if not isfinite(from_time) or not isfinite(until_time) or from_time >= until_time then
    raise exception 'Invalid statistics range' using errcode='22023';
  end if;
  return (
    with league as (
      select group_id from public.memberships
      where (select count(*) from public.memberships)=1
    ), bookings as (
      select e.id,e.group_id,e.title,e.starts_at,e.status
      from public.events e join league l using(group_id)
      where (from_time is null or e.starts_at >= from_time)
        and (until_time is null or e.starts_at < until_time)
    )
    select jsonb_build_object(
      'group_id',l.group_id,
      'players',coalesce((
        select jsonb_agg(jsonb_build_object('id',p.id,'display_name',p.display_name,
          'roster_type',p.roster_type,'archived_at',p.archived_at))
        from public.players p where p.group_id=l.group_id
      ),'[]'),
      'events',coalesce((select jsonb_agg(to_jsonb(b)-'group_id') from bookings b),'[]'),
      'games',coalesce((
        select jsonb_agg(jsonb_build_object('id',g.id,'event_id',g.event_id,
          'sequence',g.sequence,'version',g.version,'winner_side',g.winner_side,
          'score_a',g.score_a,'score_b',g.score_b,'a',g.a,'b',g.b))
        from public.game_lineups g join bookings b on b.id=g.event_id and b.group_id=g.group_id
        where g.group_id=l.group_id and g.archived_at is null
      ),'[]')
    ) from league l
  );
end $$;
revoke all on function public.stats_snapshot(timestamptz,timestamptz) from public,anon,authenticated;
grant execute on function public.stats_snapshot(timestamptz,timestamptz) to authenticated;
