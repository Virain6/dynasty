// Run from repository root. Only backup and compare modes can connect to Supabase.
import { execFileSync } from "node:child_process";
import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
  X509Certificate,
} from "node:crypto";
import {
  readFileSync,
  writeFileSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  statSync,
  existsSync,
  readdirSync,
  realpathSync,
} from "node:fs";
import { homedir } from "node:os";
import { parseEnv } from "node:util";
import { join } from "node:path";

process.umask(0o077);
const home = homedir();
const vault = join(home, "Library/Application Support/Dynatasy/Backups");
const config = join(home, ".config/dynatasy");
const keyFile = join(config, "foundation.key");
const ca = join(config, "ca.crt");
const bin = process.env.PG_BIN || "/Library/PostgreSQL/18/bin";
const [mode, name] = process.argv.slice(2);
const digest = (data) => createHash("sha256").update(data).digest("hex");
const read = (path) => readFileSync(path, "utf8").trim();
function requireCheck(ok, message) {
  if (!ok) throw Error(message);
}
function privateFile(path) {
  const info = statSync(path);
  requireCheck(
    info.uid === process.getuid() && !(info.mode & 0o077),
    "Check operator file or directory permissions",
  );
}
function run(tool, args, env = {}, input) {
  try {
    return execFileSync(join(bin, tool), args, {
      input,
      env: { PATH: "/usr/bin:/bin", LC_ALL: "C", ...env },
      maxBuffer: 64 * 1024 * 1024,
      timeout: 120000,
      stdio: "pipe",
    });
  } catch {
    throw Error(tool + " failed (private database diagnostics suppressed)");
  }
}
const sql = (env, statement) =>
  run("psql", ["-XqAt", "-v", "ON_ERROR_STOP=1", "-f", "-"], env, statement)
    .toString()
    .trim();
const relations = [
  "public.groups",
  "public.memberships",
  "dynatasy_private.membership_log",
  "supabase_migrations.schema_migrations",
  "auth.users",
  "auth.identities",
];
const m1Relations = [
  "public.players",
  "public.events",
  "public.event_attendance",
  "dynatasy_private.changes",
];
const m2Relations = [
  "public.soft_teams",
  "public.games",
  "public.game_players",
];
const liveRelations = [
  "live_enabled",
  "live_devices",
  "live_courts",
  "live_actions",
  "live_transfers",
].map((t) => "dynatasy_private." + t);
function rowQueries(m1, m2 = false, live = false) {
  return (
    m1
      ? [
          ...relations,
          ...m1Relations,
          ...(m2 ? m2Relations : []),
          ...(live ? liveRelations : []),
        ]
      : relations
  )
    .map(
      (t) =>
        `select '${t}',count(*),coalesce(jsonb_agg(to_jsonb(r) order by to_jsonb(r)::text collate "C"),'[]') from ${t} r;`,
    )
    .join("\n");
}
function inspectFoundationRows(env) {
  return sql(
    env,
    `begin read only; set local timezone='UTC'; ${rowQueries(false)} commit;`,
  )
    .split("\n")
    .map(digest);
}
function inspect(env, schema) {
  const live = schema === "p5a";
  const p4 = live || schema === "p4";
  const m3 = p4 || schema === "m3";
  const m2 = m3 || schema === "m2";
  const m1 = schema !== "foundation";
  const records = rowQueries(m1, m2, live);
  const result = sql(
    env,
    `begin isolation level repeatable read read only;
 set local timezone='UTC';
 select current_setting('transaction_read_only');
 select string_agg(version,',' order by version) from supabase_migrations.schema_migrations;
 select string_agg(tablename,',' order by tablename) from pg_tables where schemaname='public';
 ${records}
 select jsonb_agg(to_jsonb(p) order by policyname) from pg_policies p where schemaname='public';
 select jsonb_agg(array[relname,relrowsecurity::text] order by relname) from pg_class where relnamespace='public'::regnamespace and relkind='r';
 select jsonb_agg(array[conrelid::regclass::text,conname,pg_get_constraintdef(oid)] order by conname) from pg_constraint where contype<>'n' and connamespace='public'::regnamespace;
 select jsonb_agg(array[table_name,grantee,privilege_type] order by table_name,grantee,privilege_type) from information_schema.table_privileges where table_schema='public' and grantee in ('anon','authenticated','PUBLIC');
 select pg_get_triggerdef(oid),tgenabled from pg_trigger where tgname='membership_change';
 select prosrc from pg_proc where oid='dynatasy_private.record_change()'::regprocedure;
 ${
   m1
     ? `
 select jsonb_agg(array[proname,prosecdef::text,proconfig::text,prosrc,has_function_privilege('anon',oid,'execute')::text,has_function_privilege('authenticated',oid,'execute')::text] order by proname)
 from pg_proc where pronamespace='public'::regnamespace and proname in ('run_snapshot','save_run_change'${m2 ? ",'save_play_change','event_play_snapshot'" : ""}${m3 ? ",'stats_snapshot'" : ""});
 ${
   m2
     ? `select jsonb_agg(array[relname,reloptions::text,pg_get_viewdef(oid)] order by relname) from pg_class where relnamespace='public'::regnamespace and relkind='v';
 select pg_get_triggerdef(oid),tgenabled from pg_trigger where tgname='lock_pool';
 select prosrc,proconfig,prosecdef from pg_proc where oid='dynatasy_private.lock_booking()'::regprocedure;`
     : ""
 }
 ${
   live
     ? `select jsonb_agg(array[n.nspname,p.proname,p.proconfig::text,p.prosecdef::text,p.prosrc,
   has_function_privilege('anon',p.oid,'execute')::text,has_function_privilege('authenticated',p.oid,'execute')::text] order by n.nspname,p.proname)
 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
 where n.nspname in ('public','dynatasy_private') and (p.proname like 'live_%' or p.proname='save_play_change');
 select jsonb_agg(array[pg_get_triggerdef(oid),tgenabled::text] order by tgname) from pg_trigger where tgname like 'live_%';
 select jsonb_agg(array[conrelid::regclass::text,conname,pg_get_constraintdef(oid)] order by conname,conrelid::regclass::text)
 from pg_constraint where contype<>'n' and connamespace='dynatasy_private'::regnamespace;
 select jsonb_agg(array[relname,relrowsecurity::text] order by relname) from pg_class where relnamespace='dynatasy_private'::regnamespace and relkind='r';`
     : ""
 }
 select jsonb_agg(array[indexname,indexdef] order by indexname) from pg_indexes where schemaname in ('public','dynatasy_private');
 select jsonb_agg(array[table_schema,table_name,column_name,data_type,is_nullable,column_default] order by table_schema,table_name,ordinal_position) from information_schema.columns where table_schema in ('public','dynatasy_private');
 `
     : ""
 }
 commit;`,
  );
  requireCheck(
    result.startsWith(
      m2
        ? "on\n20261217210229,20261217222624,20261218043024" +
            (m3 ? ",20261226064328" : "") +
            (p4 ? ",20261230223000" : "") +
            (live ? ",20270101173000" : "") +
            "\nevent_attendance,events,game_players,games,groups,memberships,players,soft_teams\n"
        : m1
          ? "on\n20261217210229,20261217222624\nevent_attendance,events,groups,memberships,players\n"
          : "on\n20261217210229\ngroups,memberships\n",
    ),
    "Unexpected schema or migration history in read-only transaction",
  );
  return result.split("\n").map(digest);
}
function hosted() {
  const url = new URL(read("supabase/.temp/pooler-url"));
  const ref = read("supabase/.temp/project-ref");
  requireCheck(
    /^[a-z0-9-]+\.pooler\.supabase\.com$/.test(url.hostname) &&
      url.username === "postgres." + ref &&
      url.port === "5432",
    "Invalid linked session pooler",
  );
  const operator = "supabase/.env.operator";
  privateFile(operator);
  const pass = parseEnv(read(operator)).DB_PASS;
  requireCheck(pass, "Missing operator password");
  const cert = new X509Certificate(readFileSync(ca));
  requireCheck(
    cert.fingerprint256.replaceAll(":", "") ===
      "807025AD50D4ED219D2C9C7D299C004F824EB00CF7F65AFEF607D07B72E6CAFA",
    "Unexpected Supabase CA",
  );
  const env = {
    PGHOST: url.hostname,
    PGPORT: "5432",
    PGUSER: url.username,
    PGPASSWORD: pass,
    PGDATABASE: "postgres",
    PGSSLMODE: "verify-full",
    PGSSLROOTCERT: ca,
    PGCONNECT_TIMEOUT: "10",
  };
  return env;
}
function capture(env) {
  const versions = sql(
    env,
    "begin read only; select string_agg(version,',' order by version) from supabase_migrations.schema_migrations;commit;",
  );
  const schema =
    versions === "20261217210229"
      ? "foundation"
      : versions.endsWith(",20270101173000")
        ? "p5a"
        : versions.endsWith(",20261230223000")
          ? "p4"
          : versions.endsWith(",20261226064328")
            ? "m3"
            : versions.endsWith(",20261218043024")
              ? "m2"
              : "m1";
  const before = inspect(env, schema);
  const omit = sql(
    env,
    "begin read only; select tablename from pg_tables where schemaname='auth' and tablename not in ('users','identities','schema_migrations');commit;",
  ).split("\n");
  const archive = run(
    "pg_dump",
    [
      "--no-password",
      "-Fc",
      "-n",
      "public",
      "-n",
      "dynatasy_private",
      "-n",
      "supabase_migrations",
      "-n",
      "auth",
      ...omit.map((t) => "--exclude-table-data=auth." + t),
    ],
    env,
  );
  requireCheck(
    JSON.stringify(before) === JSON.stringify(inspect(env, schema)),
    "Source changed during export, retry",
  );
  return { schema, archive, before };
}
function encrypt({ schema, archive, before }) {
  if (!existsSync(keyFile)) {
    requireCheck(
      !readdirSync(vault).some((x) => x.endsWith(".dynbackup")),
      "Restore your original key before making another archive",
    );
    writeFileSync(keyFile, randomBytes(32), { flag: "wx" });
  }
  privateFile(keyFile);
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", readFileSync(keyFile), iv);
  const header = Buffer.from(
    JSON.stringify({ schema, before, sha256: digest(archive) }) + "\n",
  );
  const encrypted = Buffer.concat([
    iv,
    cipher.update(header),
    cipher.update(archive),
    cipher.final(),
    cipher.getAuthTag(),
  ]);
  return encrypted;
}
function backup() {
  const snapshot = capture(hosted());
  const encrypted = encrypt(snapshot);
  const file =
    snapshot.schema +
    "-" +
    new Date().toISOString().replaceAll(":", "-") +
    ".dynbackup";
  writeFileSync(join(vault, file), encrypted, { flag: "wx" });
  console.log("Encrypted archive:", file);
}
function loadArchive() {
  requireCheck(
    /^(foundation|m1|m2|m3|p4|p5a)-[0-9TZ.-]+\.dynbackup$/.test(name),
    "Pass an archive filename",
  );
  privateFile(keyFile);
  privateFile(join(vault, name));
  return readFileSync(join(vault, name));
}
function decrypt(encrypted) {
  const decipher = createDecipheriv(
    "aes-256-gcm",
    readFileSync(keyFile),
    encrypted.subarray(0, 12),
  );
  decipher.setAuthTag(encrypted.subarray(-16));
  const unpacked = Buffer.concat([
    decipher.update(encrypted.subarray(12, -16)),
    decipher.final(),
  ]);
  const split = unpacked.indexOf(10);
  const {
    schema = "foundation",
    before,
    sha256,
  } = JSON.parse(unpacked.subarray(0, split));
  const archive = unpacked.subarray(split + 1);
  requireCheck(digest(archive) === sha256, "Archive digest mismatch");
  console.log("Authentication and archive digest passed");
  requireCheck(
    ["foundation", "m1", "m2", "m3", "p4", "p5a"].includes(schema),
    "Unknown archive format",
  );
  return { schema, before, archive };
}
function compareFoundation() {
  const { before, schema } = decrypt(loadArchive());
  requireCheck(schema === "foundation", "Expected a Foundation archive");
  const env = hosted();
  const rows = inspectFoundationRows(env);
  requireCheck(rows.length === relations.length, "Unexpected data shape");
  for (const [i, relation] of relations.entries()) {
    if (relation === "supabase_migrations.schema_migrations") continue;
    requireCheck(rows[i] === before[3 + i], "Drift in " + relation);
  }
  console.log(
    "Groups, memberships, membership audit, Auth users and identities match Foundation",
  );
}
function compare() {
  const { before, schema } = decrypt(loadArchive());
  const current = inspect(hosted(), schema);
  const labels = [
    "transaction",
    "versions",
    "tables",
    ...relations,
    ...(schema !== "foundation" ? m1Relations : []),
    ...(["m2", "m3", "p4", "p5a"].includes(schema) ? m2Relations : []),
    ...(schema === "p5a" ? liveRelations : []),
  ];
  const differences = current.flatMap((hash, i) =>
    hash === before[i] ? [] : [labels[i] ?? "schema metadata"],
  );
  requireCheck(
    !differences.length && current.length === before.length,
    "Source drift: " + differences.join(", "),
  );
  console.log(
    "Current hosted rows and checked schema metadata match this backup",
  );
}
function verify(encrypted, rehearse = false) {
  const { schema, before, archive } = decrypt(encrypted);
  const dir = mkdtempSync("/tmp/dynatasy-restore-");
  const pg = join(dir, "pg");
  const env = {
    PGHOST: dir,
    // Match hosted JSON timestamps during audit comparisons and synthetic writes.
    PGTZ: "UTC",
    PGUSER: "postgres",
    PGDATABASE: "postgres",
    PGPORT: "5432",
  };
  let running = false;
  try {
    run("initdb", [
      "-U",
      "postgres",
      "-A",
      "trust",
      "--encoding=UTF8",
      "-D",
      pg,
    ]);
    run("pg_ctl", [
      "-D",
      pg,
      "-l",
      join(dir, "server.log"),
      "-o",
      "-k " + dir + " -c listen_addresses='' -c fsync=off",
      "-w",
      "start",
    ]);
    running = true;
    requireCheck(
      realpathSync(sql(env, "select current_setting('data_directory')")) ===
        realpathSync(pg),
      "Unexpected local cluster",
    );
    sql(
      env,
      `drop schema public; create role anon;
 create role authenticated;
 create role service_role;
 create role supabase_admin;
 create role supabase_auth_admin;
 create role authenticator;
 create role dashboard_user;
 create role supabase_read_only_user;`,
    );
    // Supabase-specific column metadata is unsupported on stock PostgreSQL.
    const restoreSQL = run(
      "pg_restore",
      ["--no-owner", "-f", "-"],
      {},
      archive,
    ).toString();
    const compatible = restoreSQL.replace(
      /^ALTER TABLE ONLY [a-z_.]+ ALTER COLUMN (?:[a-z0-9_]+|"[a-z0-9_]+") SET \(pg_attver=[0-9]+\);$/gm,
      "",
    );
    run(
      "psql",
      ["-Xq", "--single-transaction", "-v", "ON_ERROR_STOP=1", "-f", "-"],
      env,
      compatible,
    );
    const after = inspect(env, schema);
    requireCheck(
      JSON.stringify(before) === JSON.stringify(after),
      "Restored metadata or row mismatch at check " +
        before.findIndex((v, i) => v !== after[i]),
    );
    console.log(
      `Schema, constraints, policies, grants, audit trigger and all ${["m2", "m3", "p4", "p5a"].includes(schema) ? (schema === "p5a" ? 18 : 13) : schema === "m1" ? 10 : 6} record sets match`,
    );
    sql(env, read("scripts/verify-foundation.sql"));
    console.log(
      "Relationships, active owner, anonymous denial, authenticated visibility, revocation and audit passed",
    );
    if (schema !== "foundation") {
      sql(env, read("scripts/verify-m1.sql"));
      console.log(
        "M1 relationships, permissions, snapshot, guest retry and unauthorized denial passed",
      );
    }
    if (["m2", "m3", "p4", "p5a"].includes(schema)) {
      sql(env, read("scripts/verify-m2.sql"));
      if (rehearse === "drill") sql(env, read("scripts/check-drill.sql"));
      console.log("M2 game integrity and permissions verified");
    }
    if (schema === "p5a") sql(env, read("scripts/verify-p5a.sql"));
    if (schema === "m3" || schema === "p4" || schema === "p5a") {
      sql(env, read("scripts/verify-m3.sql"));
      console.log("Stats projection, grants and denial verified");
    }
    if (rehearse === "rehearse-m3") {
      requireCheck(schema === "m2", "M3 rehearsal requires M2");
      sql(
        env,
        "begin;" +
          read("supabase/migrations/20261226064328_stats_snapshot.sql") +
          "\ncommit;",
      );
      const legacy = sql(
        env,
        "begin read only;set local timezone='UTC';" +
          rowQueries(true, true) +
          "commit;",
      ).split("\n");
      requireCheck(
        legacy.length === 13 &&
          legacy.every((r, i) => digest(r) === before[i + 3]),
        "M2 data changed",
      );
      sql(
        env,
        "insert into supabase_migrations.schema_migrations(version,name) values ('20261226064328','stats_snapshot')",
      );
      sql(env, read("scripts/rehearse-m2.sql"));
      sql(env, read("scripts/verify-m3.sql"));
      verify(encrypt(capture(env)), "drill");
      console.log(
        "M2 preserved, M3 encrypted round trip with synthetic results passed",
      );
    }
    if (rehearse === "rehearse-m2") {
      requireCheck(schema === "m1", "M2 rehearsal requires M1");
      sql(
        env,
        "begin;" +
          read("supabase/migrations/20261218043024_teams_games.sql") +
          "\ncommit;",
      );
      const legacy = rowQueries(true)
        .split("\n")
        .map((q) =>
          q.includes("public.events")
            ? q.replaceAll(
                "to_jsonb(r)",
                "(to_jsonb(r)-'soft_team_revision'-'game_sequence_counter'-'teams_saved_at'-'teams_saved_by')",
              )
            : q.includes("private.changes")
              ? q.replaceAll(
                  "to_jsonb(r)",
                  "(to_jsonb(r)-'before_state'-'after_state')",
                )
              : q,
        )
        .join("\n");
      const rows = sql(
        env,
        "begin read only; set local timezone='UTC';" + legacy + "commit;",
      ).split("\n");
      requireCheck(
        rows.length === 10 && rows.every((r, i) => digest(r) === before[3 + i]),
        "M1 data changed",
      );
      sql(
        env,
        "insert into supabase_migrations.schema_migrations(version,name) values ('20261218043024','teams_games')",
      );
      sql(env, read("scripts/rehearse-m2.sql"));
      verify(encrypt(capture(env)), "drill");
      console.log(
        "M1 preserved, encrypted M2 round trip, correction audit, restore, retry, next sequence and denial passed",
      );
    }
    if (rehearse === "rehearse") {
      requireCheck(schema === "foundation", "Rehearsal requires Foundation");
      const migration = read(
        "supabase/migrations/20261217222624_players_events_attendance.sql",
      );
      sql(env, "begin;" + migration + "\ncommit;");
      sql(env, read("scripts/verify-foundation.sql"));
      const migrated = inspectFoundationRows(env);
      requireCheck(
        migrated.every((hash, i) => hash === before[3 + i]),
        "Foundation data changed during migration",
      );
      console.log(
        "Migration executed locally. All six Foundation record sets preserved",
      );
      sql(env, read("scripts/rehearse-m1.sql"));
      sql(env, read("scripts/verify-m1.sql"));
      const roundtrip = encrypt(capture(env));
      verify(roundtrip);
    }
  } finally {
    if (running) run("pg_ctl", ["-D", pg, "-m", "fast", "-w", "stop"]);
    rmSync(dir, { recursive: true });
  }
}
try {
  for (const path of [config, vault]) {
    mkdirSync(path, { recursive: true, mode: 0o700 });
    privateFile(path);
  }
  if (mode === "backup") backup();
  else if (mode === "compare") compare();
  else if (mode === "compare-foundation") compareFoundation();
  else if (["verify", "rehearse", "rehearse-m2", "rehearse-m3"].includes(mode))
    verify(loadArchive(), mode);
  else
    throw Error(
      "Use backup or verify/compare/compare-foundation/rehearse/rehearse-m2/rehearse-m3 <filename>",
    );
} catch (err) {
  console.error(err.message);
  process.exitCode = 1;
}
