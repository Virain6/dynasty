# Option D · technical assessment only

The policy is approved. No run deletion, deletion migration, new role, recovery screen or destructive endpoint is included in P4 booking. Cancellation keeps the event visible in history. Removing an RSVP retains its concurrency version. Neither operation deletes history.

## Authorization matrix for deletion and recovery

Every Allow requires a verified active membership in the event group at execution. Creator means the authenticated user who created the event. A player identity conveys no authority. A revoked creator or owner, wrong-group member, unapproved user and anonymous request always fail.

| Original state | Other active member | Active creator | Active owner |
| --- | --- | --- | --- |
| Future scheduled | Cancel first | Cancel first | Cancel first |
| In progress, including an empty run | End first | End first | End first |
| Past scheduled or completed, no retained games | Allow | Allow | Allow |
| Cancelled without games, any date | Allow | Allow | Allow |
| Otherwise eligible, one or more retained games | Deny | Allow | Allow |
| Otherwise eligible, archived games only | Deny | Allow | Allow |
| Deleted | Same rule using retained games and original status | Same | Same |

The M2 test fixture demonstrates a cancelled booking with retained games. The P3 snapshot's visible game count excludes archived games and is unsafe for this decision. Never infer permission from this count. A deleted cancellation returns to Cancelled. Only a separate future-booking restore can schedule it.

## Proposed database and API work

1. Add a separate versioned migration after booking. Preserve status, event ID, creator, child IDs, RSVP versions, soft draws, sequence counters and individual game archive flags. Add paired nullable deleted_at and deleted_by with a consistency check and partial group/deletion-time index. Increment the event version in both directions. Record immutable before/after deletion state, actor, server time, request ID and resulting revision in the private journal or a private append-only audit relation. No automatic purge or cascade.
2. Foundation restricts membership reads to the caller’s active membership. M1 event creation already captures auth.uid(). M2 run_snapshot omits created_by but authenticated direct event reads currently grant table SELECT. Replace broad projections with explicit safe columns and tighten grants or expose safe views. Avoid to_jsonb(event) leaking future columns. Return capabilities and a minimal, group-scoped Recently Deleted summary through narrowly granted RPCs. Use a safe actor label. Never expose auth metadata. Limit all definer functions to a fixed empty search path, fully qualified objects, verified caller and group, explicit grants and no dynamic SQL from input.
3. Reuse the request journal keyed by group and request. Lock current membership, request and parent event in consistent order before child checks. Compare actor, request payload, expected version, current state and retained games including archived ones under the lock. Game mutations can change the impact preview without changing the ordinary event version. Include a server-calculated child revision token covering game IDs, versions and archive state in confirmation. Reject stale preview and require fresh confirmation. Identical retries return one outcome after rechecking active authority. Reject conflicting reuse.
4. Modify both save_run_change and save_play_change, including player-plus-RSVP, remove, RSVP, team, edit, correction, archive and restoration paths. Existing definer writes bypass RLS. Check the locked parent explicitly, deny writes while deleted and guard old clients after restoration with a lifecycle revision. Update lock_booking consistently. Audit lock ordering for player/booking deadlocks. Concurrent end/delete and game/delete must serialize or return a refreshable conflict. A losing write leaves no partial rows.
5. Filter ordinary event and all child SELECT policies, including participants via the parent game. Keep game_lineups security invoker. Test run_snapshot, event_play_snapshot and stats_snapshot as well as direct reads. The statistics snapshot joins eligible bookings and filters archived games. Omit both the event and its games together. Keep account, group and lifecycle boundaries on recovery storage, tab state, cached snapshots and deep links. Invalidate stale Resume and score drafts on refresh, hide deleted recaps, cancel late reads and re-fetch standings, relationships, streaks, records, earned milestones and history. No championship writes.
6. Confirm with date, time, venue, retained and eligible game counts, actual unique participants, known draw teams and impact. Show denial reason without creator IDs. Recheck conflicts and authorization on restore. Preserve existing status and identifiers. Never insert copies or independently unarchive a game.

## Verification and release gates

- The P4 unit fixture simulates exclusion and return of whole snapshots in the existing analytics engine. This is statistical feasibility evidence only. No hosted data or real deletion was used.
- Before implementation approval, resolve the questions below. Then run every matrix cell on isolated PostgreSQL and authenticated PostgREST, including mid-session revocation, denied direct SELECT and DML, archived-only histories, competing writes, journal replay, stale versions, lifecycle cache invalidation and restoration of cancelled bookings. Assert preserved row counts and audit actor, and compare lineups, standings and milestones after restore. Test legacy and installed clients.
- Extend encrypted backup checks to include lifecycle data and audit relations. Verify a fresh encrypted backup, isolated restoration, schema and journal parity, then rehearse migration and dry run separately. Keep existing policies in force during rollout. If a defect appears, disable lifecycle writes and forward-fix while keeping exclusion policies. Reverting to the old read policies could reveal deleted records. Never drop metadata, purge records or overwrite live gameplay from backup.

## Decisions to confirm before implementing history

- Recommend showing Recently Deleted only to members who can restore that record. Use “You”, “Group owner” or “Group member” until safe display names exist.
- Recommend a past booking becomes eligible at scheduled end or, without an end, after the Toronto day closes. Hold future-dated completed anomalies for owner review. Confirm handling of these boundary cases.
- Recommend warning on schedule conflicts and allowing explicit restore after review. Never silently shift dates. Decide whether a historical schedule conflict should block recovery.
- A device cannot detect another device’s unsaved game. Recommend blocking local unsaved play and asking the actor to check other devices. Keep lifecycle revision checks mandatory for later submissions. Confirm the minimum supported installed-client version before rollout.
