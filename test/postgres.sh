#!/bin/sh
set -eu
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
\i test/roles.sql
\i test/m1.sql
SQL
if [ "${1:-}" = api ] || [ "${1:-}" = integration ]; then
  psql -X -v ON_ERROR_STOP=1 -h "$dir" postgres <<'SQL'
create role api_client login noinherit;
grant anon, authenticated to api_client;
\i test/fixtures.sql
SQL
  python3 test/api.py "$dir" "${1:-}"
fi
if [ "${1:-}" = types ]; then
  psql -XAt -v ON_ERROR_STOP=1 -h "$dir" postgres -f test/types.sql > "$dir/rows.ts"
  cp "$dir/rows.ts" src/rows.ts
fi
