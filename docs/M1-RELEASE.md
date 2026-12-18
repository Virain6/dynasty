# M1 database release review · 2026-12-17

**Released and complete.** [Commit 3bf1ec8](https://github.com/Virain6/dynasty/commit/3bf1ec8) contains the M1 database and frontend changes. The owner confirmed local functionality against the hosted database, push, successful GitHub Actions deployment and physical iPhone PWA verification. The Foundation smoke test below predates the frontend release.

## Pre-migration evidence

- The CLI link, local frontend and deployed Pages bundle target the same healthy dynasty-dev project in us-east-1, PostgreSQL 17.12. Auth settings confirmed Google enabled and email disabled. The owner confirmed Google login.
- Both the hosted migration table and `supabase migration list --linked` showed only 20261217210229 applied. No conflicting table, explicit index or RPC names were found. One active owner remained. No M1 tables or group index were present after the preview.
- `supabase db push --linked --dry-run` exited 0 and listed only `20261217222624_players_events_attendance.sql`. Reviewed file SHA-256: `6dbd085f8e5937a78be46b34921a5b7ce1787c677d7d74d4d12fb3fa2fb32e7b`. This checks the pending file list. It cannot prove hosted execution permissions, locking or runtime behavior.
- The [backup rehearsal](BACKUPS.md) executed the exact migration locally on PostgreSQL 18 from both the original and refreshed Foundation exports. Groups, memberships, membership log, migration history, Auth users and identities matched before and immediately after SQL execution. A synthetic M1 dataset passed a second encrypted restore with all ten row sets matching. Restored role ownership and provider-specific metadata limitations are documented in the runbook.
- At preflight the Foundation bundle read memberships by user ID and had no M1 RPC dependency. The restored application role passed the same group lookup after the migration. The existing site can stay live on Foundation during database verification. Post-migration smoke tests are recorded below.
- Local SQL and PostgREST checks and three Playwright tests passed, including role isolation, duplicate requests, concurrent edits, and same-token revocation with synthetic users. Hosted second-account testing is deferred until inviting the first member. Never revoke the sole owner.

## Expected database delta and review

- Three empty public tables and one private changes journal. No seed data, record rewrites, Auth DDL, changes to Foundation policies or membership writes. A standard index on memberships(group_id) is the only direct addition to a Foundation table. Its build can briefly block membership writes. Schedule a quiet window.
- Additional explicit indexes support active roster lookup, group/start time and reverse attendance lookup. Primary and unique constraints provide their own indexes. Composite foreign keys keep event/player attendance within one group. The per-event/player primary key prevents duplicates. Status, type, name, timestamp order, size and positive version checks are enforced. The active-roster index may see little use while the client searches complete snapshots.
- All three public tables have RLS and authenticated SELECT only. Visibility depends on the existing own-active membership policy. No direct client writes. The private changes journal uses RLS and no client grants. Keep the private schema unexposed.
- Both RPCs revoke default public and anonymous execution, allow authenticated execution and fix the search path to empty. The invoker snapshot expects exactly one active membership. Multiple memberships yield no snapshot. The elevated write function uses qualified relations, checks and locks the active membership before replay, derives the actor from Auth and restricts edits by group and expected version. Request IDs bind to group, actor and command. The audit journal retains command data including names and notes, so protect its backups and review retention as records grow.
- Elevated functions are sensitive to future edits. Review the deployed owner, execution grants, provider advisors and actual RLS behavior before enabling client writes. Keep fixtures and test mutations local.

## Hosted result · 2026-12-18 UTC

The final checksum matched the reviewed file. The last linked dry run showed only 20261217222624. After explicit approval the CLI applied it once to dynasty-dev. The linked history now matches both local versions. No seed, reset, rollback or frontend publication occurred.

- The earlier backup differed in auth.users. A refreshed [encrypted archive](BACKUPS.md) passed rehearsal and matched the live source before execution. Afterwards all five preserved datasets matched exactly, including groups, memberships, membership audit, users and identities. Only migration history was expected to advance. One active owner remains.
- Verified three public tables and private changes journal, four explicit indexes, six constraint-backed indexes, 23 validated constraints, three SELECT policies and RLS on all four tables. Authenticated clients have read-only table access through RLS. Neither client role can read the private journal.
- The hosted body hashes of both RPCs matched the reviewed SQL. Both have empty search paths and authenticated execution only among browser roles. The postgres-owned write function verifies the authenticated ID and locks active membership for the requested group before any replay or mutation. Edits use group and revision filters. Composite foreign keys prevent cross-group participant links.
- Anonymous direct requests to all five public tables and both RPCs returned 401 / 42501. A real Google owner session saw only its league and active membership, read each M1 table and the scoped snapshot with 200, reached validation in its group (400 / 22023), and was denied for a random unrelated group (403 / 42501). No successful live mutation was attempted. Players, events, attendance and journal stayed empty. Positive writes, rollback and retry were verified on the isolated M1 restore.
- Safari opened the existing Pages site with a persisted session and navigated Home, Events and Stats. That smoke test used the Foundation membership query. The later M1 deployment and iPhone check are recorded above.

## Hosted advisor review

- Warning for [authenticated execution of a definer function](https://supabase.com/docs/guides/database/database-linter?lint=0029_authenticated_security_definer_function_executable). Intentional single write entry point. Retain the explicit guard and test group isolation whenever it changes.
- Warning for [leaked password protection](https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection). Email authentication is disabled. Review before any password provider is enabled.
- Information for [RLS without policies](https://supabase.com/docs/guides/database/database-linter?lint=0008_rls_enabled_no_policy) on changes. Intentional default denial for clients.
- Performance information covers [two attendance foreign keys](https://supabase.com/docs/guides/database/database-linter?lint=0001_unindexed_foreign_keys) without exact composite indexes, the [membership log without a primary key](https://supabase.com/docs/guides/database/database-linter?lint=0004_no_primary_key) and [four unused indexes](https://supabase.com/docs/guides/database/database-linter?lint=0005_unused_index). Event-first and player-first indexes already support individual ID lookups. Evaluate group-leading indexes and audit identifiers separately as data grows. No additional DDL was authorized.

## Operational follow-up and recovery

1. Copy the latest encrypted files off-device separately from the recovery key.
2. At the first member invitation, verify unapproved, active and revoked access using the same hosted session with consent. Preserve the owner.
3. If migration execution fails, stop. Inspect the transaction outcome, schema and history before any retry. Do not assume rollback or manually mark it applied. If committed but the new client fails, keep or restore the Foundation frontend and preserve all data. For an exposure, restrict the affected new RPC or grants through an approved emergency correction. Fix forward with a reviewed migration.
4. If corruption is suspected, pause writes, preserve a fresh encrypted snapshot, restore a known-good archive in isolation and reconcile newer rows and Auth identity links before an explicitly approved recovery. No automatic down migration, table drops, live reset or blind backup overwrite.
