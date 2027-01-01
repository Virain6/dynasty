# Database design

Foundation introduced groups, memberships and private audit. Players, events and event_attendance are released with M1. Teams and games are migrated on the hosted database. See the [M2 contract](M2-PLAN.md) and migration 20261218043024. The log records the database session user, operation and row changes. Use individually attributable operator sessions for live onboarding. Browser roles have read-only access to their own active memberships and matching groups. Codex should implement versioned PostgreSQL migrations and verify constraints/RLS in a test database. Use UUID primary keys unless an existing project convention warrants otherwise. Timestamps are timestamptz; UI uses event timezone (default America/Toronto).

## Relationships

```mermaid
erDiagram
  GROUPS ||--o{ MEMBERSHIPS : authorizes
  GROUPS ||--o{ PLAYERS : contains
  GROUPS ||--o{ EVENTS : schedules
  EVENTS ||--o{ EVENT_ATTENDANCE : records
  PLAYERS ||--o{ EVENT_ATTENDANCE : responds
  EVENTS ||--o{ SOFT_TEAMS : defaults
  PLAYERS ||--o{ SOFT_TEAMS : assigned
  EVENTS ||--o{ GAMES : contains
  GAMES ||--o{ GAME_PLAYERS : snapshots
  PLAYERS ||--o{ GAME_PLAYERS : participates
```

Six basketball tables implement the three primary entities (players, events, games). Groups, membership and audit are supporting infrastructure, not UI entities.

## Core tables

| Table | Fields (logical types) | Constraints / notes |
| --- | --- | --- |
| `players` | id, group_id, display_name, aliases (text[] optional), avatar_url optional, roster_type (regular/guest), archived_at, created_at, updated_at, created_by | Nonblank trimmed name, stable ID; name not unique; warn on possible duplicates |
| `events` | id, group_id, title, starts_at, ends_at nullable, timezone, location nullable, notes nullable, status (scheduled/in_progress/completed/cancelled), target_team_size default 4, soft_team_revision, game_sequence_counter, created_at, updated_at, created_by | End after start; positive target size; multiple events on same day allowed |
| `event_attendance` | group_id, event_id, player_id, status (yes/no/maybe/pending), updated_at, updated_by | PK(event_id, player_id); missing row = unanswered; only yes joins pool |
| `soft_teams` | group_id, event_id, team_number positive int, player_id, position positive | PK(event_id, player_id); team_number identifies an event-local default group; position is required for stable display |
| `games` | id, group_id, event_id, sequence, winner_side (A/B), score_a nullable, score_b nullable, source_team_a/b nullable, source_soft_revision nullable, lineup_kind, submission_id, version, archived_at, created_at, updated_at, created_by, updated_by | Unique(event_id, sequence); unique(group_id, submission_id); source teams are informational snapshots, not mutable FKs to defaults |
| `game_players` | group_id, game_id, player_id, side (A/B), position positive | PK(game_id, player_id) prevents duplicates across either side; references actual players, not soft teams |

A separate soft-team group table is unnecessary for MVP if teams are represented by numbered assignment rows. Empty teams cannot be represented by this schema; require nonempty saved soft teams, and represent custom/empty sides in a local game draft. If persistent empty teams or custom labels are needed later, introduce a team header table and migrate without changing saved game lineups.

### Supporting tables

- `groups`: id, name, created_at. Initial app has one private group; seed only through authorized setup.
- `memberships`: group_id, user_id (Auth identity), role (`owner` or `member`), approved/active state, optional linked_player_id, timestamps. Unique(group_id, user_id). Only owner/privileged onboarding can change role or approval. Do not conflate member identity with player identity.
- `audit_log`: id, group_id, actor_user_id, action, entity_type, entity_id, before/after JSON as needed, created_at. Restrict reads and prevent client tampering; write in mutation transaction or trusted triggers/functions. Audit only necessary data; no secrets.

All group-owned references must be group-consistent (composite FKs with unique group/id keys, or equally strong database constraints). Use restricted FK deletion for historical player/event records; archive instead of cascading deletion through valid games. `created_by` and `updated_by` must be set/validated by trusted database context, not user-supplied arbitrary IDs.

## Database invariants and transactions

1. A saved game has exactly two nonempty sides and a winner in A/B. Enforce cross-row checks in a transaction/RPC or deferred constraint mechanism, not only in UI. Ordinary clients must not bypass atomic game operations through raw table writes that leave invalid records.
2. Scores: both null, or both nonnegative integers; unequal and winner consistent. MVP disallows ties. Enforce using a check that handles NULL explicitly.
3. Same player appears at most once in any game. Uneven sizes allowed. Source soft team labels are optional.
4. `game_players` is the historical source of truth. Changes to event attendance or soft teams cannot cascade into it. Name changes display current name via ID join; historical alias/name snapshots are optional later.
5. Game save checks event/group membership and participants belong to group. If a nonconfirmed participant is added, the UI offers a separate M1 confirmation or an explicit game-only choice; never silently omit them from game. Archived players may remain in existing games, but restoring them is required for new games.
6. Soft-team replacement validates unique players and confirmed pool, updates revision atomically. If attendance changes later, retain existing defaults and mark stale (derived by comparing assignments with confirmed pool or a saved attendance revision). Reconciliation is explicit.
7. Allocate sequence safely within event (lock/update event counter in transaction). Idempotency key survives retries. A correction increments version; reject stale version. Preserve sequence for archived games.
8. Audited archive/restore; a cancelled event with existing valid games must not silently erase those results. Event deletion with games is restricted; cancel with confirmation and keep history, or explicitly archive games if erroneous.

## Example of game snapshot

```json
{
  "event_id": "example-event",
  "sequence": 1,
  "source_team_a": 1,
  "source_team_b": 3,
  "winner_side": "B",
  "score_a": null,
  "score_b": null,
  "participants": [
    {"player_id":"p1","side":"A"}, {"player_id":"p2","side":"A"},
    {"player_id":"p3","side":"A"}, {"player_id":"p4","side":"A"},
    {"player_id":"p5","side":"B"}, {"player_id":"p6","side":"B"},
    {"player_id":"p7","side":"B"}, {"player_id":"p8","side":"B"}
  ]
}
```

Example IDs are schematic, not database seed values. p8 may belong to a resting soft team; the actual game credits p8 a win on B. The next game loads defaults again.

## Read model and indexes

Build a canonical authorized participation relation joining valid games to game_players and events. Fields: player_id, game_id, event_id, game order/time, side, won, score_for/against nullable. Use this for individual and pairwise statistics. Pairwise teammate records join on game_id and same side with distinct player IDs; opponent records join on game_id and opposite side. For league duo aggregation use one canonical ordering of IDs to avoid double count.

Suggested indexes: events(group_id, starts_at); games(event_id, sequence); games(group_id, archived_at); game_players(player_id, game_id); attendance(player_id, event_id); memberships(user_id, group_id). Add others based on measured queries. Use date range filtering based on event start (MVP), deterministic game order by event start, sequence and game ID. Avoid storing wins/losses directly in player rows.

## Security and verification

Enable RLS on exposed tables and secure views/functions. Test anonymous, unapproved, member and owner access; cross-group IDs must not pass. Restrict direct writes to multi-row data where necessary; use authorized RPCs with explicit checks and narrow grants. Test transaction rollback, concurrent sequence allocation, stale edit conflicts, retry idempotency and orphan prevention. Use synthetic fixtures and migrations; confirm backup/restore before production data collection.

## M1 migration contract

`20261217222624_players_events_attendance.sql` adds players, events, event_attendance, an index on memberships(group_id) and a private changes journal. The Foundation migration and existing membership rows are unchanged. The generic table sketch above includes future fields. M1 omits aliases, avatars and game/team fields. Events use America/Toronto, stored UTC instants and explicit status. Each mutable record starts at version 1. A missing RSVP has expected version 0. Clearing writes pending to preserve revision history.

- Authenticated clients have SELECT only under RLS. Membership visibility is inherited from Foundation. `run_snapshot()` is a stable invoker read that requires exactly one visible group. Each snapshot includes archived players for historical attendance.
- `save_run_change(g, request_id, command)` is the only client write path. It uses a fixed empty search path, qualified relations and an active membership lock before elevation-dependent writes. It derives identity from Auth, scopes every edit by group and version, checks composite foreign keys and locks player state during confirmation. Direct browser writes and anonymous RPC execution are denied.
- The private journal stores actor, command, target, request key and timestamp in the write transaction. A transaction-scoped advisory lock serializes the same key. Exact retries return the original ID. Changed commands, actors or stale versions return HTTP 409. A guest and initial Yes either both persist or both roll back. Cancellation and archive do not delete attendance.
- A synthetic 2,000-group EXPLAIN chose memberships_by_group. The existing primary key still serves user-first checks. Generate selected read-model types with `npm run types:db` after schema changes.

## M2 hosted migration

`20261218043024_teams_games.sql` requires PostgreSQL 15+ for the invoker-security lineup view. The existing snapshot adds a count of active games per booking. The event RPC returns a consistent roster, attendance, teams and history. Only authenticated active members may see group rows. Ordinary clients have SELECT access through RLS and no direct mutations.

`save_play_change(g, request_id, command)` locks the active membership, serializes request IDs across M1 and M2, then locks the scoped event. The attendance trigger takes the same event lock, including for inline guest confirmation. Team and game writes take shared player locks in UUID order for the small group. Metadata versions, team revisions and game versions are independent. Every command validates group ownership. The server derives actors, timestamps and event-local game sequence. Exact retries return the original entity. Stale versions or conflicting replays return PT409.

Creation includes the reviewed revision and optional source revision. The source revision can be older after explicit review. The journal supplies source assignments for labeling only. Actual ordered sides always come from game_players. Corrections atomically replace sides and results while retaining sequence and submission ID. Archive preserves all rows. The private changes journal records before and after state. No participant aggregates exist. The schema sketch above includes future fields outside the current migrations.

## M3 local migration

20261226064328_stats_snapshot.sql adds public.stats_snapshot(from_time timestamptz, until_time timestamptz). Nullable bounds are inclusive lower and exclusive upper. Invalid ranges raise 22023. Stable invoker rights, empty search path and authenticated-only execution preserve RLS. Exactly one visible membership supplies the group, otherwise the result is null. The JSON object includes group_id, players, events and active games with actual side IDs from game_lineups. Exclude archived games before counting or pairing. No write grants, tables, counters or M2 API changes. Apply only with separate release approval.

## P4 · Local booking proposal

Migration 20261230223000 adds nullable events.cancellation_note and event_attendance.removed_at. A removed row is pending with a retained version. Filter the marker when listing the roster and reuse that version when adding back. Existing pending rows remain explicit No response. The versioned save_run_change accepts remove and an optional initial player response, constrains live edits and protects cancellation and future restoration. Keep RLS, membership verification and request replay. Deploy the database before new clients only after separate approval and backup rehearsal. Older clients may display removed players as unanswered. [Historical deletion](P4-HISTORICAL-RECOVERY.md) requires separate changes.

## P5A · Local, disabled by default

[Migration 20270101173000](../supabase/migrations/20270101173000_live_foundation.sql) follows P4. See [RPC contracts, private tables and compatibility](P5A-VERIFICATION.md). The validated ordinary game writer is now private behind a guarded wrapper. No data backfill. Native parallel tests and backup rehearsal are mandatory before promotion.

P5A uses explicit active, completed and abandoned states. Only active courts block new games and ending the run. Abandonment rotates the nullable public event freshness marker live_generation and increments the booking version, with no change to the official game counter. Reasons, actor, final unfinished state and transfer invalidation remain private. See [terminal state contracts](P5A-VERIFICATION.md#terminal-states-and-audited-abandonment).
