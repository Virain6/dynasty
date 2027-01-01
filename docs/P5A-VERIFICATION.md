# P5A · Shared scoring database foundation · local checkpoint

Base commit 5eb9f66. [Architecture](P5-ARCHITECTURE.md) · [migration](../supabase/migrations/20270101173000_live_foundation.sql) · [API tests](../test/live_api.py) · [atomicity test](../test/p5a.sql).

The proposal does not assign numbered P5A substeps. This report maps the six requested parts to the local database changes below. All shared entry points require an operator-enabled group. The migration inserts no enablement rows, backfills no gameplay and changes no frontend or statistics code. No hosted access, hosted migration or deployment. Shared scoring stays disabled.

## P5A.1 · Storage and rollout

Five relations in dynatasy_private use RLS without browser policies. Anonymous and authenticated roles have no direct grants. live_enabled is empty by default. A row permits registration and access to existing shared courts. Its allow_starts boolean defaults to false. Only a separate, deliberate operator action can allow starts. There is no client enablement RPC.

live_devices stores account, group, signed session ID, credential digest, expiry and revocation time. live_courts holds immutable game submission identity, event sequence baseline, draw provenance, controlling device, epoch, revision, active and credited sides, optional scores and result ID. A partial unique index admits one unfinished game per event. live_actions stores accepted commands and receipts by group/request and unique court/revision. live_transfers records proposals, dispositions and timestamps, with a single pending proposal per court. Accepted actions are append-only through the API. Privileged database operators remain a trust boundary.

## P5A.2 · Membership and device authority

- live_register(g, device, proof) requires a current group membership, a signed session_id claim, a device UUID and a separate 32-byte random proof encoded as 64 lowercase hexadecimal characters. Future clients must generate it securely. The server stores only SHA-256 of the proof. Never put proof in URLs, localStorage, analytics or logs. Protect RPC bodies and redact gateway errors before rollout.
- The same authenticated session, device and proof can repeat registration without extending expiry. A different session cannot inherit a registration. The approved lifetime is 12 hours. Inactivation or removal revokes registrations even after membership returns. Expired or revoked devices require new registrations. Session binding is a possession check, not hardware attestation. A copied access token and matching proof are sensitive together.
- live_snapshot(g, court) allows current members to follow a known court without claiming a player or registering as scorer. For active or completed courts returns game state, history, current device ID, revision, epoch and limited transfer state. For an abandoned court returns only court ID, event ID, revision and status. No credential, account, private recovery reason or raw journal. The result ID points to the current official record after corrections. Historical live actions represent what happened during scoring.
- All public RPCs have restricted execution and empty search paths. Mutation checks derive the actor from auth.uid(). No data comes from a client-supplied actor, group role or authority flag.

## P5A.3 · Commands and consistency

live_command(g, device, proof, request_id, command) requires a stable request UUID. Every command includes op, event, revision and epoch. Subsequent commands require court. Start uses revision and epoch zero. Replies contain the court ID, resulting revision and epoch, scores and optional result reference. The server rejects extra keys, including client actor overrides. Validate the submission against the same credentials before replaying an exact receipt. Changing the device or payload under a used request UUID conflicts. After a lost response retry the exact request and refresh the authoritative snapshot. Once abandoned, only an exact abandonment retry returns its original receipt. Older gameplay retries conflict. Never treat the older receipt as the latest state.

Membership and feature locks precede device validation, request serialization, event lock and court lock. Revision protects against concurrent edits. Epoch fences earlier controllers after handover. Invalid commands roll back. Permission failures use 42501, stale state PT409 and invalid inputs PostgreSQL validation errors. On a lock timeout or transaction abort use the same action ID and reconcile first. The database cannot detect unsent edits on another device.

## P5A.4 · Scoring and participant credit

| Operation | Payload and effect |
| --- | --- |
| start | Current event sequence and draw in sequence and draw, plus nonempty a and b player UUID arrays. Optional source_a and source_b are distinct valid one-based team numbers. The event must be in progress. The first lineups represent actual play. Pregame changes belong before this boundary. |
| point | side A or B and points 1, 2 or 3. The opposing side starts at zero on the first point. |
| adjust / reset | Supply both nonnegative integers as a and b to adjust. Reset restores two nulls. Both leave an audit entry. No target score rules. |
| lineup | Replace both current lineups. Validate active group players, no duplicates and no crossing opposing sides, including previously credited substitutes. Union same-side credit once, including re-entry. No attendance or default team changes. |
| finish | winner A or B. Reject tied scores or a mismatched winner. For a changed draw supply its current revision as reviewed. The original source revision and actual credit remain intact. A scoreless game keeps nulls. |

The live game key becomes the ordinary submission ID. The existing atomic M2 writer still validates the game, IDs and source teams. A failure after inserting game rows also rolls back participant rows, event sequence, court closure and journal. No live point enters analytics. Only committed ordinary games count. No aggregation or championship code changed.

## P5A.5 · Handover and assisted recovery

The controlling device can offer to a different registered active target. Only the target may accept or decline. The sender or current writer may cancel. A pending proposal freezes scoring and finishing. After two minutes an explicit expire command by a party or active owner releases the freeze. Resolution requires transfer equal to the proposal's request UUID. A late accept fails. The proposer must still have a valid session and membership at acceptance.

An active owner can propose recover with a target and nonblank reason of up to 256 characters, including when the old scorer is unavailable. The receiving device must explicitly accept. An owner may nominate their own registered device. The old controller has no unilateral mutation authority after acceptance. Both steps are audited with actor, device, old and new authority, reason and times. These defaults are approved. No device is promoted automatically. An unavailable pending party may require waiting for expiry.

### Terminal states and audited abandonment

Only active courts occupy the unique open slot and block a run status change. A completed court requires a result and completion time. An abandoned court requires the authenticated actor, server timestamp and nonblank reason, with neither result nor completion time. Neither terminal state can be reopened or transferred.

Use the explicit abandon operation with the court ID, expected epoch and revision, and a 1–256 character nonblank reason. Require a valid registered device belonging to the current controller or an active group owner. Ownership permits abandonment without taking over scoring. An owner can close a stranded court even when a handover is pending. The same transaction invalidates pending offers, retains the unfinished scores, current sides, all credited IDs and original action journal, and appends the terminal audit event. No official result, sequence number, soft team, attendance change or statistic is written. No reason or abandoned lineup is included in spectator responses. There is no automatic timeout abandonment.

The event lock protects a fresh opaque live_generation UUID issued on every abandonment. The booking version also advances to invalidate stale close requests. Read the marker from the current authorized run snapshot. For that event, subsequent shared starts must include generation and new ordinary game commands must include reviewed_generation. Null or absent is valid only before the first abandonment. Always review the original draft against fresh state before creating a new request. Never silently attach a new token to an old submission. This marker enforces freshness independently of the official game counter. It grants no access.

## P5A.6 · Compatibility and recovery

The original save_play_change function moves into the private schema with browser execution revoked. Its public wrapper preserves the argument and return contract. Ordinary runs remain unchanged. An open shared court blocks competing game creation even with a sequence supplied. A database trigger blocks ending or cancelling that run. Existing corrections, archival, restoration and completed request retries remain available. After a shared game, new ordinary games on that event require reviewed_sequence matching the event counter. Earlier clients cannot safely add games there. Update clients before enabling any group. Do not enable shared play on an event still in use by old clients.

For a later release, verify Foundation through P4 migration parity and the encrypted pre-change backup on a restored copy. P4 has its own approval gate. Rehearse the complete migration atomically, including function relocation and grants, then refresh the API schema cache. Compare prior rows, grants, old clients and all 18 backup datasets. Never expose the private schema. Migration SHA-256 is 92fadaf204f17e1e4cecd3bf94098365fe545ca37aade5ee609e8ea0ce5db81c.

To pause, disable allow_starts first, retain snapshot access and settle outstanding courts through recovery, finalization or explicit authorized abandonment. Verify result keys, sequences, credit, transfers and audit parity. Remove enablement only after draining. An emergency full cutoff also freezes recovery and requires controlled re-enablement. Keep the compatibility guards and journals. Forward-fix the affected functions in a reviewed migration. Never drop history, remove authority checks or overwrite newer games. A database restore must keep shared access closed until restored device credentials and pending control are reconciled. Never invent a winner to clear a stranded court.

## Verification

- Exercised controller and independent owner abandonment, unauthorized devices, blank and oversized reasons, stale revisions, exact retries, conflicting reuse, pending transfer invalidation and terminal rejection. Injected failure at journal insertion and verified rollback. Compared games, analytics inputs, attendance and teams before and after abandonment. Tested stale starts and ordinary saves with unchanged official sequence, successful fresh games, ordinary completion and run closure.
- Expired the active scorer registration with a confirmed point and substitution. Checked that it lost write access, then used a reasoned owner request and separate acceptance. The new controller retained the same scores, history, lineups, participant credit, sequence and draw. No takeover before acceptance.
- Raced finish against abandon and required exactly one successful terminal command. The tests accept either legal outcome and verify official row counts. Rerun the barrier variant on native PostgreSQL before release.

- PostgreSQL 18 initialization failed before database startup on the Mac's System V shared memory limit. Docker Desktop was unavailable. No kernel settings or existing clusters were changed.
- Used temporary PGlite 0.6.4 and pglite-socket 0.3.5 outside the project with real PostgREST, one pooled connection, isolated Unix sockets and synthetic signed identities. As in P5, the harness expanded psql includes and translated the M2 fixture's psql variable into a RETURNING expression. DYNASTY_SERIAL_TEST=1 skipped the native lock barrier. All migration, permission, fault injection, API, browser and post-write checks passed under serialization.
- Competing starts, retry of one action, rival same-revision points, duplicate accept and concurrent finalization were dispatched from independent HTTP callers. Observed one open game, one accepted revision per action, one winning device and one official game on retry. This does **not** establish simultaneous database execution.
- Native gate remains open. Run npm run test:integration with PostgreSQL 15+, PostgREST, Chrome and DYNASTY_SERIAL_TEST unset. The harness holds an event row in a separate transaction and requires two active API backends waiting on locks before releasing it. Confirm the parallel overlap message. Check deadlocks, timeouts and real Supabase JWT session binding before release.
- Covered anonymous, inactive, wrong-group and same-account alternate-device denial, expiry, membership revocation and reactivation, transfer decline/cancel/expiry, owner recovery, stale epoch, rollback after the game insert, scoreless games, re-entry, changed draw, legacy writes and historical correction/archive/restore. The backup metadata query returned all 18 relation labels on synthetic data. Native encrypted dump and isolated restore remain release gates.
- Lint, typecheck, 55 unit tests, 42 browser tests, production Pages build, bundle scan and whitespace checks passed. The synthetic 1,100-game browser regression remains included. No shared transport or physical-device testing. Keep the physical iPhone, VoiceOver, installed PWA, outdoor readability and hosted second-account gates.
