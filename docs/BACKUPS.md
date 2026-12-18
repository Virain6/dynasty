# Dynatasy backup and restore runbook

## Verified baseline · 2026-12-17

The linked organization was on Free. The Management API via `supabase backups list` returned zero available physical backups and PITR disabled. Treat the available provider restore window as zero. This does not establish what internal copies the provider holds. Supabase [recommends off-site logical backups on Free](https://supabase.com/docs/guides/platform/backups). Recheck plan and inventory before relying on a provider restore.

The Foundation archive dated 2026-12-17 22:41 UTC passed two isolated restores. The hosted project stayed on migration 20261217210229. No hosted changes, new services or M1 SQL were used.

## What is protected

The AES-256-GCM archive contains a PostgreSQL custom-format logical dump and encrypted verification manifest. It covers public and dynatasy_private objects and rows, Supabase migration history, Auth schema definitions and data from auth.users, auth.identities and auth.schema_migrations. Treat the archive as highly sensitive, even encrypted. It can include personal and authentication data. Never send the archive, key, private dumps or diagnostic output through Git, chat or tickets.

Other Auth table data including sessions, refresh tokens and MFA state is excluded. Storage objects, project settings, Google credentials, custom global roles, provider infrastructure and PITR are outside scope. This is a tested recovery of Foundation application data and identity links. It does not test signing in through a restored Supabase service.

## Manual export

Run from the project root on the trusted operator Mac. Use Node 22.17+ and PostgreSQL 18 tools. The default bin path is `/Library/PostgreSQL/18/bin`. Override `PG_BIN` only with a trusted absolute path containing both client and server binaries. No Docker is needed.

1. Confirm the linked project is the intended Foundation environment. The script checks the linked session pooler, TLS hostname, migration version and public table list. Keep the DB password in the ignored mode-0600 `supabase/.env.operator` as DB_PASS. Do not export it to Vite or pass it on the command line.
2. This Mac already has the verified [public Supabase CA certificate](https://supabase-downloads.s3-ap-southeast-1.amazonaws.com/prod/ssl/prod-ca-2021.crt) at `~/.config/dynatasy/ca.crt`. The certificate fingerprint is pinned in the script. Verify any provider CA change independently. Never disable TLS verification.
3. During a quiet period, run the following. The script compares read-only fingerprints before and after pg_dump and stops on mismatch.

```sh
node scripts/foundation.mjs backup
```

4. Record the printed filename. The archive directory is `~/Library/Application Support/Dynatasy/Backups/`. The independent random 32-byte key is `~/.config/dynatasy/foundation.key`. Files are owner-only and both directories are outside the repository. The key is reused for subsequent archives with fresh nonces. The database password cannot decrypt them.
5. Verify every archive using the next section. Copy the verified ciphertext to an existing secure location off this Mac. Keep a separate secure copy of the binary key, such as a secure password manager file attachment or independently protected offline medium. Preserve the exact bytes. Never store the two copies together. Compare ciphertext SHA-256 before and after copying. Losing the only key makes recovery impossible.

## Isolated restore drill

Use the printed basename in place of the example. Verification requires only the trusted archive, matching key, repo scripts and local tools. On another Mac, recreate the two private directories with mode 0700 and place the key and archive in the paths above with mode 0600. No hosted credentials or network access are required.

```sh
node scripts/foundation.mjs verify foundation-2026-12-17T22-41-08.918Z.dynbackup
```

Verification authenticates the encrypted file before starting PostgreSQL, checks the inner SHA-256 digest and creates a fresh private temporary cluster listening only on a Unix socket. It checks the cluster path before replacing the empty default public schema. Standard Supabase roles are local placeholders. PostgreSQL 18 restores the hosted PostgreSQL 17 archive without original object ownership. Unsupported Supabase pg_attver column metadata is omitted only from the in-memory restore stream. The original encrypted dump is unchanged. Differences in PostgreSQL 18 representation of NOT NULL constraints are excluded from the cross-version constraint digest.

The checks compare all rows and counts in groups, memberships, membership_log, migration history, users and identities, plus public key and check constraints, RLS flags, policies, client grants, trigger and audit function. The local SQL drill checks owner access, references, anonymous denial, denied client writes, private audit isolation, unapproved denial, and same-user revocation with audit creation. The transient update is rolled back. The cluster is stopped and removed on normal completion or handled failure. After an interrupted run, treat any leftover temporary cluster as sensitive.

Require exit status zero and all three success messages. If verification fails, keep the previous good copy, check tool versions and permissions, and investigate in isolation. Never restore directly into a live project. A real recovery needs separate authorization, a clean isolated destination, an Auth and identity migration plan, validation of roles, RLS, provider settings and sign-in, then an approved cutover. See [Supabase recovery guidance](https://supabase.com/docs/guides/platform/migrating-within-supabase/backup-restore).

## Suggested manual retention

Take a verified export before each migration or access-maintenance change and weekly while active. Keep the last four weeklies and the most recent verified pre-release copy until the replacement release has passed recovery checks. No automated pruning. A weekly cadence can lose up to a week of changes. Refresh the export immediately before release if data changed.

## M1 recovery and comparison

The same command and binary key support Foundation and M1. The utility checks exact migration history and public table inventory. It writes either a foundation- or m1-prefixed archive and accepts pre-upgrade Foundation manifests. The logical dump includes the managed Auth subset described above, all application tables and the private changes journal. The M1 verification manifest adds players, events, event_attendance and dynatasy_private.changes, plus column definitions, indexes, RPC source, execution grants and security settings. The restore checks composite relationships, audit access, read visibility, RPC behavior, retry safety and unauthorized denial in a rolled-back transaction. Insist on the M1 success message when checking an M1 archive.

The original Foundation file remains valid but Auth records had changed. The refreshed pre-migration archive is `foundation-2026-12-17T22-57-12.232Z.dynbackup`. Its ciphertext SHA-256 is `5281fef8aca9f56852b6653fdad4afa166f274fbe29ad4a176f95d7f82afab18`. It matched the hosted snapshot at preparation time. The owner confirmed separate off-device custody of this earlier backup and recovery key. Later archives are listed below.

```sh
node scripts/foundation.mjs compare foundation-2026-12-17T22-57-12.232Z.dynbackup
node scripts/foundation.mjs rehearse foundation-2026-12-17T22-57-12.232Z.dynbackup
```

Only backup, compare and compare-foundation connect to the linked project. Compare checks read-only fingerprints and reports differing relation names without row contents. Use an archive from the same schema stage. Auth activity may change the source after export. If drift is detected, create and verify a new backup.

Rehearse takes only a Foundation archive. It verifies the archive, runs the M1 SQL in an isolated restore, compares the six original record sets, adds a local migration-history marker, and creates a synthetic booking, guest, response and journal entries. It encrypts the resulting M1 dump in memory and restores it into a second disposable cluster. No rehearsal archive is retained. Only run against reviewed local scripts. After an authorized hosted migration, take a separate real M1 backup and run verify and compare with that filename. Never use the pre-release archive as an in-place rollback over newer records.

The utility buffers small dumps in memory with a 64 MiB per-command ceiling. Reassess streaming and retention if the database grows.

## Hosted migration archives · 2026-12-18 UTC

- Immediate pre-migration file `foundation-2026-12-18T04-00-29.731Z.dynbackup`, ciphertext SHA-256 `410c04d92420fac50a0b20b54f904bf560e2b089c70f4f78bd29830ad02c9fbd`. This refresh followed drift in auth.users. It matched the live source and passed the isolated rehearsal.
- Post-migration file `m1-2026-12-18T04-02-19.088Z.dynbackup`, ciphertext SHA-256 `a84a65325f7ed2febcbf3012995bdce5d8b20955c6bea3ab6bd1449286e44a4b`. Verified authentication, archive digest, isolated restore, all ten datasets, schema and access tests, and live comparison.
- The new files use the existing recovery key. Off-device copying of these two new files remains open. Keep the separately stored key apart from them.
- For an immediate cross-version check, `node scripts/foundation.mjs compare-foundation <foundation-filename>` compares the five preserved data sets with live values, excluding migration history. Future Auth activity can legitimately change the result.

## M2 local recovery

Run from the repository root with the existing protected key and a verified M1 archive in the operator vault.

```sh
node scripts/foundation.mjs rehearse-m2 m1-2026-12-18T04-02-19.088Z.dynbackup
```

This local-only command verifies the original ten datasets, applies the M2 migration in a socket-only restore, and compares all prior fields before adding a local migration marker. It inserts synthetic teams, a borrowed participant, scores, a reshuffle, a correction and an archive via the actual RPC. A second clean cluster restores the encrypted in-memory export. Checks cover all 13 datasets, including soft_teams, games and game_players, plus event counters, the extended private journal, indexes, invoker view, triggers, grants and policies. A rolled-back drill restores Game 1, retries its original submission, allocates Game 3 and checks access denial. The rehearsal retains no new backup.

After separately authorized hosted migration, use the existing backup, verify and compare modes with the resulting m2-prefixed filename. Require the 13-set match and M2 integrity message. Verify separate off-device custody of the current pre- and post-release archives and recovery key. Preserve older versions. Never restore the M1 copy over live M2 data. The existing Auth subset and logical recovery limitations still apply.

## Pre-M2 archive · 2026-12-18 UTC

- File in the protected operator vault     `m1-2026-12-18T04-47-29.446Z.dynbackup`
- Ciphertext SHA-256     `b32d7aa746fa3d6dbf7859ce103e37072d62ba53c53600fddf89cd51d4f734cd`
- Fresh hosted export, authentication, isolated M1 restore, two local M2 rehearsals, encrypted M2 round trips and hosted M1 comparison passed. See [release evidence](M2-VERIFICATION.md).
- Owner confirmed off-device storage of this archive and separate key custody before M2. Use this filename for the next compare or rehearse-m2 instead of the historical example above. If the source changes, refresh and reverify the export before migration.

## Hosted M2 archive

- 2026-12-18 UTC · `m2-2026-12-18T04-55-20.651Z.dynbackup`
- Ciphertext SHA-256 `43d64e6c406b485953cb5e3d90b50655c6f563a504ccac25b88691fb958b58ba`
- Verified encrypted authentication and digest, isolated restore of 13 datasets, schema and permissions, live comparison and separate isolated synthetic game exercise. Pending separate off-device copy confirmation.
- The first stock PostgreSQL 18 restore rejected Supabase pg_attver on quoted "position". The compatibility filter now handles quoted and plain simple column identifiers for that exact metadata statement. The same archive passed after this local-only fix. No dump or hosted schema was rewritten.
