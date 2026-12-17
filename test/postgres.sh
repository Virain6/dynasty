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
create function auth.uid() returns uuid language sql as $$ select current_setting('request.jwt.claim.sub',true)::uuid $$;
grant usage on schema auth to authenticated;
\i supabase/migrations/20261217210229_foundation.sql
\i test/roles.sql
SQL
