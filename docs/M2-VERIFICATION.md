# Milestone 2 release verification

**Released and complete · 672cbac.** Owner confirmed push, GitHub Pages deployment and successful physical iPhone verification. See the [approved plan](M2-PLAN.md) and [recovery runbook](BACKUPS.md).

## Implementation by phase

| Phase | Delivered |
| --- | --- |
| 2A · Schema | Additive migration `20261218043024_teams_games.sql` adds soft assignments, games, actual participants, scoped reads, RLS, composite references, sequence and revision checks. Existing migrations remain unchanged. |
| 2B · Writes | One restricted save_play_change transaction per command. A private attendance trigger coordinates the existing M1 write RPC with team saves. Journal images preserve the actual participants and result before and after a correction. |
| 2C · Builder | Secure rejection sampling and Fisher–Yates, fill-first target four, explicit count or even distribution, manual setup, moves, swaps, stale review, copy and native sharing. Sides at or below half target or above target get a warning. A preview never replaces defaults until saved. |
| 2D · Recording | Each Add game reads the latest saved defaults. Open drafts survive refresh and require review on conflicting changes. Two saved sides preselect. Additional players are ordered by resting confirmed, other confirmed and other available. Existing players can join just the game. Inline confirmation persists independently. |
| 2E · History and integration | Event history uses immutable sequence numbers and actual lineups. Corrections preserve game identity. Archive and restore change the active count without deleting results. Home, Events and Stats navigation and design tokens remain. No rotation, predictions, derived statistics or stored player win/loss totals. |
| 2F · Verification and recovery | Local database, HTTP, browser, generated types, build and encrypted restore checks below. |

Migration SHA-256 for local review is `0b59b5184e89e1579d9f5b544cd3611a314a57e181ea4b2d75ab93102d51704b`.

## Evidence

- `npm run lint`, `npm run typecheck`, `git diff --check` and `PAGES_BASE=/dynasty/ npm run build` passed. Generated PWA shell contains 12 precache entries. Static inspection found no secret-key value or credential-bearing database URL in the output. The Supabase library contains a literal key prefix. Git tracks the example environment file only among environment, key and backup files.
- `npm run types:db` reproduced src/rows.ts. PostgreSQL 14 rejected invoker-security views. The harness requires 15+ and uses the installed PostgreSQL 18 tools on this Mac.
- `npm test` passed 10 tests across three files. M2 covers the planned size matrix, duplicate rejection, all six three-player permutations, rejected RNG values, immutability, swaps, moves, stale differences, substitution order and paired score rules.
- `npm run test:integration` passed on isolated PostgreSQL 18, PostgREST and Chrome. Auth was simulated with locally signed test identities. No hosted endpoint or real league fixture was used for application tests.
- SQL checked empty and duplicate sides, foreign players, missing or contradictory winners, mixed, fractional, tied and negative scores, retained archived players, rename, cancellation, game-only participation and correction restrictions. A forced failure on side B rolled back the game, sequence, participants and journal. The original request key remained usable.
- HTTP covered anonymous, unapproved, inactive, active member, owner and another group. Direct mutations were denied. Revoking an active membership blocked reads and replay with the same token. Concurrent duplicate submissions produced one ID, distinct games got separate numbers, conflicting replacements and correction versus archive produced one success and one conflict. RSVP versus replacement preserved a valid ordering and prevented reapplying an obsolete pool.
- All four Playwright tests passed, including existing M1 flows and two 320px contexts for M2 with light and dark modes. Keyboard activation, copy fallback, reconnect, lost response, stale review and page width were checked. A stale preview stayed blocked through manual reassignment.
- The deterministic browser run saved 4/4/3 from eleven Yes players, excluding No, Maybe and unanswered. Game 1 borrowed player 5 for side B and saved a scoreless B win. Game 2 reset to the three-player side. Another member reshuffled during the draft. Keeping the original sides produced an 11–7 A win. Reload preserved both games. Correcting Game 1 to 11–9 with player 6, archiving and restoring preserved its number. Additional cases recorded a custom 3v4, a game-only participant, a confirmed player and a new guest. With two saved teams an unsaved preview did not affect the three-action scoreless flow. An explicit repeat created a separate game.
- `rehearse-m2` passed against the encrypted M1 archive dated 2026-12-18 04:02 UTC. All ten prior datasets matched after migration. The second isolated restore matched all thirteen datasets and schema checks. The drill verified correction history, restoration, replay, next sequence and access denial. This exercises an existing backup. It does not establish current hosted parity or create a new off-device copy.

## Pre-migration review · 2026-12-18 UTC

**Hosted M1 unchanged.** The linked project reference matches the session pooler, local frontend and live Pages asset `index-BFBKUHWm.js`. The TLS-verified read-only connection reported PostgreSQL 17.12 and one active owner. The CLI and database history agree on 20261217210229 and 20261217222624. No collisions were found for the new tables, view, explicit indexes, columns, functions or attendance trigger. The pending file matches the SHA-256 above. Existing migrations have no Git changes.

`supabase db push --linked --dry-run` exited 0 and listed only `20261218043024_teams_games.sql`. This previews the pending list. Execution was tested exclusively on disposable PostgreSQL 18 restores. Hosted 17.12 supports the required PostgreSQL 15+ security-invoker view. Provider ownership, locks and runtime grants remain hosted release checks.

**M1 contract.** The live bundle uses run_snapshot and save_run_change and has no M2 RPC dependency. The snapshot remains an invoker JSONB function with no arguments. Event metadata and game_count are additive. The write contract remains save_run_change(g uuid, request_id uuid, command jsonb) returning UUID. A second local rehearsal compared the authenticated owner's normalized M1 snapshot fields, write function definition and auth.schema_migrations before and after migration. Identical fingerprints. The restored M1 guest and retry exercise passed with the attendance trigger installed. No live sign-in or production mutation was used.

**Recovery evidence.** The [fresh archive](BACKUPS.md#pre-m2-archive--2026-12-18-utc) passed authentication, digest, isolated restore and hosted compare. Both drills preserved all ten original datasets, including players, events, attendance, memberships, group, both private logs, migration history and Auth users and identities. Only newly added fields were excluded from legacy row comparison. The migration contains no Auth or membership writes. After the preservation check, isolated synthetic records passed the encrypted 13-dataset round trip, game audit, archive restoration, retry, next sequence and access denial. No synthetic data was sent to Supabase.

### Security, operational risk and recovery

- All three new tables use active membership RLS and authenticated SELECT only. The view and event read use invoker rights. Browser roles cannot directly execute the private trigger. The public definer write is a sensitive entry point. Its empty search path, qualified relations, active membership lock before replay, actor-bound request ledger and explicit group checks must remain intact. Verify deployed ownership, grants, advisors and API behavior after approval.
- Composite foreign keys protect event, player and game boundaries. Unique keys cover assignments, lineup positions, participant identity, sequence and submission. Checks enforce positive positions, winner and paired consistent scores. The RPC validates nonempty disjoint sides and writes results, participants and audit atomically. Explicit indexes cover both directions of group-scoped references and the partial journal lookup.
- Schedule a quiet window. Event and journal DDL, trigger creation and a conventional partial journal index can wait for locks or briefly block writes. Later saves serialize per event and share-lock the small roster. Monitor contention, full-event history size and private audit growth. Avoid simultaneous record entry during cutover.
- If the export drifts or migration history changes, stop and verify a fresh backup and preview. On an execution failure inspect actual schema, grants and ledger before any retry. Keep Pages on M1. Pause entry if integrity is uncertain, preserve the current state separately and diagnose on an isolated restore. Prepare a reviewed forward repair, reconcile any later writes by stable ID and request ID, and obtain approval before production changes. Never reset, drop M2 data, overwrite live rows with the older archive or blindly repair migration history.

## Hosted database release · 2026-12-18 UTC

The owner confirmed separate off-device custody of the pre-migration archive and key and approved the hosted migration. Link, pooler, frontend configuration, M1 backup checksum and live comparison matched. The final dry run listed only the reviewed file. The CLI applied 20261218043024 once. Linked history now matches all three local versions.

- All ten prior dataset fingerprints matched immediately after migration and again after browser checks. Comparisons omitted only the new history row and new event/journal fields. One active owner remains. Existing events have initial counters and no saved team metadata. All three new tables stayed empty.
- Verified 28 validated constraints including two event checks, 14 valid ready indexes, three authenticated SELECT policies through own-active membership, enabled lock_pool trigger, invoker game_lineups view and read-only client grants. Private changes remains inaccessible. All four installed or replaced function body hashes match the reviewed SQL. All have empty search paths and postgres ownership. Only the write RPC uses definer rights among those four. Neither browser role can execute the private trigger function.
- Anonymous HTTPS requests to eight tables, the view and four RPCs returned 401 / 42501. The updated local verification page used a real owner session. Only the active owner and league were visible. M1 and M2 reads, both snapshots and game_lineups returned scoped 200 responses. Both write RPCs rejected invalid own-group commands with 400 / 22023 and unrelated groups with 403 / 42501. Read-only database role checks also confirmed no raw writes and no visibility with an unknown subject. No successful live basketball writes were attempted.
- Safari initially showed a cached older shell. A fresh Pages tab with a query parameter loaded M1. Refresh, Events, Stats roster search controls and Home rendered with the persisted session. Verify normal service worker upgrades on device before release.
- [Post-migration archive](BACKUPS.md#hosted-m2-archive) authenticated, restored and matched all 13 datasets and checked metadata. Synthetic games, corrections, archival, restoration and replay passed in a second disposable restore only.

### Hosted advisors

No errors. The [authenticated definer warning](https://supabase.com/docs/guides/database/database-linter?lint=0029_authenticated_security_definer_function_executable) covers both restricted write RPCs. Retain membership and group checks before replay. [Leaked password protection](https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection) remains disabled with email login disabled. Revisit before enabling passwords. [RLS without policies](https://supabase.com/docs/guides/database/database-linter?lint=0008_rls_enabled_no_policy) on the private changes journal is intentional.

Performance information covers two [attendance foreign keys](https://supabase.com/docs/guides/database/database-linter?lint=0001_unindexed_foreign_keys), the [membership log without a primary key](https://supabase.com/docs/guides/database/database-linter?lint=0004_no_primary_key) and [unused indexes](https://supabase.com/docs/guides/database/database-linter?lint=0005_unused_index) including the new indexes on empty tables. Monitor after use. No extra DDL applied.

## Release candidate · 2026-12-18

The owner completed manual functionality testing of the local M2 frontend against hosted Supabase and reported all functional tests passed. The attendance interface observation is recorded in [UI feedback](UI-FEEDBACK.md) for M4. No visual or functional change was requested.

Final checks passed on the release candidate. ESLint, TypeScript, 10 Vitest tests, isolated PostgreSQL and PostgREST regressions, all four Playwright tests and the production PWA build at /dynasty/ succeeded. The staged Git index and production build passed checks for operator password exposure, privileged key patterns and backup files. The earlier empty-table checks and encrypted backup describe the state before manual testing.

## Release closeout · 2026-12-22 UTC

The owner confirmed the release and identified exactly three synthetic games. The event had been rescheduled. Original creation times, sequence, version, scores, winner and side sizes matched the prior review. Each was archived through the signed-in M2 interface. Three before/after audit entries matched their actors. The event showed zero active games and a Restore control for each archived game. All 24 participant rows remain. Before and after fingerprints matched for events, players, attendance, shared teams, participants and game content outside archive/update metadata.

The active-game predicate returned zero games, zero distinct played events and zero participant results after cleanup. Archived rows remain available to game history. Restoring a test game would make it eligible again. No live restoration was performed. Recovery was exercised on isolated fixtures during release testing. [M3 exclusion checks](M3-VERIFICATION.md) passed in isolation.

Safari initially showed an older shell. A fresh navigation loaded M2. Include cached-client upgrade checks in future releases. Keep [attendance feedback](UI-FEEDBACK.md) for M4.

## Open operational checks

- [ ] Confirm off-device copy and checksum of the [verified M2 archive](BACKUPS.md#hosted-m2-archive), with separate key custody. The archive predates manual gameplay and cleanup. A [fresh M2 backup](BACKUPS.md#m3-pre-migration-archive) now covers gameplay. The owner confirmed off-device custody of that December 26 copy and separate key storage. See the December 27 archives for subsequent exports.
- [ ] With consent at the first member invitation, verify unapproved, approved and revoked hosted access, including replay denial in the same session. Preserve the owner. Local role simulations and hosted owner checks cover different cases.
