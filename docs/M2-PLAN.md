# Milestone 2 — Teams and Games

**Approved and implemented locally.** See [verification and implementation notes](M2-VERIFICATION.md). Baseline [M1 release](M1-RELEASE.md) at `3bf1ec8`. Product rules come from [PRODUCT](PRODUCT.md), [DESIGN](DESIGN.md), [DATABASE](DATABASE.md) and [ANALYTICS](ANALYTICS.md). The choices below clarify the open cases.

## The courtside workflow

An approved member opens a booking, confirms 11 players, generates 4/4/3, saves and copies the teams to Messenger. For Game 1 the three-player team borrows someone from the resting team. The recorder picks the winner and saves without scores. Game 2 starts with the original three-player team. Reshuffling later changes future drafts only. Anyone approved can correct Game 1 from its actual participants, even if the event roster has since changed.

| State | Lifetime | What can change it |
| --- | --- | --- |
| Attendance | Shared per event | Explicit RSVP or inline confirmation |
| Soft teams | Shared per event, revisioned | Explicit Save teams |
| Game draft | Private, in memory | Recorder actions, including explicit reload |
| Actual participants | Saved per game | Audited correction to that game only |

M2 includes game counts and history. Defer rankings and analytics to M3, visual redesign to M4, predictive balancing to M5 and rematch consideration to M6. No Balanced control, ratings, automatic rotation, minute tracking, Messenger integration or offline write queue.

## Approved defaults

1. **Generate a preview, then save.** Reshuffle and manual edits stay local until Save teams. Save every eligible confirmed player once. Keep only the current defaults as live assignments.
2. **Fill first by default.** Use the event target (initially four), optional even distribution and explicit team count. Warn about short or oversized teams. Let the recorder decide.
3. **Review stale defaults explicitly.** Show additions and removals by name. Allow a game to proceed with reviewed or custom sides without forcing a shared reshuffle.
4. **Offer Confirm and add or This game only** for an active roster player without a Yes. Neither action silently edits shared teams. New guests use M1’s explicit create-and-confirm action. This persists even if the game is later discarded.
5. **Record one result per listed participant.** Never infer minutes. Allow uneven sides and missing score pairs. Require an explicit winner even when scores are entered. Keep the original game number through correction, archive and restore.
6. **Fresh drafts have fresh submission IDs.** Retry the same submission after an uncertain response. A similar previous game warrants a warning, never automatic merging.

## Existing implementation and design implications

| M1 observation | M2 response |
| --- | --- |
| `src/Events.tsx` renders `AttendancePanel` on `EventRoute`. `src/main.tsx` supplies hash routing and three tabs. | Insert Team builder and Games beneath attendance. Keep recording and correction under the event route. Retain the selected event, scroll and focus on return. |
| `src/domain.ts` includes archived players with historic Yes responses in `confirmed()`. | Retain that display. Derive a separate active Yes pool. Show archived confirmations explicitly with Restore or Clear response. Never silently drop a name. |
| `run_snapshot()` loads the entire group's M1 data. `src/data.ts` and `src/useRuns.ts` refresh after writes, foreground, reconnect and manual requests. | Keep the old contract usable. Fetch team defaults and games for one event. Send lightweight non-archived game counts for event cards, never every game's participants on Home. |
| `useRuns` keys retries by serialized payload. Identical results may be legitimate new games. | Keep a request UUID on each M2 submission, independent of content. Freeze the submitted payload until the outcome is known. |
| M1 uses versioned writes, private `changes`, a generated read model and strict backup inventories. | Reuse the security and journal patterns. Extend type generation, local SQL harness and restore guards together. Preserve both existing migrations and old archives. |

## A. Schema and access boundaries

One additive versioned migration after M1. No production fixtures, data conversion, hard deletion or modification of old migration files. Use UUID identities, database timestamps and restricted foreign keys. Keep M1 metadata edits independent of game sequencing and team revisions.

| Relation | Fields and integrity |
| --- | --- |
| `events` additions | Nonnegative `soft_team_revision` and `game_sequence_counter`, each initially 0. Last team save time and actor nullable before first save. Existing `target_team_size` remains the event preference. A builder override affects that generation only. |
| `soft_teams` | `group_id, event_id, player_id, team_number, position`. PK (event_id, player_id), unique (event_id, team_number, position). Positive numbers and positions. Contiguous nonempty teams enforced by replacement RPC. No placeholders for empty teams. |
| `games` | `id, group_id, event_id, sequence, submission_id, winner_side, score_a, score_b, source_team_a, source_team_b, source_soft_revision, lineup_kind, version, archived_at, created_at/by, updated_at/by`. Unique (group_id, id), (event_id, sequence) and (group_id, submission_id). Positive sequence and version. Source numbers and revision are nullable provenance only, with no links to mutable assignments. |
| `game_players` | `group_id, game_id, player_id, side, position`. PK (game_id, player_id) disallows duplicates within or across sides. Unique (game_id, side, position). Positive position. A or B only. References permanent players, independent of RSVP and defaults. |
| `dynatasy_private.changes` | Reuse group/request key, trusted actor, time, command and entity ID. Add nullable before/after JSON for M2 state, including ordered actual lineups, result, archive status and versions. Retain M1 entries unchanged. No client access. |

Every new reference to a player, event or game pairs group ID with the entity ID using composite foreign keys. Review indexes covering these references, event/sequence reads, ordered team membership and player participation. Use existing unique indexes where sufficient. Check query plans on synthetic data before adding redundant indexes.

**Result contract.** Both sides must have at least one distinct same-group player. Winner must be A or B. Scores must be both SQL NULL or both present, whole, nonnegative and within PostgreSQL integer range. Require the selected winner's score to be greater. Explicitly guard mixed NULLs in the database CHECK. Reject fractions before casting, ties, negatives, blanks on just one side and contradictory scores. A blank pair means unknown. Zero is valid, e.g. 11–0. Validate before replacing participants and verify final side counts inside the transaction. No browser role can write intermediate rows.

**Permissions.** Enable RLS on all new tables. Revoke default grants, allow authenticated SELECT only via active own-group membership policies. Keep private journal access closed. New event reads use invoker rights. For restricted writes, follow M1's explicit membership guard with locked active membership, empty search path, qualified objects, no dynamic SQL, authenticated-only execution and server-derived actors. Check scope before replay, including for revoked accounts. Enforce group predicates independently inside elevated functions. Owners and ordinary approved members share basketball permissions. Verify grants, advisors and cross-group failures before release.

## B. Transactions and concurrent use

The logical write operations below share one RPC, `save_play_change`, with commands `teams`, `game` and `archive`. Keep M1 write behavior intact. Reuse its request ledger and locking convention across operations so one key cannot represent two actions.

| Operation | Transaction and conflict behavior |
| --- | --- |
| `event_play_snapshot(event_id)` | Return current revision, players and attendance, ordered defaults and game records with actual sides in a consistent scoped read. Derive eligibility, differences and the archive view locally. Use event-scoped history initially, with sequence pagination if measured payloads require it. |
| `replace_soft_teams` | Lock the event, check expected team revision and compare the submitted ID set to the current active Yes pool. Reject unresolved archived Yes responses. Reject omitted, duplicate, archived, foreign or extra players and empty teams. Replace all assignments, increment revision once and journal in one transaction. Reject a competing save with 409 and keep the local preview for review. |
| `save_game` create | Lock the event, validate explicit sides, winner and scores. Increment its counter atomically and use the returned sequence. Insert game and both lineups and audit together. Failure rolls back counter, participants and audit. No update to soft teams. |
| `save_game` correction | Require game ID and expected version. Lock and check group, event and non-archived state. Capture previous result and participants, replace actual sides and result atomically, increment version and record both states. Preserve ID, sequence, submission and creation metadata. |
| `set_game_archived` | Accept an explicit desired state and expected game version. Archive or restore with actor, timestamp and audit. Never delete participants or reuse numbers. Prevent corrections while archived. Restoration uses saved participants even after archive of a player. |

- **Pool races.** Serialize pool-changing RSVP and inline guest writes with team replacement using the same event lock, including old M1 clients. A private trigger coordinates attendance writes without changing the M1 write RPC. Lock involved player rows in stable ID order for archive races. Recheck the full pool after acquiring locks. A later attendance or player change makes defaults stale by set comparison. No automatic rewrite. Regression-test M1 concurrency and rollback.
- **Retry and conflict.** Use a stable request UUID per operation, with creation request ID also serving as submission ID. Serialize retries before sequence allocation. Same group, actor and canonical payload return the prior entity ID without extra effects. Reuse with different content or actor fails. Lock in consistent order across commands. Retry transient failures with the original key. Stale edits show latest values beside the preserved draft and require explicit review before a new versioned attempt.
- **Ambiguous saves.** Disable repeat taps. On a lost response, retry unchanged or re-read by submission ID before accepting a new result. Keep the pending ID in memory. After reload show recent games for reconciliation before re-entry. No durable queue. Different IDs from two recorders may describe the same game. Warn on matching recent sides/result and allow explicit repeat or correction.
- **Open drafts.** An event refresh must never overwrite draft arrays. On a revision change offer Keep this lineup or Reload teams. Saving a reviewed older draft records its original source revision and exact IDs. Changed RSVP or archive state prompts explicit resolution. Never substitute the latest defaults on the server.

## C. Mobile team builder

1. Show the eligible count and event target beside Generate teams. Hide advanced options until expanded. Before generation surface archived Yes players. Require resolving each by restoring the player or explicitly clearing the response before applying teams. Offer a direct attendance action when fewer than two eligible players exist.
2. Validate a positive integer target and Auto or integer count 2 through N. Auto uses max(2, ceil(N / target)) for N ≥ 2. Fill teams to target then put the remainder in the last team. When N ≤ target split into two as evenly as possible. Even mode and manual count use quotient/remainder sizes, differing by at most one. Count takes precedence over target. Show sizes before applying and warn if exceeding target.
3. Shuffle a copy of unique IDs via descending Fisher–Yates. Draw each inclusive index from a uniform 32-bit Web Crypto value. Reject values at or above the largest multiple of the range below or equal to 2³², then take the remainder. Inject deterministic draws in tests. If crypto is unavailable, explain and allow manual assignment. Never fall back to biased sampling or use skill/history.
4. Slice once according to chosen sizes. Show counts and names. Tap a player to Move or Swap with another player. Support keyboard operation and accessible buttons. Permit temporary unassigned players in preview with prominent count. Require a complete partition before Save teams. Clearly label manual edits. Discard returns to the last saved revision.
5. On staleness, list newly eligible and unavailable names, retain visible old assignments and offer Reconcile or Reshuffle. Require review before sharing or starting from stale sides. Reconciliation keeps unaffected players in place. Reshuffle never commits by itself.
6. Share only the reviewed saved teams using native sharing or Copy. Format event date, numbered teams, sizes and names on separate lines. Disambiguate duplicate names using existing roster conventions. No automatic send or credentials. Offer selectable text when clipboard access fails.

## D. Recording and history

- Keep **Add game** visible beside Games even with the builder collapsed. On each tap refresh the saved event defaults. If exactly two teams exist, preselect both. With more, select two distinct teams. Offer Custom on either side even with no defaults. Never prefill from a previous game or an unsaved preview. Winner and both score fields start blank.
- Copy ordered IDs into independent A/B arrays. Tap to remove, move or add. Show active Yes players from resting teams first, exclude everyone already on either side and offer roster search. Changing a source after editing requires confirmation and must identify overlap with the other side. Preserve both sides until resolved.
- A nonconfirmed eligible player can join this game only, or explicitly confirm via M1 before being added. A guest can be created inline with the existing atomic Yes flow. Keep the game draft open. A player sitting out earns no result. Require the server to check active group players and explicit game-only choices on new saves. Historical corrections do not depend on current RSVP. New use of archived players requires restoration. A correction may keep an already recorded archived participant without reactivating their profile.
- Choose winner with two labeled buttons. Expand optional numeric scores only when needed. Show inline conflicts, then one **Save game**. With two current teams an ordinary unscored game takes three actions from the event. Keep controls reachable above the keyboard and PWA safe area. Confirm before discarding unsaved changes. Offline or failed requests preserve the draft and show no success message.
- After confirmation return to the event and show the game number with Correct and Undo (archive). Show history newest first by immutable sequence, with side labels, winner text, score or em dash and expandable actual participants. Resolve current names by permanent ID. Mark custom/modified sides clearly. Corrections open actual lineups. Show archived games in a separate view with Restore.
- Count non-archived games on the event and previous-event cards. Cancellation never removes results. Block new games on cancelled events until reopened, while retaining history, corrections and restoration. Allow late recording for completed events. Keep results independent of inferred event status.

## E. Implementation sequence

1. **Persistence and recovery.** Add the schema, RPCs, policy tests, catalog type generation and restore fixtures in isolation. Update the M1 migration list used by `test/postgres.sh` and table mappings in `test/types.sql`. Check backward compatibility with the released client.
2. **Domain and builder.** Add small pure team and game modules under `src` for distribution, shuffle, moves, eligibility, lineup validation and score rules. Keep Web Crypto and share APIs at the boundary. Add unit tests alongside each rule.
3. **Event reads and screens.** Extend typed data access in `src/data.ts`. Keep event reads and draft state separate from the group snapshot. Ignore late responses after navigation. Reuse `useRuns` refresh and auth handling, clear private drafts on lost access. Add focused builder, game editor and history components under the existing event flow. Preserve Home, Events, Stats, hash routing, design tokens, 44px controls, visible focus, light/dark mode and narrow screens.
4. **Verification.** Run the matrix below and document evidence. Export, restore and rehearse only on authorized isolated data. Stop at local review. Approval to implement does not authorize a hosted migration, deployment, commit or push.

## F. Backup and release gates

Extend `scripts/foundation.mjs` with an explicit M2 schema profile. Preserve Foundation and M1 verification. Expand exact version and table guards, archive filenames, encrypted manifests, comparisons and rehearsal paths. Cover all ten M1 datasets plus soft teams, games and actual participants. Include the extended journal, event counters, RPC permissions, RLS, indexes and constraints. Compare prior event fields separately from added defaults when rehearsing the upgrade.

Restore a verified M1 copy in a socket-only cluster. Apply M2 there and confirm existing records unchanged. Add synthetic 4/4/3 data in isolation, borrow, score, correct, reshuffle and archive. Encrypt and restore to a second clean cluster. Compare all 13 datasets, verify original lineups and before/after audit, restore an archived game, and check the next game sequence, request replay and access denial. Keep credentials, dumps and keys outside Git. Before any future authorized rollout, verify a fresh backup and separate off-device custody, preview only the expected migration, keep the M1 frontend functional, then recheck advisors and recovery. Preserve data and fix forward if rollout fails.

## G. Acceptance matrix

| Level | Required evidence |
| --- | --- |
| Unit | Test 0/1 blocked, 2 → 1/1, 4 → 2/2, 8 → 4/4, 9 → 4/4/1, 10 → 4/4/2, 11 → 4/4/3, 13 → 4/4/4/1 or even 4/3/3/3, 14 → 4/4/4/2, custom 11 into 2 → 6/5. Reject invalid counts and duplicates. Exercise RNG rejection boundaries, all small permutations, immutability, moves/swaps, stale detection and score validation. |
| Database | Prove group-consistent references, nonempty disjoint sides, required winner, paired scores, version checks, default independence and all-or-nothing rollback. Force a participant failure and verify no partial result, counter change or audit. Check corrections, archive/restore, rename, cancellation and archived players. |
| HTTP | Exercise anonymous, unknown, inactive, member, owner and other-group identities. Check denied raw writes, foreign IDs, request replay after revocation and journal isolation. Race two submissions with one key, two distinct games, simultaneous team replacements, RSVP versus apply and correction versus archive. Expect one effect per key, distinct sequence numbers and explicit conflicts. |
| Browser | Two sessions on one event. Follow the fixture below plus custom 3v4, new guest, scoreless and scored wins, rejected invalid scores, changed defaults during an open draft, stale team repair, share fallback, lost response, reconnect, reload, history correction and restore. Check keyboard, 320px width, dark mode and no page overflow. Verify installed iPhone behavior at release. |
| Regression and recovery | Run `npm run lint`, `npm run typecheck`, `npm test`, `npm run test:integration` (SQL, HTTP and Playwright including M1), and `PAGES_BASE=/dynasty/ npm run build`. Regenerate and check types. Require the M1 → M2 → encrypted restore drill above. Document any unrun checks. |

**Deterministic end-to-end fixture.** Fix the shuffle only in tests. Confirm P1–P11, with additional No, Maybe and unanswered players excluded. Save T1 = P1–P4, T2 = P5–P8, T3 = P9–P11. Start T1 vs T3. Borrow P5 onto B and save B as winner with both scores absent. Expect eight unique participant rows, P5 on B once, no P6–P8 and no change to T2. Start the same pairing again. B must contain only P9–P11. Save A winning 11–7. Reshuffle and apply, then reload. Both games must retain their different actual sides. Correct the first game to A winning 11–9 and replace P5 with P6. Only Game 1 changes. Archive it, check the count falls from two to one, restore it and confirm its original number and corrected lineup. Inspect the private audit in the isolated test database.

**Deferred live check.** At the first member invitation, with consent, verify hosted unapproved → approved → inactive access to M1 and any deployed M2 tables and RPCs using the same session. Confirm that revocation also blocks replay. Preserve the owner. Local synthetic role tests remain mandatory before release.
