# Dynasty · P5 — Teams, Run Mode and player identity

Design approved by Virain Bawa · 1 January 2027

Extract the package at the Dynasty repository root. Keep this document in docs/design and its eight references in docs/design/references/P5. Preserve existing files. The interactive galleries use fictional data, local state and simulated devices. Use this document for behaviour and the references for appearance and interaction. Never ship gallery code, embedded images, fixture values or design masters.

## Start here

Check the branch, uncommitted changes, current P4 status, decision log, P2 system, P3 entry points, P4 booking and attendance rules, analytics and existing D5–D9 safeguards. Preserve unrelated work. Keep P4 and P5 separate. Report unresolved changes affecting the work. Do not treat design approval as approval of an implementation, migration or release.

Suggested delivery order

1. Implement local team editing, matchup and single-device controls against existing contracts. Retain working recovery and scoring while developing sync.
2. Present the proposed shared scoring, linking and private photo contracts together with permissions, failure handling, compatibility and rollback for review. Flag decisions affecting user experience. Test with isolated services and synthetic accounts. Keep hosted services unchanged.
3. Integrate linked experiences with existing screens. Preserve the shared views for unlinked members. Coordinate visual refinement with P6–P10 rather than duplicating screens. Leave championship adjudication to P7.
4. Return working captures, test results and outstanding issues for approval before checkpointing. No push, deployment or hosted changes.

## Reference map

- Dynasty-P5.9-Gallery.html covers setup through recap, two device roles, live handover and recovery. Use the scene selector to jump between states.
- Dynasty-P5.5-Summit.png and Dynasty-P5.5-Snowfall.png show portrait scoring. The corresponding -Landscape.png files and Dynasty-P5.5-Spectator.png specify wide and shared displays.
- Dynasty-Point-History-V4.html governs the path and swipe direction. Extend the gesture across the unobstructed scoreboard.
- Dynasty-P5.10-Gallery.html shows the twelve identity scenes in both themes. Its scene shortcuts, Reset, demonstration names, locally stored photos and placeholder values belong only to the review environment.

Use approved M5-C and upright wordmark assets, Barlow Condensed headings, Oswald statistics and Inter supporting text. Summit Dark retains forest depth. Snowfall Light uses a pale mist fade. Use rain-reflective mountain court photography on linking screens. Preserve legibility, open layouts, restrained separators and team colours. Use existing optimized artwork where possible. Identify any missing production master before substituting imagery. Reserve red for errors and destructive actions, amber for non-blocking recovery warnings.

## Teams and the courtside loop

- Default to 4v4 and random generation, respecting saved booking preferences. Support manual assembly, team size and count, fill-first and even distribution, preview totals and unbiased shuffle. Eleven players at four per team give 4/4/3. Keep Pine, Lake, Ridge, Peak, Dawn, River, then numbered teams. Adapt columns to a board for longer names and larger draws.
- Tap or drag to move. Tap two players to swap immediately. Keep alternatives for keyboard and touch. Preserve individual and team locks on reshuffle. Support unassign, local exclusion, undo and redo. A new edit clears redo. A brief Undo notice is enough. Go directly to Save Teams without a swap confirmation, review step or second save.
- Keep previews private until saved. Show what needs fixing if the shared roster requires every confirmed attendee exactly once. Never silently drop, duplicate or change attendance. Route actual departures through Attendance. Reconcile arrivals and edits between games. Preserve active drafts, recorded lineups and draw revisions. Offer copy and share.
- Suggest winner stays by default. Respect longest-waiting preferences and allow manual selection every time. Never enforce a queue. Identify suggestions clearly. Put + Pickup immediately under a short lineup. Cancellation returns to the matchup. Uneven games remain valid.
- Pickups and substitutions affect only that game. A pregame replacement credits only the person who plays. Midgame outgoing and incoming players both receive the result once. Re-entry adds no duplicate. Count all credited same-side players as teammates even without overlap. Keep full-game differential. Restore shared assignments next game.
- Support optional live scoring, winner only with null scores, and entry or correction of a final score. Reject tied finals. No forced target or win-by-two logic. After one successful save, show the outcome and editable next matchup. Preserve recoverable result undo through version-checked history operations. Protect unfinished games when ending runs.

## Scoreboard and cross-device operation

Keep scorer and spectator surfaces neutral even for linked accounts. Preserve large touch controls, +1/+2 or +2/+3, correction, undo, redo, side swapping, protected reset, portrait and landscape. Swapping sides changes presentation only. Respect reduced motion and offer accessible equivalents to gestures. Preserve P1 warnings and Home/Resume destination selection.

Show the last scoring event with a short fading vertical path above. Pull down anywhere on the scoring surface for older points, swipe up for newer points. Middle events have both paths, the first has only a lower path, a lone event has neither. Browsing changes only the viewed event. Never change the current total or create a tap after a drag. Ignore gestures in sheets and inputs. Tap history to return live. Spectator history returns after five seconds. Lock spectator input with a two-second hold to unlock and an accessible alternative.

Approved goal — members on separate devices can follow the same score and game transition. Player linking is optional for scoring and viewing. A watch link or QR entry must require existing group access. One scorer controls writes. Handover requires acceptance and preserves score, history, substitutions and pending state. Decline leaves control unchanged. Spectators cannot mutate the game.

Proposed engineering safeguards for review

- Enforce current membership, run status, scorer authority and revision server-side. Use stable game and action identifiers with retry-safe ordered writes and atomic finalization. Reject stale writers after transfer. Recover from missed events by fetching authoritative state. A reconnect must never replay a point twice or create a second result.
- On disconnect show last confirmed spectator score with status. Distinguish local scorer progress from synchronized points. Warn on unavailable local persistence. Preserve unsent work. Reconnect and reconcile before shared finalization or transfer. Never overwrite a newer game silently. Keep the existing local-only result path available when applicable.
- Document owner-device loss, simultaneous takeover, revoked membership and conflicting offline edits. Seek a decision before adding forced takeover or automatic conflict resolution. Never equate two panels in one tab with real sync verification.

## Account linking

Offer first-login onboarding with Skip for now, a subtle returning invitation, Settings → My Account and an entry from eligible profiles. Use Find your player, optional name-based suggestions, alphabetical search, initials or photo, career game totals and muted Linked indicators. Reserve bright initials for suggestions. Exclude guests until converted. Show a compact confirmation with the actual record. A name match never links automatically.

Any approved member can instantly self-link an available regular player after confirmation. No administrator approval, email preassignment or cooldown. Self-linking is a claim, not proof of identity. Never grant additional group privileges or expose account email. Preserve group access without a link. Enforce one player per account and one account per player within a group, including concurrent requests. Record linking changes privately. Return actionable feedback on a lost claim race.

Change player via one confirmation naming both profiles. Replace the association atomically so failure retains the old one. Allow unlinking with confirmation. Release the old profile and clear personalized caches. Never move or delete results, attendance, achievements or championships. Preserve the option of later administrative review without implementing group administration now.

## Personalization

| Area | Behaviour |
|---|---|
| Home | Preserve P3 hero priority. Show contextual response, team, confirmed participation or recap. Remember You / Group per account and group. Keep period filters. Avoid repeated figures. |
| Attendance | Before reply show Going, Maybe, Out. No response remains a state. Collapse to editable status after reply. Save immediately with Undo and recover visibly on failure. Linked creators default to Going for new and duplicated bookings. Preserve group editing and no waitlist. |
| Teams | Mark You and Your team subtly. Match confirmed assignments, temporary pickups and resting status. Label provisional next games. Keep shared boards neutral during scoring. |
| Recap | Default to You for actual participants and Group otherwise. Respect links to a chosen participant. Include record, run rank, best streak, most wins with and against, individual game results, earned milestones and sharing. Preserve group recap and exports. |
| Season impact | Compare standings and win rate immediately before and after the run plus career wins at those boundaries. Apply Toronto seasons, original qualification rules, ties and eligible history. Recompute after edits, archive, deletion or restoration. Omit uncertain changes when chronology cannot be established. |
| Standings | Emphasize your row. When outside the displayed portion, show a compact position shortcut that scrolls to the row. Never show both at once. Respect filters and provisional status. |
| Compare and Stats | Default to self when appropriate. From another profile pair self with that player. Allow any pair. Offer Everyone / Involving me in Chemistry and Rivalries, identify held records, default trends to self and keep directory profile access. Preserve existing thresholds, shared ranks and explicit selections. |

## Names and private photos

My Account separates private Google account details from the linked player. Include profile access, career figures, display name editing, optional photo management, change and unlink. Use a single display name. Warn about duplicates. Preserve stable IDs and update historical labels without rewriting outcomes. Keep an audit of changes. Only the linked owner edits that player’s name and photo. Preserve authorized management of unlinked players, attendance, teams and results.

Support camera and library selection, circular preview, repositioning, zoom, compression, persistent replacement and removal with initials fallback. Persist across devices. Validate type and size, decode safely, strip metadata and enforce group-scoped private reads and owner writes. Handle upload failure without losing the old photo. Clean up obsolete files and cached access. Never ship public bucket URLs or local demo storage as the persistence solution.

**Decision to review before enabling photo uploads** — immediate claims allow another member to claim a released profile. Recommend removing the previous owner’s personal photo on change or unlink with explicit notice. Confirm retention and handling of disputed claims with Virain before applying any destructive policy. Do not carry a photo into a different identity by default.

## Evidence to return

1. Both themes at 390 × 844 and 320 px, short screens, large type, keyboard, reduced motion, landscape, long names, empty states and failure states. Compare captures with references. Flag physical iPhone, VoiceOver, wake lock, haptics, native sharing and outdoor readability separately.
2. Exercise an 11-player draw, swap → undo → redo → direct save, lock and reshuffle, late arrival, pickup cancellation, substitution and re-entry. Record a scored game, winner-only game and manual override. Verify exact credit, null scores and unchanged shared teams.
3. Use two isolated authenticated sessions plus unauthorized and revoked cases. Test handover, concurrent attempts, stale writes, reconnect, missed events, storage failure, duplicate finalization and next-game transition. Read back actual records and compare point totals.
4. Race two claims, test switching to a claimed profile, unlinking, duplicate names, guest exclusion, photo persistence and unauthorized access. Test RSVP undo against a newer edit. Ensure no cross-account leakage or unexpected attendance changes.
5. Verify personalized metrics against known fixtures. Include ties, provisional ranks, archived games, deleted runs, historical changes, missing scores and uncertain ordering. Retain historical integrity and existing permissions.
6. Run repository lint, type checks, unit, browser, isolated DB/API, build, asset exclusion and whitespace checks. Document proposed migration and rollback, exact checks run, skipped checks, performance, deviations and decision requests. Return the local review gallery and verification report. Keep release actions separate.
