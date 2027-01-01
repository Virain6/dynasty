# P5 · Local courtside review

Based on P4 checkpoint e43ba83. [Authority](design/P5-TEAM-GENERATOR-RUN-MODE-IDENTITY.md) · [proposed shared architecture](P5-ARCHITECTURE.md). No P5 migration, deployment, hosted data change or checkpoint.

## Implementation

TeamBuilder keeps a bounded preview history, immediate swaps, pointer moves, accessible tap controls, quick team sizes, manual setup and locked reshuffles. Any new board edit clears redo. Saving and discarding clear private history. Dragging between columns preserves vertical document scrolling. Use the move menu for stacked targets. Full-roster validation remains authoritative.

RunMode handles the game lifecycle. Scoreboard handles controls, point navigation, substitutions from either team heading, spectator lock and responsive layouts. court.ts derives event deltas from local score snapshots. Undo and redo survive reload in the same browser session. A side flip changes display order only. A confirmed reset clears scores and their history while keeping the lineup. Corrected scores remain local until result submission. The review link opens versioned game history for reversible archival. No change to actual participant, null score, qualification or streak logic.

## Checks

- ESLint, TypeScript, 55 unit tests in 15 files, 42 Chromium tests with no skips (53.7 s), Git whitespace and Pages production build passed. The synthetic 1,100-game test measured 450 ms to the board and 106 ms for profile interaction on this run. These timings are observations on one computer.
- Isolated API checks passed for inactive and unapproved accounts, owner and member access, same-token revocation and restoration, group isolation, version conflicts and idempotent retries. Three unique games per theme were read back with exact credit and unchanged shared teams and RSVPs. Historical corrections, archive, recovery, missed games and null scores passed.
- The Mac's native PostgreSQL cluster initialization failed at shared memory allocation. Docker Desktop did not start. No system limits were changed. Used temporary PGlite 0.6.4 and pglite-socket 0.3.5 outside the repository. Loaded local migrations and SQL tests in test/postgres.sh order. Expanded psql includes and translated the M2 fixture's psql variable to an equivalent RETURNING set_config expression. P4 guest promotion preserved identity and RSVP. Ran real PostgREST over a private Unix socket with one pooled connection, notifications and prepared statements disabled. The concurrent request checks exercise retries and stale versions under serialization. Repeat npm run test:integration on native PostgreSQL for parallel transaction coverage before release.
- Browser checks include 4/4/3, direct swap/undo/redo/save, drag, branch invalidation, locked shuffle, reconciliation, pickup cancellation, substitutions and re-entry, scored and winner-only results, manual override, tied score rejection, reset confirmation, reload, history gestures over scoring buttons, five-second return, hold and keyboard unlock, recovery warnings and offline shell.
- The standalone review gallery contains 30 comparisons across both themes, with 82 unique images and 120 decoded placements. Tested at 390 × 844, 320 × 640, 375 × 568, 844 × 390, 150% text and a reduced viewport simulating keyboard space. Used synthetic data and reduced motion. All 12 identity study scenes rendered in both themes as references only.
- Pages build at /dynasty/ produced 22 files and 1,506,581 bytes. 20 precache entries, 1,442.14 KiB. Compared output with 130 design sources including raw and base64 masters, checked secret markers, gallery paths, manifest, icon parity and precache. No flagged assets. No new runtime dependency.

## Differences and release gates

Retained the run tabs and existing account controls during team setup. Used the approved optimized mountain court instead of extracting reference imagery. Kept searchable full-page lineup changes outside live scoring, a sheet from scoring and a dedicated final review for participant corrections. Next-game result undo opens history. The run and live header actions preserve navigation. Very short screens prioritize vertical scrolling with explicit history controls. Device-local scoring cannot publish a watch link or transfer control.

No simulated backend features are exposed. Handover, cross-device recovery, simultaneous claim races, linking, personalized statistics, private photo persistence and related access tests await approved contracts. Physical iPhone, VoiceOver, native keyboard and sharing, outdoor visibility, wake lock, haptics, installed PWA and hosted second-account tests remain outstanding. Keep the separate historical deletion proposal out of P5.

## Approved local checkpoint

Final repeat without migrations completed. ESLint, TypeScript, 55 unit tests, 28 standalone Chromium tests, production build and asset checks passed. The 14 database-dependent browser cases were skipped in this repeat. Their coverage is recorded in the earlier 42-test run above. No runtime dependency or backend change. The supplied design studies stay under docs. Generated comparisons remain outside the repository.

### Required release gates

- Run native PostgreSQL concurrency tests using independent connections and contention barriers. Verify retry, stale revision, revoked membership and simultaneous save outcomes by reading committed rows and audits.
- On a physical iPhone exercise one-handed scoring, history gestures, touch targets, rotation, safe areas, the keyboard and native sharing.
- With VoiceOver verify score announcements, side labels, point navigation, non-gesture lock release and focus return after sheets.
- Test installed PWA launch, update from the previous build, authentication, deep links, offline warnings, backgrounding and recovery. Confirm no private data survives sign-out in shared caches.
- Check outdoor readability in both themes, including glare, numeric contrast and amber recovery notices.

These remain open even after checkpoint approval. See the [phased proposal](P5-ARCHITECTURE.md#phased-implementation-plan) before starting shared services.
