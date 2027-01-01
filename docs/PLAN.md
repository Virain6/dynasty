# Implementation plan and inspection findings

M1–M3 are released. M3 physical iPhone verification is confirmed. Follow [the roadmap](ROADMAP.md) for D1–D11. D1 is approved at local checkpoint e7a51b0. D2 was approved at c0d8d6a. [D3](D3-VERIFICATION.md) was approved at 99a4533. [D4 booking and attendance](D4-VERIFICATION.md) was approved at fad5a64. [D5 team generator](D5-VERIFICATION.md) was approved at cf4cabb. [D6 Run Mode](D6-VERIFICATION.md) was approved at 1d50df5. [D7 History and Recap](D7-VERIFICATION.md) was approved at fcf8d5e. [D8 Player Directory and Profiles](D8-VERIFICATION.md) was approved at caab686. [D9 Compare and Stats](D9-VERIFICATION.md) was approved at 6f82f31. [D10 Preferences](D10-VERIFICATION.md) was approved at 57e185d. [P1 safeguards](P1-VERIFICATION.md) were approved at 659ddf8. [P2 design system](P2-VERIFICATION.md) was checkpointed at 5b1e0a7. [P3 Login, Home and Runs](P3-VERIFICATION.md) was approved at 87a03cb. [P4 Booking and Attendance](P4-VERIFICATION.md) was checkpointed locally at e43ba83. [P5 courtside](P5-VERIFICATION.md) was checkpointed at 5eb9f66. [P5A database foundation](P5A-VERIFICATION.md) includes audited abandonment and remains disabled by default. P6–P12 precede D11. D11 requires separate approval.

| Stage | Implementation order | Evidence needed to advance |
| --- | --- | --- |
| 0 Foundation | Initialize Git and strict tooling → private membership schema → Google gate → mobile tabs → static PWA and Pages checks | Local role matrix, subpath callback and offline checks. See [verification record](FOUNDATION.md). |
| 1 Attendance | Group-scoped players and events → Toronto calendar and Home action → inline guest creation with atomic Yes RSVP → expanded manager | Two devices edit one booking, including duplicate names, cancellation and time changes. |
| 2 Game recording | Pure shuffle and distribution → revisioned editable defaults → independent game drafts → transactional snapshots and corrections | Run the 11-player 4/4/3 borrowed-player scenario, retries and concurrent edits. Verify the next game resets and reshuffling preserves history. |
| 3 Stats | Canonical participation → fixture calculations → dense sticky sortable table → swipeable profiles with keyboard alternatives | Reconcile the roadmap fixture after rename, correction and archive. Check sample counts, missing scores, scroll restoration and narrow phones. |
| 4 Redesign | Validate real workflows → choose original branding → refine shared tokens and screens | Test touch, keyboard, contrast and small-screen density across core flows. |
| 5 Balance | Chronological holdouts → compare calibration against baseline → partition search | Keep explicit random fallback until validation supports predictions. Include uneven rosters in evaluation. |
| 6 Engagement | Assess awards, recaps and optional features using feedback | Protect basic workflows and verify data eligibility. |

## Later decisions

- The schema allows multiple memberships while the UI assumes one active group. The client fails closed on multiple matches. Keep one group per environment until a selection rule exists.
- At the first invitation, verify hosted same-session revocation and replay denial with a second account.
- M3 separates browsing from qualification. Predictive gates remain proposals. Count played events from valid results even if booking status changes.

## Milestone 2 · released and complete

See [Teams and Games](M2-PLAN.md) for the schema, workflows, concurrency rules, recovery rehearsal and test matrix. See [release evidence and operational follow-up](M2-VERIFICATION.md). Hosted M3 migration verified on December 27 UTC. The M3 frontend shipped at 458c592. D1 publication requires separate approval.

## Milestone 1 · released and complete

Goal: two approved members can open the same booking, add a guest in one flow and see an accurate confirmed list after refresh. All five phases shipped in 3bf1ec8.

### 1. Data boundary and permissions

- Use a separate local test database. Start from the applied Foundation migration and add new versioned migrations. Generate strict database types. Resolve the single active group from the authorized membership and fail closed if ambiguous.
- Add players, events and event_attendance per DATABASE. Use permanent UUIDs, unique (group_id, id) reference targets, group-consistent composite foreign keys, restricted deletes, one RSVP per event/player and server timestamps. Index group/date, active roster lookup and reverse attendance references. Check plans against synthetic data.
- Require active membership for every read and mutation. Give ordinary members and owners identical feature permissions. Block self-approval, forged actor fields, group moves and raw writes that bypass transactional rules. Prefer invoker operations with RLS and server-managed audit triggers. Review any privileged RPC separately for explicit group checks, fixed search path and narrow grants.
- Add version counters for player and event edits and each RSVP. Compare expected versions atomically, including first insert. Give creates stable request IDs so retries return the original result and changed payloads conflict. Audit actor, timestamp and necessary changes in the transaction.
- Gate: test anonymous, unknown, inactive, member and owner via SQL and HTTP. Attempt cross-group references, invalid values, stale updates, archive conflicts, duplicate retries and forced rollback. Revoke membership mid-session. Do not migrate the hosted project as part of implementation.

### 2. Player lifecycle

- Add a typed roster service with trimmed nonblank names, regular/guest designation, case-insensitive search and duplicate warnings. Allow distinct people with the same name. Use initials and permanent IDs. Keep accounts separate.
- Provide roster access within Stats without building rankings. Support rename, archive with confirmation and restore. Hide archived players from normal add/search, preserve historical references and show an explicit restore path. Never silently remove existing confirmations.
- Gate: rename appears throughout after refresh, guest and regular have equal eligibility, duplicate names retain separate IDs, archived players cannot be newly confirmed until restored.

### 3. Bookings and navigation

- Home shows active first, then upcoming ascending and previous descending. Include title, local time, optional location and Yes count. Provide Create event on empty Home. Defer game counts until M2 has records.
- Events opens a compact month grid with previous, next and Today controls, labeled markers, selected-day list and chronological schedule. Support multiple bookings per day. Home, calendar and shared hash links resolve to one detail route. Preserve the intended route across Google sign-in. Shared URLs confer no access.
- Default to Basketball Runs, America/Toronto, target size 4 and the selected day. Require start date/time. Validate end after start, positive integer target size and supported status. Optional location, end and notes. Store instants with the event timezone. Handle ambiguous daylight-saving times explicitly and reject nonexistent local times.
- Use explicit scheduled, in-progress, completed and cancelled states. Confirm cancellation and retain history. Share via native share or copy link. Defer duplication unless the core flow passes and scope is approved.
- Gate: test midnight, DST transitions, a device outside Toronto, same-day events, status ordering, cancellation, stale edits and signed-out deep links. No automatic completion based on date.

### 4. Attendance and inline guest creation

- Show only Yes chips and count on event detail. A single add action opens searchable roster selection. Offer inline create-and-confirm with minimal typing. Insert player and Yes RSVP in one idempotent transaction. A failure leaves neither record.
- Expanded management distinguishes Yes, No, Maybe and unanswered. Missing row means unanswered. Quick removal sets pending and keeps the revision to detect stale edits. Only Yes counts. No global profile deletion, check-in step or team generation.
- Independent player edits proceed concurrently. For competing changes to the same RSVP, display the latest value and offer reload or explicit reapply. Refresh on return, reconnect, manual refresh and successful save. Defer live subscriptions unless testing shows a need.
- Gate: two clients add different players, race the same RSVP, retry a timed-out guest save and recover from offline failure. Verify counts on all screens, pending versus No and no duplicate profiles on retry.

### 5. Release checks

- Preserve the three tabs through D1 and legacy links through D2. Use compact fantasy-style rows, accessible names, 44px controls, visible focus, dark/light contrast and safe areas. Check 320px width, keyboard and iPhone Safari/home-screen layouts. Keep drafts in memory on recoverable errors. Confirm server success before displaying a save. Clear private state on logout or lost access.
- Run lint, types, unit, SQL, direct HTTP, production build and Playwright. Use two browser contexts and synthetic fixtures. Rehearse the complete path from a shared booking through inline guest creation, concurrent RSVP, rename, cancellation and reload.
- Document migrations, recovery, permissions and acceptance evidence. Verify backups and request separate authorization before any hosted migration or deployment. Stop before soft teams, games, analytics or model work.

### Review status

- SQL checks cover both migrations, denied roles, cross-group references, invalid fields, archive/restore, optimistic versions, request replay, guest rollback and audit counts. An isolated 2,000-group fixture used the new membership index.
- PostgREST tests cover real signed local requests, same-token revocation and restoration, concurrent creates, independent RSVP changes and conflicting writes.
- Two Chrome contexts test shared links, calendar navigation, guest creation with a lost response, offline draft recovery, denied-access clearing, conflict recovery, cross-timezone display, rename, cancellation and archive/restore. Google is simulated. Hosted owner and anonymous API checks passed. The owner verified the deployed PWA on a physical iPhone.
- [M1 release record](M1-RELEASE.md). Hosted second-account checks remain deferred to the first member invitation.
