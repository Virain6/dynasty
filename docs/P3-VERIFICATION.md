# P3 · Login, Home and Runs

Local review on P2 checkpoint `5b1e0a7`. [Implementation authority](design/P3-LOGIN-HOME-RUNS.md) · [visual study](design/Dynasty-P3.8-Gallery.html) · [analytics definitions](ANALYTICS.md). No P3 checkpoint, P4 work, migration, hosted change or deployment. The supplied documents remain unchanged.

## Behaviour to review

- Signature retains Google OAuth, existing redirects and approved-member gates. The dark photograph stays in both themes. The account control remains available for appearance and account switching. Pending means no approved membership. Access denied follows loss of the protected snapshot. Session expired covers an unexpected end to an authenticated session. A sign-out in another tab can produce the same signal. No account is linked to a player.
- Home recomputes on return, data change, minute and relevant scheduling boundaries. Active destinations take priority over game day, recent completion, future bookings and scheduling suggestions. Use scheduled end or start for the inclusive 48-hour window because actual completion time is unavailable. A scheduled run remains actionable on its Toronto day. Earlier start remains available in the overview.
- Start checks play data and saves the versioned transition once before opening the draft, saved matchup or Team Generator. Local scores are tab-session data. No score is inferred from a shared active status. Multiple destinations use the P1 chooser. The latest play read checks for a submitted draft and changed game or team context. No score synchronization, automatic rotation or automatic start/end.
- Last 10 counts completed runs. Leaders follow the selected individual minimum and include cutoff ties. Actual credited lineups govern statistics. Recaps use the existing preview and explicit sharing. No fabricated scores, comeback claims, member identity or title markers. The study’s sample names, dates, counts and crowns are illustrative. Championship functionality stays in P7.
- Runs uses selected Toronto dates, Monday-first weeks, swipe and labelled arrows, six-week grids, full upcoming and grouped history. Ellipsis and long press expose contextual actions. The P2 sheet supports dismissal and focus return. Duplicate and suggested bookings open editable review. End checks local unsaved play and asks the member to check other devices. The application cannot verify unsaved play elsewhere.

## Local checks

| Check | Evidence |
| --- | --- |
| Lint and types | npm run lint and npm run typecheck passed |
| Unit | npm test passed 49 tests across 14 files |
| Isolated integration | npm run test:integration passed all 38 browser scenarios and local PostgreSQL/API checks including unapproved, inactive, owner, member, same-token revocation and restoration, cross-group isolation, conflicts, retries and concurrent saves |
| Final visual adjustment | After full integration, kept season percentages on one line. All six P3 browser scenarios passed again with new 320 and 390 px assertions. Lint, types, unit tests, production build, asset audit, source formatting and git diff --check passed |
| Timing and statistics | Toronto midnight and DST, seven-day and 30-minute edges, 48-hour fallback, repeated bookings, 12-run history, tied cutoff, substitutes, null scores, edits, archive and restore |
| Mobile | Chrome at 390 × 844 in both themes across 12 Home, seven Runs and seven access states. Additional 320 × 640, 375 × 568, 844 × 390 and 200% root text samples. Body width checked on capture |
| Interactions | Week swipe, month arrows across December, November 2026 six-week grid, long press, Escape, focus return, protected end, explicit share preview, draft recovery, reduced motion and offline shell |
| Production | PAGES_BASE=/dynasty/ npm run build passed. 22 files, 1,468,951 bytes (+244,153 from P2). Precache 20 entries, 1405.39 KiB (+2 entries, +238.33 KiB) |
| Asset audit | Checked against 119 design files for full binary and base64 copies, design paths and common secret markers. No matches. Manifest name, scope, start URL, unchanged installation icons, local fonts and both WebP precache entries verified |

The local integration harness uses disposable PostgreSQL, PostgREST and synthetic fixtures. Authentication screens use mocked provider responses. This does not exercise hosted Google OAuth. Earlier browser runs exposed a stale shell expectation and a fixture reusing a recoverable run ID across independent start scenarios. The test now waits for Upcoming run and isolates those IDs.

## Visual evidence and differences

The separately delivered offline gallery has 68 local implementation images and 58 approved references. Set P3_SHOTS to an external directory during npm run test:integration to reproduce implementation images. Keep the captures and design study out of the app.

- Signature uses a WebP derivative of branding-assets/backgrounds/signature.png (81,126 bytes, quality 84). Home and Runs share photography-assets/backgrounds/home.png (141,828 bytes, quality 83). Both retain the original aspect ratio. Existing P2 production marks remain separate.
- Sampled rendered Chrome backgrounds at 390 px with text hidden and compared computed foreground luminance across text rectangles. Minimum sampled contrast for Home hero text was 5.04:1 in Summit and 4.61:1 in Snowfall. The initial Snowfall blue team label measured 3.67:1. An earlier active-game fade brought it to 4.79:1. Sign-in helper text measured 15.40:1. These samples exclude controls and are not a full accessibility certification.
- The app retains the Settings shortcut, larger touch areas, real status information and P2 action colours. Vertical spacing and cropping adapt for short screens. Narrow seven-column dates cannot all be 44 px wide at 320 px. Preserve their height, labelled alternatives and review touch accuracy on device. Enlarged text can move content below the fold. Safe-area insets are present in styles. Desktop emulation cannot certify a physical notch or home indicator.
- Physical iPhone, installed PWA update and launch, safe areas, courtside readability, VoiceOver, native sharing and second-account hosted authorization remain open. Keep the established installation icons pending device and small-size review. No new database or product decision is needed to review P3.
