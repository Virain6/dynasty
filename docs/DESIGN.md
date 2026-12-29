# UI and interaction design

## Functional UI through M3

Visual identity remains provisional. Optimize for a few taps, readable controls, explicit feedback, flexible workflows and accessibility now. Keep the three tabs and use reusable components. Edit surface, text, accent, typography, spacing, radius, shadow and target size in `src/tokens.css`. Use system fonts, native controls, light/dark themes and visible focus. Avoid decorative animation and custom branding. M1 Stats contains roster management only. M2 uses inline event controls. M3 examples describe future flows.

## Visual direction for M4

Dynasty should feel like a modern private fantasy league, with a utility-first event experience and a richer analytics experience. Take inspiration from Yahoo Fantasy's dense sortable tables, player cards and navigation patterns, not its logos, branding or exact visual assets.

Use [Summit and Snowfall](design/system.md) and the [target experience](design/experience.md). D1 introduces the foundations on Home. Existing artwork stays in use until separately verified. Later screen blueprints below describe the pre-redesign baseline where they differ.

## App shell

- The approved D2 destinations are Home, Runs, Players and Stats. Retain existing routes in D1. Preserve tab state, scroll and legacy Events links during the transition.
- Respect iOS safe areas, keyboard and touch targets (aim for 44px minimum on primary controls).
- Use a consistent back action and deep links for events and player cards. Browser back closes an overlay before leaving its page.
- Member menu can provide sign-out, settings, roster access and owner-only access management. Avoid extra bottom tabs.

## Screen blueprint

### D3 Home and Runs

[Local D3 behavior](D3-VERIFICATION.md) supersedes the earlier Home and calendar sketches. The group dashboard and C+ timeline follow the unlinked-member references.

### Home (earlier baseline)

```text
Dynasty                           Settings
Upcoming / active session          + Event
[ Tue Dec 22 | 8 PM | 11 going       > ]
[ Sat Dec 26 | 7 PM |  8 going       > ]
Previous events
[ Dec 15 | 11 players | 10 games     > ]
[ Dec  8 | 13 players | 12 games     > ]
        Home     Runs     Players     Stats
```

Active session, if explicitly started, appears first. Show concise date/time and confirmed count, with game count on past events. All cards navigate to the event details. Example values are illustrative only.

### D4 booking and run details

Follow [D4 verification](D4-VERIFICATION.md) for the current booking review, pinned sections and unified attendance workflow. This replaces the separate attendance controls in the original sketch.

### D5 team generator

Use [the adaptive team board](D5-VERIFICATION.md) in Teams. Short names fit in adjacent columns. Longer names and larger draws use a two-column grid with a wide final team when needed. Preserve full names and a clear unsaved state. Keep game-only pickups in the existing game editor.

### Event details (earlier baseline)

```text
< Back           Tuesday Runs        ...
Date/time · optional location
Attendance (11)                      +
[Virain ×] [Dave ×] [Roach ×] ...
Manage attendance                  v
Team builder
Random shuffle · All confirmed players
Target size 4 | Team count Auto
[Generate teams]
Team 1 (4) | Team 2 (4) | Team 3 (3)
[Edit] [Reshuffle] [Share]
Games (6)                            +
Game 6 | Team 1 W · Team 3 L | 11–8
Game 5 | Team 2 L · Team 3 W | —
[Add game]
```

Attendance add opens a search sheet with checked states and inline creation. Expand full roster only when desired. Team builder may collapse after defaults are generated. Keep Add game easily reachable while scrolling; avoid competing sticky controls. On stale teams, show a compact warning with regenerate/edit action, never silently overwrite.

### Add game

```text
< Cancel             Add game
Side A [Team 1 v]     Side B [Team 3 v]
Roach          ×     Virain       ×
Nav Sandhu     ×     Sukh         ×
Yousuf         ×     Rohan        ×
Iqbal          ×     [+ Add player]
[+ Add player]
Winner     [ Side A ] [ Side B ]
Score      [   ] – [   ]   optional
[Save game]
```

Two editable side cards; offer custom/empty lineup in selectors. Show available players from attendance, including resting teams; add or borrow with a tap. Do not force full rosters. Keep side labels even for custom lineups. Scores use numeric keyboards; require explicit winner selection even when both scores are present. Show inline conflicts. Disable save during submission, return to event only after success, and provide undo/correct action. Preserve draft on recoverable error. Confirm before discarding a modified draft.

### Events calendar

Month navigation and day markers with selection state distinguishable without color. Below the calendar, show selected-day details and a chronological event list (upcoming then past). Add/edit supports multiple bookings on one day; empty date offers create. Event form uses sensible defaults and optional fields, with cancel/duplicate actions separated from save.

### Stats leaderboard

```text
Stats                     [ All time v ]
Events 24 | Games 218 | Players 18
Games by month / league records
Players                  [Search]
[Min games v] [More stats v]
Player      GP   W    L   WIN% v  STRK
Roach       76   48   28   63.2%  5W
Virain      92   57   35   62.0%  3W
... horizontally scroll numeric columns ...
        Home     Runs     Players     Stats
```

Tap a header to sort, tap again to reverse. Sticky first column and header where practical. Numeric cells right-aligned, consistent precision, explicit sort direction. Missing stats use em dash, never zero. Show date and minimum-game filters, no-data state, and eligible sample sizes. Preserve the filtered/sorted ID list when opening a profile so swipe order stays stable.

### Player card

Full-screen or near-full-screen modal on mobile; centered bounded dialog on desktop. Header: player name/initials/avatar, rank for selected filter (if eligible), close, previous/next and position in list. Vertical scrolling through:

1. Overview: GP, W–L, WIN%, last 10, streak.
2. Performance: recent form strip and win-rate trend with range labels.
3. Teammates: sortable GP, W–L, WIN%; strongest observed combinations with sample size; with/without comparison.
4. Opponents: same metrics when on opposite sides; best/toughest eligible opponents.
5. Attendance and records: events played, best streak, most wins in an event.
6. Game history: date, W/L, optional score, actual teammates/opponents; open event or game.

Horizontal swipes switch player, vertical swipes scroll content. Avoid accidental switching while scrolling tables or charts; require a clear horizontal gesture, ignore interactive regions, provide arrow/keyboard alternatives. Reset scroll position to top on player switch (proposed default). Close returns to the same leaderboard position and filter. Name edit is available without leaving profile; keep permanent ID.

## Interaction and quality checklist

- Use clear empty, loading, failed, offline and permission-denied states. Never display fabricated production statistics.
- Use optimistic UI only where rollback is safe. Never show game saved before the server confirms.
- Avoid unnecessary confirmation for routine changes; confirm destructive operations or provide undo.
- Fit narrow phones without page-level horizontal overflow; only dense tables intentionally scroll horizontally.
- Test keyboard, focus management, screen readers, reduced motion, contrast and dark mode. Every icon-only control has an accessible name.
- Keep event actions fast on poor gym Wi-Fi. Don't load expensive analytics/model code on the game editor route.

## Redesign feedback

Collect observations for the dedicated M4 redesign in [UI feedback](UI-FEEDBACK.md).

## Local M3 behavior

D9 defaults to This Year and All players. Independent profiles open on All Time. Keep the compact table scrollable with sticky names. Open a name to compare adjacent players in the current list. Swipe outside scrollable tables or use Previous, Next or arrow keys. Close, Escape and Back return to the list. Large histories reveal 25 more games at a time. Show text alternatives to charts, sample sizes, provisional status and team margin labels. Preserve [design observations](UI-FEEDBACK.md) for M4.

### D9 refinements

Keep the season visible alongside Filters and show the count of non-default secondary settings. Location, recorded size including substitutes, qualification and the column guide share a bottom sheet with Reset, Apply and Cancel. Use a dedicated full-screen comparison with contextual Back, local season choice, green and blue names over the Summit photograph and a compact Change players action. Keep all three modes accessible without a permanent selector row. Preserve the source view and scroll position.

### D10 settings

Use full-screen native dialogs with contextual Back, large condensed titles and restrained preference rows. Settings leads to My account, Basketball and Appearance. Use account initials or an icon. Do not substitute a player identity. Keep the single disabled administration row visible. See the approved settings reference in design/references.
