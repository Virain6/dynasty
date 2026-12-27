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
| D08 | Editable event-level soft teams, random Fisher–Yates in M2 and balanced option in M5 | Flexibility and competitive games |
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
- Review actual use of explicit No and Maybe. Quick removal is settled by P15.
- Confirm visual brand, colors, icon and whether photo uploads are desirable; initials suffice.
- Confirm league ranking defaults, thresholds and model acceptance gates after observing real data; proposed values are not scientifically established cutoffs.
- Maintain backup retention and recovery checks. Confirm off-device storage of the latest encrypted archives.

## Change log

- 2026-12-17: Initial documentation package prepared from the Dynatasy planning conversation. No application code or database migrations implemented. Supporting implementation defaults introduced explicitly above.

For future changes, add date, decision ID, reason, status (proposed/accepted/superseded), and affected docs/tests. Do not silently change game or metric semantics once real data has been collected.

- 2026-12-17 D13 (accepted, supersedes sign-in portion of P02). User confirmed individual Google sign-in. Persist sessions and check active membership through RLS. See ARCHITECTURE and test/e2e/shell.spec.ts.
- 2026-12-17 F01 (implemented, provisional). Use PKCE and hash routes to avoid Pages rewrites. Trusted SQL operators handle owner-approved access changes until an audited owner workflow is needed. See DATABASE and test/roles.sql.
- 2026-12-17 F02 (implemented, provisional). Tailwind and Lucide cover the empty shell. Defer shadcn components and Recharts until interactive forms and charts require them. Temporary basketball icon and orange accent support install testing. See DESIGN and shell tests.
- 2026-12-17 D14 (operational, verified). Use the linked hosted Supabase project and GitHub Pages at /dynasty/. The owner completed bootstrap and the first deployment. Keep migrations separate from Pages. See README and FOUNDATION.
- 2026-12-17 F03 (implemented). Exercise real PostgREST with synthetic signed identities on an isolated socket for destructive permission probes and same-token revocation. Keep hosted checks read-only. See test/api.py and FOUNDATION.
- 2026-12-17 P15 (accepted, implemented locally). Version player and event edits independently, version each RSVP, retain pending rows after quick removal and audit changes. This prevents stale writes without serializing unrelated attendance edits. See PLAN for acceptance cases.
- 2026-12-17 D15 (accepted). Keep functional styling provisional and use centralized tokens through M3. Dedicate M4 to UI/UX and identity, M5 to predictive intelligence and M6 to engagement. See ROADMAP and DESIGN.
- 2026-12-17 D16 (accepted). Unanswered includes missing and pending rows. Quick removal writes pending. Cancellation is explicit, attendance history survives archive, guest creation and confirmation are atomic, and duplication is deferred. Refresh after writes, foreground, reconnect or manual action. See PRODUCT, PLAN and test/e2e/runs.spec.ts.
- 2026-12-17 D17 (implemented locally). Use one consistent read snapshot and a narrowly granted transactional command RPC with actor-bound request IDs. Group-leading membership index verified on synthetic data. Toronto wall times use Temporal with explicit DST overlap choices. See DATABASE, test/m1.sql and test/unit/runs.test.ts.
- 2026-12-17 D18 (implemented locally). Isolate operator credentials from Vite. Retain Google and document email-provider changes separately. Hosted configuration remains unchanged. See FOUNDATION.
- 2026-12-17 D19 (implemented for Foundation). Free plan had no listed restore points or PITR. Use encrypted manual logical exports with a separately held local key and socket-only recovery checks. Off-device custody and retention schedule need operator follow-through. See BACKUPS and scripts/verify-foundation.sql.
- 2026-12-17 D20 (confirmed). The owner disabled email authentication and verified Google login. Defer hosted second-account checks until inviting the first member. Keep the sole owner active. See FOUNDATION.
- 2026-12-17 D21 (preparation, executed in D22). Retain the Foundation frontend while migrating the database independently. Require an isolated recovery rehearsal and protect the new private M1 journal in backups. See M1-RELEASE and BACKUPS.
- 2026-12-18 UTC D22 (executed). Applied only approved migration 20261217222624. Kept the existing Foundation frontend. The privileged write boundary and private audit denial were reviewed and retained. See M1-RELEASE and BACKUPS.

## M1 release and M2 planning

- 2026-12-17 Toronto · D23 (released). The owner confirmed M1 release at 3bf1ec8, including hosted testing, GitHub Actions and physical iPhone PWA verification. See [release record](M1-RELEASE.md). D20 remains open for the first invited member.
- D24 (scope confirmed). M2 covers random editable defaults and independent actual game lineups with correction and recovery. No predictive generation or placeholder control until M5. The visual redesign stays in M4.
- 2026-12-18 UTC · P16 (approved and implemented locally). The owner approved the M2 plan and decisions. Fill first, warn without forcing redistribution, review changes and explicitly save defaults. Every game starts from fresh shared data, then owns its actual sides. No rotation or stored win/loss totals.
- D25 (local implementation). Use one restricted M2 write RPC and a private attendance trigger to coordinate existing clients. Keep the M1 journal, add before/after images and verify team provenance against the original revision. See DATABASE, test/m2.sql and test/api.py.
- D26 (local implementation). Confirm and add persists an RSVP immediately. This game only persists participation solely when the game saves. Corrections can retain archived participants. See PRODUCT and test/e2e/runs.spec.ts.

## M2 release and M3 review

- 2026-12-22 UTC · D27 (released). Owner confirmed 672cbac pushed, deployed and verified on a physical iPhone. The three confirmed test games were archived through M2. Retain actual lineups for recovery and exclude archived games from analytics at the source. See [verification](M2-VERIFICATION.md) for outstanding backup and authorization checks.
- 2026-12-26 P17–P24 accepted with owner refinements, confirming P09 and P10. See [approved definitions](M3-PLAN.md). Show every participant immediately and sort by value regardless of qualification. The owner refined P19 before release. Provisional follows individual qualification (default 10 GP). Shared minimums remain independent (default 5). All Time defaults across every metric. Without includes opposing appearances. Keep team margins descriptive and private analytics in memory. Hosted release remains separate.
