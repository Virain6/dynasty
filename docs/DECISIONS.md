# Product and architecture decisions

This document separates user-approved direction from implementation proposals. The user explicitly liked the latest plan and named the project Dynatasy. That is approval of the overall direction, not a guarantee that every suggested threshold, policy or implementation detail is final.

## Agreed product direction

| ID | Decision | Rationale |
| --- | --- | --- |
| D01 | Project name `Dynatasy` | User-selected spelling |
| D02 | Three primary entities: Players, Events, Games | Simple mental model |
| D03 | Mobile-first PWA, GitHub Pages desired | Easy access/install, low hosting overhead |
| D04 | All trusted members can create players, events and games | No admin bottleneck |
| D05 | Home, Events, Stats bottom navigation | Reduce redundant screens |
| D06 | Home stacks upcoming/past events; Events uses calendar + list | Quick access and scheduling |
| D07 | Compact confirmed attendance, searchable inline add/create, expanded manager | Low friction and control |
| D08 | Editable event-level soft teams, random Fisher–Yates and balanced option | Flexibility and competitive games |
| D09 | Ordinary games start from original/current event defaults; edit actual participants per game | Temporary substitutes don't persist into next game |
| D10 | Winner required, scores optional | Minimal result entry, accurate wins |
| D11 | Guests are real player records, names editable with stable history | Track everyone without mandatory accounts |
| D12 | Yahoo Fantasy-inspired sortable table and vertically scrollable, horizontally swipeable profiles | Fun analytics and comparison |

## Proposed implementation defaults (revisable)

| ID | Choice | Reason / caveat |
| --- | --- | --- |
| P01 | React/TypeScript/Vite + Tailwind/shadcn + Supabase PostgreSQL + Recharts | Shared relational data; Pages alone cannot host writable shared SQLite |
| P02 | Individual persistent Google sign-in, approved members, owner-only membership/destructive maintenance | No shared password in frontend; ordinary permissions equal |
| P03 | RSVP internal Yes/No/Maybe/Pending; quick removal to Pending | Explicit No is distinguishable from no response; only Yes in shuffle pool |
| P04 | Default 4 players; auto fill-first, optional even and manual count; no omitted players | Familiar 4v4 behavior; user can override |
| P05 | Current saved soft teams are defaults; reshuffle affects future drafts, not already-open drafts or saved games | Prevent surprising changes |
| P06 | Custom game lineups, nonempty sides, no ties, optional scores as a pair | Supports uneven games while keeping result math clear |
| P07 | Soft-delete/archive, audit actor, optimistic revision checks | Trusted members can correct mistakes safely |
| P08 | One private group with membership-scoped database records | Security boundary without multi-league UI complexity |
| P09 | Stats date scope by event start; events played derived from game participation | Consistent filtering and no false attendance credit |
| P10 | Sample eligibility defaults 10 games overall, 5 for pair stats; visible and adjustable | Avoid misleading 1–0 rankings |
| P11 | Balanced mode regularized historical logistic model after validation; random fallback when insufficient | Historical win rates alone are confounded |
| P12 | Manual event duplication before recurrence; share/copy to Messenger | Keep initial integration simple |
| P13 | No durable offline-write sync initially; clearly show network errors | Avoid data conflicts and false saves |
| P14 | Rematch copies last actual lineup as separate shortcut | Convenience without changing D09 |

## Open decisions before/while implementing

- Decide who approves initial members and whether membership links to players.
- Confirm quick attendance removal semantics and whether explicit no/maybe are used frequently. All unselected remain excluded from shuffle either way.
- Confirm handling of 9, 10, 13 and 14 players: fill-first, even distribution or bench rotation preference. Default 4/4/3 for 11 is established use case; configurations should remain adjustable.
- Confirm whether a reshuffle should immediately replace defaults or require explicit Apply (proposal: preview then apply, so accidental taps don't change shared data).
- Confirm whether partial in-game substitutes need tracking; initial model treats each listed player as a participant for that game and doesn't track minutes. Do not silently assign minutes or individual contribution stats.
- Confirm whether games may be saved without an event RSVP update for a guest; proposal: offer a single-step confirm+add action.
- Confirm visual brand, colors, icon and whether photo uploads are desirable; initials suffice.
- Confirm league ranking defaults, thresholds and model acceptance gates after observing real data; proposed values are not scientifically established cutoffs.
- Confirm whether to preserve soft-team generation history now or later; current schema stores current defaults and source revision, actual game snapshots independently.
- Decide production project, deployment URL, budget and backup retention before live setup. No infrastructure has been provisioned by these docs.

## Change log

- 2026-12-17: Initial documentation package prepared from the Dynatasy planning conversation. No application code or database migrations implemented. Supporting implementation defaults introduced explicitly above.

For future changes, add date, decision ID, reason, status (proposed/accepted/superseded), and affected docs/tests. Do not silently change game or metric semantics once real data has been collected.

- 2026-12-17 D13 (accepted, supersedes sign-in portion of P02). User confirmed individual Google sign-in. Persist sessions and check active membership through RLS. See ARCHITECTURE and test/e2e/shell.spec.ts.
- 2026-12-17 F01 (implemented, provisional). Use PKCE and hash routes to avoid Pages rewrites. Trusted SQL operators handle owner-approved access changes until an audited owner workflow is needed. See DATABASE and test/roles.sql.
- 2026-12-17 F02 (implemented, provisional). Tailwind and Lucide cover the empty shell. Defer shadcn components and Recharts until interactive forms and charts require them. Temporary basketball icon and orange accent support install testing. See DESIGN and shell tests.
