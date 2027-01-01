#!/bin/sh
set -eu
if [ -x /Library/PostgreSQL/18/bin/initdb ] && [ "$(pg_config --version | cut -d' ' -f2 | cut -d. -f1)" -lt 15 ]; then
  export PATH="/Library/PostgreSQL/18/bin:$PATH"
fi
if [ "$(initdb --version | cut -d' ' -f3 | cut -d. -f1)" -lt 15 ]; then
  echo "PostgreSQL 15+ required for security_invoker views" >&2
  exit 1
fi
dir=$(mktemp -d /tmp/dynatasy.XXXXXXXX)
initdb -D "$dir/db" -A trust >/dev/null
pg_ctl -D "$dir/db" -l "$dir/log" -o "-k $dir -c listen_addresses=''" start
trap 'pg_ctl -D "$dir/db" stop' EXIT
psql -X -v ON_ERROR_STOP=1 -h "$dir" postgres <<'SQL'
create role anon;
create role authenticated;
create schema auth;
create table auth.users(id uuid primary key);
create function auth.uid() returns uuid language sql as $$ select coalesce(nullif(current_setting('request.jwt.claim.sub',true),''),current_setting('request.jwt.claims',true)::jsonb->>'sub')::uuid $$;
grant usage on schema auth to authenticated;
\i supabase/migrations/20261217210229_foundation.sql
\i supabase/migrations/20261217222624_players_events_attendance.sql
\i supabase/migrations/20261218043024_teams_games.sql
\i supabase/migrations/20261226064328_stats_snapshot.sql
\i test/roles.sql
\i test/m1.sql
\i test/m2.sql
\i test/m3.sql
\i supabase/migrations/20261230223000_booking_attendance.sql
\i test/p4.sql
\i supabase/migrations/20270101173000_live_foundation.sql
\i test/p5a.sql
SQL
if [ "${1:-}" = api ] || [ "${1:-}" = integration ]; then
  psql -X -v ON_ERROR_STOP=1 -h "$dir" postgres <<'SQL'
create role api_client login noinherit;
grant anon, authenticated to api_client;
\i test/fixtures.sql
SQL
  PYTHONDONTWRITEBYTECODE=1 python3 test/api.py "$dir" "${1:-}"
fi
if [ "${1:-}" = types ]; then
  psql -XAt -v ON_ERROR_STOP=1 -h "$dir" postgres -f test/types.sql > "$dir/rows.ts"
  cp "$dir/rows.ts" src/rows.ts
fi
