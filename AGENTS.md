# AGENTS.md — Dynasty

## Mission

Build a mobile-first private basketball runs PWA that makes game recording exceptionally easy and exploring player statistics fun. The public name is **Dynasty**. Preserve technical identifiers, storage, PWA identity, OAuth redirects and deployment paths. Do not turn the app into a general-purpose league administration platform.

## Read before implementation

- `README.md`: overview, stack and navigation.
- `docs/PRODUCT.md`: authoritative product behavior and acceptance criteria.
- `docs/DESIGN.md`: screen structure and interaction requirements.
- `docs/ARCHITECTURE.md` and `docs/DATABASE.md`: proposed implementation and data invariants.
- `docs/ANALYTICS.md`: metric definitions and team algorithms.
- `docs/ROADMAP.md`: milestones and verification.
- `docs/design/README.md` and its linked specifications govern D1–D11. Supplied reference images may stay in the public repository. Never ship reference images in the PWA or use them as fixtures.
- `docs/DECISIONS.md`: agreed requirements vs provisional choices.

Explicit newer user instructions supersede these files. When requirements change, update affected docs and tests; record consequential decisions in DECISIONS.md. Do not treat proposed defaults as immutable requirements.

## Non-negotiable product rules

- Approved D2 navigation uses Home, Runs, Players and Stats. D1 retains Home, Events and Stats. Preserve legacy event links through the transition. Attendance, soft team generation and games live on event details. Player creation is inline; player editing is available from profiles/management.
- All approved members can perform ordinary player/event/attendance/team/game operations. No admin-only bottleneck for routine work. Player identity is independent of authentication identity.
- Attendance defaults to showing Yes players only. Unselected players are excluded from team generation. Expanded manager may distinguish No, Maybe and unanswered.
- Random team generation uses unbiased Fisher–Yates; default target size 4; allow configurable count/size and manual changes. No skill filtering in random mode.
- Soft teams are editable event defaults, not game records. Every new ordinary game copies the currently saved soft teams; substitutions do not change those defaults. Rematch is a distinct optional action.
- Actual lineups are stored independently for every saved game, using permanent player IDs. Never reconstruct historical lineups from current teams. A player cannot appear twice or on opposite sides of one game.
- Require a winner and nonempty opposing sides. Uneven team sizes are allowed. Scores are optional as a pair, valid nonnegative integers and consistent with the selected winner. Resting players earn no result.
- Guests are real players; renaming a player preserves history. Archive rather than hard-delete referenced players.
- Derive stats from valid game records. Missing scores are unknown, not zero. Show sample sizes and avoid misleading rankings/prediction claims.
- Balanced mode targets competitive matchups near 50/50, not maximizing everyone's win probability. Do not market predictions as meaningful before sufficient validated data exists; disclose fallback to random.

## Engineering conventions

- Planned stack: React + TypeScript + Vite, Tailwind/shadcn, Supabase/PostgreSQL, Recharts, Vitest, Playwright, GitHub Pages PWA. Prefer existing repository conventions when compatible. Do not overwrite existing work or re-scaffold a nonempty repo without inspecting it.
- Keep domain algorithms and analytics pure/testable; keep persistence and UI separate. Prefer feature modules, small components and strict TypeScript. Avoid unnecessary dependencies, global state and speculative abstractions.
- Validate input at the database/service boundary as well as in the UI. Use stable IDs, foreign keys, unique/check constraints and atomic transactions for multi-row mutations. Protect concurrent saves with idempotency and revision checks where appropriate.
- Use versioned migrations, generated database types where practical, and reproducible seed fixtures. Never seed real people or invented historical results into production without authorization.
- Enable RLS and least-privilege policies on exposed tables; membership must be checked server-side. Never put secrets, service-role keys, hardcoded shared passwords or production data into the public frontend, logs, Git or fixtures. Do not weaken policies to make tests pass. Verify current provider docs before implementing integrations.
- PWA caches the app shell; don't cache private API responses in a shared service worker. Never imply a failed/offline save succeeded. Avoid offline write synchronization until explicitly designed.
- Mobile first, accessible touch targets, clear loading/error/empty states, dark/light mode where feasible. Do not rely solely on color. Provide keyboard/arrow alternatives to swipe. No pixel-copy of Yahoo branding.

## Working process

1. Inspect the repository and git status; read relevant docs.
2. State a small implementation plan and assumptions for the current milestone. Make the smallest coherent change; do not expand scope unasked.
3. Implement tests alongside domain changes. Use synthetic fixtures and local/test databases; do not mutate production without explicit authorization.
4. Run relevant lint, typecheck, tests and production build. Run end-to-end checks for affected critical flows where available. Report commands/results accurately; never claim unrun tests passed.
5. Update documentation and decision log if behavior or architecture changed. Summarize changed files, verification, unresolved risks and next logical step.

Use the repo's actual package scripts; proposed commands in README may not exist yet. Preserve unrelated user changes. Do not commit, push, deploy, create paid resources or perform destructive database operations unless authorized.

## Definition of done

A feature is complete when its acceptance criteria are met, validation and permissions are tested, errors are recoverable, mobile behavior is usable, and the implementation has not compromised historical statistics or data integrity.
