# D7 · History and Recap

D6 including direct resume and next-game pickups was approved and checkpointed at 1d50df5. D7 functionality and historical verification approved. Final poster treatment pending. No hosted operations, schema changes, pushes, deployments or D8 work.

## Review flow

Open a completed run. Overview displays a group recap, source records, leaders, closest scored result, highlights and standings. Choose a player explicitly to inspect game results and streaks. No account association is inferred. Open Games, change order, expand actual lineups or use a deep link. Correct a game, confirm a changed winner, archive, restore or add a missed result. Completed runs without records do not offer a graphic.

Share recap opens a local preview with a format selector. Share performance opens the selected participant's graphic. Check names and location before choosing Save image or Share image. Sharing requires browser support for file sharing. Existing exported files are snapshots and must be regenerated after changes.

## Verification

All final checks passed locally. Run npm run lint, npm run typecheck, npm test, PAGES_BASE=/dynasty/ npm run build and npm run test:integration with the local PostgreSQL and PostgREST prerequisites. Set D7_SCREENSHOTS to an existing directory outside Git to capture 16 mobile states and three downloads per theme. The test browser uses a simulated Google login and an isolated REST socket. No production gameplay or credentials are required.

- 35 unit tests including cross-run isolation, tied cutoff, redraws, archived and guest participants, custom sides, invalid scores, streaks and rank changes.
- 16 browser tests including both themes at 390×844, historical deep links, chronological sorting, canceling a winner change, saving the confirmed change, restoring archived games, missed games, empty recap, actual file downloads and the existing two-member Stats refresh flow.
- Local SQL and direct API checks covered authorization, revocation, group isolation, concurrency, journal and retries. A database read after the browser flow confirmed the corrected game's version reached four, its new winner survived restoration, both scores remained null and the first three game versions remained one. The appended fifth game also retained two null scores.
- Verified downloaded PNG headers and preview dimensions. Summary and Top Five are 1080×1350. Player performance is 1080×1920. Both themes use the same dark photographic composition. 21 production files scanned, 87 reference and draft assets excluded. PWA paths, precache, licensed fonts and icons checked.

### Recorded fixture results

Eight synthetic participants per run. Streak is the current run streak. Ranks below are shared by wins in the recap.

| Operation | Games | Jay | Streak | Eva rank | Pine |
| --- | ---: | --- | --- | ---: | --- |
| Initial | 4 | 3–0 | 3W | 4 | 3–0 |
| Correct Game 4 from Pine to Lake | 4 | 2–1 | 1L | 1 | 2–1 |
| Archive Game 4 | 3 | 2–0 | 2W | 4 | 2–0 |
| Restore Game 4 | 4 | 2–1 | 1L | 1 | 2–1 |
| Append missed Ridge win | 5 | 2–2 | 2L | 1 | 2–2 |

Separately the existing Stats integration test verified a second member's correction, archive and restoration through refreshed league data (66.7%, 50.0%, 66.7%). The recap uses that same validated analytics engine.

## References and decisions pending review

- Compared recap.jpg, corrections.jpg and the three share boards. Retained the approved Summit photo, condensed titles, Oswald figures, green and blue hierarchy and portrait ratios. The current wide photograph limits vertical framing. Exact reference matching would require approved portrait mountain-court photography and final production wordmark artwork. No unapproved emblem, draft brand assets or illustrated achievements were used.
- The four-tab shell remains. The completed Overview carries the recap. The explicit participant selector replaces You. The personal graphic uses the longest run win streak instead of a career award. The summary labels a four-row limit when necessary. See [analytics](ANALYTICS.md) for approved ranking and guest decisions.
- History has inline lineup expansion and correction controls. The existing API returns current versions and archived games. It does not expose the private activity journal, substitution timestamps or an authorized way to insert a missed game into an earlier sequence. No invented actor names, time ordering or audit activity. Streaks follow recorded sequence.
- Browser download and previews verified. Physical iPhone native file sharing, saving to Photos, VoiceOver and device typography remain release checks. Hosted second-account authorization is deferred until the first invited member. Follow existing release backup requirements before publishing.
