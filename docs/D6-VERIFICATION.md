# D6 · Run Mode local review

D5 checkpoint cf4cabb includes the four [polish notes](UI-FEEDBACK.md). D6 is uncommitted. No hosted access, deployment or migration. D7 awaits approval.

## Reproduction and evidence

Run npm run lint, npm run typecheck, npm test, PAGES_BASE=/dynasty/ npm run build and npm run test:integration with the local integration prerequisites. Set D6_SCREENSHOTS to an existing directory outside Git for 26 Playwright captures across Summit Dark and Snowfall Light at 390×844 and 844×390.

All checks passed locally. 32 unit tests and 14 browser tests passed. The isolated SQL and API suite covered group boundaries, denied and inactive accounts, revocation without token renewal, concurrent writes and retries. The build scan checked 21 files including icons, fonts, licenses and precache. Reference and draft files were absent.

| Synthetic 4/4/3 run repeated in each theme | Observed |
| --- | --- |
| Pine vs Lake | Jay went off for Aman. Both received Pine's 11–8 win. Live scoring survived refresh at 9–8. Undo, display swap and spectator view exercised. Lost response and retry produced one game. |
| Pine vs Ridge | Jay and Aman returned to their respective defaults. Ridge borrowed Eva from resting Lake and won with no scores. |
| Manual Lake vs Pine | Overrode the suggestion. A 9–9 tie blocked submission. Saved 9–7. |
| Database readback | Three unique results per fixture, substitution credit retained, attendance and shared teams unchanged. |

Unit tests cover same-side analytics, pregame removal, reentry, shutout scores, preserving the opposite lineup during matchup changes and guarding against duplicate participants. Existing browser flows cover corrections, archives, history and statistics.

## Comparison and limits

The reference hierarchy is retained with paired team columns, coloured team names, waiting players, large digits and bottom actions. The searchable pickup view takes over the court instead of overlaying a sheet. Native selectors handle matchup changes. Both themes passed direct resume from Players into the 9–8 scoreboard after visiting the overview. Without a local game the existing in-progress shortcut still opens the overview. The next-game test opens + Pickup Ridge, cancels back to the suggestion and reopens it to borrow Eva without editing attendance or shared teams. Returning from the scoreboard to the lineup takes one tap.

The scoreboard and spectator display are local to the scorer. Use one device per game. Tab closure can lose unsaved work. Shared live state, scorer ownership, handoff, substitution timestamps and atomic prevention of separately entered duplicates would need additional design. No changes to the existing API or statistical formulas were needed. Existing Games handles corrections and missed results.

Before release, verify reach, safe areas, rotation, app suspension, VoiceOver and native sharing on physical iPhone. Hosted second-account authorization remains deferred until the first invited member. Keep release backup and recovery checks in the release process.
