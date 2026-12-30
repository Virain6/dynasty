# Dynasty · P2 global design system and branding

Approved design handoff · P2.1 through P2.7 · Baseline P1 659ddf8 and artwork 7115238

## Implementation scope

Implement P2 locally and return for review. Apply shared styles, components and production identity to existing screens. Preserve the approved routes, contextual navigation, account and group boundaries, saved preferences, gameplay, history, analytics and all P1 safeguards. Keep changes focused. Avoid new dependencies where existing controls suffice. Use docs/design/system.md, tokens.css and the five design packages alongside this brief. These approved P2 decisions supersede earlier visual alternatives.

Keep screen-specific composition for P3–P10, full motion refinement for P11 and release rehearsal for D11. Define reusable brand sizes now. Integrate dedicated login and Home photography in P3, share layouts in P6 and championship logic only after separate P7 authorization. Preserve existing Profile and Compare flows. No invented title counts, awards, controls or player links. Keep the pre-existing audit document separate from P2 changes.

## P2.1 · Colour

| Role | Summit Dark | Snowfall Light |
|---|---|---|
| Background | #0C1918 | #F5F7F3 |
| Surface | #122422 | #EAF0EB |
| Raised | #19312D | #FFFFFF |
| Decorative divider | #29413C | #D5DED8 |
| Primary text | #F1F4EE | #0C1918 |
| Secondary text | #9CAFAA | #52645E |
| Action and success | #B6E3A1 | #205B44 |
| On action | #0C1918 | #FFFFFF |
| Performance and information | #91C6E4 | #236586 |
| Earned recognition | #D9C297 | #896525 |
| Non-blocking warning | #F2B96B | #925510 |
| Error and destructive | #F28C86 | #AD302A |

Use shared semantic tokens. Keep wins green and losses muted with explicit W/L labels. Use text and icons alongside status colours. Keep gold fully opaque on light surfaces. Use dividers sparingly and never as the sole cue for a control boundary. Verify actual composited contrast including images and interaction states. Target 4.5:1 for normal text and 3:1 for large text and essential control graphics.

## P2.2 · Dynasty Hybrid

Baseline CSS pixels at 390 px viewport width. Support text scaling and smaller devices. Allow long names to wrap and keep the crown with the name. Use tabular figures in numerical tables.

| Role | Typeface | Size | Weight |
|---|---|---:|---:|
| Live score | Oswald | 88–112 | 700 |
| Hero headline | Barlow Condensed | 56 | 800 |
| Career record | Oswald | 48 | 600 |
| Profile name | Barlow Condensed | 44 | 800 |
| Page title | Barlow Condensed | 40 | 800 |
| Secondary stat | Oswald | 32 | 600 |
| Section title | Barlow Condensed | 24 | 700 |
| Primary button | Barlow Condensed | 20 | 700 |
| List name | Inter | 16 | 600 |
| Body | Inter | 16 | 400 |
| Table values | Inter | 15 | 600 |
| Supporting copy | Inter | 14 | 400 |
| Category label | Inter | 12 | 700 |
| Bottom navigation | Inter | 12 | 600 |

Use existing bundled fonts. Uppercase hero, page and section titles, profile display names and primary actions through styling. Preserve stored names. Use natural case in lists, secondary actions, navigation and body copy.

## P2.3 · Adaptive Hybrid spacing

Use a 4 px grid. Pair labels and values at 4 px, icons and text at 8 px, related content at 12 px and internal padding at 16 px. Use 20 px screen margins, 24 px between related groups, 32 px for major sections, 40 px for editorial transitions and 48 px for hero spacing. Standard interactive table rows start at 44 px. Let rows grow with content. Keep statistical tables compact and profiles open. Use whitespace before dividers. Avoid repeated rounded containers and decorative shadows.

## P2.4 · Precision controls

| Control | Height | Radius | Type |
|---|---:|---:|---|
| Primary | 52 | 6 | Barlow Condensed 700, uppercase |
| Secondary | 48 | 6 | Inter 650, sentence case |
| Compact | 40 | 4 | Inter 600 |
| Input | 48 | 6 | Inter 16 px |
| Search | 44 | 6 | Inter 16 px |
| Score | 72+ | 8 | Oswald 700 |

Use minimum 44 × 44 px hit targets including compact and icon-only controls, with no overlap. Use solid action fill, subtle secondary fill, text links for tertiary actions and uncontained line icons. Keep team colours on score controls. Cover default, pressed, selected, disabled, loading, focus and error states. Retain native semantics for switches, checkboxes, radios, steppers and selectors. Preserve keyboard input, clear accessible names and visible focus.

## P2.5 · Minimal navigation

Home, Runs, Players and Stats share the page background. Use green active icons and labels, muted inactive items, no additional global indicator, tint block or pill. Mark the current destination programmatically. Use 24 px line icons, 20 px supporting icons and 1.75–2 px strokes. Preserve the basketball-inspired Runs icon and device safe areas.

Internal section tabs use green active text and a sliding 3 px underline. Allow scroll where needed and keep the selected tab visible. Preserve full-screen Compare and Run Mode, Profile navigation, contextual Back and Close, scroll restoration and direct Resume run. Respect existing reduced-motion settings and OS preferences.

## P2.6 · Precision Hybrid feedback

Use raised bottom sheets with 16 px top corners, 20 px internal margins, a subtle handle, dim backdrop, left-aligned Barlow Condensed headings, Inter 14 px descriptions and Precision controls. Support Cancel, Escape, backdrop and swipe dismissal where appropriate. Preserve unsaved input, manage focus and restore it to the invoking control. Keep actions accessible above the keyboard.

Use temporary bottom toasts for routine success, contextual inline information, persistent amber warnings with icons and persistent red errors with an actionable recovery path. Announce changes accessibly. Confirm destructive actions with clear consequences. Offer Undo for safe reversible operations. Avoid extra confirmation for routine saves.

Change the P1 recovery warning to amber in portrait, landscape and spectator views. Keep it visible without obscuring scores or blocking scoring and submission. Preserve tied-leader pagination, correction recovery and the shared active-run chooser.

## P2.7 · Production identity

Use reviewed artwork from docs/design/brand/. Preserve the original aspect ratio and clear space. No invented lettering, integrated D, artificial shadows or outlines. Keep full masters and reference boards outside the production bundle. Import only selected runtime assets through the app's existing asset conventions.

| Placement | Asset | Baseline width |
|---|---|---:|
| Global header | Upright 03 Summit wordmark | 112 px |
| Login | M5-C and upright 03 | 88 and 240 px |
| Settings footer | Upright 03 | 96 px |
| Directory and team lineups | C2 | 16 px |
| Profile | C2 | 28 px |
| Comparison | C2 | 20 px |
| Legacy milestone | C2 | 64–88 px |
| Championship export | C2 | Proportional |

Use Snowfall on dark and Midnight Forest on light for the wordmark. Use mint or forest green for in-app M5-C. Keep the app icon off-white on Midnight Forest. Only earned championships receive the permanent gold crown beside a name. One title uses a single crown and multiple titles use one crown with ×N and an accessible title count. Non-title milestones never increase the count. Use existing earned data only. Demonstrate future states with isolated fixtures.

Verify 16/32 favicons, 180 Apple touch, 192/512 PWA and 192/512 maskable variants, including inner gap, dash, safe-zone crops and base paths. Preserve the installed-device validation gate for icon replacement. Report outstanding device checks explicitly.

## Review and verification

- Show matched Summit Dark and Snowfall Light screenshots at 390 px plus narrow 320 px examples. Include global navigation, internal tabs, controls and focus, sheet, amber scoreboard warning, error and success states, Settings footer and icon comparison.
- Check long names, text enlargement, landscape, reduced motion, keyboard access and safe areas. Distinguish simulated tests from physical iPhone and VoiceOver checks.
- Run project lint, TypeScript, unit, browser and isolated regression checks, production PWA build, asset audit and whitespace checks. Distinguish approved runtime artwork from accidental inclusion of masters. Report test counts, build size changes, outstanding issues and deviations.
- Return for design approval before checkpointing P2 or starting P3. No push, deployment, migration or hosted changes.
