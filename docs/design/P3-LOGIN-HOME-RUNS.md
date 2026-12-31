# Dynasty · P3 — Login, Home and Runs

**Design approved by Virain Bawa · 30 December 2026**  
Destination — `docs/design/P3-LOGIN-HOME-RUNS.md`  
Reference — `Dynasty-P3.8-Gallery.html` (26 illustrative states, two themes, 390 and 320 px widths)

## Implementation boundary

Implement P3 locally on the verified P2 foundation. Check the current Git status first. Preserve unrelated work and confirm P2 is checkpointed before combining changes. Keep the gallery outside the shipped application. Use it for composition and hierarchy. Its demo dates, scores, crowns, names, control panel and simulated destinations are fixtures. Wire real controls to existing routes and data. Preserve permissions, group isolation, historical integrity, scoring recovery and deep links.

These decisions approve design and local implementation. Present implementation evidence for review before the P3 checkpoint or P4. Leave pushes, deployments, hosted changes, migrations, synchronized scoring, identity linking, official title calculation and installation icon replacement outside P3.

## Visual foundation

Follow `docs/design/P2-GLOBAL-DESIGN.md` for semantic colours, motion, controls, spacing and typography. Use Summit Dark and Snowfall Light. Keep the login photograph dark in both. Use Barlow Condensed 800 for 56 px hero text, 700 for 24 px sections and 20 px primary actions, Oswald for performance numbers and calendar dates, Inter for supporting text. Scale and wrap as needed.

- Use 20 px side margins, 32 px major gaps, 6 px primary button corners, 44 px touch targets and 16 px sheet top corners. Preserve the minimal four-item navigation. Use internal tab underlines only.
- Keep sections open with few dividers. Use green for primary actions, blue for performance, gold for earned recognition, amber for recovery warnings and red for errors and destructive actions. Pair colour with labels or shapes.
- Use local optimized derivatives of the following masters under `docs/design/`. Preserve originals. Keep text, logos, controls and stats separate from photography. Preserve image proportions, provide offline colour fallbacks and avoid layout shifts.

| Use | Source |
| --- | --- |
| The Signature | `branding-assets/backgrounds/signature.png` |
| Home and shallow Runs crop | `photography-assets/backgrounds/home.png` |
| Login monogram | `brand/M5-C-B6E3A1.svg` |
| Upright 03 wordmark | `brand/Summit-F1F4EE.svg`, `brand/Summit-0C1918.svg` |
| Earned C2 emblem | `brand/C2-D9C297.svg`, `brand/C2-896525.svg` |

## P3.1 · Login — Signature B+C

Use C’s higher, larger centred logo over the quiet sky and B’s lower sign-in area. At 390 × 844 start the mark near 11% of height. Target 28% width for M5-C and 72% for the off-white wordmark, separated by about 5% of screen width. Keep lettering above the ridge and the hoop visible. Adjust crops and scale for short screens. Avoid panels, slogan and text shadows.

Use a white **Continue with Google** button with the approved Google mark and existing authentication flow. Beneath it show “Access is limited to approved members.” Respect bottom safe areas. Fade in photography and mark gently, then lettering. Never delay sign-in. Skip motion when requested and bypass login for valid sessions.

Cover sign-in, signing in, pending approval, denied access, sign-in failure, offline and expired session. Keep errors readable, prevent duplicate requests and offer relevant retry, switch-account or sign-in actions. Show only statuses supported by the actual auth response. Preserve existing offline access rules.

## P3.2–3 · Adaptive Home

Keep the upright wordmark in the shell. Anchor the hoop right, run copy left and retain rain reflections. Fade naturally to each theme surface. Check actual contrast over the photograph, particularly Snowfall. Avoid opaque boxes behind hero content. Coverage targets are approximate fractions of the 844 px reference viewport. Allow content, safe areas and accessibility to take priority.

Use Toronto calendar dates. Recompute on foreground, relevant time boundaries and data changes. Priority runs from active, to game day, to recent completion, to upcoming, to empty. Ignore cancelled runs for these destinations. Preserve the existing 48-hour recap window using scheduled end or scheduled start when end is missing. Document that approximation. Never auto-start or auto-end.

| State | Photo | Content and action |
| --- | --- | --- |
| Upcoming | 40% | Exact date, time, location, Going and Maybe counts. View run opens overview. |
| Game day | 44% | TODAY or TONIGHT with details. From 30 minutes before start through overdue scheduled status, show Start run with View run details below. Earlier manual start remains available in overview. |
| Active | 22% | Compact status, real matchup and participant context. Allow extra height for scores. Follow routing below. |
| Completed | 32% | Game count, date, location, actual participants and teams when known. View recap, highlights and Share recap. |
| No upcoming | 45% | RUN IT BACK. with a reliable editable suggestion, otherwise LET’S PLAY. with Create run. Invite a new group to schedule its first run. |

More than seven calendar days away, use month and date. At two through seven days use the weekday. One day away use TOMORROW. Use the app’s evening convention for TONIGHT. If none exists, flag a proposed cutoff for approval. Preserve the exact date and time beneath relative labels.

Any authenticated group member with existing run access can initiate play. Reuse existing start logic, guard retries and preserve drafts. Route missing teams to Team Generator and saved teams to matchup selection. Never reset saved teams silently. Keep manual edits and winner-stays overrides.

### Active destinations

Use the same resolver as global Resume run. Keep a single prominent resume action per view. Revalidate account, group, run status and recovery data before displaying or resuming. Multiple eligible runs open a compact chooser. Never revive completed or cancelled runs.

| Evidence | Display | Action |
| --- | --- | --- |
| Recoverable local scoreboard | Subtle live dot, game number, matchup, prominent score and device-local context | Resume game directly with score, lineups and undo history |
| Local game without scorekeeping | Game number and matchup | Resume game |
| Between games | Suggested next matchup when known | Next game, preserving manual choice and pickup |
| Recoverable setup | Team setup status | Continue setup |
| Multiple active runs | Active count | Choose run |
| No recoverable game | Confirmed run details and recorded results only | View active run |

Keep P1 storage warnings. Never suggest live scores are synchronized. Use static live indication under reduced motion. Action copy and status must reflect actual state, including unknown data.

### Empty and completed states

Reuse historical booking suggestions for the next valid occurrence, respecting Toronto time and DST. Include proposed date, time, venue and duration. Schedule run opens editable review. Create a different run opens normal booking. Never create a booking automatically.

Show up to three distinct earned run highlights with manual swipe, accessible pagination and no auto-rotation. Consider wins, streak, qualified duo, scored margins and games played. Preserve co-leaders, label denominators and omit unsupported highlights. No permanent awards. Reuse existing explicit share preview and export. Defer poster redesign to P6.

## P3.4 · Group performance

Display Players, Games and Runs, followed by up to three manual featured insights. Use prominent blue figures, one concise explanation and sample context. No decorative containers. Use real credited participants, distinct games and distinct runs. Exclude archived games. Preserve substitution, winner-only and correction semantics. Never infer a member’s player identity.

| Selector | Meaning |
| --- | --- |
| Last run | Latest completed session |
| Last 10 | Latest ten completed **runs**, or all available if fewer. Default in the gallery. |
| Season | Current Toronto calendar year |
| All time | All recorded history |

Scope this selector to group performance. Preserve unrelated last-ten-game calculations. Make the run unit clear. When no meaningful sample exists, explain what will populate the section. Do not manufacture zeros or placeholder records.

Use the gallery’s close-game example when possible. Count scored games with absolute final margin ≤3 and divide by scored games only. Show numerator and denominator. Other options include longest streak, closest finish, average margin, highest combined score and qualified relationships. Exclude unknown scores from margin measures. Retain established individual and shared qualification rules. Prefer meaningful variety, avoid repeating recap highlights and use fewer slides when necessary. Omit unsupported comeback claims. Keep tied leaders accessible and results deterministic across refreshes.

## P3.5 · Latest results and season leaders

- Default to the latest three valid games from the most recent completed session. Use a clear winner label for unscored games. Open actual lineups and results on tap. Switch to session team standings and link to the complete recap. Preserve separate draws and custom lineups. Suppress redundant content when the completed hero covers that session.
- Use current-season standings, compact top five, rank, name, W–L beneath, accessible W/L indicators for the last five games and right-aligned win percentage. Use unrounded ranking, shared ranks and the existing qualification rule. Carry tied cutoff leaders through the established tie treatment. Open profiles and full standings. Explain qualification when no one qualifies.
- Use one C2 crown after the name only for verified official title holders. Append ×N for multiple titles. Until P7 provides official records, keep title examples in isolated fixtures only. Do not assign crowns from rank or career milestones.

## P3.6 · Runs calendar — refined editorial C

Use a shallow, slightly more visible forest crop fading before the date grid. Retain a large condensed month heading, secondary year, Today and compact create action. Keep Monday-first weeks, swipe, labelled arrows, selected-date filtering and Show month / Show week. Preserve selection when expanding and collapsing. Today restores the current Toronto date. Support cross-year navigation and six-week months.

| Date | Treatment |
| --- | --- |
| Today | Green number plus underline |
| Selected | Solid action colour with contrasting numeral and precise corners |
| Booked | Blue dot for upcoming, muted green for completed, green active indicator with reduced-motion fallback |
| Multiple | Up to three dots with actual count announced |
| Adjacent month | Muted readable numeral |

Ensure selected-today and booked-selected combinations stay understandable. Give each date an accessible full date, selected state and run count. No boxed calendar grid. Keep the timeline visible below both views.

## P3.7 · Listings and contextual actions

Connect same-day bookings with a subtle vertical line. Put time to the left and title, venue and relevant details to the right. Allow long text to wrap. Show attendance for upcoming, Going/Maybe and team size on game day, verified status during play, games and actual participants after completion, and an explicit muted cancelled state. Support expanded upcoming rows, full upcoming list and history grouped by month. Preserve scroll and date on return.

Keep visible ellipsis, keyboard access and long-press shortcuts. Avoid conflicts with scrolling. Use a bottom sheet with title, date, time and relevant actions. Respect permissions and current status at open and execution. Separate destructive actions, require confirmation and restore focus after dismissal. No decorative handle unless drag dismissal works.

| Status | Actions |
| --- | --- |
| Upcoming | View run, Edit booking, Manage attendance, Share run, Duplicate booking, Cancel run |
| Active | Resume run, Manage attendance, Edit teams, Share run, End run |
| Completed | View recap, View games, Share recap, Duplicate booking |

Preserve existing booking prefill, sharing and game safeguards. Duplicate opens editable review. End run must respect unsaved gameplay. Avoid invented actions for cancelled records.

## P3.8 · Acceptance and return package

1. Capture actual local browser images with isolated sample records in both themes at 390 × 844, plus 320 px, short screens, large text and landscape. Compare with the approved gallery. Include scrolling Home, week/month, action sheets and auth states. Verify photo crops, typography, contrast, overflow, keyboard focus, safe areas and reduced motion.
2. Exercise all 12 Home, seven Runs and seven authentication gallery states. Include midnight and DST transitions, seven-day and 30-minute boundaries, 48-hour fallback, reliable and absent suggestions, game-day priority, multiple active runs, recovery failure and no local score.
3. Test periods with more than ten runs, scoreless sessions, tied leaders, shared teams, substitutes, corrections, archival and restoration. Test navigation, sheet dismissal, duplicate prevention, membership revocation and cross-group isolation.
4. Run lint, types, unit and browser regressions, isolated database/API checks, production PWA build, offline checks, asset exclusion and whitespace checks. Report bundle and precache changes. Ship optimized derivatives only.
5. Update verification, decision, analytics and roadmap documentation. Return a local review gallery, test counts, deviations, unresolved decisions and Git status. Keep physical iPhone, installed PWA, VoiceOver, native sharing and hosted second-account checks explicitly outstanding until actually verified.

The approved gallery is a design study. Its JavaScript generation checks do not establish browser rendering or production correctness. Escalate material design changes for Virain’s approval.
