# Foundation verification · 2026-12-17

The shell is deployed and meets the functional Foundation exit based on the combined evidence below. No live membership records were changed. The owner-session follow-up below includes denied write requests.

| Evidence | Result |
| --- | --- |
| Owner walkthrough | Local and hosted Google sign-in, persistence, refresh, navigation, iPhone installation, membership denial and restoration confirmed. |
| GitHub and Pages | Successful manual Actions run. App, entry script, registration script, manifest and worker served under /dynasty/. The entry used the configured project. No match for the local DB password or a full secret-key pattern in inspected scripts. This was a targeted scan. |
| Hosted database | Migration 20261217210229 recorded. Both public tables have RLS enabled. Authenticated users have SELECT only, limited to their own active membership and associated groups. Anonymous roles lack table access. Audit trigger enabled. The private log has no RLS but browser roles have neither schema access nor table grants. Keep it unexposed. |
| Hosted requests | Anonymous GET returned 401 for both tables. Read-only SQL using the authenticated role with owner and synthetic unknown subjects showed owner access and zero unapproved rows. |
| Isolated PostgREST 16.8 | Real HTTP requests using signed synthetic JWTs, local PostgreSQL and a stand-in auth.uid(). Both tables returned 401 anonymously, 200 with empty arrays for inactive and unapproved identities, and 200 with only authorized rows for member and owner. POST, PATCH and DELETE returned 403 for every authenticated identity. The same member JWT lost visibility immediately on deactivation and regained it after restoration. |
| Client checks | Lint, strict types, unit, SQL, direct API, Pages-base production build and two Chrome tests passed. Browser tests simulate provider responses and cover retry, callback, deep links, sign-out, narrow layout and offline shell. |

## Production follow-up

1. The owner disabled email authentication and confirmed Google login. A public hosted settings check on 2026-12-17 independently showed Google enabled and email disabled. The earlier password-protection advisory should be reviewed if password access is reconsidered.
2. The hosted owner session passed direct API verification. A separate identity is needed for unapproved, ordinary member and revocation coverage. See the owner-session results below.
3. Supabase flagged the [unindexed group foreign key](https://supabase.com/docs/guides/database/database-linter?lint=0001_unindexed_foreign_keys). The current primary key starts with user_id. Evaluate a group-leading index with M1 query plans. The audit actor is a database login and may be shared by dashboard operators.
4. Foundation backup and isolated restore passed on 2026-12-17. See [backup procedure](BACKUPS.md). Verify an installed iPhone picks up a new worker on the next authorized deployment. No hosted changes are required to review the M1 plan.
5. Before rendering private records, clear cached data on account change or denied access, recheck membership on foreground and handle failed reads without showing stale private data. The current shell contains no roster. Keep operator passwords outside frontend environment files. Only the two public Vite settings belong there.

## M1 operator checklist

The review above records the original hosted baseline. Locally the database password moved to a mode-0600, Git-ignored `supabase/.env.operator`. Vite does not load this file. Keep operator access out of frontend commands, build variables, screenshots and logs. Prefer an OS credential store for longer-term storage. Never paste secrets into chat. The local M1 migration includes the reverse membership index. The group index is present in the hosted M1 database. See [advisor review](M1-RELEASE.md).

### Authentication configuration

Google remains the only app login flow. The project owner changed the provider setting without changing membership. Keep exact redirect URLs and membership approval checks. No additional provider action is pending.

### Release checklist

- [x] [Hosted dry run and isolated M1 rehearsal](M1-RELEASE.md).

- [x] Verify owner reads and denied direct membership writes using a real hosted session.
- [ ] Deferred until the first member invitation, with consent. Verify hosted unapproved → member → inactive visibility using the same token. Never deactivate the sole owner. Recheck M1 relations separately after rollout.
- [x] Free-plan inventory reviewed, encrypted Foundation backup created and isolated recovery verified. Records, relationships, policies and audit checks passed. See [runbook](BACKUPS.md).
- [x] Owner confirmed separate off-device custody of the earlier backup and recovery key.
- [x] Applied only M1. Verified history, original records, owner access, anonymous denial, advisors, Pages navigation and encrypted M1 recovery. See [M1 release record](M1-RELEASE.md).
- [ ] Store the new encrypted pre- and post-migration archives off-device, apart from the existing recovery key.
- [ ] Run the new workflow on GitHub and verify physical iPhone sign-in, deep links, reconnect, refresh, installation updates and two-device attendance with authorized test data.

## Hosted owner session · 2026-12-17

The original local development-only [verification page](../test/hosted/index.html) used the existing signed-in browser session and publishable client configuration. It validated the user against Supabase Auth, then sent direct HTTPS requests to the linked hosted REST API without client-side user or group filters. It compared identifiers in memory and displayed only status and visibility summaries. The tab was closed after checking. No session credentials were copied into files, documentation or terminal output.

| Request | Observed result |
| --- | --- |
| GET groups | 200, exactly one league matching the membership |
| GET memberships | 200, exactly one active owner row belonging to the authenticated user |
| PATCH active flag | 403, PostgreSQL 42501 |
| PATCH role to owner | 403, PostgreSQL 42501 |
| DELETE membership | 403, PostgreSQL 42501 |
| POST active owner membership | 403, PostgreSQL 42501 |

PATCH and DELETE used a null user-ID filter that cannot match the primary key. POST supplied null primary-key fields. The checks require an explicit privilege denial. An empty successful response or a constraint violation would fail verification. The hosted authenticated role also lacked table write grants and column INSERT/UPDATE grants. A read-only post-check confirmed one active owner, one league, no ordinary memberships and one migration.

The user limited this run to the owner session. No second Auth account was created and no temporary membership was granted. An owner cannot demonstrate an actual ordinary-member promotion or loss of access without another identity. Hosted unapproved and inactive REST reads and same-token revocation remain open. The isolated PostgREST results above are supporting evidence only.

The developer page now checks M1 reads and invalid write commands instead of Foundation membership write probes. To use it, run the development server on 127.0.0.1:5173, sign in through Dynatasy, open /test/hosted/ on that origin and select Run checks. For a future second-account run use a separate browser profile. Retain the same verification tab without reload through each authorized membership transition. Expect 200 with no protected rows before approval and after deactivation, and only the matching member and league while active. Keep the owner active. Close the tab after the drill.
