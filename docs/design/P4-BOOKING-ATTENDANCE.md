# Dynasty · P4 — Booking and Attendance

**Design approved by Virain Bawa · 30 December 2026**

Project destination — `docs/design/P4-BOOKING-ATTENDANCE.md`  
Visual reference — `Dynasty-P4.8-Gallery.html` (33 scenarios, Summit Dark and Snowfall Light, 390 and 320 px)

## Delivery order

1. Check the current branch and working tree. Keep P3 separate. Confirm the P3 implementation has its own approved local checkpoint before staging P4. Preserve all unrelated changes.
2. Implement P4 locally using the existing P2 global design system and P3 entry points. Treat this brief as the interaction authority and the gallery as visual guidance. The sample data, preview controls, shortcuts and simulated results belong only in the gallery.
3. Separate run deletion and recovery into a reviewable workstream. First report the necessary database, authorization and analytics changes. Validate proposed changes with isolated fixtures. Continue independent UI work while that assessment is reviewed. Never expose an action without working authorization and persistence.
4. Return implementation screenshots, test results and deviations for Virain’s review. No P4 checkpoint, P5 work, push, deployment, hosted migration or hosted data change as part of this handoff.

## Design foundation

Use `P2-GLOBAL-DESIGN.md`, `P3-LOGIN-HOME-RUNS.md` and existing components. Keep 20 px margins, open sections, restrained separators, 6 px primary buttons and 16 px sheet top corners. Use Barlow Condensed for titles and actions, Oswald for times and counts, Inter for labels and names. Keep Summit green for actions, glacier blue for information, amber for warnings and red for destructive actions. Pair colour with text or icons. Preserve native focus, accessible names, reduced motion, 44 px targets where feasible and safe-area padding.

Use the optimized P3 mountain-court derivative for Run Overview. Keep the hoop on the right and important text on a quiet area. Use the upright wordmark in booking. Keep both themes legible with long names, keyboard open and enlarged text. Keep controls clear of fixed footers. Avoid decorative panels around individual fields or rows. Keep source artwork and gallery files out of the production bundle.

## P4.1 · Intelligent booking — C

One editable screen with a persistent Create run action. Use a large contextual headline and directly editable green values with blue icons. Show exact date and year, start and end or no end time, duration, location and format. Expand More options for title, notes and existing secondary settings. Preserve existing valid defaults, including the title fallback, and support editing before submission. No automatic booking or redundant final review.

| Entry | Headline and initial values |
| --- | --- |
| Reliable historical suggestion | RUN IT BACK. Explain the actual pattern in one line. |
| New or first booking | LET’S PLAY. Use account preferences and guide missing inputs. |
| Explicit calendar selection | Weekday headline. Preserve the selected date throughout prefilling. |
| Duplicate | RUN IT BACK. Identify the source date. |
| Edit | EDIT RUN. Start with the persisted booking. |

Preserve the draft through every sheet. Disable save while invalid, unchanged in edit mode or already submitting. Retain unsaved fields after recoverable errors. Goal for a familiar run is under ten seconds. Verify with a timed walkthrough before claiming it.

## P4.2 · Editing sheets

- **Date** — Monday-first calendar matching Runs. Today, Tomorrow and the next habitual weekday when supported. Retain month arrows, booked indicators, selected date and today cues. A selection immediately applies to the draft and returns to booking.
- **Time** — Large start/end values open native pickers. Presets 60, 90, 120 and 150 minutes, custom duration and no end time. Use the member’s preferred duration. Moving the start preserves elapsed duration. Editing the end recalculates duration. Clearly mark next-day ends. Apply only on Set time. Cancel restores the prior values. Preserve Toronto timezone and DST handling.
- **Location** — Search frequent and recent locations, deduplicate across sections, mark the current choice and support inline creation. Selecting a location returns immediately. No mandatory street address, maps permission or new mapping service.
- **Format** — Retain existing team size choices and editable generation defaults. Preserve stored settings when account preferences later change.

## P4.3 · Suggestions and duplication

Use deterministic, group-scoped booking history. Reuse the existing repeated-pattern baseline, favor recent matching weekdays and locations, and exclude cancelled and deleted bookings. Use personal defaults when evidence is insufficient. Explain the actual source, with accurate counts only. Suggestions never overwrite manual edits. No automatic recurrence or external AI dependency.

For duplication, suggest the next future occurrence of the original local weekday unless an explicitly selected date takes precedence. Copy title, location, local start, duration or absent end, team size, generation preferences and notes. Create a new scheduled record on explicit submission. Do not inherit attendance, draws, drafts, results, original identity or status.

Show a single non-blocking amber warning for a likely duplicate or overlapping run. Show venue, date, time and known overlap in minutes. Offer View existing run or Review bookings and an explicit Create anyway or Save anyway. Preserve draft when returning. Recheck after relevant edits, exclude the edited event itself and retain existing handling of missing ends. Intentional duplicate creation must remain distinct from a retried submission.

## P4.4 · Run Overview — B+C

Integrate Going, Maybe, Out and No response counts into the photographic header before play. Tapping a count opens the corresponding Attendance filter. Collapse the photograph on scroll, retain compact context and pin Overview, Attendance, Teams and Games. Preserve section links, existing game drafts and return position. Expose share and contextual actions in the header. Show directions only with an actual saved address.

| State | Main content | Primary action |
| --- | --- | --- |
| Upcoming | Date, time, venue, attendance, team setup and notes | Manage attendance |
| Game day, no saved teams | Attendance and readiness | Generate teams |
| Saved teams ready | Team preview with edit access | Start run |
| Active | Real gameplay context or confirmed run details | Resume run |
| Completed | Actual participants, results and calculated highlights | View recap |
| Cancelled | Muted booking details and optional explanation | Duplicate booking |

Keep P3 Home start-window routing and early start from overview. Reuse the existing team generator and Run Mode. Readiness is advisory. Derive it from Going count and target team size. For 12 at 4v4 use “Enough for 3 teams of 4” before saving and “3 teams saved · 4 players each” only when true. Show remainders, shortage for two teams and a review prompt when changes affect saved assignments. Never regenerate silently or require even teams.

Once active, favor gameplay over RSVP counts. Only show a live score for a recoverable local game. Otherwise show verified matchup information or confirmed run details. Preserve P1 recovery warnings, manual matchups and substitutions. Completed counts come from actual recorded lineups.

## P4.5 · Attendance — B layout with C filtering

- Alphabetical roster, inline Going check, Maybe question mark and Out cross. Green, blue and muted grey respectively. All inactive means No response. Re-tap a selected response to reset. Expose state and player name to assistive technology.
- Map Going, Maybe, Out and No response to existing `yes`, `maybe`, `no` and `pending`. Only players added to this run appear in attendance. Reset retains the row. Removal takes the player off this run without deleting their identity or history.
- Counts remain available in the compact header. Tap a count to filter and again to clear. Keep totals global to this run. Preserve alphabetical order, scroll anchor and search during updates. If a player stops matching a filter, retain context and show Undo.
- Select or long-press enters multi-select. Keep selections across searches and filters. Select visible affects only matching players. Show selected count. Replace ordinary bottom actions with Going, Maybe, Out and overflow for reset or removal. Provide a clear Cancel path. Keep guest labels and persistent Add players in normal mode.
- Provide immediate response feedback and temporary Undo. Record each prior value and the version written. Undo only successful changes and never overwrite newer member edits. Surface skipped conflicts. Preserve unresolved selections for retry after partial success. Do not claim an entire batch succeeded when only some writes completed.

## P4.6 · Player selection and guests

Suggest participants from the last completed run using real participation. Exclude anyone already on this run. Show how many played, how many are already present and the remaining eligible count. Provide an expandable preview and Select all N. Follow with frequent players and the remaining alphabetical directory. Deduplicate by player ID across sections, keep existing guests discoverable and preserve selection through searches.

When no match exists, offer Add [name] as guest or Create permanent player with name only. Warn on similar names and allow disambiguation. Preserve existing guest creation safeguards, avoid orphan records on dismissal and support promotion without losing the original player ID or history. Report any required API change separately.

Default the batch response to Going. Offer an optional selector for all four responses and a persistent action such as Add 8 as Going. Disable at zero. No mandatory extra confirmation. Revalidate current membership and roster before writing. Retain atomic guest creation where supported and existing versioned partial-save recovery. No waitlist, personal RSVP or inferred account-to-player association.

## P4.7 · Edit, cancel and restore

Any active authenticated group member can manage scheduled bookings within the group. Highlight modified fields, disable unchanged saves and confirm discarding unsaved edits. Retain attendance and compatible team assignments. Warn when a format change warrants review. Restrict active edits to safe operations. Completed runs use existing history correction workflows.

Confirm cancellation in a sheet showing the exact booking, Going count, optional note and retention explanation. Separate red Cancel run from Keep run. Retain history, remove from upcoming and suggestions, and prevent silent loss of games. Active sessions must be ended first, with unsaved-game protection. A cancelled future booking can be restored after conflict review. A past cancellation can be duplicated to a new future date. Keep cancellation distinct from deletion.

## Historical deletion and recovery · Separate technical assessment

**Option D is the approved product policy.** Soft-delete only. Never automatically purge. No dependency on an administration UI.

| Record | Delete and recover permissions |
| --- | --- |
| Future scheduled | Cancel first. No direct deletion. |
| Active | End first. Never bypass game protections. |
| Past booking without games or cancelled booking without games | Any current active group member |
| Eligible run containing recorded games | Original creator or group owner, with current active membership |
| Deleted run | Apply the same authority as deletion. Restore the original status. |

Count retained game records for permission checks, including individually archived games. This conservative interpretation prevents archival from weakening creator/owner protection. Flag any conflicting historical cases for review. Restoring a deleted cancellation returns it to Cancelled. Restoring that booking to the schedule is a separate action subject to the future-date rule.

### Data and authorization review

- Inspect current migrations, read policies, snapshots and versioned command APIs. Events already have `created_by`. The group snapshot omits it. Use the authenticated server context and verified membership role to authorize each operation. Return minimal action capabilities for display. Never trust client actor, role or creator fields.
- Propose reversible deletion metadata with authoritative actor, timestamp and version, plus durable audit history. Preserve the original event, attendance, teams, game versions and any individual archival flags. Keep destructive writes behind the existing authorized API. Include migration compatibility and rollback analysis.
- Recheck membership, status, game presence and version transactionally. Prevent races with game creation, restoration, correction, end-run and concurrent deletion. Protect retries. Deny stale edits and child writes while deleted. Review direct reads, deep links, snapshots, shared views and caches for consistent exclusion.
- Show date, venue, time, games, actual participants and teams where known, and explain statistical impact before confirming. Offer red Delete run and Keep run. Explain restrictions to unauthorized members without exposing private creator identifiers.
- Settings → Recently Deleted lists recoverable records with safe actor display, deletion time and Restore. No permanent delete. Recheck permissions and applicable conflicts on recovery. Restore associated records without independently unarchiving games. Preserve the prior run status and avoid duplicate records.
- Exclude deleted runs from ordinary schedules, availability checks, historical suggestions, recaps, leaderboards, streaks, chemistry, records and earned milestones. Refresh affected views after deletion and recovery. Recompute from eligible source records. Respect P7’s separate championship rules and do not award titles during P4.

## P4.8 · Acceptance evidence

1. Compare actual implementation captures to all gallery sections. Use isolated sample groups, both themes, 390 × 844 and 320 px, short screens, landscape, keyboard open, enlarged text, reduced motion and focus navigation. Check contrast over photography, pinned controls, touch targets, long names and screen-reader labels.
2. Exercise all 33 gallery scenarios. Verify the P3 Home and calendar entry paths, duplicate prefill, Toronto midnight and DST, duration changes, no end, duplicate/overlap override, retries, unsaved edits, cancellation and both kinds of restoration.
3. Verify attendance filters, pending versus absence, cross-filter selection, guest duplicates and promotion, two-member edits, batch partial failure and conflict-safe Undo. Confirm roster edits preserve recorded participation and drafts.
4. For deletion, provide a role-by-status test matrix including revoked access, wrong group, archived-only games, simultaneous writes and stale versions. Compare known game, player, team, streak and milestone values before deletion, after deletion and after recovery. Verify no hard deletion, double counting, stale recovery shortcut or restored archived game.
5. Run project lint, TypeScript, unit and browser regression suites, isolated database/API authorization checks, production PWA build, offline and asset checks, and Git whitespace validation. Update verification, product, analytics, decisions and roadmap documentation.
6. Return the local comparison gallery, change summary, explicit deviations, test counts, separate migration assessment and Git status. Distinguish simulated tests from outstanding physical iPhone, installed PWA, VoiceOver, native sharing and hosted second-account verification.

The approved HTML gallery demonstrates interaction intent. Its scenario selectors, sample permissions and simulated statistics are not production logic or evidence of production correctness.
