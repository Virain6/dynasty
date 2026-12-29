# D9 · Compare and Stats

Approved locally following D8 checkpoint `caab686`. No migration, hosted changes, release or D9 checkpoint.

## Review walkthrough

1. Open Stats. The current Toronto year is selected. Change season, search, sort, switch between all and qualified, then adjust individual and shared minimums. Location and format filter the underlying results. The wide table scrolls horizontally with names fixed.
2. Open Chemistry. Compare duo through five-player records, open the matrix and select a cell. An asterisk flags an undersized sample. Open Together, shared games and common teammates. Follow a game to its actual saved lineup.
3. Switch to Individual and Against. Review the same players via Players and via a profile. Independent profiles start at All Time. Filtered profiles retain context. Check Rivalries for closest qualified matchups and most meetings, Records for leaders and group activity, Trends for cumulative monthly values and recent form.
4. Review both themes in a mobile viewport. Check the date, samples and player names when changing filters. A selected player disappearing from an active comparison should never be silently replaced by a different player.

## Refinement walkthrough

- Open the sheet, change a minimum, then cancel. Reopen to verify the previous value. Apply a location and lineup size and check the count. Reset edits the draft until Apply. The season is independent.
- Open a pair via the matrix. Switch among Individual, Together and Against. Use Change players to replace a player, then inspect a different season. Back returns to the matrix in its original season. Forward returns to the modified comparison.
- Open shared games, follow a saved game and return. Check that the comparison tab, open history and scroll position survive. Use Back from directory and profile comparisons to return to their own contexts.

## Synthetic evidence

The local fixture splits two runs a minute apart across Toronto midnight on January 1. Ari has one game in 2033 and 8 wins in 12 games in 2034. Four players tie at rank one, so the next rank is five. Raising the individual minimum to 13 makes Ari provisional. West Court and 4 v 5 return three games.

Ari and Bo won 5 of 7 together. Ari won 3 of 5 without Bo, a difference of +11.4 percentage points. Bo won 2 of 5 without Ari, a difference of +31.4 points. All five of these games were opposing meetings. Clem played alongside Ari 12 times and Bo 7 times. Winner-only games keep unknown scores. Unit fixtures also cover absent baselines, opposite side order, archived results, corrections and uneven lineups.

## Design and release boundaries

- Reuse the Summit court image with green and blue player names. A full-screen comparison sits above its origin. The main navigation is hidden while comparing. The season stays visible on Stats and a counted Filters button opens the bottom sheet. Dedicated portraits, championship artwork and Share v1 integration are outside D9.
- The approved shared minimum also covers larger groups. See the credited-player format definition in [Analytics](ANALYTICS.md). The data cannot establish simultaneous lineup size. Season leaders do not receive titles until official eligibility and tie rules exist.
- Physical iPhone, VoiceOver, native sharing and second-account hosted authorization remain release checks. All D9 verification uses isolated synthetic data. No account linking or storage changes.

## Local results

Lint, TypeScript, 41 unit tests in 11 files and the production Pages build passed. The isolated integration run passed all 20 browser scenarios plus database and API checks including unauthorized access, revocation, group isolation, concurrency and historical corrections. The 1,100-game synthetic test measured 475 ms to standings and 103 ms for profile interaction in this run. These are local observations only.

Set D9_SCREENSHOTS to an existing absolute output directory when running `npm run test:integration` to capture 17 states per theme at 390 × 844. The standings test also checks page width at 320 px. The build audit checked 20 output files for sensitive patterns and excluded 93 supplied asset files. Manifest scope, icons and bundled fonts passed.
