# Product and architecture decisions

This document records earlier decisions and their approved revisions. The latest explicit decisions supersede previous proposals.

## Agreed product direction

| ID | Decision | Rationale |
| --- | --- | --- |
| D01 | Public name Dynasty | Supersedes the original spelling for display only |
| D02 | Three primary entities: Players, Events, Games | Simple mental model |
| D03 | Mobile-first PWA, GitHub Pages desired | Easy access/install, low hosting overhead |
| D04 | All trusted members can create players, events and games | No admin bottleneck |
| D05 | Home, Runs, Players, Stats beginning D2 | Preserve old routes and links |
| D06 | Home stacks upcoming/past events; Events uses calendar + list | Quick access and scheduling |
| D07 | Compact confirmed attendance, searchable inline add/create, expanded manager | Low friction and control |
| D08 | Editable event-level soft teams, random Fisher–Yates in M2 and balanced option in M5 | Flexibility and competitive games |
| D09 | Ordinary games start from original/current event defaults; edit actual participants per game | Temporary substitutes don't persist into next game |
| D10 | Winner required, scores optional | Minimal result entry, accurate wins |
| D11 | Guests are real player records, names editable with stable history | Track everyone without mandatory accounts |
| D12 | Yahoo Fantasy-inspired sortable table and vertically scrollable, horizontally swipeable profiles | Fun analytics and comparison |

## Proposed implementation defaults (revisable)

| ID | Choice | Reason / caveat |
| --- | --- | --- |
| P01 | React/TypeScript/Vite + Tailwind/shadcn + Supabase PostgreSQL + Recharts | Shared relational data; Pages alone cannot host writable shared SQLite |
| P02 | Individual persistent Google sign-in, approved members, owner-only membership/destructive maintenance | No shared password in frontend; ordinary permissions equal |
| P03 | RSVP internal Yes/No/Maybe/Pending; quick removal to Pending | Explicit No is distinguishable from no response; only Yes in shuffle pool |
| P04 | Default 4 players; auto fill-first, optional even and manual count; no omitted players | Familiar 4v4 behavior; user can override |
| P05 | Current saved soft teams are defaults; reshuffle affects future drafts, not already-open drafts or saved games | Prevent surprising changes |
| P06 | Custom game lineups, nonempty sides, no ties, optional scores as a pair | Supports uneven games while keeping result math clear |
| P07 | Soft-delete/archive, audit actor, optimistic revision checks | Trusted members can correct mistakes safely |
| P08 | One private group with membership-scoped database records | Security boundary without multi-league UI complexity |
| P09 | Stats date scope by event start; events played derived from game participation | Consistent filtering and no false attendance credit |
| P10 | Sample eligibility defaults 10 games overall, 5 for pair stats; visible and adjustable | Avoid misleading 1–0 rankings |
| P11 | Balanced mode regularized historical logistic model after validation; random fallback when insufficient | Historical win rates alone are confounded |
| P12 | Manual event duplication before recurrence; share/copy to Messenger | Keep initial integration simple |
| P13 | No durable offline-write sync initially; clearly show network errors | Avoid data conflicts and false saves |
| P14 | Rematch copies last actual lineup as separate shortcut | Convenience without changing D09 |

## Open decisions before/while implementing

- Decide who approves initial members and whether membership links to players.
- Review actual use of explicit No and Maybe. Quick removal is settled by P15.
- Confirm visual brand, colors, icon and whether photo uploads are desirable; initials suffice.
- Confirm league ranking defaults, thresholds and model acceptance gates after observing real data; proposed values are not scientifically established cutoffs.
- Maintain backup retention and recovery checks. Confirm off-device storage of the latest encrypted archives.

## Change log

- 2026-12-17: Initial documentation package prepared from the Dynatasy planning conversation. No application code or database migrations implemented. Supporting implementation defaults introduced explicitly above.

For future changes, add date, decision ID, reason, status (proposed/accepted/superseded), and affected docs/tests. Do not silently change game or metric semantics once real data has been collected.

- 2026-12-17 D13 (accepted, supersedes sign-in portion of P02). User confirmed individual Google sign-in. Persist sessions and check active membership through RLS. See ARCHITECTURE and test/e2e/shell.spec.ts.
- 2026-12-17 F01 (implemented, provisional). Use PKCE and hash routes to avoid Pages rewrites. Trusted SQL operators handle owner-approved access changes until an audited owner workflow is needed. See DATABASE and test/roles.sql.
- 2026-12-17 F02 (implemented, provisional). Tailwind and Lucide cover the empty shell. Defer shadcn components and Recharts until interactive forms and charts require them. Temporary basketball icon and orange accent support install testing. See DESIGN and shell tests.
- 2026-12-17 D14 (operational, verified). Use the linked hosted Supabase project and GitHub Pages at /dynasty/. The owner completed bootstrap and the first deployment. Keep migrations separate from Pages. See README and FOUNDATION.
- 2026-12-17 F03 (implemented). Exercise real PostgREST with synthetic signed identities on an isolated socket for destructive permission probes and same-token revocation. Keep hosted checks read-only. See test/api.py and FOUNDATION.
- 2026-12-17 P15 (accepted, implemented locally). Version player and event edits independently, version each RSVP, retain pending rows after quick removal and audit changes. This prevents stale writes without serializing unrelated attendance edits. See PLAN for acceptance cases.
- 2026-12-17 D15 (accepted). Keep functional styling provisional and use centralized tokens through M3. Dedicate M4 to UI/UX and identity, M5 to predictive intelligence and M6 to engagement. See ROADMAP and DESIGN.
- 2026-12-17 D16 (accepted). Unanswered includes missing and pending rows. Quick removal writes pending. Cancellation is explicit, attendance history survives archive, guest creation and confirmation are atomic, and duplication is deferred. Refresh after writes, foreground, reconnect or manual action. See PRODUCT, PLAN and test/e2e/runs.spec.ts.
- 2026-12-17 D17 (implemented locally). Use one consistent read snapshot and a narrowly granted transactional command RPC with actor-bound request IDs. Group-leading membership index verified on synthetic data. Toronto wall times use Temporal with explicit DST overlap choices. See DATABASE, test/m1.sql and test/unit/runs.test.ts.
- 2026-12-17 D18 (implemented locally). Isolate operator credentials from Vite. Retain Google and document email-provider changes separately. Hosted configuration remains unchanged. See FOUNDATION.
- 2026-12-17 D19 (implemented for Foundation). Free plan had no listed restore points or PITR. Use encrypted manual logical exports with a separately held local key and socket-only recovery checks. Off-device custody and retention schedule need operator follow-through. See BACKUPS and scripts/verify-foundation.sql.
- 2026-12-17 D20 (confirmed). The owner disabled email authentication and verified Google login. Defer hosted second-account checks until inviting the first member. Keep the sole owner active. See FOUNDATION.
- 2026-12-17 D21 (preparation, executed in D22). Retain the Foundation frontend while migrating the database independently. Require an isolated recovery rehearsal and protect the new private M1 journal in backups. See M1-RELEASE and BACKUPS.
- 2026-12-18 UTC D22 (executed). Applied only approved migration 20261217222624. Kept the existing Foundation frontend. The privileged write boundary and private audit denial were reviewed and retained. See M1-RELEASE and BACKUPS.

## M1 release and M2 planning

- 2026-12-17 Toronto · D23 (released). The owner confirmed M1 release at 3bf1ec8, including hosted testing, GitHub Actions and physical iPhone PWA verification. See [release record](M1-RELEASE.md). D20 remains open for the first invited member.
- D24 (scope confirmed). M2 covers random editable defaults and independent actual game lineups with correction and recovery. No predictive generation or placeholder control until M5. The visual redesign stays in M4.
- 2026-12-18 UTC · P16 (approved and implemented locally). The owner approved the M2 plan and decisions. Fill first, warn without forcing redistribution, review changes and explicitly save defaults. Every game starts from fresh shared data, then owns its actual sides. No rotation or stored win/loss totals.
- D25 (local implementation). Use one restricted M2 write RPC and a private attendance trigger to coordinate existing clients. Keep the M1 journal, add before/after images and verify team provenance against the original revision. See DATABASE, test/m2.sql and test/api.py.
- D26 (local implementation). Confirm and add persists an RSVP immediately. This game only persists participation solely when the game saves. Corrections can retain archived participants. See PRODUCT and test/e2e/runs.spec.ts.

## M2 release and M3 review

- 2026-12-22 UTC · D27 (released). Owner confirmed 672cbac pushed, deployed and verified on a physical iPhone. The three confirmed test games were archived through M2. Retain actual lineups for recovery and exclude archived games from analytics at the source. See [verification](M2-VERIFICATION.md) for outstanding backup and authorization checks.
- 2026-12-26 P17–P24 accepted with owner refinements, confirming P09 and P10. See [approved definitions](M3-PLAN.md). Show every participant immediately and sort by value regardless of qualification. The owner refined P19 before release. Provisional follows individual qualification (default 10 GP). Shared minimums remain independent (default 5). All Time defaults across every metric. Without includes opposing appearances. Keep team margins descriptive and private analytics in memory. Hosted release remains separate.

## M4 · D1 design foundations · 2026-12-28 UTC

- Owner confirmed physical M3 verification. Dynasty supersedes the earlier public spelling. Retain technical identifiers, OAuth redirects, hash routes, the Pages base, manifest installation identity and existing artwork.
- D1–D11 identify design slices within the M-series. D1 alone is authorized. The four approved destinations supersede the three-tab rule beginning at D2. Keep Home, Events and Stats working in D1.
- Use Summit Dark by default, Snowfall Light and Follow System. Use local Barlow Condensed, Oswald and Inter. Device preferences include an explicit motion reduction option. The operating system can always request less motion.
- Current-year standings and independent All Time profiles are future defaults. Keep explicit filter context and adjustable 10 individual / 5 shared qualification. D1 leaves M3 calculations and periods untouched.
- Keep winner-only entry, optional paired scores, flexible lineups and credit once for each actual participant. Shared live scoring and advanced courtside work require later design and authorization. Resolve outstanding rules in their affected slices.
- The supplied illustrative reference images may be retained publicly in docs/design/references/. Keep them out of deployed assets and test data. This approval excludes actual production information, credentials, exports and backups.

## D1 checkpoint · owner approved

D1 is the approved foundation. Preserve M5-C, the C2 achievement emblem and the original upright 03 Summit wordmark direction. Review artwork separately before promotion. D2 moves appearance and sign-out into account settings. D3 replaces the temporary ridge illustration with atmospheric photographic imagery matching the supplied references. Keep the typography hierarchy, minimal dividers and open lists. Use the references as the visual quality target for every slice.

## M4 · D2 application shell · approved

- Use hash navigation with canonical Runs URLs and history replacement for old Events links. Keep player identity separate from the signed-in account. Roster actions now live in Players. Preserve M3 profile links, including their period. Directory profiles use All Time.
- Open account settings over the current route so changing appearance preserves the underlying screen. No new account privileges, claims or backend contracts. Keep sign-out local to the device.
- Keep visited paths, filters and scroll positions in memory within the group session. Only appearance persists on the device. Use the existing in-progress status for one Resume run shortcut to run details until D6 supports dedicated Run Mode.

## M4 · D3 Home and Runs · approved

- Keep identity unlinked until a verified association exists. Omit personal RSVP, self rankings and personal records. Use actual participants and qualified all-time leaders with the existing minimum. Use scored-game count for single-run samples because a saved team count cannot be inferred from historical lineups.
- Use explicit live and completed statuses. For a completed run that has started, measure the inclusive 48 hours from scheduled end or start if absent. An early completion is immediately eligible. Toronto dates drive day-of priority. Overdue scheduled runs remain incomplete.
- Reuse the authorized statistics snapshot and existing editor. Duplicate only pre-fills descriptive fields and target size. Require a fresh time. No schema, permission or identity changes.
- The standalone photograph was missing. The original generated Summit scene in src/summit.jpg is approved. Keep production icons and identity artwork unchanged.

## M4 · D4 booking and attendance · approved

- Preserve the explicit calendar date. Suggest the most recent matching Toronto weekday, time and location seen at least twice in past non-cancelled bookings. Preserve elapsed duration when moving the start. Treat missing ends as point bookings for advisory conflict checks.
- Keep existing hash routes and event identifiers. Use query parameters for run sections and response filters. Reuse the event play snapshot for actual participation. An unanswered guest remains available through search. Never assume a signed-in member is a particular player.
- Batch selection uses permanent IDs and sequential versioned RSVP saves. Stop on the first unconfirmed write and retain unresolved selections. Each save is independent. Guest creation with confirmation remains one atomic operation.
- The M-series roadmap governs scope. Recurrence remains M6. Claims and active/inactive availability require separate decisions. No hard limit or waitlist.

## M4 · D5 team generator · approved

- Maintain numbered database slots. Display Pine, Lake, Ridge, Peak, Dawn, River and then Team 7 onward. Names describe the source slot at the time of a game. Only permanent participants determine results.
- Use the existing secure random draw on the unlocked pool. Whole-team locks freeze membership. Player locks retain the team, with no positional significance. If configured sizes conflict, adjust free slots before shuffling or explain which locks need review. Manual starts with roster order.
- Local locks, temporary exclusions and up to 40 undo steps are scoped to the mounted run. Save or discard ends the preview. Every shared draw still requires every eligible Going player exactly once. Change actual departures in Attendance. Temporary game substitutions belong in Games.
- Reuse the existing game editor for short-team pickups. Read fresh defaults before starting. Keep the draft unchanged when switching run sections. No queue, rotation, mandatory winner-stays rule, live mode, predictive algorithm or schema changes.

## D6 local review after D5 approval (cf4cabb)

- Suggest the last winning team against the longest waiting eligible team using saved game sequence and the current team revision. Reset suggestions on a new draw. Both sides remain editable.
- One scorer operates a local scoreboard. Same-tab recovery is a limited exception to the D2 preference-only persistence decision. Spectator mode is a display on that device. Cross-device handover needs separate concurrency and authorization design.
- Save all actual participants once per side through the existing game command. No substitution timeline, attendance automation, new statistics or schema changes. Run status remains explicitly managed.

### D6 interaction review

Approved full-screen searchable substitutions, native matchup selectors, device-local scoring and the existing participation rules. Defer synchronized scoring, exclusive ownership, handover, substitution timestamps and playing-time tracking.

Prefer the most recently active recoverable game for the global shortcut, including a game started on a scheduled run. Ignore setup previews, canceled or completed runs and unavailable events. Preserve overview fallback for an in-progress run. Next-game pickups use the same optional draft-only picker.

## D7 approved functionality

- D6 approved at 1d50df5. Use the existing completed Overview for the recap. Keep booking information and RSVPs separate from game participation.
- With no verified account link, require an explicit player choice. The portrait graphic shows that participant's run streak. Never claim the viewer earned anything or infer a career milestone.
- Approved run standings use wins, include guests, equal win totals share rank, paginate cutoff ties, and separate team records by draw revision. No change to league qualification.
- Render the approved Summit photograph and licensed typography locally. Both themes use identical photographic export art. Preview, save and native sharing are separate user actions. No public uploads.
- Existing versioned commands append missed games, correct results in place and archive or restore them. Moving games within history and exposing the private journal require separate API decisions.

## D8 local review

- D7 checkpoint fcf8d5e includes the approved run decisions, deferred chronological insertion and final poster requirements. Run recaps use wins, shared ranks, cutoff pagination, actual guests, draw-specific team records, independent custom sides, explicit player choice and run-specific winning streaks.
- Directory defaults to All so regulars and guests remain discoverable. Independent profiles use all time. Stats opens the same profile within the selected range. Both honor configured qualification thresholds.
- The Players screen offers a compact comparison of two explicit selections. Dedicated Compare and Stats work remains D9.
- Legacy derives only the first, 50th and 100th recorded wins shown in the handoff. Link to the qualifying games. Broader awards and season champions are deferred. No draft achievement artwork.
- Photo previews are hidden from the production interface. Shared photos require an approved owner or editor policy, private storage and lifecycle controls. Claims need unique, group-scoped, server-authorized links, review, revocation, audit and competing-claim tests before release. There is no claim operation in D8.

D8 approval refinements hide the temporary photo control while preserving its implementation. Most wins with and Most wins against count victories. Best chemistry, Toughest matchup and Closest rivalry retain the existing shared-game minimum and exact rates. The information control retains the highest qualified opponent rate. Share v1 integration is reserved for final visual polish.

## D9 · Local review

Use the approved current-year standings default while preserving All Time for standalone profiles. Retain adjustable 10 individual and 5 shared game defaults. For review, apply the shared minimum to larger combinations as well and use credited side sizes for format. Do not infer simultaneous court size, champion eligibility, tiebreaks or account identity. See [definitions](ANALYTICS.md) and [verification](D9-VERIFICATION.md).

### D9 approval refinements

The owner confirmed 10 individual and 5 shared games by default, including 5 for groups of three to five. Rank on unrounded rates, share ranks and retain the 200,000 contribution safeguard. Viewing thresholds govern provisional markers and visible rankings only. Official championship eligibility and tiebreakers remain undecided. Do not award championships from these views.

Compare uses a full-screen dialog with a separate history entry. Preserve the originating filters and let comparisons inspect another season independently. Keep secondary Stats filters in a modal sheet with an editable draft. Reset restores the draft defaults, Apply commits and Cancel or Escape discards.

D9 approved with full-screen comparison, contextual Back and no global dock, plus the Stats filter sheet and active count. Championship criteria remain deferred.

## D10 · Approved preferences

Preserve the existing device appearance key and OS reduced-motion precedence. Keep basketball choices separate per signed-in account on this browser. Shared booking fields remain editable and are submitted only when the member saves the run. Creation snapshots the personal controls locally by account and event ID. Existing runs have no dependency on future preferences. No synchronization, claims, photographs, invitations, admin mutations or championship rules.

The reference defaults are 4v4, random, winner stays, +1/+2 and two hours. Approved alternatives include manual setup, longest waiting first (ties by team order), +2/+3 and optional end time. These choices affect suggestions or controls, never participant credit or score validity. Edits keep saved times and size. Duplicates carry the source duration and size. A regular booking suggestion supplies start time and venue while a fresh booking uses personal duration.

## Final polish programme · P1

D10 remains approved at 57e185d. The [programme](ROADMAP.md#final-polish-programme) supersedes previous deferral of championships and the expanded catalogue to M6. The Signature, M5-C, upright Summit 03, C2, championship Concept D, screen photography and Share v1 are approved design directions. P7 is a separate functional checkpoint. No title calculations, new awards or persistence changes in P1.

- Both Home and the global Resume action use the same ordered list from the authorized snapshot and current account/group tab drafts. Most recently touched local game first, then active runs by start time and ID. Deduplicate by event. A single local game goes straight to its saved view. A server-only active run retains the overview fallback. Multiple choices use a modal sheet. No automatic write or status change.
- Home continues to approximate completion from the scheduled end or start when absent. Its inclusive 48-hour window cannot reflect the actual moment a member marked a run complete.
- A storage warning leaves scoring and submission available. Recovery is not guaranteed if a tab is closed, reloaded or interrupted during a failed write.
- Recap continuation pages preserve four record rows and three named leaders per image. Top Five uses five rows per page and includes all cutoff ties. A changed snapshot constrains the current page to the valid range before rendering. Save and Share act on the displayed page only.
- P1 approved. Preserve the five original design packages in a separate checkpoint under the [approved public artwork scope](DESIGN-ASSETS.md). Keep masters and mockups out of production. [Warning colours and continuation-page composition](UI-FEEDBACK.md#p1-approval-follow-up) remain scheduled for P2 and P6 respectively.

## P2 · specifications and implementation approved locally

- Use the [final global specification](design/P2-GLOBAL-DESIGN.md) for colour, typography, spacing, controls, navigation, feedback and the production marks. Preserve the existing theme and reduced-motion preference keys.
- Use native modal sheets for transient actions. Escape, grip swipe and backdrop dismiss without applying a filter draft. Reopening the same mounted filter with unchanged applied values restores the draft. Explicit Cancel discards it. Full-screen account, comparison and player dialogs retain their route semantics.
- P1 recovery warnings use amber and an icon. Scoring and submission stay available. Success feedback follows a confirmed write. Preference Undo affects only the last local default change while the settings view is open.
- Retain existing installation icons until M5-C passes installed-device and small-size verification. Only the Summit 03, M5-C and C2 paths are used as runtime derivatives. Existing earned milestones can display a standalone C2. Permanent title counts remain outside production until P7 approval.

## P3 · Approved design, local implementation under review

- Follow [P3](design/P3-LOGIN-HOME-RUNS.md) and the supplied P3.8 study on the P2 foundation. Keep existing installation icons. Reserve title records and crowns for P7.
- Preserve Toronto evening at 17:00 and the approximate 48-hour recap window. Repeated bookings are suggestions only. Start and end use existing versioned event changes. A local unsaved game blocks ending the run on this device. Other devices cannot be inspected.
- Use one resume resolver. An authorized active run without a local draft offers the overview. A local between-games marker belongs to the existing account, group and run session storage. It does not create a game or lock shared teams. Keep explicit sharing and independent player identities.

## P4 · Booking and Attendance

P3 approved at 87a03cb. Use the P4 brief for roster visibility and reset semantics. Retain versioned removal markers to prevent an old Undo overwriting a re-add. Create each new player with their chosen response atomically. Batch writes remain individually retryable. Store cancellation notes independently of booking notes. The approved Option D authority model awaits separate implementation review in [the recovery assessment](P4-HISTORICAL-RECOVERY.md).

## P5 · Local courtside review

Use the [P5 authority](design/P5-TEAM-GENERATOR-RUN-MODE-IDENTITY.md). Replace swap confirmation with immediate edits and redo. Preserve private draws and versioned saves. Score snapshots are device-local and session-scoped. Browsing, spectator lock and side swaps are presentation state. Final results still use the existing game command. Review [shared service contracts](P5-ARCHITECTURE.md) separately before enabling synchronization, claims, personal views or uploads. No implicit player identity.

## P5A · Local foundation

[Implementation and gates](P5A-VERIFICATION.md). Keep ordinary games local by default. Separate group access from start permission so an operator can drain open courts. Require a signed session and device proof, exact action replay, expected revision and rotating authority epoch. Require explicit recipient acceptance after an owner-assisted recovery proposal. Approved defaults are 12 hours per registration, two minutes per offer and audited owner self-nomination with a recorded reason and separate acceptance. Never transfer control automatically. Require an explicit sequence for subsequent ordinary games on previously shared events. No shared frontend, linking or photos.

Only the scoring device or an active owner using a valid registration may explicitly abandon an active court with a reason. Retain unfinished data privately and invalidate pending transfers. No result or statistical credit. A new per-event UUID and booking version fence stale drafts without consuming an official sequence. The 256-character reason limit matches owner recovery. Native parallel testing, encrypted backup and isolated restore, and real authenticated sessions remain mandatory release gates.
