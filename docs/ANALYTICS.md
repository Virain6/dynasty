# Analytics and team generation

## Canonical data and filters

Archive confirmed synthetic games through the audited game workflow before calculating statistics. Exclude archived games from all result, participation and sample-size calculations, including event counts. A missing score or an entry timestamp alone does not identify a test game.

Every non-archived, valid saved game contributes one result per actual participant. Team assignments, RSVPs and resting players do not contribute game results. Filter by event start date in the selected timezone (MVP); order by event start, game sequence and ID. Corrections and archives recalculate affected metrics. Do not count scheduled or cancelled-without-games events as played events. Keep completed/held events distinct from events with recorded games if that distinction is displayed.

Default range: all time. Also support this year/month, last 30 days, custom date range. Use half-open date intervals in event timezone. For zero denominators, show unavailable (—), not 0%. Round for display only, sort full precision. For percentage leaders show counts and a configurable minimum games filter; default eligibility is 10 games for league win-rate ranking and 5 shared games for pair records, adjustable and explicitly labeled. Allow browsing every player regardless of eligibility.

## Individual metrics

| Metric | Definition |
| --- | --- |
| GP | Number of valid games containing player |
| W / L | Count of games where player's side won / lost |
| WIN% | W / GP × 100 |
| EV | Distinct events containing at least one valid game with player |
| L10 | Wins/losses across up to 10 most recent games within selected range |
| STRK | Consecutive W or L ending at last game in range; skipped games do not break streak |
| BWS | Maximum consecutive wins in range |
| DIFF | Mean score_for − score_against across games with both scores, with scored-game count |
| Rank | Position among eligible players by selected ranking metric; ties share rank, stable secondary order |
| RTG | Estimated player strength, only after model validation; not raw win rate |
| Unique teammates | Distinct other players appearing on same side |
| Most wins in one event | Maximum per-event wins by player in selected range |

Attendance reliability is a later feature: distinguish Yes RSVP, explicit No, Maybe, unanswered and actually played. No-show status cannot be inferred confidently from missing game records if someone attended but did not play or games weren't recorded.

## League overview

- Played events: distinct events with at least one valid game.
- Games: count of valid game IDs, not participant rows.
- Unique players: distinct actual participants.
- Games per played event: games / played events.
- Monthly activity: count by local event month; label empty months as zero only when coverage is known.
- Records: longest streak, most games, eligible best duo, largest scored winning margin. Clearly state thresholds and sample sizes.

## Teammates, opponents and combinations

For focal player A and player B, compute GP, W, L, WIN% over games containing both players on the same side (teammate), or opposite sides (opponent). The focal player's side determines win/loss; teammate W/L is symmetric, opponent W/L complementary. Do not double count ordered pairs in league-level duo rankings. Generate trio/four-player combinations from subsets of actual lineups; label exact lineup vs subset explicitly (MVP duo stats; later exact four-player lineup records and trio subsets).

Observed chemistry difference = win percentage with teammate − win percentage in games without that teammate on the same side. State whether games against teammate are included (default yes, since not on same side). Display both sample sizes and rates; this is descriptive, not causal. Other teammates, opponents, selection effects and small samples can distort it. For 'most wins with' sort by wins; for 'best win rate with' sort by rate with minimum sample. Do not confuse these categories.

## Unbiased random teams (MVP)

Input: unique confirmed player IDs, target size (default 4), optional team count, distribution mode. Validate that the requested grouping is feasible; do not create empty persistent teams. If fewer than two players, no valid opposing game is possible; if fewer than 8 for 4v4, warn, but smaller games are valid. Default team count = ceil(N / target size); for N >= 2 ensure at least two nonempty teams. If manually selecting fewer teams than needed, allow larger groups or explicit bench mode with clear UI; never silently discard players. For MVP, require configurations to assign all players; optional bench mode may follow.

Fisher–Yates descending loop:

```ts
// rngInclusive(max) returns a uniform integer from 0 through max.
function fisherYates<T>(input: readonly T[], rngInclusive: (max: number) => number): T[] {
  const result = [...input];
  for (let i = result.length - 1; i > 0; i--) {
    const j = rngInclusive(i);
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}
```

M2 uses `crypto.getRandomValues` with rejection sampling for unbiased bounded integers (avoid modulo bias). Inject deterministic RNG in unit tests. Uniform RNG + Fisher–Yates yields equal probability over permutations; slicing those permutations into fixed team slots yields unbiased player allocations for the chosen sizes. Random mode does not use ratings, history, skill or manual rerolls disguised as randomness. A user may explicitly reshuffle or edit after seeing results; call edited teams manual.

Distribution: default fill-first for auto count (e.g. 11 -> 4/4/3, 13 -> 4/4/4/1), optional even distribution (e.g. 13 -> 4/3/3/3). With fewer than target size + 1, split evenly into two nonempty groups where possible. Explicit team count uses even distribution initially, with warnings about exceeding target size. M2 flags sides at or below half the target and sides over target. Warnings never force redistribution. No player omitted. Each new game can independently borrow players from resting teams.

Tests: preserves multiset, no mutation, no duplicate/omitted players, deterministic mock RNG, boundary cases, distribution sizes and stale attendance. A repeated-sample uniformity check may supplement mathematical correctness; avoid flaky random tests in CI.

## Balanced teams (after data collection)

Goal: minimize disparity in predicted matchup probabilities, not maximize all teams' win rates (opposing probabilities sum to one). Introduce this option in M5 only. Disclose insufficient data and any random fallback until validated.

### Initial model proposal

Train a regularized team-outcome logistic regression from historical actual lineups. Each game is one observation with x_p = +1 for side A, −1 for side B, 0 for absent player; y = 1 if A wins. Estimate player coefficients with shrinkage toward a common prior. Use consistent orientation or swapped examples (avoid leakage across folds). A size-difference term may be needed for uneven games; validate it rather than assuming it. Guest/new players use a neutral prior with high uncertainty. Optional score margins are not required; train on winners first. Elo or TrueSkill is an alternative if simpler to maintain.

P(A beats B) = sigmoid(sum(A ratings) − sum(B ratings) + optional calibrated size term).

Train/evaluate chronologically, with whole events held together in validation, preventing future games leaking into past predictions. Compare Brier score, log loss and calibration with 50/50 baseline and simpler rating baselines. Repeated lineups limit independent signal; use event-level validation. Proposed initial gates (not final guarantees): at least 50 valid games across 5 events and adequate lineup diversity, with sufficient holdout data and meaningful out-of-sample improvement. If gates fail, keep balanced predictions unavailable or label experimental and fall back to Fisher–Yates. Store model version, training cutoff and validation summary before displaying predictions. Do not present estimated skill as objective truth.

### Search procedure

1. Choose target size/count/distribution; include every confirmed player exactly once.
2. Enumerate distinct feasible partitions for small N, using canonical team order to eliminate symmetric duplicates; cap computational work and use randomized candidates/local swaps for larger groups.
3. For equal-sized teams, predict each unordered matchup. For short teams, evaluate plausible legal borrowed players from resting groups to complete lineups where possible; average probabilities over a documented random-borrow policy. If not enough players to fill both sides, model actual uneven sizes only if validated; otherwise disclose fallback/uncertainty.
4. Minimize mean squared distance from 0.5 across pairwise matchup scenarios; optionally include a worst-matchup penalty so one poor matchup is not hidden by average balance.
5. Tie-break randomly among equally good candidates. Return editable soft teams, predicted matchups and confidence/limitations. If edited, recompute predictions or remove stale values.

For T teams, objective = sum over i<j of (P(i beats j) − 0.5)^2 divided by number of unordered pairs. Optional future variety term penalizes repeated combinations, but should not be silently enabled in random or balanced modes.

Evaluate incomplete teams under the same substitute assumptions used by the UI. Do not directly compare a 3-player roster and a 4-player roster as if it were an even game. Predictions describe potential matchups, not guaranteed outcomes.

## Future engagement and model extensions

Awards (Player of the Night, Dynamic Duo, Iron Man, streaks), Messenger-friendly weekly recap, season filters, trends, model-estimated improvement, lineup diversity and upset wins based on pre-game saved predictions. Add model snapshots/generation history when needed for reproducibility. Avoid a 'carry rating' or causal chemistry claim until modeling and validation support an accurately labeled estimate. No individual scoring/rebounds/assists are collected, so never infer those box-score stats from team scores.

## M3 calculation rules

See [M3 plan](M3-PLAN.md) for accepted decisions, display and ranking semantics, and independently calculated fixtures. The same eligible games must feed every league, individual, trend and pair calculation. Even one archived-only event must contribute zero played events, games and participation rows. M2 history intentionally retains those games and lineups.

Start with all participants from one appearance. Provisional means below the selected individual minimum (default 10 GP) on the board and profile. Changing minimums affects qualification, WIN% rank and pair rate records. Full lists remain sortable by measured value. All players restores hidden rows. Ties use competition ranking. Search and qualification never change denominators.

Use America/Toronto event dates. Last 30 Days includes today and the preceding 29 calendar dates. Custom endpoints include both dates. Recompute cumulative wins divided by appearances after each game, streaks, records and pair samples inside the same window. DIFF measures the team's mean signed margin on scored appearances only.

For each teammate, subtract together GP and wins from the focal player's GP and wins to get without. This includes games played against that teammate. Display 100 × (with win fraction − without win fraction) in percentage points when both samples exist. These splits describe observed lineups and cannot attribute causality.

## Approved redesign transition

D1 retains the M3 calculation and filter contract. The later standings redesign will default to the current Toronto calendar year, independent profiles to All Time. Preserve explicitly chosen ranges during drill-down. Keep 10 individual and 5 shared games adjustable. Official championship rules and larger lineup eligibility remain deferred.

### D5 constrained random draws

Partition eligible Going players with the existing fill-first or even size rules. Reserve complete locked teams and the selected team for each locked player. Adjust open capacities for those reservations, keeping each team nonempty. Shuffle the remaining IDs with the same rejection-sampled Fisher–Yates implementation and fill open slots in order. Randomness applies to unlocked positions given the selected capacities. Manual editing, local exclusions and team names do not affect analytics. Only valid games and actual participants count.

### D6 substitution interpretation

Count each permanent player once per game they played. An outgoing participant and their substitute share the same side's outcome and count as teammates even if their minutes never overlapped. Returning to play adds no second credit. Resting players and replacements removed before play get no credit. A scored game's differential is the whole team's final margin for each participant. There is no individual scoring or on-court plus/minus. Winner-only scores remain null.

## D7 run summaries

Use the same validated game and appearance histories as Stats, scoped to one completed run. Include all actual participants, including guests and players subsequently archived. Display their record, rate, current streak and longest winning streak for this run only. The table orders by wins with shared competition ranks and alphabetical display within a tie. No season qualification or awards apply. The Top Five export includes every player ranked fifth or better, five rows per image. Equal leaders share Most wins. The closest scored game minimizes absolute margin among complete scores, with the earliest sequence breaking ties. Never infer a margin for winner-only results.

For team records, count each named source slot once per game under its saved draw revision. A modified lineup retains its source label. Custom sides have no enduring team identity. Compute participant credit solely from actual sides regardless of team labels. A missed game appended at the end affects streaks in recorded order.

## D8 player facts

Use valid participation in recorded sequence. Last 10 recomputes cumulative win rate from the first of the last ten available games. Full range starts at the first game in the selection. No-score wins count. No games means no win percentage. Win-rate ranks use the selected minimum and unrounded rates.

Count wins with or against another player from the selected player's perspective. Most wins requires at least one win and has no qualification cutoff. Highest and lowest rates and closest rivalry use the shared minimum (default five). Closest minimizes absolute distance from 50%. Show all tied leaders. Without a teammate includes opposing games. The difference is descriptive, in percentage points.

Career milestones link to actual winning games 1, 50 and 100. Recompute after corrections and archival. No awards for unplayed games, filtered subsets or merely leading a season. Recorded order governs milestone dates, streaks and recent form until chronological insertion is supported.

## D9 season and comparison definitions

- Toronto calendar years use the run start, including for games entered later. Standings initially show This Year. A selected season, period, location and recorded format restrict the source games before aggregation. A rank requires the selected individual minimum. Tied unrounded rates share a rank. A rank confers no title.
- A recorded 4 v 5 includes either side ordering and counts everyone credited, even when a substitution occurred. Each unique combination of two to five credited players on one side counts once per game, including subsets of larger sides. This measures shared results, without establishing simultaneous court time.
- Best rates and closest rivalries use the selected shared minimum. Closest minimizes absolute win-loss difference divided by meetings. Reversed sides count toward the same matchup. Volume lists retain small samples.
- Together compares the pair’s win percentage with each player's rate in all other games, including games against the partner. Subtract before rounding and report percentage points. Missing denominators have no rate or difference. These are descriptive comparisons. Common teammates have separate counts with each player and need never have played with both simultaneously.
- Monthly points show cumulative filtered win percentage through each month played. A missing score contributes to results and streaks, never to scored margin. Corrections use the saved game sequence. Late entries still append until chronological insertion is supported.

## P1 export integrity and P7 boundary

Pagination is a display operation after competition ranking. Each summary page takes up to four records and three leaders, each Top Five page takes up to five eligible rows. Preserve all tied ranks and names across pages. Corrections, archival and restoration use the refreshed validated summary. Do not recompute ranks within a page. The [P7 plan](ROADMAP.md#final-polish-programme) supersedes earlier deferral of championship rules. No P1 leaderboard or viewer filter grants an official title.

## P3 · Home

Last run and Last 10 select the latest one or ten completed Toronto sessions by scheduled end (start if absent), including empty sessions when selecting the window. Season uses the Toronto start year. All time uses the existing league sample. Count only distinct runs represented by valid games, distinct games and distinct credited player IDs. This selector affects only group performance. Player last-ten form still counts games.

Count close results as absolute margins of at most three points divided by scored games. Display both counts. Average margin is the mean absolute margin to one decimal. Closest finish is the minimum. Winner-only results contribute to records and streaks but never margins. Preserve joint leaders. Omit streaks shorter than two. Group insights prioritize close results, streaks and average margin, then wins and participation. Recent recap prioritizes wins, streaks and closest finish, then participation. Cap each at three and suppress duplicate highlights for the same sample where possible.

Season leaders use existing unrounded win rates, shared ranks through place five and the selected individual minimum (default ten). A viewing threshold cannot award titles. Recap and draw standings use actual games and recorded source revisions. No official championships or inferred member statistics.

## P4 · Roster suggestions

Use actual participation in completed games for last-run suggestions and frequency across completed runs. Count a player once per run. Exclude archived games and deduplicate by permanent player ID. Attendance edits and promotion do not revise game credit. [Option D](P4-HISTORICAL-RECOVERY.md) describes a simulated whole-run exclusion and recovery test only.
