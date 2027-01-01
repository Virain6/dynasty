# Development roadmap

Build an end-to-end usable slice before polishing advanced features. Each milestone should be independently testable. No estimates are commitments; prioritize collecting accurate real game data quickly.

## Milestone 0 — Foundation

Deployed. See [Foundation verification](FOUNDATION.md) for coverage and remaining production checks.

- [x] Inspect local repository; initialize only if empty; set up React/TypeScript/Vite and Git.
- [x] Install UI, routing and test dependencies; create lint/typecheck/test/build scripts and lockfile.
- [x] Implement mobile shell and Home/Events/Stats routes with empty states.
- [x] Configure Supabase development environment, versioned migrations, private membership and authentication; verify all permission roles.
- [x] Configure PWA manifest and app shell; Pages base/routing and test deployment workflow.

Exit: authenticated approved members see an empty app; unauthorized visitors cannot read/write data; build passes. No live credentials or private fixtures in bundle.

## Milestone 1 — Players, Events and Attendance

**Released and complete** at [3bf1ec8](M1-RELEASE.md). Both environments subsequently advanced to M2.

- [x] Versioned schema, membership-scoped reads, audited atomic writes and concurrency checks.
- [x] Create, rename, archive and restore players. Search and create inline at an event.
- [x] Home event stack, calendar navigation, create/edit/cancel event and share link.
- [x] Compact confirmed attendance and expanded response manager with per-player conflict handling.
- [x] Two mobile browser contexts share a booking, retry an interrupted guest save and reconcile attendance. Toronto time verified on a different device timezone.
- [x] [Foundation backup and isolated recovery](BACKUPS.md) verified locally.
- [x] Hosted [migration preview and local recovery rehearsal](M1-RELEASE.md). Email disabled, Google retained.
- [x] Owner confirmed earlier backup and recovery key stored separately off-device. Applied only M1, checked hosted API and advisors, verified post-migration backup.
- [x] Local testing against the hosted database, push, GitHub Actions deployment and physical iPhone PWA verification confirmed by the owner.

### Operational follow-up outside M1

- [ ] Confirm separate off-device copies of the latest encrypted pre- and post-migration files. Earlier archive and key custody already confirmed.
- [ ] Deferred until the first member invitation: repeat hosted API authorization and same-token revocation with a separate account.

Event duplication is deferred. Local M2 implementation was subsequently approved.

## Milestone 2 — Teams and Games

**Released and complete at 672cbac.** [Release record and open operational checks](M2-VERIFICATION.md). Owner confirmed push, deployment and physical iPhone testing. The latest M2 backup is confirmed off-device. Second-account hosted testing remains open.

- [x] Implement pure Fisher–Yates algorithm and distribution options, default 4, count overrides.
- [x] Team builder: save/edit/reshuffle/copy, stale-attendance indication.
- [x] Game editor: select two defaults or custom lineups, add/remove any eligible player, choose winner, optional scores.
- [x] Atomic save + actual lineup snapshots, idempotency, sequence, history, edit/archive/restore and audit.
- [x] Next ordinary game resets to current defaults; previous games unaffected by soft-team edits. Rematch is deferred.
- [x] Extend encrypted backup, restore and isolated rehearsal to cover team assignments, snapshots, counters and audit records.
- [x] Verify database, unit, HTTP and browser cases, including unauthorized access, concurrent saves and retries. Random generation only until M5.

Local exit passed. Ran the 11-player, 4/4/3 substitution scenario end-to-end; results persist, no duplicates, reload works and two devices can safely contribute. Three confirmed synthetic games were archived and remain recoverable.

## Milestone 3 — Statistics and Analytics

**Released and complete at 458c592.** [M3 verification](M3-VERIFICATION.md). Owner confirmed manual testing, off-device backups and physical iPhone verification.

- [x] Canonical participation metrics, league overview and game counts.
- [x] Sortable/searchable leaderboard, sticky name column, filters and minimum game eligibility.
- [x] Scrollable player card with horizontal swipe, arrow/keyboard navigation, stable sorted order, close restores list position.
- [x] Win-rate graph, form, streaks, teammates and opponents with sample sizes, event and game history, name editing.
- [x] Score-based metrics ignore missing scores; archive/correction invalidates stats correctly.

Exit: derived outputs match independently calculated fixture data, table usable on small iPhone screens and desktop, no bogus stats when empty.

## Milestone 4 — Dedicated UI/UX Redesign and Branding

Use [D1–D11](design/delivery.md) as design slices inside the product roadmap. D1 was approved and checkpointed locally at e7a51b0. [D2 navigation](D2-VERIFICATION.md) was approved at c0d8d6a. [D3 Home and Runs](D3-VERIFICATION.md) was approved at 99a4533. [D4 booking and attendance](D4-VERIFICATION.md) was approved at fad5a64. [D5 team generator](D5-VERIFICATION.md) was approved at cf4cabb. [D6 Run Mode](D6-VERIFICATION.md) was approved at 1d50df5. [D7 History and Recap](D7-VERIFICATION.md) was approved at fcf8d5e. [D8 Player Directory and Profiles](D8-VERIFICATION.md) was approved at caab686. [D9 Compare and Stats](D9-VERIFICATION.md) was approved at 6f82f31. [D10 Preferences](D10-VERIFICATION.md) was approved at 57e185d. [P1 safeguards](P1-VERIFICATION.md) were approved at 659ddf8. [P2 design system](P2-VERIFICATION.md) was checkpointed at 5b1e0a7. [P3 Login, Home and Runs](P3-VERIFICATION.md) was approved at 87a03cb. [P4 Booking and Attendance](P4-VERIFICATION.md) was checkpointed locally at e43ba83. [P5 courtside](P5-VERIFICATION.md) was checkpointed at 5eb9f66. [P5A database foundation](P5A-VERIFICATION.md) includes audited abandonment and remains disabled by default. P6–P12 precede D11. Review each slice before advancing.

- M4A covers D1 foundations, device preferences from D10 and subsequently the D2 shell.
- M4B covers the existing workflows in D3–D7, including calendar, unified attendance, generation, winner-first recording and history.
- M4C covers D8 directory and profiles, D9 comparison and Stats and D10 settings. The final polish programme below follows these checkpoints. Claims, availability and shared live operations require separate planning.

### Final polish programme

The phase numbers below are separate from the earlier design audit priority labels and P01–P24 decision IDs. Follow the [feedback backlog](UI-FEEDBACK.md) and [asset inventory](DESIGN-ASSETS.md). P1 is complete. The [approved P2 specification](design/P2-GLOBAL-DESIGN.md) governs the shared design system. P2.1–P2.7 are approved. The [P3 specification](design/P3-LOGIN-HOME-RUNS.md) governs the local implementation. Keep the [Option D assessment](P4-HISTORICAL-RECOVERY.md) separate. Review [shared scoring, linking and photo contracts](P5-ARCHITECTURE.md) before service changes.

| Phase | Scope and review gate |
| --- | --- |
| P1 — Functional safeguards | Recovery warning in all scoreboard orientations and modes, fresh share pagination, tied-leader continuation, consistent Home and Resume destinations. Keep approximate completion time. |
| P2 — Global design system and branding | Validate M5-C geometry and icons, upright 03 wordmark, C2, tokens, typography, contrast, focus, touch sizes and production derivatives. Use accessible amber for non-blocking recovery warnings and reserve red primarily for errors and destructive actions. |
| P3 — Login, Home and Runs | Signature login using existing Google flow, Summit Home crop, adaptive headline, useful group metric and timeline. |
| P4 — Booking and Attendance | Clarify RSVP versus participation, duplicate warnings, dividers, controls and sheet affordances. |
| P5 — Team Generator and Run Mode | Refine locks, uneven grid, player availability wording, recovery, reset safety and courtside reach. |
| P6 — History, Recaps and Share graphics | Improve game hierarchy and integrate Summit, Valley and Ascent exports. Refine continuation-page composition with approved photography and branding. Preserve dynamic data, all pages and explicit sharing. No assumed awards. |
| P7 — Championship and achievement functionality | Separate functional approval and checkpoint. Establish rules, source links, corrections, revision history and data requirements before title UI integration. |
| P8 — Player Directory, Profiles and Legacy | Directory sheet, Ascent profile crop, readable records, recent form and earned achievements from approved P7 results. |
| P9 — Compare and Stats | Arena crop, long opposing names, Change players, leader hierarchy, trends, matrix and official standings separated from viewer filters. |
| P10 — Preferences and cross-screen consistency | Theme previews, motion controls, versioned footer and concise copy. Verify consistent official title indicators including gameplay. |
| P11 — Motion and interaction feedback | Add purposeful feedback with OS and device reduction, no input delays, optional haptics only after review. |
| P12 — Final visual review | Compare actual screens and PNGs with the boards in both themes, including long names, title counts, small phones, landscape and large text. |
| D11 — Release rehearsal | Separate authorization. Isolated integrity and concurrency checks, installed PWA updates, native sharing, accessibility, old clients, security and recovery rehearsal. |

**P7 planning boundary.** Inaugural season 2027, Toronto calendar, provisional January 1–7 and first official award January 8, 2028. Use regular players with 50+ credited games and participation in at least the ceiling of 40% of completed runs. Compare unrounded win rate, wins, then head-to-head with at least five opposing meetings. Share unresolved titles. Keep prior crowns during review, explain decisions and retain corrections. No personal filter influences official results. Resolve multi-way head-to-head, undefeated-run minimum, streak boundaries and non-title tiers before implementation. Review historical eligibility and storage needs separately. Reserve the full gold C2 and ×N for official champions only.

Plan the full earned-only catalogue from branding-assets/achievements.md. Career wins 1/50/100/250/500/1,000, streaks 5/10/15, undefeated and ten-win runs, partnership wins 25/50/100/250, and season, consecutive, three-peat and five-time titles. Credit actual players once, include winner-only games, exclude archives and recompute on corrections. See the local championship package for Concept D, season and Legacy views, and the 1080×1920 export.

Exit: a coherent Yahoo Fantasy-inspired experience preserves established flows, accessibility and data semantics.

## Milestone 5 — Predictive Intelligence and Balanced Teams

- [ ] Validate chronological event holdouts, baseline comparisons, calibration and coverage.
- [ ] Evaluate competitive partitions and incomplete-team substitution scenarios.
- [ ] Disclose uncertainty and keep random fallback when validation is insufficient.

Exit: predictions are offered only when supported by validated data.

## Milestone 6 — Engagement, Awards and Additional Features

- [ ] Evaluate engagement and extras beyond the approved P7 catalogue and existing analytics.
- [ ] Prioritize recurrence, further sharing and profile customization based on real use.

Exit: opt-in additions preserve fast recording, historical accuracy and transparent sample sizes.

## Test matrix

| Level | Required cases |
| --- | --- |
| Unit | Shuffle and distribution, roster uniqueness, winner/score validation, stats formulas, filters, time ordering, pair joins, ranking ties |
| Database integration | RLS anonymous/unapproved/member/owner, cross-group FK violations, atomic save rollback, invalid scores/empty sides/duplicate participants, stale edits, duplicate submission retries, archive/restore |
| End-to-end | Sign-in, event from calendar, inline new guest, 11-player shuffle, borrowed substitute, scoreless win, next-game reset, reshuffle preservation, rename, game correction, sortable stats, swipe/arrow profile navigation |
| Deployment | Pages base and deep links, Auth callback, mobile installation, offline/error states, app update, no private data in static bundle |
| Model | Reproducible fit, chronological event split, baseline comparison/calibration, unseen player, incomplete teams, fallback, all players assigned |

### Suggested deterministic stats fixture

Synthetic game 1: A = P1/P2, B = P3/P4; A wins 11–7. Game 2: A = P1/P3, B = P2/P5; B wins; no scores. Game 3: A = P1/P2, B = P3/P5; B wins 9–11. Expected P1 = 1–2, GP 3, 33.3%, DIFF +1 over 2 scored games ((4 − 2)/2). P1/P2 together = 1–1, against = P1 0–1. P4 = 0–1 only; sitting out other games does not add losses. League games = 3. Rename P2 and verify unchanged stats. Archive game 3 and recompute P1 to 1–1, DIFF +4 over one scored game. Use one event or explicitly defined event dates to test attendance and date filters.

## Release checklist

- [ ] Requirements met and docs updated; known limitations listed.
- [ ] Lint, typecheck, tests, build pass (record actual commands/results).
- [ ] Mobile walkthrough on iOS Safari/home-screen app; desktop smoke test.
- [ ] Access tested against API, not just hidden controls; no service secrets in client.
- [ ] Database migrations reproducible and backups/restoration verified.
- [ ] Error recovery and concurrent updates checked; no destructive operation without authorization.
