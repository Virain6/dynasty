# P1 functional safeguards · local verification

Baseline `57e185d` (approved D10). P1 is approved locally. See the [asset inventory](DESIGN-ASSETS.md) and [polish programme](ROADMAP.md#final-polish-programme). No hosted operations, database changes or releases.

## Reproduction and acceptance

The four new dark-theme browser scenarios failed against D10. The same cases now pass in both themes with synthetic data.

| D10 reproduction | P1 result |
| --- | --- |
| Force a quota error on court storage writes. The scoreboard had no alert. | A warning stays inside portrait, landscape and spectator scoreboards. Points and result submission remain available. The submitted score was 2–1. Keep the tab open until saved because a reload can lose unsaved points. |
| Home featured Lunch while Resume targeted the local Evening game. | Both use the same ordered, authorized destinations. Multiple choices open a dismissible sheet. One local game opens directly. A server-active run with no recoverable game opens its overview. |
| Seven tied leaders had no continuation control. | Session Recap lists 3/3/1 leaders and Top Five lists 5/2, retaining shared ranks. Each page is exported individually at 1080 × 1350. Personal remains 1080 × 1920. |
| Correct the winner while viewing Top Five page two. A one-page result still produced dynasty-top-five-2.png. | Current results bound the page and refresh the preview and filename. Archive and restore also refresh the available pages. Growing the list leaves a valid current selection in place. |

Home estimates completion from scheduled end, falling back to start. The inclusive 48-hour window can differ from the actual completion time. No actual completion timestamp was introduced.

## Checks

- `npm run lint` and `npm run typecheck` passed.
- `npm test` passed 46 tests in 13 files, including destination ordering, account and group isolation, unavailable storage, draft eligibility and tied pagination.
- `npm run test:integration` passed the isolated database and API checks and all 30 browser scenarios, including eight P1 cases. Authorization coverage includes unapproved and inactive access, member and owner permissions, group isolation and same-token revocation and restoration. Existing checks cover concurrent writes, retries, corrections, archival, restoration, null scores and substitute credit.
- The new browser cases use intercepted synthetic responses. The integration suite separately exercises local PostgreSQL and PostgREST. Two initial post-change screenshot runs exceeded a four-second image wait. The tests now allow the same 20-second rendering wait as D7. Targeted and full reruns passed.
- `PAGES_BASE=/dynasty/ npm run build` passed with 18 precache entries (1156.65 KiB). See the asset inventory for production exclusion checks.
- Local review captures cover 11 browser states and five actual PNG exports in each theme. Keep these outside the public source tree.

Physical iPhone, VoiceOver, native sharing and release recovery checks remain for rehearsal. Hosted second-account verification remains deferred until the first member invitation. P7 rules and implementation require separate review. P1 retains the existing poster artwork.
