# P5 · Proposed shared scoring and identity contracts

P5 local courtside remains the default. [P5A](P5A-VERIFICATION.md) implements the disabled database foundation locally. Transport, client integration, identity and photos remain proposals. [Approved experience](design/P5-TEAM-GENERATOR-RUN-MODE-IDENTITY.md).

## Shared court

Keep local play as the default. Offer an explicit Start shared game operation. An authenticated watch URL or QR contains only an opaque court identifier. After Google sign-in, recheck access before returning any venue, roster or score. Use the same group membership requirement for viewing and scoring, independent of any player link.

| Private relation | Important fields and constraints |
| --- | --- |
| live_courts | Group and event FK, stable court UUID, status, game UUID, immutable starting draw revision, reviewed revision, current sequence, scorer account, scorer device session, authority epoch, monotonically increasing revision, confirmed snapshot and final game reference. One active court per event via a partial unique index. Only completed courts have official results. Abandoned courts retain private evidence. |
| live_actions | Court and group FK, action UUID, actor, epoch, expected revision, accepted revision, type, validated payload and server time. Unique court/action and court/revision. Keep point corrections, reset, substitutions and history changes append-only. |
| transfers | Court, offering device, receiving member and device, epoch, revision, expiry and state. One pending transfer per court. |
| live_devices | Short-lived authenticated device sessions bound to group and account. Bind writes to a verified session credential rather than a client-supplied device name. Never put that credential in a watch URL. |

1. Expose narrowly granted snapshot and command RPCs. Deny direct table access. For privileged functions use a fixed empty search path, qualified relations, explicit execute grants and server-derived auth.uid(). Lock membership, event and court in a consistent order shared with game and lifecycle operations. Recheck status and permissions on every operation, including retries.
2. Check an already accepted action against its actor and exact payload before accepting a retry. Reject reused IDs with changed content. Require the current writer, epoch and expected revision for new actions. Return canonical state on conflict. Serialize point increments and corrections, preserve credited participants through bench and re-entry, validate no duplicate or opposing IDs, and keep display flips local.
3. Use the live game UUID as the final submission ID. Factor the existing save_play_change game validation and journal into one transaction with the final state transition, game row, participants, audit and next-game revision. One immutable result reference per live game. Reject competing ordinary game submissions while sharing and block ending or deleting an open court. Preserve authorized corrections through history. A fresh next game copies the latest eligible defaults. Keep live events out of statistics.
4. Start with revision polling while visible and refresh on focus. Optionally add membership-authorized Realtime invalidations after measuring latency and cost. Always fetch on revision gaps. No shared caching of snapshots. On lost connectivity show last confirmed totals and timestamp to viewers. Distinguish a scorer's pending changes, preserve the local queue by account, group, court, game and epoch, and retry only after comparing acknowledged IDs and base revision. Stop on disagreement. Never silently merge or finalize offline.
5. Offer handover only with an empty queue. Freeze edits pending acceptance, expire or decline without changing control, and accept under lock with current membership, device and epoch rechecks. Increment epoch once and reject the old writer. Revocation stops reads and writes and clears local views. Lost devices or divergent offline edits require review. No automatic takeover. Keep existing local-only results available for independent runs.

## Private identity and photos

- Store current player_links with unique (group_id, user_id) and (group_id, player_id), composite membership and player FKs, version and timestamps. Store private link audit records separately. A snapshot exposes only the caller's link and occupied player indicators. Never return other accounts or emails. Store Skip and You/Group preferences by account and group.
- Claim, switch and unlink in one transaction per operation with request journal, expected link version, membership check and ordered player locks. Permit active regular players only. A unique conflict returns an actionable already-linked message and keeps the old link. No confirmation by name alone. Unlink changes no historical rows or privileges. Guard existing player mutation paths against non-owner name edits and linked guest conversion. Keep unlinked management and ordinary group actions available.
- Create the linked creator's Going response inside the new booking transaction, including duplicates, without copying previous attendance. Use existing version checks for personal RSVP and Undo. Unlinked members retain current screens. Invalidate account-scoped caches when changing links, signing out or losing access.
- Store a private photo manifest keyed to the group, player and link generation. Require current linked ownership for writes. Use unique, opaque, immutable object keys, private group-scoped reads and no shared PWA caching. Prefer authenticated reads with short-lived in-memory object URLs. Validate byte size, actual decoded format and pixel bounds on a trusted service, re-encode a bounded avatar without metadata and reject unsafe inputs. The camera and library use the same crop and validation path.
- Stage replacements separately. Recheck ownership and version before swapping the manifest, preserve the old image on failure, and reconcile orphaned uploads. Revoke the former image immediately on switch or unlink, with explicit notice. Physical removal timing, disputed claims and backups need approval. Never show the former owner's image on a new claim.
- Derive You views by permanent ID through the existing analytics engine. Preserve explicit comparisons, provisional labels, ties and actual participant credit. Use Toronto season boundaries and recompute after corrections. Suppress before/after changes if ordering is uncertain. No championship inference.

## Rollout and reversal

Rehearse on isolated restored data first. Inventory older clients and all existing write RPCs, including the proposed P4 upgrade. Capture encrypted backups and verify schema, data and private photo object recovery separately. Add empty relations and compatible read contracts behind disabled features. Backfill no claims or scores. Gate older clients before enabling shared play. Roll out linking and photos independently. On failure stop new sessions and uploads, reconcile active work and return to local play only once shared games are settled. Retain journals, access guards, final IDs and object manifests. Never drop live records or revert to permissive legacy writes.

Required future evidence includes two separate authenticated devices, revoked access, simultaneous transfers, replay after lost acknowledgements, offline divergence, forced disconnection, duplicate finalization, shared next-game transition, claim races, failed switch, guest denial, renamed profiles, private image replacement, former-owner denial, object cleanup and account isolation. Test personalized fixtures including missing scores, ties, ambiguous chronology and historical exclusions. Local device tests do not verify these contracts.

## Approval requested

- Confirm the shared-session compatibility gate and acceptable polling delay. Owner-assisted recovery is approved with a reason and separate acceptance, including self-nomination. Automatic takeover is excluded.
- Confirm whether inactive owners reserve their claim and how disputed claims, archival and demotion should be handled. Recommend reserving the claim pending review and requiring unlink before demotion.
- Confirm immediate photo detachment, cleanup delay, backup retention, accepted formats and upload limits. Recommend no inherited photos, a bounded private quarantine during disputes and a separate approved deletion policy.

## Phased implementation plan

Each phase below is proposed. Seek approval before implementation. Keep code review, permission to migrate a hosted project and permission to enable a feature as distinct checkpoints. No phase requires starting P6.

### 1. Baseline and compatibility

Inventory the deployed schema, pending P4 migration, RPC grants, active PWA versions, storage policies and recovery tools. Record baseline row counts, stable IDs, game lineups, attendance, audits and fixture analytics. Test the current and previous client on an isolated restored copy. Agree on minimum versions, feature switches, recovery authority and retention. Verify current provider limits and documentation before choosing transport or storage.

Exit when a clean install, upgrade and rollback rehearsal preserve the local scoring path and prior records. Stop on schema drift or an unverified backup. Do not activate features through client version detection alone.

### 2. Shared court persistence and authorization

Prepare an additive versioned migration for the four private relations above. Index event/group lookups, open status, pending transfers, writer session, revisions and foreign keys. Add versioned read, start, act and finalize RPCs, regenerate types and extend backup parity checks. Ensure all existing game and event entry points acquire the same event lock and enforce the active-court restriction. Never infer a shared game from an old local draft. Keep regular local play available outside shared sessions.

Run native PostgreSQL races with independent sessions for simultaneous starts, point retries, double finalization, a concurrent regular submission and run closure. Verify one result and participant set, unchanged soft teams and no statistics before finalization. Deny anonymous, wrong-group, inactive and noncontrolling writers. If checks fail keep creation disabled and retain any journals for inspection.

### 3. Authenticated following and reconnect

Build the shared client behind a separate switch. Keep the authoritative snapshot, pending actions and viewed history position distinct. Bind a same-tab recovery queue to the current session and clear access on account changes. Validate a watch link through membership after authentication. Begin with foreground polling, measure latency, battery and request volume on two devices, and return to the authoritative snapshot on focus or a missing revision.

Prove that a dropped response, refresh and reconnect cannot add a point twice. Test both devices offline, reordering, cached links after revocation, lose-and-regain connectivity, expired sessions and a new game while watching. Reconcile the real result from PostgREST. On transport failure fall back to explicit refresh and display stale status. Prevent independent duplicate saves for an unresolved shared court.

### 4. Handover and loss recovery

Add offer, accept, decline, cancel and expiry operations with one server-controlled authority epoch. Require both parties to reconcile first. Transfer pending game state, substitutions, current scores and undo history without transferring credentials. Reject old writers even if they reconnect under the same account. Use the approved audited recovery path. Require a separate decision for offline divergence.

Race acceptance with expiry, decline, revocation and finalization. Verify no change on decline, one accepted writer and complete history. Disable new offers on failure and expire pending transfers under lock. Never silently grant control to a spectator. Stop for a shared-scoring review before wider enablement.

### 5. Identity claims and optional personalization

Use a separate additive migration for links, privacy-safe occupancy reads, personal preferences and private audit records. Enforce the two uniqueness constraints and name ownership across old and new RPCs before exposing claims. Lock old and new profiles in stable ID order. Integrate onboarding, Skip, Settings and profile entry first. Then enable linked RSVP, creator Going, Home, team context, recap, standings and comparison defaults incrementally. Preserve group views and explicit selections.

Race simultaneous claims and switches. Verify failed replacement retains the prior link, guests cannot be claimed, and unlink never changes historical rows. Compare anonymous, unlinked, linked, revoked and different-group sessions. Test duplicate names, account switching, version-safe RSVP Undo, Toronto boundaries, ties, missing scores, archive and correction. Omit uncertain season deltas. Disable new claims or personalization independently if issues arise. Keep existing ownership guards and audits.

### 6. Private photographs

Proceed after ownership and retention approval. Rehearse a private bucket and manifest migration in isolation. Add scoped upload authorization, trusted image validation and processing, immutable replacement, stale-generation rejection and a retryable cleanup queue. Hold cleanup until retention and object backup rehearsals pass. Test camera, library, crop, zoom, initials and assistive controls on devices.

Attempt foreign reads, expired access, concurrent replacement and unlink during upload. Check oversized, malformed and metadata-bearing images, interrupted upload, failed replacement and stale caches. Verify old photos remain usable after failed upload but disappear from released profiles. Restore object bytes and manifest versions together in isolation. If interrupted, suspend new writes and cleanup, invalidate affected readers and use initials without exposing private objects.

### 7. Release decision and rollback rehearsal

For each independently approved feature, verify encrypted backup and isolated restore, native PostgreSQL concurrency, real two-device sessions, authorization, build exclusion, physical accessibility and the [P5 release gates](P5-VERIFICATION.md#required-release-gates). Record exact migration checksums, schema parity, previous-client results and operator recovery steps. Only after separate authorization, use staged enablement with server-side switches and monitor revision conflicts, duplicate submissions, delivery delay and access denials without logging private payloads.

Halt expansion on integrity or privacy failures. Stop new writes for the affected feature, preserve evidence, reconcile active courts and roll back compatible UI independently. Keep privacy restrictions and forward-fix persistent state. Rehearse recovery without hard deletion, blanket access grants or overwriting newer gameplay.
