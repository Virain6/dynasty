# Product requirements

## 1. Purpose and users

Dynasty is a private basketball group companion for weekly Tuesday runs and occasional extra bookings. The group typically plays 4v4 with around 8–16 players, though the app must not enforce this range. The group already coordinates through Messenger; Dynasty should complement that workflow, not require migrating the chat.

Members are trusted collaborators. Anyone authorized to use the app can create players, events and games, modify attendance, shuffle teams, and correct results. A guest can exist in the roster without an account. The owner retains access-management and destructive maintenance privileges only (proposed safeguard).

## 2. Primary entities

| Entity | Meaning |
| --- | --- |
| Player | Permanent identity with editable display name, optional avatar, historical stats |
| Event | One basketball run/booking, with date/time, attendance, soft teams, games |
| Game | One actual matchup with two independently saved lineups, winner and optional scores |

Attendance, soft teams, participants and authentication are supporting concepts, not separate main navigation destinations.

## 3. Home

Follow the [approved P3 states](design/P3-LOGIN-HOME-RUNS.md). Use Toronto dates and keep overdue scheduled bookings actionable on the same day. Offer Start run from 30 minutes before game time on game day, with manual start available in the overview. Never automatically start, end or repeat a run. A suggestion opens an editable booking. Membership does not imply a player identity.

- Prioritize an active run, today’s upcoming booking, a completion within 48 hours, the next booking and finally an invitation to schedule. Keep the next booking accessible after a recent run. Full lists live under Runs.
- Show event title, date/time, optional location, confirmed attendance count; previous events also show recorded game count.
- Open the same event detail screen from any entry point.
- Provide create-event action. If an event is in progress, surface it first with quick access.
- Empty state offers create-event action, not a fabricated history.

## 4. Runs calendar

The D2 shell calls bookings Runs. The data model and API retain the event identifiers. Home, Runs, Players and Stats are fixed destinations. Players owns roster management. Stats retains a shortcut and filtered profiles.

- Start with a Monday-first week, expand to a month and offer swipe, previous, next and Today. Show the next three, allow expansion and group history by month.
- Mark days with events; selecting a day shows all events on that day (multiple bookings allowed).
- Add/edit event from selected date. Event list below shows upcoming and old events.
- Required: date/start time; defaults: title `Basketball Runs`, target size 4, timezone America/Toronto. Optional: location, end time, notes.
- Event state: scheduled, in progress, completed, cancelled. Do not automatically equate a past date with games actually played.
- Duplicate event shortcut may copy booking metadata, not attendance, teams or games. Recurring templates are optional later; no need to build recurrence for MVP.
- Share event link that opens after sign-in. Links grant no implicit membership.

## 5. Event details

Overview, Attendance, Teams and Games share one run. Keep game drafts and team previews mounted when switching sections. Overview counts open the matching RSVP group.

### Attendance

P4 shows added players alphabetically with global counts and optional filters. Going, Maybe, Out and No response map to yes, maybe, no and pending. Reset keeps the player on the run. Remove excludes them until re-added. Only Going counts for generation. Actual participation comes from recorded lineups. Search, multi-select, batch responses and inline creation share this roster. Undo skips intervening edits.

Scheduled bookings support conflict review, cancellation with an optional note and future restoration. Duplicate copies booking details only. Active edits preserve time and format. See [P4](design/P4-BOOKING-ATTENDANCE.md) and [the separate Option D assessment](P4-HISTORICAL-RECOVERY.md) for historical recovery scope.


### Team builder

- Open Teams from the pinned run sections or Overview. Preview the distribution and choose Random or Manual. Tap one name for moves, exclusion or a player lock. Tap a second unlocked name to swap immediately or drag to another unlocked team. Undo and redo operate on the private preview. Save teams shares the new defaults. Tap the heading to lock the whole team.
- Pine, Lake, Ridge, Peak, Dawn and River label the first six slots. Additional slots use their team number. Locks and exclusions belong to the local preview. Return or reassign all confirmed players before saving a shared draw.
- Pickup on a saved short team opens an ordinary game draft with that team and the substitute search. Keep a draft already in progress. Always permit custom lineups and uneven sides.
- M2 offers random Fisher–Yates generation and manual adjustment. Predictive balancing and its validation/fallback UI are deferred to M5.
- Default 4 players per team; configurable number and distribution. See ANALYTICS.md for rules and examples.
- Generated results are **soft teams**: event-specific, editable default groups. Allow add/remove, move/swap and reshuffle, and copy/share formatted results to Messenger.
- Save current soft teams; if confirmed attendance changes, flag defaults as potentially stale and offer regenerate/reconcile. Never silently reshuffle or remove people from historical games. For a late arrival choose Confirm and add or This game only. Only the first action writes an RSVP. Both credit an actual participant when the game is saved.
- A soft team need not be full. Members may create uneven game lineups or borrow a resting player.
- Changes affect future game drafts only; an already-open draft remains independent unless the member explicitly reloads defaults.

### Games

The game list shows chronological sequence, matchup labels, winning side, optional score, and expandable actual lineups. Add game opens a compact editor:

1. Select two distinct default soft teams; copy their player IDs into local draft sides A/B.
2. Edit either lineup with add/remove. List resting confirmed players first, then other confirmed attendees, then other active players. Exclude both lineups. New guests use Create and confirm. Custom lineups work without saved teams.
3. Select winner (A or B). Optionally enter both final scores. If scores are entered, validate against an explicit winner; conflicting scores cannot save.
4. Save one game atomically, including lineups and result. Return to event with confirmation and undo/correction affordance.
5. Next ordinary Add game begins with soft teams again, not prior changes. A separate rematch shortcut using prior actual lineups is deferred beyond M2.

A player may appear on either side in different games, but at most once per game. Each side must have at least one player. 3v4, 3v3, 5v5 and other nonempty uneven sizes are valid. Do not force scores or require four players. A game is not required to have a source soft team. Winner is required; ties are not supported initially (documented default). A saved game credits every actual participant on the winning side with one win and every participant on the losing side with one loss. Players not on court receive no result.

Historical correction: authorized members can edit actual lineups, winner and scores; changes immediately affect derived stats. Archive accidental games instead of irreversible deletion; expose restore/undo. Log who changed records and when. A reshuffle never edits completed games.

## 6. Player lifecycle

- Create from attendance search or a roster action in Stats; minimum display name.
- Permanent ID, editable display name; optional aliases, photo/initials. Do not assume names are unique (warn on likely duplicates).
- Guests are ordinary profiles; optional guest/regular designation only affects roster convenience, not stats.
- Inactive/archived player remains visible in history and can be restored; exclude from default add list with a filter to include archived if needed.
- Profile rename updates displayed identity everywhere without moving or duplicating results. Duplicate merge is an advanced owner operation, not required for initial release.

## 7. Stats

The [approved M3 plan](M3-PLAN.md) covers the Stats workflow. League overview includes played events with valid games, scheduled bookings shown separately, games, unique participating players, games per played event; charts and league records. Player leaderboard: dense sortable table with search, date filter, minimum games filter, sticky name column, horizontal scroll. Default sort win percentage descending, with an adjustable default of ten games. Player card: full-screen mobile modal, vertical scroll, horizontal swipe across the current filtered/sorted list, previous/next buttons and close. Show performance trends, recent form, teammates, opponents, records and game history. All metrics derive from actual valid game data. See ANALYTICS.md for exact definitions.

## 8. MVP acceptance scenarios

| Scenario | Expected behavior |
| --- | --- |
| 11 confirmed, target 4 | Random soft teams of 4/4/3 (order may vary); each player exactly once |
| 3-player team borrows Dave | Dave counts only on the actual side played; original default unchanged |
| Next ordinary game | Loads current saved soft teams, not previous substitution |
| Player sits out or goes home | Remove from draft lineup; no result for them in that game |
| Late player or one-time guest | Create/add in flow, use permanent ID, track game as usual |
| Rename K.P to Karan | Same ID and history, new display name |
| Extra Saturday booking | Independent event, no effect on Tuesday's data |
| Scoreless game | Valid with two nonempty distinct lineups and winner |
| One score missing / score contradicts winner | Block save and explain correction |
| Player twice in game | Reject in UI and backend |
| Reshuffle after game | Previously saved lineups unchanged |
| Two users retry same save | Same submission ID creates at most one game; conflicting edits detected |
| Archive a game | Excluded from stats, restorable; no orphaned participants |
| Unauthorized visitor | No private data or write access, even via direct API |
| No data yet | Meaningful empty states; no fake stats or confident predictions |

## 9. Outside MVP

The dedicated visual redesign follows core statistics in M4. Predictive intelligence and validated balanced generation belong to M5. Recurring schedules, game rematch, awards/recaps, sophisticated balance models, player photo customization and advanced duplicate merge can follow core data collection. Messenger integration is manual share/copy; no automatic poll-reading bot is assumed. No live play-by-play, payments, public matchmaking or per-player box scores.

## D6 courtside flow

Open Run Mode from a run. Accept or change the matchup, tap a player to replace them or sit them out, or pick up a waiting player. Shared team edits remain available separately. Start game marks the point from which substitutions retain outgoing players for credit. Review everyone credited before saving. Sitting out and borrowing leave RSVPs intact.

Use winner only, enter a final score or optionally keep score locally with undo, redo, adjustment, confirmed reset and display-side swap. Pull down for older points and swipe up for newer points. Tap the central event to return live. Spectator history returns after five seconds. Lock spectator controls and hold for two seconds to unlock, or activate by keyboard. No target, margin or rotation is enforced. Next matchup reloads the saved teams. Rematch and keeping eligible finishing players are explicit choices. Historical corrections and archive/restore remain under Games.

Resume run opens the last active local gameplay view directly. Use Run to return to the overview. Without a recoverable game, the shortcut opens the in-progress run overview or stays hidden if none exists. A suggested side below the target size or shorter than its opponent offers + Pickup directly below the names. Cancel returns to the suggestion. Proceeding short is always allowed with a nonempty side.

## D7 completed runs

Open a completed run from Home or Runs. Review actual participant and game totals, source-team records, joint leaders, streaks and standings. Select a participant for their run-specific results. Follow any result to the saved game. Games supports chronological sorting, actual lineups, confirmed winner changes, reversible archive and missed results appended in recorded order. Use Share recap or Share performance for a local preview, then explicitly choose Save image or a supported native file share. Check names and location before distributing any file.

### Future functional requirement · chronological corrections

Support inserting missed games in their actual chronological position and reordering games within a run. Preserve permanent game IDs, actual lineups and reversible history. Require authorized, atomic, conflict-checked and audited changes. Recalculate affected histories and stats. Today missed games append, so streaks, recent form, cumulative trends and other sequence-dependent results can differ from actual play order. No database changes during this design phase.

## D8 directory and player profiles

All approved members can use Players without a linked player. Search by name, include archived players, filter regulars and guests, sort by name, games, wins or win rate and choose two players for a summary. Manage a row to edit, archive or restore it. Existing IDs survive all these actions.

Overview shows the selected record, last results, latest run and game history. Performance shows Individual, Teammates and Opponents. Legacy shows recorded personal bests and earned win milestones. From Stats the selected period is retained and career milestones are available only in All Time. Editing a name never claims a player. Profile photography is deferred and hidden.

## D9 Compare and Stats

Stats opens on current Toronto season standings. Offer other seasons and existing periods, location, credited format and adjustable qualification across Standings, Chemistry, Rivalries, Records and Trends. Keep provisional players visible by default. Independent profiles open on All Time. Support Individual, Together and Against from selected players, with shared and opposing histories linked to saved games. Show common teammate samples for each player separately. See [calculation rules](ANALYTICS.md).

## D10 personal preferences

Open Settings from the account icon. My account shows available Google account details and sign-out, with an unlinked player status. Basketball sets personal defaults for new bookings on this device. More options can override generation, rotation suggestions and scoring buttons during creation. Reset restores future defaults only. Appearance remains device-wide. Group Administration is a disabled Coming soon row. No account details imply player ownership.

## P1 safeguards

A recoverable local game can make a scheduled run resumable. Home offers direct resume for one destination and a chooser for multiple runs. Multiple active destinations offer explicit selection. No setup-only draft promotes an otherwise scheduled booking. The 48-hour recap cutoff uses scheduled end or, if absent, start time as an approximation. Scorekeeper and spectator views show a local recovery warning on failed draft storage. Scores can still be adjusted and submitted.

Share previews revalidate page bounds when results change. All tied leaders and record rows remain available through continuation pages. See the [P1 verification report](P1-VERIFICATION.md). Championship and achievement expansion is planned for [P7](ROADMAP.md#final-polish-programme), subject to its own approval.
