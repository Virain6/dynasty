# Dynatasy

> A private, mobile-first basketball runs manager with fantasy-style player analytics.

Dynatasy helps a group of friends organize basketball runs, confirm attendance, generate teams, record results, and discover how they perform with and against each other. It is inspired by the information density and player-card experience of Yahoo Fantasy, without requiring anyone to track individual box-score statistics.

**Status:** Milestone 0 shell and local access controls implemented. Live provider and device verification pending. See the [implementation plan](docs/PLAN.md).

## Product principles

- **Fast on the court:** select attendance, shuffle, adjust lineups, pick the winner, save.
- **Flexible:** suggested teams never dictate who actually plays. Uneven teams, guests and substitutes are normal.
- **Collaborative:** every authorized member can create players, events and games and edit ordinary records.
- **Accurate:** historical games store their own player lineups. Changing a name, attendance or soft teams does not rewrite past results.
- **Fun off the court:** sortable rankings, player cards, trends, teammate chemistry, rivalries and eventually balanced-team predictions.

## Core workflow

1. Any member creates an event for a court booking or weekly run.
2. Members add confirmed players to attendance; create new players inline if needed.
3. Generate editable **soft teams** using Fisher–Yates or, when supported by enough data, balanced generation.
4. Add a game and select two soft teams. Copy their lineups into the game draft, then add/remove players freely.
5. Select the winner, optionally enter both final scores, and save.
6. The next game starts from the current event's default soft teams, not the previous game's substitutions. An optional rematch shortcut copies the previous game's actual lineups.
7. Explore automatically derived league and player stats.

## Navigation

| Tab | Purpose |
| --- | --- |
| Home | Upcoming and previous events; quick access to an active run |
| Events | Calendar, event creation/editing and event history |
| Stats | League overview, sortable leaderboard and swipeable player profiles |

The event detail screen contains attendance, team builder and game history. Player management lives inside attendance search and player profiles, not a fourth navigation tab.

## Planned stack

| Layer | Choice |
| --- | --- |
| Client | React, TypeScript, Vite |
| UI | Tailwind CSS, shadcn/ui; mobile-first, accessible components |
| App delivery | Installable PWA, GitHub Pages |
| Shared data | Supabase PostgreSQL, SQL migrations |
| Authentication | Supabase Auth, approved members, persistent sessions |
| Data access | Supabase client + transactional database RPCs where needed |
| Charts | Recharts |
| Tests | Vitest; Playwright for critical flows |
| Source control | Git + GitHub |

GitHub Pages hosts the static frontend, not a writable SQLite database or application server. Supabase provides the shared data and authorization layer. No separate Express server is planned for the MVP.

## Local development

Use Node 22.17+ and npm. Run `npm ci` and `npm run dev` at http://127.0.0.1:5173/. Missing configuration shows setup guidance. For a credential-free walkthrough of the automated flows use `npm run test:e2e` with Chrome installed. CI uses Playwright Chromium.

1. For local auth, use Docker and Supabase CLI. In ignored root `.env` set `SUPABASE_AUTH_EXTERNAL_GOOGLE_CLIENT_ID` and `SUPABASE_AUTH_EXTERNAL_GOOGLE_SECRET` for a development web client. Register Google's callback as `http://127.0.0.1:54321/auth/v1/callback`. Keep provider secrets out of VITE variables.
2. Run `supabase start` on a fresh local stack. Copy `.env.example` to `.env.local`, set the CLI's publishable key and restart Vite. Sign in with Google. An account alone grants no access.
3. A trusted operator verifies the Auth UUID and owner approval. In local SQL, run the following once for the first owner, replacing the placeholder. For subsequent approvals insert only a membership using the existing group UUID and role member. Set active to false to revoke.

```sql
with initial as (
  insert into public.groups(name) values ('Development') returning id
)
insert into public.memberships(group_id,user_id,role,active)
select id, '<verified-auth-uuid>'::uuid, 'owner', true from initial;
```

Run `npm run lint`, `npm run typecheck`, `npm test`, `npm run test:db` (PostgreSQL tools on PATH), `npm run build` and `npm run test:e2e`. The database harness starts a disposable socket-only cluster with Auth stubs. To exercise Supabase itself run `psql -X -v ON_ERROR_STOP=1 -h 127.0.0.1 -p 54322 -U postgres -d postgres -f test/roles.sql` on a fresh local migrated instance.

## Pages and installation

The workflow checks PRs and supports manual dispatch. Publishing requires explicit authorization, default branch, Pages Actions setup and repository variables matching the two public client settings. It assumes a project path /REPOSITORY/. Allow exactly the full app URL including trailing slash in Supabase Auth. Google redirects to the provider's Auth callback. Apply migrations separately. On iOS open in Safari, choose Share → Add to Home Screen. Close all app windows and reopen to pick up a waiting worker.

## Documentation

| File | Read for |
| --- | --- |
| [AGENTS.md](AGENTS.md) | Mandatory repository guidance for Codex and contributors |
| [Product requirements](docs/PRODUCT.md) | Scope, workflows, behavior, edge cases and acceptance criteria |
| [UI/UX design](docs/DESIGN.md) | Mobile layouts, fantasy-style stats, interactions |
| [Architecture](docs/ARCHITECTURE.md) | Frontend/backend structure, security, deployment and data flow |
| [Database](docs/DATABASE.md) | Proposed relational model, constraints, mutation semantics |
| [Analytics](docs/ANALYTICS.md) | Metric definitions, model design, balanced team generation |
| [Roadmap](docs/ROADMAP.md) | Implementation milestones, tests and definition of done |
| [Decisions](docs/DECISIONS.md) | Agreed direction, proposed defaults and open decisions |

## Non-goals for the first release

No automatic Messenger bot, shot-by-shot statistics, individual points/rebounds/assists, payments, public league discovery, live scoreboard, or complex court-rotation engine. Share formatted teams, event links and eventually recaps instead.

## Project handoff

Open this folder as a local Codex project. Ask Codex to read `AGENTS.md`, then the documentation, inspect the existing repository, and implement one roadmap milestone at a time. Keep these documents updated as product decisions change.
