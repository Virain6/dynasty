# D8 · Player Directory and Profiles

D7 is checkpointed at fcf8d5e. D8 approved with refinements. D9 remains separate. No changes to hosted systems, database definitions, API permissions, authentication or PWA identity.

## Review path

1. Open Players as an approved member with no linked player. Search, include archived players, switch between All, Regulars and Guests, then sort by games, wins or win rate. The row menu exposes existing versioned edit, archive and restore actions.
2. Open a player. Overview includes the record, qualification, last ten results, most recent run and links to actual games. Use arrows, swipe, Back or Escape. Opening from Stats keeps its selected range and thresholds.
3. Inspect Performance. Individual offers a cumulative full-range or last-ten chart with text values. Teammates and Opponents expose sample sizes, leader ties and sortable tables. Scroll horizontally for without-teammate records and descriptive percentage-point differences.
4. Inspect Legacy. First, 50th and 100th win links require actual wins in All Time. Career milestones are absent from filtered profiles. Personal bests continue to follow the selection.
5. Compare two directory entries or choose another player from a profile. Check shared and opposing games and follow their deep links. No score is invented for winner-only games.
6. Edit a player and confirm there is no file input. PhotoControl is retained for future work. A name edit does not grant account rights.

## Statistical evidence

The two theme runs use the same isolated 14-game winner-only fixture. Alex Vale went 9–5 (64.3%) overall and 7–3 (70.0%) over the last ten games.

| Selected player Alex | Most wins | Highest qualified rate |
| --- | --- | --- |
| With | Blair Hill, 5–4 (9 games) | Casey West, 4–1 (80%, 5 games) |
| Against | Casey West, 5–4 (9 games) | Blair Hill, 4–1 (80%, 5 games) |

With Blair the win rate is 55.6%. Without Blair it is 80.0%, including games against Blair. The difference is −24.4 percentage points. Opponent wins use the selected player's side. In the reverse comparison Casey is 4–5 against Alex. Raising the shared minimum to six excludes five-game rate leaders. At ten neither pair qualifies. Both remain visible.

The milestone fixture starts with a loss then 100 wins. Earned win numbers 1, 50 and 100 link to games 2, 51 and 101. Archiving the first win removes the hundredth milestone and shifts the other links to 3 and 52. Zero wins earn no milestones. These are calculated from the current recorded sequence. Chronological insertion is still deferred.

## Local checks and limits

Use npm run lint, npm run typecheck, npm test, PAGES_BASE=/dynasty/ npm run build and npm run test:integration with local PostgreSQL and PostgREST. Set D8_SCREENSHOTS to an existing directory outside Git to capture both themes. Only the synthetic local API receives browser fixture writes.

The approved references are directory.jpg, profile.jpg, performance.jpg and compare.jpg. The directory adds All and uses inline controls instead of a filter sheet. Existing modal navigation, keyboard arrows and swipe are retained. The selected player's name, photograph and earned records have no effect on authentication. The compact comparison is scoped to Players. Dedicated comparison screens and league redesign belong to D9. Legacy uses earned numbers and text while final C2 artwork remains pending.

Durable photo storage, verified player ownership and an audited claim workflow need separate approval. The conflicting-claim acceptance test cannot be executed against a nonexistent claim endpoint. Retain physical iPhone, VoiceOver, native sharing, and deferred hosted second-account authorization checks before release.

### Final local results

Lint, strict TypeScript, all 37 unit tests, all 18 browser tests and the production build passed. The integration suite passed local SQL, membership denial, same-token revocation, cross-group isolation, concurrency, retries and D6/D7 historical readback. The existing scroll restoration check passed after removing the layout shift during loading. The bundle check covered 20 files and excluded 87 design reference and draft assets. The local review gallery contains 34 browser screenshots at 390×844. No hosted verification or physical-device tests were performed.
