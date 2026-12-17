# Development roadmap

Build an end-to-end usable slice before polishing advanced features. Each milestone should be independently testable. No estimates are commitments; prioritize collecting accurate real game data quickly.

## Milestone 0 — Foundation

See [execution plan and remaining checks](PLAN.md).

- [x] Inspect local repository; initialize only if empty; set up React/TypeScript/Vite and Git.
- [x] Install UI, routing and test dependencies; create lint/typecheck/test/build scripts and lockfile.
- [x] Implement mobile shell and Home/Events/Stats routes with empty states.
- [ ] Configure Supabase development environment, versioned migrations, private membership and authentication; verify all permission roles.
- [ ] Configure PWA manifest and app shell; Pages base/routing and test deployment workflow.

Exit: authenticated approved members see an empty app; unauthorized visitors cannot read/write data; build passes. No live credentials or private fixtures in bundle.

## Milestone 1 — Players, events and attendance

- [ ] Create/rename/archive/restore players; inline search and creation from event.
- [ ] Home event stack, calendar navigation, create/edit/cancel event and share link.
- [ ] Compact confirmed attendance and expanded status manager; support concurrent edits.
- [ ] Duplicate event metadata if straightforward; no recurrence engine needed.

Exit: two approved devices can access the same booking and update attendance; guest creation and RSVP persist; date/time display correct in Toronto timezone.

## Milestone 2 — Soft teams and games (core MVP)

- [ ] Implement pure Fisher–Yates algorithm and distribution options, default 4, count overrides.
- [ ] Team builder: save/edit/reshuffle/copy, stale-attendance indication.
- [ ] Game editor: select two defaults or custom lineups, add/remove any eligible player, choose winner, optional scores.
- [ ] Atomic save + actual lineup snapshots, idempotency, sequence, history, edit/archive/restore and audit.
- [ ] Next ordinary game resets to current defaults; previous games unaffected by soft-team edits. Rematch is optional.
- [ ] Balanced option displays honest not-enough-data state/fallback.

Exit: run the 11-player, 4/4/3 substitution scenario end-to-end; results persist, no duplicates, reload works and two devices can safely contribute. Deploy for a real run only with user authorization.

## Milestone 3 — Fantasy stats experience

- [ ] Canonical participation metrics, league overview and game counts.
- [ ] Sortable/searchable leaderboard, sticky name column, filters and minimum game eligibility.
- [ ] Scrollable player card with horizontal swipe, arrow/keyboard navigation, stable sorted order, close restores list position.
- [ ] Win-rate graph, form, streaks, teammates and opponents with sample sizes, event and game history, name editing.
- [ ] Score-based metrics ignore missing scores; archive/correction invalidates stats correctly.

Exit: derived outputs match independently calculated fixture data, table usable on small iPhone screens and desktop, no bogus stats when empty.

## Milestone 4 — Balanced models and fun extras

- [ ] Collect enough data and evaluate chronological holdouts against baseline; publish model limitations.
- [ ] Balanced partition search, incomplete-team substitution scenarios and honest fallback.
- [ ] Add best duo/trio/lineup, observed chemistry boost, league records, recaps and awards.
- [ ] Optional recurring events, rematch and more detailed profile customization based on actual use.

Exit: balanced mode only claims predictive usefulness when validation supports it. Real user feedback determines further work.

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
