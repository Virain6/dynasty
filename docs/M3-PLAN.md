# Milestone 3 — Statistics and Analytics

**Approved and implemented locally.** See [verification](M3-VERIFICATION.md). Baseline [M2 release](M2-VERIFICATION.md) at 672cbac. Hosted database verified. Frontend release candidate approved after manual testing. The product rules in [PRODUCT](PRODUCT.md), [ANALYTICS](ANALYTICS.md), [DESIGN](DESIGN.md) and AGENTS.md apply.

## What an approved member can do

Open Stats to see league activity and a sortable player table. Change the date range, find a player and tap their name. Scroll down for form, records, teammate and opponent splits and actual game history. Swipe to compare the next player in the same filtered list. Close to return to the same row and statistical column. Open an event to correct a game through M2, then return to see the recalculation.

Home, Events and Stats remain the only tabs. Keep roster management usable even when there are no games or a statistics request fails. Protect fast game recording by loading analytics only on Stats.

## Approved decisions

| ID | Recommended choice | Consequence |
| --- | --- | --- |
| P17 | Add one read-only, security-invoker statistics RPC through a versioned migration. Calculate metrics in pure TypeScript. | One consistent snapshot per range. No counters, jobs, new services or per-event request loop. Requires separate database release approval. |
| P18 | Use Toronto event start, all time by default, and recompute streaks and recent form within the selected period. | A rescheduled event moves its games together. Booking status alone never adds or removes results. |
| P19 | Show all participants initially. Use adjustable minimums of 10 GP for player rate leaders and 5 meetings for pair rate leaders. Make hiding below-minimum rows optional. | New leagues can browse every result. Short samples remain visible and labeled. |
| P20 | Default WIN% descending, shared competition ranks (1, 1, 3), full precision, unavailable values last. | Search narrows visible rows without renumbering league ranks. |
| P21 | Include all tied record holders. Count leaders include every participant. Rate leaders require eligibility. | No arbitrary winner when a record is shared. Archived profiles with game history remain labeled and visible. |
| P22 | Show separate opponent measures for opponent wins, head-to-head difficulty and favorable matchups. Include games against a teammate in the without sample. | Definitions are explicit and descriptive. No skill estimates. |
| P23 | Plot cumulative win rate by game within the range, with W–L and GP at each point. | Distinguishes trend from the last-ten strip. No smoothing or predictions. |
| P24 | Freeze the navigation order while a profile is open, stop at either end, reset vertical position on player switch. | Swipes stay predictable during refresh. Reconcile the leaderboard on close. |

## 3A · Read boundaries and freshness

### Existing constraints

- In src/main.tsx the hash route /stats renders Roster from src/Players.tsx. Preserve create, rename, search, duplicate-name disambiguation and archive/restore. Keep the existing player editor and its conflict checks.
- src/data.ts calls run_snapshot for the group and event_play_snapshot for one event. The former contains game counts only. The latter includes archived games, attendance, defaults and repeated roster data. Neither alone is a safe league calculation input.
- The existing game_lineups invoker view reconstructs ordered sides from game_players and includes archived rows. The participant table has no archive flag. Joining participants to eligible games is mandatory for every metric. The private journal supplies audit history only.
- src/useRuns.ts refreshes on successful writes, foreground, reconnect and manual refresh. src/EventPlay.tsx already separates active and archived results. Keep these contracts and the event editor unchanged.

### Statistics read

Use stats_snapshot with optional inclusive start and exclusive end instants. Validate finite ordered bounds and derive the single active group from the existing membership policy. Deny anonymous execution, return no protected response for zero or ambiguous memberships and accept no client-selected group or actor. Use stable invoker rights, empty search path, qualified relations, explicit group joins and existing table RLS. Revoke default execution and grant authenticated execution only. No new table grants or elevated helper.

One SQL statement returns one JSON object for the group, with compact player identities (permanent ID, display name, guest and archive state), event metadata (ID, title, start, status) and one row per eligible game (ID, event ID, sequence, version, winner, nullable scores and both ordered arrays of actual IDs). Include in-range bookings without games for separate schedule context. Strip actor IDs, submission keys, notes, RSVP, default teams and audit data. Filter on games.archived_at IS NULL before expansion. Reuse game_lineups and join events by group and ID. Never exclude a game because a player's profile was archived.

Use a single result object to avoid silently truncating participant rows at an API page boundary. Validate the response at the data boundary. Reject duplicate games, unknown IDs, empty or overlapping sides, invalid winners and malformed score pairs. Report a recoverable data-integrity error instead of publishing partial rankings. Blank paired scores remain valid. A successful empty snapshot is distinct from access denial and failed loading.

Measure synthetic small and multi-season runs, including more than 1,000 games. Record SQL plans, payload bytes, fetch and calculation times and phone interaction latency. Start with the existing group/start, event/sequence and game/side indexes. Review measured bottlenecks before adding indexes, rollups or dependencies. If the snapshot exceeds practical limits, require complete consistent pages or a narrower range with explicit feedback. Never rank a partial page.

Extend test/postgres.sh and the encrypted backup tooling for the exact next migration history and function definition, grants and search path. Keep old archive profiles readable. Rehearse on an isolated M2 restore and compare all 13 existing datasets before the new migration marker. Preserve all M1/M2 frontend contracts. No hosted change during development.

### Client responsibilities

- Add a typed read in src/data.ts and a Stats-scoped loading hook. Use group, session, boundaries and refresh generation to reject late responses. Refetch on entry, date change, return from event edits, foreground, reconnect, manual refresh and successful writes. A correction can change participants with no change to the game count.
- Keep private data in memory. Hide stale results during access revalidation. Clear results, profile and selection on sign-out, denial or group change. Offer Retry for network errors. No service-worker caching of API responses or offline mutation queue.
- Keep validation, ordering, reductions, filtering and formatting separate from React. Derive one chronological game list, one per-player participation index and one league summary per snapshot. Compute focal-player splits on profile open. For league duos enumerate each unordered same-side pair once per game. Memoize by snapshot and relevant filters only.

## 3B · Calculation contract

Use [metric definitions](ANALYTICS.md) and the following exact rules. Process each game once. Each person on side A or B gets a single result for that side. A resting player gets none. Borrowed players, guests and This Game Only participants count exactly as recorded. Uneven sides are valid. Permanent IDs survive renames, identical names and player archival.

**Time.** Convert Toronto calendar boundaries with the existing Temporal utilities. Offer all time, this month, this year, last 30 local dates including today, and inclusive custom start/end dates. Use local midnight through midnight after the last date, exclusive. Reject reversed dates. Avoid fixed 24-hour offsets across daylight saving. Sort oldest first by event start, game sequence, then game UUID. Reverse that order for history. Never use edit time. Skipped games do not interrupt a personal streak.

| Output | Definition and display |
| --- | --- |
| Played events and games | Distinct event IDs with eligible games and distinct game IDs. A completed event without games contributes neither. A scheduled or subsequently cancelled event with results retains them. Label scheduled bookings separately and explain possible overlap. |
| Players and average | Unique actual IDs and games divided by played events. Empty range shows zero counts and unavailable average. |
| Monthly activity | Bucket games, distinct played events and unique participants by Toronto event month. Label partial months and limit zero-fill to known coverage. Offer text equivalents to charts. |
| League records | Longest winning run and most GP with names, sample and ties. Also show largest scored margin with event link and best eligible duo with W–L and GP. Omit unsupported records with a reason. |
| GP, W, L, WIN%, EV | Personal results, wins, losses, W/GP and distinct played events. W + L = GP. Uneven games can yield different total player wins and losses. |
| STRK and BWS | Trailing W or L run and longest winning run in range. A player with only losses has BWS 0. No games means unavailable streaks. |
| L10 | W–L from the last min(10, GP) appearances. Show sample. Sort by recent win fraction. |
| DIFF | Mean signed points for minus against from valid scored appearances only. Show scored GP. An 11–0 counts, a blank pair does not. Distinguish measured zero from unavailable. |
| Personal records | Best win streak, wins in one event, largest scored win and unique teammates. Include event links, ties and sample counts as applicable. |

Rebuild from current rows on refresh. A corrected side removes former participants and credits replacements. Archiving removes the whole game before counts, streaks, pairs and trends. Restoring reintroduces it once at the original sequence. A missing denominator renders an em dash with explanatory text. Sort fractions before rounding and show rates consistently to one decimal.

## 3C · Stats screen and leaderboard

1. Keep the Stats header, date control and Manage players action reachable. Show compact league totals and expandable monthly activity and records. The date range scopes all calculations. Player search and leaderboard visibility filters must never change league totals, game histories or comparison denominators.
2. Use a semantic table in one horizontally scrollable region with sticky names, a sticky header where practical, tabular figures and strong focus indicators. Keep page width fixed at 320px and up. Preserve src/tokens.css, light and dark themes and 44px controls. Expand abbreviations for screen readers. Provide text for W/L, threshold state and direction.
3. Sort all listed statistics both ways with header buttons and aria-sort. Use signed streak length (L3 below L1 below W1), numeric BWS and raw DIFF. For equal values share rank and use higher GP, current name then ID for display order. Sort all measured values together. WIN% rank labels require qualification. Provisional follows the selected individual minimum, defaulting to 10 GP. Unavailable values always follow measured values. No rank on unavailable rows. A minimum-GP visibility control can hide low samples for any sort. Show the active threshold and a one-tap way to see all.
4. Search names case-insensitively, disambiguate duplicates using roster conventions and show archived labels. Keep nonparticipants accessible through Manage players with a no-games state. Separate no league history, no games in range, no search matches and no eligible leaders. Preserve existing roster actions and guest creation.
5. Lazy-load the Stats feature. Use small shared components for metric labels, summaries, tables, record rows and empty states. Start with a lightweight accessible chart and text table. Keep visual observations in [M4 feedback](UI-FEEDBACK.md).

## 3D · Profiles and comparisons

Open a full-screen mobile dialog or bounded desktop card via a player-name button. Keep the underlying table mounted and inert. Capture the ordered visible IDs, focused row, vertical page offset, horizontal table offset, range, threshold, query and sort. Use hash routing for a player deep link. Back, Escape and Close dismiss the card. Replace the profile location on player switches so Back closes once. A direct entry without a list returns to Stats. Restore the prior row and both scroll axes after rendering, with the nearest available row as fallback.

Provide a labeled close control, player name, position, eligible rank, previous and next controls and arrow keys. Trap focus and announce switches. Require a clearly horizontal gesture outside controls, charts and scrolling tables. Preserve vertical scrolling, native back gestures and keyboard editing. Cancel ambiguous drags. No wraparound. Refresh data in place while preserving the captured ordering. On loss of access close immediately. Show a changed-data notice when the current player loses their last game.

Order the card as summary and editable identity, W/L form strip, cumulative win-rate chart with accessible values, personal records, teammate and opponent tables, then newest-first history. History shows date, event, game number, actual side, result, optional score and both lineups. Link to the existing event history. Use M1 rename by ID. Never enable game mutation through the analytics read path.

For focal player A and each other player B, partition A's appearances by same side, opposite side or B absent. Count each meeting once. Display GP, W–L and rate on every row, including highlighted records. Teammate results are symmetric. Opponents have complementary results. Show sortable full lists even when nobody qualifies for rate records.

- Most successful by volume means most shared wins. Best teammate rate means highest eligible shared W/GP. Show all ties and distinguish the two.
- Strongest observed opponent by volume means most wins against A. Toughest by rate means lowest eligible A win rate against B. Also show A's highest eligible head-to-head rate. Display whose perspective each record uses. No global skill inference.
- With B uses same-side games. Without B includes A's games against B and games B missed. Show both W–L, GP, rates and the signed difference in percentage points. Suppress the difference when either denominator is zero. Flag samples below the pair minimum and exclude them from highlighted comparisons. Explain that lineup selection, other participants and sample size can affect the difference. No causal chemistry claims.

## 3E · Deterministic acceptance suite

These are test specifications for local verification. Use synthetic IDs and local data only. Assert independently calculated constants rather than reusing the implementation to generate expectations.

### Fixture A · roadmap baseline

Give E1 a Toronto start of January 31 at 20:00 and E2 February 1 at 10:00 in the same synthetic year. Add a scheduled E3 and completed E4 without games. Keep P6 confirmed but resting throughout.

| Event / sequence | A | B | Result |
| --- | --- | --- | --- |
| E1 / 1 | P1 P2 | P3 P4 | A 11–7 |
| E1 / 2 | P1 P3 | P2 P5 | B, scores unknown |
| E2 / 1 | P1 P2 | P3 P5 | B wins (A scored 9, B scored 11) |

- All time gives 2 played events, 3 games, 5 players and 1.5 games per played event. January has 2 games and February 1. P6 has no result. The largest margin is 4. P2 and P5 share the longest winning run at 2. P1, P2 and P3 tie at 3 GP.
- P1 has 1–2, 33.3%, EV 2, L2, BWS 1, L10 1–2, DIFF +1 across 2 scored games and a cumulative trend of 100%, 50%, 33.3%. P4 has 0–1 and −4 in one scored game. P5 has 2–0 and +2 in one scored game.
- P1 with P2 is 1–1. Against P2 is 0–1. Without P2 on the same side is 0–1, giving +50 percentage points with samples 2 and 1. Show low-sample labels. No default eligible rate leaders. Lower the minimum to exercise ties.
- Archive E2 / 1. Expect 1 played event, 2 games, 5 participants, average 2, P1 at 1–1 with +4 from one score and P5 at 1–0 with unavailable DIFF. Restore once and recover the baseline. Archive every game and expect zero games, players and played events, no ranked records and unavailable average. Scheduled bookings and roster remain.
- From baseline, correct the scoreless winner to A. P1 becomes 2–1 with BWS 2, L1 and unchanged DIFF. Separately swap P4 for P6 in the first game. P4 loses their only appearance and P6 gets the loss. Rename and archive P1's profile and retain all historical results.
- Extend independently with three meetings where A wins twice with B and one where A wins once with C. At minimum one, B leads in shared wins and C leads by rate. At minimum two, C loses eligibility. Test no without sample by pairing A with B in every game.

### Fixture B · actual participants

Create eleven confirmed IDs with defaults 4/4/3. Play P1–P4 against P9–P11 plus borrowed P5. B wins without scores. P5 earns a win, P6–P8 earn nothing. Next play P1–P4 against P9, P10 and unconfirmed P12 using This Game Only. A wins 11–0. Expect 2 games, 1 event, 9 unique participants, P12 at 0–1 and −11 from one scored game, P11 at 1–0 with unavailable DIFF and P5 at 1–0. Reshuffle and change RSVP without changing any metric. Check the default teams and RSVP are unaffected by game-only participation.

### Automated acceptance targets

| Layer | Cases and pass criteria |
| --- | --- |
| Vitest domain | Both fixtures, corrupt sides and score pairs, duplicate names, zero denominators, ties, unavailable values in either direction, dates and streaks. Add eleven consecutive appearances starting with one loss then ten wins, interleaved with rests. Expect 10–0 L10, W10 and BWS 10. |
| Vitest dates and order | Include local start midnight, exclude next midnight, test Toronto DST gaps and overlaps, year/month boundaries, device in another zone, simultaneous starts with sequence/ID ties, rescheduling and reversed input. January-only baseline excludes E2 despite E1's February UTC date. |
| SQL and recovery | Compare snapshot IDs with eligible game IDs. Test archive-only event, restored sequence, renamed and archived profiles, correction without count change and more than 1,000 games. Validate grants and RLS, fingerprint previous assets, restore upgraded encrypted archive, recheck M1/M2 compatibility. |
| PostgREST | Anonymous denied. Unapproved, inactive, unrelated and ambiguous members receive no protected data. Member and owner see only their group. Revoke and retry with the same token. Exercise date boundaries, error paths and direct write denial. |
| Playwright | Verify range, search, ties, minimums, both sort directions, horizontal scroll and sticky names. Open a filtered profile, swipe both ways, test endpoints, keyboard, vertical drag, nested table scroll, direct link, Back, Escape, close and focus restoration. Check accessible chart alternative and roster actions on empty data. |
| Two sessions | Change a game in one session. Refresh the other and verify league, player, trend and pair results together. Archive, restore, rename and revoke access. Simulate stale response, failed refresh and reconnect. Never show the former group's results. |
| Regression | Keep all M1/M2 tests for auth, timezones, create/confirm, RSVP conflicts, saved teams, substitutes, draft independence, retries, audit, correction and restoration. Verify the Stats read is absent during ordinary game recording. |

## 3F · Verification and delivery gates

1. Build 3A and synthetic read tests first, followed by 3B calculations, 3C table, 3D profiles and the full 3E matrix. Add tests with each phase. Use the existing strict TypeScript, Vitest, isolated PostgreSQL, PostgREST and Playwright harnesses.
2. Run npm run types:db if needed, npm run lint, npm run typecheck, npm test, npm run test:integration and PAGES_BASE=/dynasty/ npm run build. Review bundle size, private data caching and credential exclusions. Record measured performance and unrun checks.
3. Demonstrate keyboard and touch navigation at 320px and larger widths in both themes. Verify physical iPhone PWA behavior, installed-client updates and vertical versus horizontal gestures during authorized release testing.
4. Stop for local review. Require separate approval before hosted migration, Git operations or deployment. Reconfirm current backup and off-device key custody, dry run, rehearse, verify advisors and scoped reads, and test the M2 client before frontend rollout. Carry forward the first-invitation hosted authorization check.
5. Keep M4 branding and attendance redesign, M5 ratings, predictive probabilities and balanced generation, and M6 awards, shareable recaps and engagement work outside this milestone. Do not add placeholders for them.
