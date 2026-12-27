# M3 local verification · 2026-12-26

**M3 hosted database verified. Pages remains on M2.** [Approved plan and metric fixtures](M3-PLAN.md) · [Recovery procedure](BACKUPS.md).

## Evidence

| Phase | Local result |
| --- | --- |
| 3A | Additive stats_snapshot read passed isolated PostgreSQL and signed PostgREST tests. Invoker access, date bounds, group filtering, anonymous denial, inactive and unapproved users, owner/member access, ambiguous membership and same-token revocation covered across SQL and API. No M2 writes changed. |
| 3B | Nine statistics tests cover hand-calculated results, dates and DST, permanent IDs, game-only and borrowed players, uneven sides, scoreless versus zero, ordering, L10, streaks, pair samples, competition ranks, corrupt input and growth. |
| 3C | Compact searchable leaderboard tested at 320px with sticky player cells, horizontal scrolling, sort reversal, minimum changes, range changes and empty states. |
| 3D | Profile navigation tested using simulated touch events, keyboard, direct URL, Back and Escape, scroll/focus return, offline and reconnect. Light and dark layouts exercised, including an 800px keyboard switch. |
| 3E | A second browser session corrected, archived and restored a game. After refresh the focal rate changed from 33.3% to 66.7%, 50.0% and 66.7%. Domain tests cover derived changes. Retry and late responses exercised separately. M1 and M2 regression suites retained. |
| 3F | npm run types:db reproduced identical row types. npm run lint, npm run typecheck, npm test (19/19), npm run test:integration (SQL, signed REST, concurrency, 6/6 Playwright), PAGES_BASE=/dynasty/ npm run build and git diff --check passed. Local encrypted rehearse-m3 passed across 13 datasets and an isolated M3 round trip with synthetic gameplay. |

The existing [M2 archive check](M2-VERIFICATION.md) established that the three synthetic games were archived. An isolated counterpart retained 24 participant rows and returned zero games. No played events, results, pairs, records or trends derive from those rows. Scheduled context and roster identities may still appear independently. Initial development used local fixtures. Hosted preflight follows below. Restoring a test game would make it count again.

Stats loads on demand (7.80 kB gzip JS, 0.75 kB CSS). Shell precache only. No tracked backup files or privileged credential patterns found in the inspected build and sources. ESLint skips generated .github/modernize/.runtime files. Application lint rules unchanged.

## Scale and limitations

- PostgreSQL 18, 1,100 synthetic games, 572,077 bytes of JSON text, 29.6 ms for the snapshot. The separate lineup join plan scanned games and used the existing game/side/position index for both sides (16.6 ms). No additional index justified by this fixture.
- Single desktop Node samples for analysis and one teammate split on fixed 4v4 sides were approximately 0.3, 8.7 and 29.8 ms for 10, 1,100 and 5,000 games. These are observations, not budgets.
- Local Chrome at 320px with a mocked 1,100-game response took 477 ms from route fulfillment start to observed board and 128 ms through profile opening. History expanded from 25 to 50 rows. Includes test overhead. Hosted network latency and iPhone performance remain unmeasured.
- One complete response per range. Transfer and in-memory history grow with appearances. Pair work grows with side size. History batching limits rendered entries only. Recheck on varied multi-season rosters before considering paging or rollups. Refresh after another member edits. There is no live subscription.

## Release gates (database steps completed below)

1. Confirm off-device storage of the M2 archive and separate key custody. The December 18 copy predates gameplay. Use the verified December 26 export below. Recheck parity, migration history, checksum and dry run immediately before migration. Refresh and reverify the backup if the source changed.
2. After authorization verify preserved datasets, advisor findings, permissions, active-game and participant reconciliation including the three archives, existing M2 client compatibility and an encrypted M3 recovery drill. Test real second-account denial and same-session revocation at first invitation.
3. Obtain approval for Git and deployment. Verify physical iPhone PWA update, swipe/scroll conflicts, accessible chart text, real latency, edits and refresh. Keep M2 frontend available for fallback. Leave the additive read in place and correct defects with a reviewed forward migration. Preserve recorded games and memberships.

## Hosted preflight · 2026-12-26 UTC

- Individual qualification now drives both provisional labels, default 10. Browser coverage checks the default marker, then confirms its removal on the qualified board and profile at a selected minimum of three. Repeat regression passed (19 unit, 6 browser, SQL, signed API, concurrency, lint, typecheck and Pages build).
- Linked project qwdpcrefmkxfkfgylypw, PostgreSQL 17.12. Remote and local versions match through 20261217210229, 20261217222624 and 20261218043024. Linked db push --dry-run listed only 20261226064328_stats_snapshot.sql. CLI warned about unset local Google provider variables. Hosted Auth settings were untouched.
- Migration SHA-256 `d1a8c1fdc0e91ea618985544385fe4eba91fea4f29ca6b3f551a0c956d2f8557`. Creates only the stable invoker read and its execution grants. Existing own_active membership RLS limits the group lookup to the caller. Zero or ambiguous memberships yield null. No privileged helper, table writes, counter changes or replacement RPCs.
- Hosted read-only counts confirmed 12 games, nine active, three archived on December 22 with 24 retained participant rows, 96 participant rows overall. All 12 current game lineups matched their audit states. Zero event counter mismatches.
- [Fresh encrypted M2 archive](BACKUPS.md#m3-pre-migration-archive) restored on isolated PostgreSQL 18. The first audit comparison failed due to local timezone formatting. Using UTC passed the original exact checks. All 13 datasets matched before and after local migration, and the encrypted M3 drill passed. Final compare matched hosted M2. The hosted dry run lists pending files only. SQL execution was local.
- Pages returned HTTP 200. Its public bundle and release 672cbac reference run_snapshot, save_run_change, event_play_snapshot and save_play_change. All four remain unchanged and exercised on upgraded local data. No hosted signed-in M3 test yet.
- At preflight, off-device confirmation and migration approval were pending. Keep M2 deployed during database verification. Preserve existing records and fix forward if needed. No hosted migration, deployment or Git publication.

## Hosted migration · 2026-12-27 UTC

- Owner confirmed the December 26 off-device archive, separate key and migration approval. Only auth.users drifted. A [refreshed M2 export and post-migration M3 export](BACKUPS.md#hosted-m3-migration-2026-12-27-utc) passed authentication, isolated restores and live comparisons. Rehearsal on the refreshed M2 copy also passed.
- Rechecked linked project, reviewed SHA-256 and history. Dry run and interactive CLI listed only 20261226064328_stats_snapshot.sql. Applied once. All four versions match. Encrypted manifests differed only in version list, migration history and public RPC fingerprint. All 12 application, audit and identity datasets matched exactly. The new backup restored all 13 datasets including updated migration history.
- Hosted read-only SQL under authenticated role with the existing owner subject returned nine distinct games matching both lineups, scores and winners, 72 appearances and zero archived games. All three December 22 archives and their 24 participant rows remain. Owner membership intact. Random unapproved subject received null for both Stats and M2 reads. Anonymous REST returned 401/42501 for both. No membership edits or live gameplay writes.
- Security advisor reported no M3 finding. The existing authenticated security-definer writes save_run_change and save_play_change remain restricted with empty search paths and no anonymous execution. Keep reviewing their authorization. Private changes has RLS and no client policies or authenticated table access by design. Leaked-password protection remains disabled with email auth disabled. Revisit before enabling password sign-in.
- Pages HTTP 200. Bundle references the four M2 RPCs and no Stats RPC. Hosted owner-role run_snapshot and all event_play_snapshot reads succeeded. No signed-in browser or live mutation smoke test performed. Real second-account denial and same-session revocation remain deferred until the first invitation.
- At migration closeout the frontend and off-device checks were pending. See the release candidate update below.

## Manual functionality checklist

1. Check deployed M2 sign-in, refresh and event history. Leave archived games untouched.
2. Run npm run dev locally with the hosted project configuration. Sign in through Google and open Stats. At verification time All Time had nine games and 72 summed GP, excluding three archives.
3. Exercise all presets and a custom Toronto date range. Check empty and reversed ranges. Compare totals, trends and records across scopes.
4. Search and sort both directions. Change the individual minimum above and below a player's GP. Compare qualification and provisional labels in both views. Adjust shared games independently.
5. Compare one profile against actual lineups. Check L10, streaks, cumulative rates, teammate and opponent samples, without including opponents, and scored-only team margins.
6. Test horizontal board scrolling, vertical profile scrolling, swipes, arrows, Back, Escape and focus return. Check both themes and refresh/reconnect.
7. Use isolated fixtures for write testing. Check correction, archive and restore there. Preserve live records. Verify installed iPhone shell updates after approved deployment.

## Frontend release candidate · 2026-12-27 UTC

The owner completed manual M3 functionality testing, confirmed secure off-device storage of the refreshed M2 and post-migration M3 backups and approved a local release commit.

Final regression passed with npm run lint, npm run typecheck, npm test (19 tests) and npm run test:integration (isolated PostgreSQL, PostgREST authorization, revocation, concurrent saves, retries and all six Playwright tests). PAGES_BASE=/dynasty/ npm run build produced the production PWA with 14 precache entries. The migration checksum matches the approved hosted version.

The owner will push and deploy. After successful Pages deployment, launch the installed PWA on a physical iPhone and verify the new shell, Google session persistence, Stats loading, qualification changes, horizontal table scrolling, vertical profile scrolling, swipes and return position. Check event history and refresh without changing historical results. Record the outcome before starting M4. Keep the first-invitation authorization test open.

The staged release and production assets were checked for the operator password, credential patterns and sensitive data. UUID matches were reviewed against synthetic fixtures. No privileged credentials, database exports or private player records were found. Git ignores local environment files and backup archives.
