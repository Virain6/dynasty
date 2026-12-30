# Dynasty design and implementation audit · D1–D10

**Baseline** · D10 local checkpoint `57e185d` following D9 `6f82f31`. M3 `458c592` remains the released baseline. No Supabase tree changes between M3 and D10. This is a review, not a release candidate or a D11 result.

**Recommendation** · Retain the approved workflows and statistics. Address recovery and export correctness first, validate brand assets next, then polish the highest-use mobile flows. Keep deferred features out of the release criteria.

**Evidence** · Reviewed the [handoff](design/README.md), [system](design/system.md), [tokens](design/tokens.css), [experience](design/experience.md), [delivery](design/delivery.md), [32 boards](design/references/index.md), local brand variants, Share v1 masters and references, [feedback](UI-FEEDBACK.md), [decisions](DECISIONS.md), [roadmap](ROADMAP.md), [metrics](ANALYTICS.md), phase reports, implementation and prior synthetic captures. Later approvals override older boards. The separate local comparison gallery pairs 15 boards with 30 captures. Those images are phase evidence, not fresh device testing.

**Priorities** · P0 means stop release if the check fails. P1 means resolve or explicitly accept before rehearsal. P2 means visual refinement. P3 means optional exploration. A deferred feature does not block the current scope.

## 1. Previously approved visual refinements

| Slice and evidence | Priority and remaining work |
| --- | --- |
| [D1](D1-VERIFICATION.md) and [D2](D2-VERIFICATION.md) | P1 Preserve both palettes, Follow System, local licensed fonts, four fixed destinations, accessible Back, one Resume action and legacy links. Keep full-screen Compare and Run Mode free of global navigation. P2 Finish the approved brand hierarchy. |
| [D3](D3-VERIFICATION.md) | P2 Blend the court photograph into Snowfall content. Try extending Summit behind the headline while keeping the hoop and text visible. Replace “With scores” only with a metric backed by recorded data. |
| [D4](D4-VERIFICATION.md) | P1 Label Going separately from actual participation on completed runs. Increase duplicate-name warning prominence. P2 Reduce repeated dividers and remove false drag handles. The M2 consolidation request is substantially met by the grouped manager and add flow. Preserve search, batch selection, quick removal, guest creation and all response states. |
| [D5](D5-VERIFICATION.md) | P1 Distinguish player and whole-team locks with text or icon state. Explain exclusion from this draw, sitting out a game and leaving a run separately. P2 Align the uneven grid without forcing equal teams. Keep Pine, Lake, Ridge, Peak, Dawn and River colours, minimal containers and visible preview versus saved state. |
| [D6](D6-VERIFICATION.md) | P1 Make local recovery limits visible at the point of scoring. Verify reset cancellation, sunlight contrast, reach, rotation, interruption and pickup speed. P3 Consider opt-in scoring haptics and wake lock with graceful fallback and release on exit. |
| [D7](D7-VERIFICATION.md) | P1 Complete the three dynamic poster compositions in §3. P2 Give game number, winner, optional score, actual players and correction actions a clearer reading order. Keep sharing explicit. |
| [D8](D8-VERIFICATION.md) | P2 Restore the filter/sort sheet with archived visibility. Retain All, Regulars and Guests. Improve photographic header, name hierarchy, career record, recent form, charts and relationship tables. P1 Test narrow overflow. Use C2 only for earned Legacy entries. |
| [D9](D9-VERIFICATION.md) | P2 Give every tied Chemistry and Rivalries leader equal emphasis, compress secondary rows and improve Records. Blend Change players into the light header. Try larger names with long-name wrapping. Improve matrix labels, sticky axes, touch scrolling and explanation sizes. P3 Explore interactive points, clear axes and cumulative versus rolling trends. |
| [D10](D10-VERIFICATION.md) | P2 Try branded theme previews, accessible motion control, shorter Basketball copy and the approved wordmark with version and build ID. Preserve OS reduction, existing appearance storage and isolated defaults. Keep Group Administration disabled. |

## 2. Missing or incomplete design implementation

- **Foundation and shell** · [Tokens](../src/tokens.css) cover the palette, type and spacing. The full motion vocabulary in the handoff is absent. Add only useful feedback after testing reduction, focus and input speed. Text branding and ball icons still ship. There is no verified build stamp. Reuse existing semantic tokens before adding more.
- **Home and Runs** · [Home](../src/Home.tsx) supports group contexts, latest results, qualified leaders and streaks. It cannot show personal RSVP, self, live queue or individual form without verified identity or live data. [Timeline](../src/Timeline.tsx) supports week/month, arrows, swipe, history and quick actions. Attendance management replaces self-RSVP. [Booking](../src/Events.tsx) uses a routed editor and native inputs instead of mockup wheels. [Run details](../src/RunDetails.tsx) shows recorded activity, not a synchronized matchup.
- **Courtside** · Manual moves, locks, pickups, both substitution credits, independent saved lineups and optional scoring exist. Native matchup selectors, full-screen search and direct resume are approved differences. Keep these and next-game pickups. No forced rotation. History allows correction, archive and restore. The pictured activity feed is not exposed by the existing UI. Do not expose private audit tables.
- **Recap and analytics** · Export dimensions and calculation paths exist, but neither the final photo direction nor production brand art is integrated. Directory filtering remains inline. Legacy currently derives the first, 50th and 100th win. Trends show cumulative data and a text alternative, without interactive inspection. Championship art is intentionally absent. Standalone profiles default to All Time and standings to the Toronto calendar year.
- **Preferences** · Native controls, identity initials, unlinked status and a disabled administration row are appropriate. The account name is not a roster claim. Current defaults apply to fresh bookings created by this account on this browser. Saved time and size are shared booking details. Generation, rotation and scoring controls remain local.
- **Documentation drift** · Earlier phase reports are dated evidence. D3 replaced the D1 illustration. Duplication, rematch, local scoring, combinations through fives and recap exports have since shipped locally despite older future-work lists. D10 supersedes the old suggested-duration description for fresh bookings. The D9 definition supersedes older references to pending larger-group minimums. Preserve these distinctions in the eventual release notes.

## 3. Production assets still required

**Available does not imply cleared for publication.** Both local artwork directories are untracked. A clean checkout lacks their inputs. Preserve originals and agree where masters are retained. Track only approved production derivatives and provenance needed to reproduce the bundle. Never copy reference boards into public assets or fixtures.

| Asset | Review outcome and acceptance |
| --- | --- |
| Typography and hero | Barlow Condensed, Oswald, Inter and licenses are present. The approved Home JPEG is available. Reuse it for current surfaces. Dedicated profile and comparison crops are desirable if the existing photograph cannot clear long names in both themes. |
| Brand | 55 local review files comprise eight colourways each of three marks in SVG and PNG plus seven icon candidates. Check M5-C against geometry D, heavier C2 against B and upright Summit against 03, including the dash, internal gap and separate lettering. Confirm the actual files or request corrected masters. Use Snowfall on dark, forest on light, champagne or antique gold for earned highlights. |
| Installation | Validate 16/32 favicons, 180 touch, 192/512 ordinary and maskable icons. Check tiny geometry at native size, mask safe zone, light/dark surfaces and installed iPhone identity. [Manifest configuration](../vite.config.ts) still points to existing ball icons. Do not replace them solely on the strength of the mockups. |
| Share v1 | All three clean backgrounds and three composition guides are present locally. No replacement photos are currently needed for exports. [Poster renderer](../src/poster.ts) uses one Home image and spaced text branding. Replace that treatment only during approved polish. |

### Share v1 production checklist

| Export | Supplied master → output | Composition |
| --- | --- | --- |
| Session Recap | Summit 1122×1402 → 1080×1350 | Title, date/venue, participants, games, draw-specific team records and most wins on the dark left. Keep the wet foreground visible. |
| Top Five | Valley 1122×1402 → 1080×1350 | Peaks above aligned rank, player, W–L and WIN%. Rank by wins, preserve shared ranks and include every cutoff tie across five-row pages. |
| Personal Performance | Ascent 941×1670 → 1080×1920 | Slight enlargement, no stretch. Clear the illuminated net. Explicitly selected participant, record, rate and neutral calculated highlight. No fabricated crown or example milestone. |

Use local optimized derivatives, cover crops and the same pairings in both themes. Wait for fonts. Render text dynamically with measured wrapping rather than squeezing long names. Preserve explicit preview, save and share with a download fallback. Verify corrected and archived records, missing scores, multiple draws, all-custom games, ties, long names, multiple pages, image legibility and native sharing. Review caching and load cost before adding three photographs to the PWA precache. See the [local Share package](design/share-assets/README.md) when available.

## 4. Functional issues requiring resolution

These are source-review findings and proposed checks. No new failure was reproduced against hosted data.

| Priority | Evidence and risk | Acceptance check |
| --- | --- | --- |
| P1 · D6 recovery | [RunMode](../src/RunMode.tsx) renders the scoreboard and spectator views before the shared warning block. Storage loss or a newer result can go unnoticed while scoring. | Deny session storage mid-game and refresh another member’s changes. Keep scores intact, show a concise local/unsaved warning on relevant views and retain conflict checks before save. Cancel reset and confirm every score and participant survives. |
| P1 · D7 export validity | [RunRecap](../src/RunRecap.tsx) resets the page when opening or changing format. It does not constrain the selected page when a refreshed tie list shrinks. [Poster](../src/poster.ts) slices by page. A now-invalid page could export empty standings. | Open page two with a fifth-place tie. Correct or archive a result in a second isolated session and refresh the first. Return to a valid page, replace the preview and prevent saving a stale file. Restore and recheck. |
| P1 · D7 completeness | Summary export labels only the first four rows on overflow. More than three tied leaders are counted without their names. Narrowing text to a maximum width can harm legibility. | Exercise five or more rows, long names and four tied leaders. Decide on continuation pages or a clearly labelled summary with full supporting results. Preserve every relevant tie. |
| P1 · mobile access | A 44px minimum height does not guarantee width. The [matrix and standings](../src/stats/season.css) use dense labels, including 0.72rem provisional text. The [booking styles](../src/booking.css) draw handles without dismissal gestures. | Check 320px, normal phones, landscape, 200% text and keyboard open. Measure 44×44 targets, logical focus, Escape/Back restoration, VoiceOver names, selected states, safe areas and non-colour cues. Check real photo contrast and bright-court visibility. |
| P1 · time and activity | [Home context](../src/context.ts) approximates completion using end or start time. [Resume](../src/courtStorage.ts) uses the most recently touched recoverable local game. A different live run could headline Home. | Check delayed completion, midnight, 48 hours, two active runs and stale drafts. Name the destination where ambiguous. Do not imply a precise completion time or shared live state. |
| P1 · data boundaries | Batch RSVP saves stop after the first unresolved operation. Local drafts and personal controls depend on device storage. Independent submissions can represent the same physical game with different IDs. | Preserve partial successes, expose retry state, test denied storage and account changes, and communicate one scorer per game. Verify same-request retries separately from independent entry. |

**P0 release stops** · Any unauthorized read/write, incorrect historical credit, winner-only scores becoming zero, silent save loss, private cache or bundle exposure, unusable Google callback or broken installed-app update blocks release. These are gates, not observed regressions.

## 5. Product decisions requiring approval

1. **Home metric** · Recommend closest scored margin with scored sample size and a link to that game. When no score exists, use the run’s longest winning streak with ties or a neutral empty state. The league-wide average win percentage is not a useful featured metric.
2. **Brand release** · Confirm the specific production paths and icons after comparison. Agree on the Settings build label, preferably release version plus short revision, and which source assets may be tracked.
3. **Share overflow** · Recommend continuation pages for large summaries. Confirm whether derived career milestones may appear on a run poster and what establishes that they were earned during that run. Until then use the neutral run highlight.
4. **Optional enhancements** · Decide whether haptics, wake lock and rolling trends belong in this polish pass. Define the rolling window and minimum sample before using it.
5. **Separate future decisions** · Official annual championship eligibility, ties, partial seasons and corrections remain deferred. Do not infer a winner from a viewer’s filters. Also defer approval of true completion timestamps, missed-game ordering and identity-linked capabilities.

Already settled: default 10 individual and 5 shared games including larger combinations, unrounded rates and shared ranks, 200,000 subset safeguard, descriptive percentage-point comparisons, credited-player formats including substitutes, device-local D10 presets and contextual full-screen Compare. Do not reopen these as release decisions.

## 6. Deferred future features

- **Identity and access** · Verified claims, conflict review, revocation, linked self-RSVP, automatic creator attendance, personal Home, persistent photos, administration, invitations, merges and admin exports. Keep unlinked members fully functional.
- **Scheduling and history** · Recurring series, exclusions, single/future edits, availability distinctions beyond RSVP and chronological insertion/reordering. Missed games append now. Streaks, last ten, trend order and earned milestone links follow recorded sequence.
- **Courtside** · Cross-device live sync, exclusive scorer ownership and handoff, substitution timestamps, playing time and shared queue control. Preserve local scoring, temporary substitutions and manual freedom.
- **M5 and M6** · Validated predictive balancing belongs to M5. Expanded achievements, official titles, engagement, notifications and further analytics belong to later approved scope. No invented individual scoring, causal chemistry or skill claims.

## 7. Recommended implementation order for final polish

1. Resolve the D6 warning and D7 pagination findings in isolated fixtures. Agree on overflow and the Home metric. Establish a reproducible artwork inventory.
2. Verify brand geometry, type scale, contrast, focus, safe areas, reduced motion and shared controls. Keep production icon promotion gated.
3. Polish Home, Runs, attendance, generator and courtside states. Walk an 11-player 4/4/3 evening from booking through a borrowed player, substitution, manual matchup and scoreless result.
4. Polish history and integrate Share v1. Check the corrected run, actual PNGs, names, ties and gesture-driven sharing before moving on.
5. Polish directory, profiles, Legacy, Compare, standings, records, charts, matrix and Settings. Keep optional motion and experiments last.
6. Review side-by-side captures in both themes, account for every feedback item and obtain separate approval for D11.

## 8. Remaining D11 release rehearsal requirements

**Not started.** D10 evidence is a baseline only. Its [verification report](D10-VERIFICATION.md) records 43 unit and 22 browser tests, isolated SQL/API checks, lint, type checking and production build. M3 phone verification does not certify the redesigned PWA.

- **Reproducibility** · From a clean checkout verify approved assets, font licenses, dependency lock and build identifier. Run lint, type checking, unit, full isolated integration and Pages-base build. Record failures, screenshots, bundle size and performance with a large history. Standalone browser tests skip database-backed cases.
- **Data and concurrency** · Exercise unauthorized, inactive, owner, member, cross-group and same-token revocation in isolation. Test concurrent attendance, team, game and correction changes, lost responses and retry IDs. Verify actual participants, guest/archived IDs, null scores and correction → archive → restore across recaps, exports, records, rankings, streaks and milestones. Real hosted second-account verification remains deferred to first invitation.
- **Devices** · Physical iPhone Safari and installed PWA, narrow and landscape widths, large text, VoiceOver, keyboard, native selectors, sunlight, safe areas, suspension, local recovery and native save/share/cancel. Also check desktop keyboard, theme persistence and reduced motion.
- **Release compatibility** · Preserve /dynasty/, OAuth redirects, manifest scope, install identity, legacy event links, refresh and back stacks. Rehearse old and new clients together, waiting service-worker activation after all windows close, offline shell and failed writes, stale chunks, sign-out/account switch and absence of private API caching. Review production artifacts for credentials, real data, backups, reference boards and unused masters.
- **Recovery and permissions** · Verify current encrypted backup coverage and separately stored recovery key under the [backup procedure](BACKUPS.md). Rehearse serving a known-good prior frontend at the same base with compatible APIs and a verified worker update. Preserve data, do not reset or reverse the database. Any hosted action, migration or deployment needs separate authorization. Retain a signed-off result and rollback owner before release.
