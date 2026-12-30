# P2 · Global design system and branding

Approved locally against [the approved specification](design/P2-GLOBAL-DESIGN.md). P1 is 659ddf8, artwork is 7115238 and the historical audit is a separate documentation checkpoint at 9329016. The local checkpoint covers P2.1–P2.7. No hosted data access, migration or release. P3 is on hold.

## Implementation

- P2.1–P2.3 · Shared theme roles, amber warning and destructive red, bundled Barlow Condensed, Oswald and Inter, rem typography and grid spacing. Retain existing data casing and tabular statistics. Adapt large display type at narrow widths.
- P2.4–P2.5 · Shared action, field, focus and score controls. Four destination links retain aria-current and safe-area padding. Measured section underlines follow selection and horizontal scrolling. Both user and operating-system motion reduction disable transitions.
- P2.6 · Precision.tsx shares native modal behaviour across run actions, Resume, recap sharing and Stats filters. Dismiss with the existing close control, Escape, backdrop or a downward gesture on the grip. The visual viewport constrains the sheet. Explicit filter Cancel discards edits. Incidental dismissal preserves them while mounted. Existing inline booking and attendance editors have no false drag affordance. Settings and full-screen workflows retain their own navigation.
- Shared feedback covers temporary confirmed saves, persistent failures, amber warnings and local preference Undo. Existing team, scoring and history recovery remain available. No automatic network retries or new writes on dismissal.
- P2.7 · Brand.tsx uses current-colour path derivatives with original view boxes and transforms. Geometry matched the three supplied SVG sources. Login uses 88 and 240 px, the header 112 px and Settings 96 px. Legacy displays the standalone C2 only for an existing earned milestone. Zero, single and multiple titles are isolated visual fixtures only. No database title field or official award was added.

## Local verification

| Check | Result |
| --- | --- |
| P1 before captures | Six targeted scenarios passed in local Chrome |
| Lint, TypeScript and whitespace | Passed |
| Unit | 46 passed across 13 files |
| Isolated integration | 32 browser scenarios passed, plus PostgreSQL and PostgREST checks |
| Access and integrity | Unapproved, inactive, owner, member, same-token revocation and restoration, group boundaries, concurrent changes and retries passed |
| History and gameplay | Correction, archive, restore, missed games, null scores, substitutions and independent lineups passed in both themes |
| P1 safeguards | Storage quota failure in portrait, landscape and spectator, successful 2–1 submission, direct resume, multiple destinations, ties and page correction passed |
| Interaction | Preference save, Undo and failed write, keyboard focus, backdrop, grip, Escape, return focus, draft recovery and explicit Cancel passed |

The first integration pass exposed a test selector matching both the header and the nested Settings mark. Scoping it to the direct header child fixed the test. Earlier visual checks caught a red recovery warning, an extra navigation underline and narrow tab clipping. The final suite includes checks for all three.

The local gallery contains 40 matched before/after captures, 22 additional app captures, four fixture panels and an icon board. It uses synthetic fixtures only. Mobile checks used 390 × 844, 320 × 640 and 844 × 390 CSS pixels, plus existing profile and statistics tests. Checked selected-tab visibility at 150% text, existing 200% overflow tests, keyboard focus, reduced motion and long names. Browser viewport checks do not establish physical notch, keyboard or VoiceOver behaviour.

## Contrast

Chrome rendered the built stylesheet. Minimum ratios below use background, surface and raised backgrounds, except filled controls which use their own foreground. Normal text targets 4.5 to 1 and essential graphics target 3 to 1.

| Role | Summit | Snowfall |
| --- | ---: | ---: |
| Text | 12.46 | 15.55 |
| Secondary | 6.01 | 5.43 |
| Action | 9.54 | 6.88 |
| Information and focus | 7.51 | 5.54 |
| Gold | 7.98 | 4.60 |
| Warning | 7.85 | 5.15 |
| Error | 5.84 | 5.62 |
| Control border | 4.26 | 3.83 |
| Filled action, default | 12.41 | 7.95 |
| Filled action, pressed | 10.21 | 6.23 |
| Filled action, hover | 11.06 | 6.87 |

Sampled the brightest composited background pixels under hidden headline text in 320 px fixtures using the actual stylesheet and existing photograph. Minimum ratios were 9.81 for Profile, 7.41 for Compare and 9.70 for Recap in both themes. Repeat with the final photography and device crops. This is targeted evidence, not a full accessibility certification.

## Build and artwork

- Pages base /dynasty/ production build passed. P1 total output was 1,214,136 bytes. P2 was 1,224,798 bytes (+10,662). Precache stayed at 18 entries, rising from 1156.65 to 1167.06 KiB.
- Checked all 20 output files against 117 design files for entire raw or base64 copies, design paths and common secret markers. No matches. Source review distinguishes the approved vector paths from full originals. No new runtime dependencies, photographic masters or mockups. Manifest start and scope, production icon bytes and cached local fonts verified.
- Reviewed the supplied 16, 32, 180, 192 and 512 squares and both maskables. All seven dimensions and Midnight Forest backgrounds matched. The dash remains visible at 16 px, with softer inner separation than at 32 px. The farthest foreground pixel centres above the brightness cutoff reached about 37.9% and 38.3% of width from centre, inside the 40% safe radius. No replacement icons were wired into the manifest or touch links.
- Gate replacement on installed-device validation of the icon family, safe areas, home-screen update and PWA identity. Check native keyboard placement, touch, VoiceOver and native sharing on iPhone. Hosted second-account testing remains deferred. No new championship functionality, login photography, export layouts or subsequent phases.
