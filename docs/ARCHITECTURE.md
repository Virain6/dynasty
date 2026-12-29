# Architecture

## Proposed stack and boundaries

React + TypeScript + Vite PWA, Tailwind/shadcn UI, Recharts for charts. Static frontend on GitHub Pages. Supabase supplies PostgreSQL, authentication and data API. No custom Express server required initially. The app is a single private group; avoid building multi-league administration, but scope records to the group for membership authorization.

```text
Mobile / desktop browser (PWA)
  -> React feature screens + local drafts
  -> typed data access / query cache
  -> Supabase Auth and data API / transactional RPCs
  -> PostgreSQL constraints, RLS, derived stats
```

Suggested source layout (adapt to existing repo):

```text
src/
  app/                 routing, shell, providers
  features/
    auth/              sign-in and membership
    events/            calendar, home list, event details
    players/           roster search, create/edit, profiles
    attendance/        compact and expanded manager
    teams/             soft teams, generation and editing
    games/             editor, history and corrections
    stats/             rankings, profiles, charts
  domain/              pure algorithms, validation, metric definitions
  components/          shared accessible UI
  lib/                 typed Supabase client and data helpers
  types/               generated DB types and domain contracts
supabase/
  migrations/          versioned schema, policies and functions
  seed.sql             synthetic development fixtures only
 tests/                integration and end-to-end tests
```

Use strict TypeScript. Keep server/query state separate from ephemeral UI and drafts. A query-cache library is optional; prefer simple invalidation patterns. Domain algorithms should be independently testable. Use a database aggregation/view or RPC for shared stats once raw data volume justifies it; avoid storing counters on players.

## Authentication and authorization

Implemented client flow: individual Supabase Auth accounts, Google sign-in with persisted sessions and explicit approved membership. Google confirmed in D13. PKCE uses the app root for callbacks and restores the requested hash from session storage. The production worker precaches static files only. A trusted group does not require a distinct admin UI for routine operations. Every approved member has equivalent CRUD permissions for players, events, attendance, soft teams and games. An owner can manage membership and destructive maintenance. Player profiles can exist independently of accounts, and optional user-to-player linkage is not an authorization mechanism for normal CRUD.

- All private tables must enforce membership via RLS. No anonymous read/write; signed-in but unapproved users cannot access group records.
- Restrict each policy by group membership, including insert/update checks; enforce group-consistent relationships. Never use editable profile/user metadata for authorization.
- Member self-approval and role escalation must be impossible. Owner bootstrap/invitations use a privileged, audited mechanism; do not expose privileged credentials to client.
- Views exposed through API must respect underlying authorization (e.g. security-invoker views where supported). Prefer invoker RPCs; any elevated function must have explicit authorization checks, tightly scoped grants and hardened search path.
- Browser config contains only URL and public/publishable client key. A frontend password prompt is not a security boundary. If a shared password is chosen later, enforce it server-side with rate limiting and proper sessions; avoid shared credentials where possible.
- Static assets and source bundles are publicly downloadable on Pages; never embed private roster, game records or secrets.
- Verify provider docs and current versions when implementing. Do not create accounts, projects or alter live services without authorization.

## Data operations

| Operation | Expected boundary |
| --- | --- |
| Create player/event | Validated insert with membership policy |
| Create player + confirm attendance | Atomic RPC or equivalent transaction |
| Set RSVP | Upsert keyed by event/player; validate status |
| Replace soft teams | Atomic replace with event revision check, validate memberships/duplicates |
| Add game | Atomic result + participants insert, idempotent client submission ID |
| Correct game | Atomic replace with expected version, audit before/after |
| Archive/restore game | Transactional soft delete/restore, stats invalidation |
| Read stats | Authorized derived views/RPCs or pure calculation from complete filtered records |

Concurrent edits: guard destructive replacement with a version or expected updated timestamp; return conflict and offer reload rather than silently losing changes. Unique submission IDs prevent retries duplicating a game, but separately entered duplicate games need a warning/undo, not automatic deduplication by roster/score (legitimate rematches happen). Use server ordering/sequence allocation for games. Store audit actor and timestamps; exclude archived games from stats.

## PWA and deployment

- Configure Vite base for actual GitHub Pages path, e.g. `/dynatasy/` for a project site, not necessarily for a custom domain. Use hash routing initially or another verified Pages-compatible deep-link strategy.
- Configure SPA auth callback and OAuth redirect URLs for exact local and deployed URLs. Validate sign-in on iOS home-screen app as well as Safari/desktop.
- Manifest, icons, theme colors, service worker/app shell, install instructions; test update behavior and stale bundle handling. Do not cache authenticated API responses in shared Cache Storage. Private data remains behind auth.
- Offline: allow shell to load and clearly indicate unavailable data. Preserve an in-memory draft while retrying; durable offline write queue is deferred. No false save confirmation.
- CI: pinned dependencies/lockfile, lint, typecheck, unit tests, build; e2e in test environment. Deploy static output only. Public build-time env variables configured through CI; never include secret keys.
- Keep migrations separate from static deployment; use explicit development/production environments. Back up/export data periodically and test restore. Free-tier quotas, inactivity policies and feature limits must be verified before deployment; zero ongoing cost is a goal, not guaranteed.

## Observability

Simple error boundaries and actionable user errors. Log operational failures without exposing secrets or private rosters. Audit mutations in database. Monitor failed saves, slow stats queries and deployment/auth errors. Start with minimal instrumentation; add telemetry only when needed.

## Deployed baseline

The project site uses `/dynasty/` and hash routing. The Pages workflow builds on PRs and manual runs. Only manually requested publication from the default branch can deploy. The database migration and owner bootstrap already exist. See [Foundation review](FOUNDATION.md) before changing provider settings. Browser configuration requires a publishable key and an HTTPS origin (loopback HTTP for development). No privileged key is required for the app.

## M1 implementation boundaries

- `src/main.tsx` handles auth and routing. `Events.tsx` and `Players.tsx` contain reusable views and local form drafts. `tokens.css` owns design values and `style.css` consumes them.
- `domain.ts` implements ordering, calendar, Toronto time conversion, search and confirmation rules. `rows.ts` is generated from the migrated local PostgreSQL catalog. `data.ts` encapsulates RPC calls. `useRuns.ts` owns snapshots, revalidation, retry keys and messages.
- The small private group loads a single authorized snapshot. Revisit volume before adding game history. No private API response enters service worker storage. On a network error the previous view is hidden with drafts retained in memory. Account change and access denial remove private views. Refresh on foreground, reconnect, save and demand. Retry an unconfirmed operation with unchanged fields before leaving the page. Reload discards in-memory drafts and retry keys except for Run Mode (below).
- The workflow tests the migration and two browser identities with an isolated PostgREST binary pinned by checksum. The owner confirmed the M1 workflow and Pages release at 3bf1ec8. See the [M2 implementation](M2-PLAN.md) for event-specific reads and draft handling.

## M2 local modules

EventPlay owns the event workflow. TeamBuilder holds private previews. GameEditor copies the selected defaults or actual game into its own draft. The play domain module handles distribution, immutable moves, ranking available substitutes and result validation. Web Crypto supplies random words at the browser boundary. The usePlay hook coordinates event reads, rejects late responses, and freezes an uncertain command and UUID until retry. The data module calls PostgREST. After a confirmed write the event and card counts refresh. Manual refresh, reconnect and foreground checks reuse M1 access handling. There is no live subscription or offline queue.

The event snapshot loads all games for one event. The group snapshot carries counts only. Revisit pagination and group-wide player locking if real usage warrants it. The database shipped before the M2 frontend. The proposed [M3 read path](M3-PLAN.md) keeps analytics outside game recording.

## Local M3 statistics

Stats loads separately on its route. The read in src/data.ts returns a single range snapshot. src/stats/analytics.ts validates IDs, results and sides, orders appearances, builds league and player indexes and calculates splits independently of React. Stats.tsx owns filters, request identity and return position. Display.tsx and Profile.tsx render the results. Date changes and refreshed runs invalidate the earlier response. Retry reads fresh data. No analytics storage, service worker API cache or aggregate writes. See [scale measurements](M3-VERIFICATION.md).

## D1 presentation boundary

The HTML bootstrap validates a new device-only dynasty.appearance.v1 preference before paint. Appearance.tsx controls a native dialog and updates the root theme and motion attributes. CSS follows the live OS scheme when requested. Storage failure leaves appearance usable in memory. The app stores only theme and reduced motion here. Auth and domain storage keys are unchanged.

Home.tsx consumes the existing schedule and confirmed helpers. No new data fetch or analytics load occurs on Home. Theme tokens retain aliases for earlier screens. Font URLs resolve under the Vite base, with WOFF2 in the app-shell precache. Only approved production icons and local fonts belong under public/. Keep handoff assets outside the build.

## D6 Run Mode

RunDetails opens the court with ?court. EventPlay reuses usePlay for membership-checked snapshots and atomic writes. RunMode renders court.ts transitions. courtStorage retains a draft with IDs, scores, undo history, source and reviewed revisions, game sequence and submission UUID in sessionStorage scoped by account, group and run. No player names, API snapshots or credentials enter that draft. Clear it on confirmed save or access loss. Recovery needs the same tab, storage availability and fresh authorization. This is no offline queue.

Check for a saved UUID, new sequence and changed team revision before submission. Warn on matching outcomes even with sides reversed. A different scorer can still save the same real-world game concurrently with a different UUID. See [D6 verification](D6-VERIFICATION.md).

## D7 recaps

RunDetails passes the authorized event snapshot to RunRecap. recap.ts verifies scope, reuses analyze and groups named teams by draw. No persisted aggregates. usePlay reloads after an acknowledged write. The share dialog calls poster.ts only on demand, waits for bundled fonts and the Summit image, and creates an in-memory PNG. The preview and download share the same blob. Replace it when inputs change and revoke its object URL when disposed. Use file sharing only when supported. No service-worker cache entries for private outputs.

## D8 directory and profiles

Players shares one authorized All Time stats_snapshot per load with the open profile, keyed by permanent player ID. Stats passes its current league and range. No second directory profile query, analytics counters or new database objects. playerFacts.ts derives leaders, recent runs, milestones and comparison history. PlayerForm remains the versioned group edit flow.

PhotoControl is retained outside the production interface for future work. When mounted it decodes a selected JPEG, PNG or WebP (up to 8 MB) to a 192px square preview in group-scoped React memory. No upload, browser storage, API caching or public URL. Reload, sign-out or group teardown discards previews. Durable sharing would need authenticated private object access, per-group membership and edit checks, metadata validation, cleanup, recovery and authorization tests. Do not infer ownership from display names or Google account details.

### D9 filtered views

The existing authorized snapshot supplies game results and the run list provides location by event ID. season.ts filters and reuses the analytics engine before deriving comparisons. SeasonViews and PairSummary render the results. No new service, persisted summaries or permissions are needed. For groups of three to five, a request exceeding 200,000 subset contributions returns a narrow-filter prompt instead of partial rankings.

### D10 device storage

The existing auth listener supplies a React context with the signed-in account ID and available display name and email for rendering. Do not infer roster ownership. Basketball preferences use a versioned account key in localStorage and a separate write-once entry per newly saved run ID. Only option values are copied into the new storage payloads. These keys separate UI preferences and grant no access. The existing appearance key and court draft keys remain unchanged.

A booking draft reads defaults once. Save still submits the existing event command. Only after successful creation do we store local run controls. A local write failure is reported separately from booking success. Missing, unsupported or unreadable values fall back to standard controls. Clearing site data removes local choices. There is no offline queue, sync or hosted settings table.
