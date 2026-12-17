# Implementation plan and inspection findings

The original checkout contained guidance, seven design documents and empty source, database and test folders. No Git history, package scripts, migrations or hosting configuration existed. Work stops at each roadmap exit for review.

| Stage | Implementation order | Evidence needed to advance |
| --- | --- | --- |
| 0 Foundation | Initialize Git and strict tooling → private membership schema → Google gate → mobile tabs → static PWA and Pages checks | Local role matrix, subpath callback and offline checks. Complete the external checks below before declaring exit. |
| 1 Attendance | Group-scoped players and events → Toronto calendar and Home action → inline guest creation with atomic Yes RSVP → expanded manager | Two devices edit one booking, including duplicate names, cancellation and time changes. |
| 2 Game recording | Pure shuffle and distribution → revisioned editable defaults → independent game drafts → transactional snapshots and corrections | Run the 11-player 4/4/3 borrowed-player scenario, retries and concurrent edits. Verify the next game resets and reshuffling preserves history. |
| 3 Stats | Canonical participation → fixture calculations → dense sticky sortable table → swipeable profiles with keyboard alternatives | Reconcile the roadmap fixture after rename, correction and archive. Check sample counts, missing scores, scroll restoration and narrow phones. |
| 4 Balance | Chronological holdouts → compare calibration against baseline → partition search → optional extras | Keep explicit random fallback until validation supports predictions. Include uneven rosters in evaluation. |

## Issues to resolve at the relevant stage

- Foundation has no event creation endpoint. Home links to Events until M1 adds the required create action. Avoid dead controls and fictional stats.
- The schema allows multiple memberships while the UI assumes one active group. The client fails closed on multiple matches. Keep one group per environment until a selection rule exists.
- M1 needs conflict handling for event edits and RSVP updates. The proposed fields lack an event edit revision. Define expected versions and choose one representation for unanswered (missing row or pending) before migration.
- M2 needs an explicit rule for a player added without a Yes RSVP and for stale defaults after attendance changes. Preserve saved history and open drafts. Decide how to handle a repeated submission ID with changed content before implementing retries.
- M3 should distinguish browsing from eligibility. Thresholds and balance gates remain proposals. Count played events from valid results even if booking status changes.

## Remaining Foundation checks

Docker was unavailable. PostgreSQL used stand-in Auth roles and Chrome used intercepted OAuth and REST responses. Verify local Supabase startup, real Google redirect, persisted sessions, denial and revocation through the Data API using synthetic accounts. Validate iOS installation, sign-in and worker updates. Run the workflow against the chosen Pages path when authorized. No hosted environment was configured.
